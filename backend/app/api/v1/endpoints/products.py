# backend/app/api/v1/endpoints/products.py
from datetime import datetime, timezone
import uuid
from typing import Callable, List, Literal, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, Query, UploadFile, File, HTTPException, status
from sqlalchemy import and_, func, or_, select, text
from sqlalchemy.orm import selectinload
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_active_admin
from app.models.product import Product, ProductImage, ProductVariant, Category
from app.models.user import User
from app.schemas.product import ProductResponse, ProductCreate
from app.services.ai_sync_service import schedule_product_embedding_sync
from app.services.cloudinary_service import upload_media_to_cloudinary

MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 50 * 1024 * 1024
MAX_GLB_BYTES = 25 * 1024 * 1024
UPLOAD_CHUNK_BYTES = 1024 * 1024

router = APIRouter(prefix="/products", tags=["Products"])


async def _read_upload_with_limit(file: UploadFile, max_bytes: int, label: str) -> bytes:
    """Đọc UploadFile theo từng chunk để chặn file vượt dung lượng ngay lập tức (không tràn RAM)."""
    if file.size is not None and file.size > max_bytes:
        max_mb = max_bytes // (1024 * 1024)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"{label} vượt quá giới hạn tối đa {max_mb} MB.",
        )

    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await file.read(UPLOAD_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            max_mb = max_bytes // (1024 * 1024)
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"{label} vượt quá giới hạn tối đa {max_mb} MB.",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def _is_valid_image_magic(contents: bytes) -> bool:
    """Kiểm tra magic bytes của file ảnh phổ biến (chặn SVG/HTML/script giả mạo MIME)."""
    if len(contents) < 12:
        return False
    if contents.startswith(b"\xff\xd8\xff"):  # JPEG
        return True
    if contents.startswith(b"\x89PNG\r\n\x1a\n"):  # PNG
        return True
    if contents.startswith((b"GIF87a", b"GIF89a")):  # GIF
        return True
    if contents[:4] == b"RIFF" and contents[8:12] == b"WEBP":  # WebP
        return True
    if contents.startswith(b"BM"):  # BMP
        return True
    if contents[4:8] == b"ftyp" and contents[8:12] in (b"avif", b"avis", b"heic", b"heix", b"mif1"):
        return True
    return False


async def _upload_media_endpoint(
    file: UploadFile,
    *,
    max_bytes: int,
    label: str,
    folder: str,
    resource_type: Literal["image", "video", "raw"],
    response_key: str,
    validator: Optional[Callable[[bytes], bool]] = None,
    invalid_detail: Optional[str] = None,
) -> dict[str, str]:
    contents = await _read_upload_with_limit(file, max_bytes, label)
    if not contents:
        raise HTTPException(status_code=400, detail=f"Tệp {label.lower()} rỗng.")
    if validator and not validator(contents):
        raise HTTPException(
            status_code=400,
            detail=invalid_detail or f"Định dạng {label.lower()} không hợp lệ.",
        )
    url = await upload_media_to_cloudinary(
        contents,
        folder_name=folder,
        resource_type=resource_type,
    )
    if not url:
        raise HTTPException(
            status_code=500,
            detail=f"Lỗi khi upload {label.lower()} lên Cloudinary.",
        )
    return {response_key: url}


# ============================================================
# HELPER: build category_name từ category đã load sẵn parent
# ============================================================
def _build_category_name(category: Category | None) -> str | None:
    if not category:
        return None
    if category.parent:
        return f"{category.parent.name} - {category.name}"
    return category.name


# ============================================================
# 1. LẤY DANH SÁCH SẢN PHẨM (public)
# ============================================================
@router.get("/", response_model=List[ProductResponse], summary="Lấy danh sách sản phẩm cho khách")
async def get_products(
    db: AsyncSession = Depends(get_db),
    category_id: Optional[int] = Query(None, description="Lọc theo ID danh mục"),
    is_sale: Optional[bool] = Query(None, description="Chỉ lấy sản phẩm đang giảm giá"),
    filter_type: Optional[Literal["new", "sale"]] = Query(None, alias="filter", description="Lọc nhanh hàng mới (new) hoặc giảm giá (sale)"),
    keyword: Optional[str] = Query(None, description="Tìm kiếm theo tên, mô tả hoặc chất liệu"),
    skip: int = Query(0, ge=0, description="Số lượng bỏ qua (để phân trang)"),
    limit: int = Query(100, ge=1, le=200, description="Số lượng lấy ra (để phân trang)"),
):
    now = datetime.now(timezone.utc)
    stmt = (
        select(Product)
        .where(Product.status == "ACTIVE")
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            # Load category + parent category trong 1 query duy nhất (fix N+1)
            selectinload(Product.category).selectinload(Category.parent),
        )
    )

    if category_id is not None:
        stmt = stmt.where(Product.category_id == category_id)
    if is_sale is not None:
        stmt = stmt.where(Product.is_sale == is_sale)
    if filter_type == "new":
        stmt = stmt.where(
            Product.is_new.is_(True),
            or_(Product.new_from.is_(None), Product.new_from <= now),
            or_(Product.new_to.is_(None), Product.new_to >= now),
        )
    elif filter_type == "sale":
        stmt = stmt.where(
            Product.is_sale.is_(True),
            Product.discount_percent > 0,
            or_(Product.sale_from.is_(None), Product.sale_from <= now),
            or_(Product.sale_to.is_(None), Product.sale_to >= now),
        )
    if keyword and keyword.strip():
        kw = f"%{keyword.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Product.name).like(kw),
                func.lower(func.coalesce(Product.description, "")).like(kw),
                func.lower(func.coalesce(Product.material, "")).like(kw),
            )
        )

    if filter_type == "sale":
        stmt = stmt.order_by(Product.discount_percent.desc(), Product.created_at.desc())
    else:
        stmt = stmt.order_by(Product.created_at.desc())

    stmt = stmt.offset(skip).limit(limit)
    result = await db.execute(stmt)
    products = result.scalars().all()

    # Không còn query phụ trong loop
    for p in products:
        p.category_name = _build_category_name(p.category)

    return products


# ============================================================
# 2. ADMIN — LẤY TẤT CẢ SẢN PHẨM (kể cả đã ẩn)
#    ⚠️ PHẢI đặt TRƯỚC /{product_id} để tránh 422
# ============================================================
@router.get("/admin/all", response_model=List[ProductResponse],
            summary="[Admin] Lấy tất cả sản phẩm (kể cả đã ẩn)")
async def get_all_products_admin(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    stmt = (
        select(Product)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
        .order_by(Product.created_at.desc())
    )
    result = await db.execute(stmt)
    products = result.scalars().all()

    for p in products:
        p.category_name = _build_category_name(p.category)

    return products


@router.get("/admin/{product_id}", response_model=ProductResponse,
            summary="[Admin] Lấy chi tiết sản phẩm (kể cả đã ẩn)")
async def get_product_detail_admin(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    product.category_name = _build_category_name(product.category)
    return product


# ============================================================
# 3. LẤY CHI TIẾT SẢN PHẨM (public)
#    ⚠️ Route động — phải đặt SAU route tĩnh /admin/all
# ============================================================
@router.get("/{product_id}", response_model=ProductResponse, summary="Lấy chi tiết sản phẩm")
async def get_product_detail(product_id: int, db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Product)
        .where(Product.id == product_id, Product.status == "ACTIVE")
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    product.category_name = _build_category_name(product.category)
    return product


# ============================================================
# 4. UPLOAD ẢNH / VIDEO / MÔ HÌNH 3D (.GLB) — ADMIN
# ============================================================
@router.post("/upload-image", summary="[Admin] Upload ảnh sản phẩm lên Cloudinary (tối đa 5MB)")
async def upload_image(
    file: UploadFile = File(...),
    _: User = Depends(get_current_active_admin),
):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="File phải là hình ảnh.")

    return await _upload_media_endpoint(
        file,
        max_bytes=MAX_IMAGE_BYTES,
        label="Ảnh",
        folder="fashion_store/products",
        resource_type="image",
        response_key="image_url",
        validator=_is_valid_image_magic,
        invalid_detail="File ảnh không hợp lệ (chỉ chấp nhận JPEG, PNG, GIF, WebP, BMP, AVIF/HEIC).",
    )


@router.post("/upload-video", summary="[Admin] Upload video Lookbook/Banner lên Cloudinary (tối đa 50MB)")
async def upload_video(
    file: UploadFile = File(...),
    _: User = Depends(get_current_active_admin),
):
    content_type = (file.content_type or "").lower()
    filename = (file.filename or "").lower()
    if not content_type.startswith("video/") and not filename.endswith((".mp4", ".webm", ".mov")):
        raise HTTPException(status_code=400, detail="File phải là video (MP4, WebM, MOV).")

    return await _upload_media_endpoint(
        file,
        max_bytes=MAX_VIDEO_BYTES,
        label="Video",
        folder="fashion_store/videos",
        resource_type="video",
        response_key="video_url",
    )


@router.post("/upload-glb", summary="[Admin] Upload mô hình 3D (.glb) lên Cloudinary (tối đa 25MB)")
async def upload_glb(
    file: UploadFile = File(...),
    _: User = Depends(get_current_active_admin),
):
    filename = (file.filename or "").lower()
    if not filename.endswith(".glb"):
        raise HTTPException(status_code=400, detail="Chỉ hỗ trợ tệp mô hình 3D định dạng .glb.")

    return await _upload_media_endpoint(
        file,
        max_bytes=MAX_GLB_BYTES,
        label="Mô hình 3D (.glb)",
        folder="fashion_store/models_3d",
        resource_type="raw",
        response_key="glb_url",
    )


def _validate_product_input(product_in: ProductCreate) -> None:
    if product_in.is_sale and int(product_in.discount_percent or 0) < 1:
        raise HTTPException(
            status_code=400,
            detail="Khi bật tag Sale, phần trăm giảm giá phải từ 1% đến 100%.",
        )
    if not product_in.variants or len(product_in.variants) == 0:
        raise HTTPException(
            status_code=400,
            detail="Sản phẩm bắt buộc phải có ít nhất 1 biến thể (Màu, Size, Tồn kho).",
        )
    seen_pairs: set[tuple[str, str]] = set()
    seen_skus: set[str] = set()
    for variant in product_in.variants:
        if not variant.color or not variant.size or not variant.sku:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng điền đầy đủ thông tin cho tất cả các biến thể (Màu, Size, Mã SKU).",
            )
        pair_key = (variant.color.strip().lower(), variant.size.strip().lower())
        if pair_key in seen_pairs:
            raise HTTPException(
                status_code=400,
                detail=f"Biến thể bị trùng lặp (Màu '{variant.color}', Size '{variant.size}').",
            )
        seen_pairs.add(pair_key)

        sku_key = variant.sku.strip().lower()
        if sku_key in seen_skus:
            raise HTTPException(
                status_code=400,
                detail=f"Mã SKU '{variant.sku}' bị trùng lặp trong danh sách biến thể.",
            )
        seen_skus.add(sku_key)


async def _validate_product_category(db: AsyncSession, product_in: ProductCreate) -> None:
    if product_in.category_id is None:
        return
    cat_obj = (
        await db.execute(
            select(Category)
            .where(Category.id == product_in.category_id)
            .options(selectinload(Category.parent))
        )
    ).scalar_one_or_none()
    if not cat_obj:
        raise HTTPException(status_code=400, detail="Danh mục được chọn không tồn tại.")
    cat_text = " ".join(
        [
            cat_obj.name or "",
            cat_obj.slug or "",
            cat_obj.parent.name if cat_obj.parent else "",
            cat_obj.parent.slug if cat_obj.parent else "",
        ]
    ).lower()
    is_accessory = any(k in cat_text for k in ("phu-kien", "phụ kiện", "túi", "mũ", "nón", "thắt lưng", "tất", "vớ", "khăn", "ví"))
    is_apparel = not is_accessory and any(k in cat_text for k in ("nam", "nữ", "nu", "áo", "ao", "quần", "quan", "váy", "vay", "set"))
    if is_apparel and any(v.size.strip().lower() == "none" for v in product_in.variants):
        raise HTTPException(
            status_code=400,
            detail="Sản phẩm thuộc danh mục Nam / Nữ bắt buộc phải chọn Size cụ thể, không được chọn None.",
        )


# ============================================================
# 5. TẠO SẢN PHẨM — ADMIN
# ============================================================
@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED,
             summary="[Admin] Tạo sản phẩm mới")
async def create_product(
    product_in: ProductCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    _validate_product_input(product_in)
    await _validate_product_category(db, product_in)

    # 3. Tạo sản phẩm (bọc cả flush và commit trong try/except để bắt trùng slug/SKU ngay lúc flush)
    new_product = Product(
        category_id=product_in.category_id,
        name=product_in.name,
        slug=product_in.slug,
        description=product_in.description,
        price=product_in.price,
        is_new=product_in.is_new,
        is_sale=product_in.is_sale,
        discount_percent=product_in.discount_percent,
        material=product_in.material,
        glb_url=product_in.glb_url,
        status=product_in.status,
        new_from=product_in.new_from,
        new_to=product_in.new_to,
        sale_from=product_in.sale_from,
        sale_to=product_in.sale_to,
    )

    try:
        db.add(new_product)
        await db.flush()  # lấy ID

        for index, url in enumerate(product_in.image_urls):
            db.add(ProductImage(
                product_id=new_product.id,
                image_url=url,
                is_primary=(index == 0),
                sort_order=index,
            ))

        for variant in product_in.variants:
            db.add(ProductVariant(
                product_id=new_product.id,
                color=variant.color,
                size=variant.size,
                sku=variant.sku,
                price=None,
                stock=variant.stock,
            ))

        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        err_msg = str(e.orig)
        if "product_variants_sku_key" in err_msg:
            raise HTTPException(status_code=400, detail="Mã SKU đã tồn tại. Vui lòng nhập SKU khác!")
        if "products_slug_key" in err_msg or "ix_products_slug" in err_msg:
            raise HTTPException(status_code=400, detail="Đường dẫn (Slug) đã tồn tại.")
        raise HTTPException(status_code=400, detail="Lỗi dữ liệu: Có thể trùng lặp thông tin.")

    stmt = (
        select(Product)
        .where(Product.id == new_product.id)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
    )
    result = await db.execute(stmt)
    product = result.scalars().first()
    product.category_name = _build_category_name(product.category)
    background_tasks.add_task(schedule_product_embedding_sync, product.id)
    return product

# ============================================================
# 6. SỬA SẢN PHẨM — ADMIN (KHÔNG đổi slug)
# ============================================================
@router.put("/{product_id}", response_model=ProductResponse, summary="[Admin] Cập nhật sản phẩm")
async def update_product(
    product_id: int,
    product_in: ProductCreate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    _validate_product_input(product_in)
    await _validate_product_category(db, product_in)

    # Theo dõi thay đổi ngữ nghĩa (tên, chất liệu, mô tả, danh mục, biến thể) để tự sync AI embedding
    existing_variants = (
        await db.execute(select(ProductVariant).where(ProductVariant.product_id == product_id))
    ).scalars().all()
    prev_semantic_state = (
        product.name,
        product.material or "",
        product.description or "",
        product.category_id,
        tuple(sorted((v.sku, v.color, v.size) for v in existing_variants)),
    )

    # 3. Cập nhật thông tin sản phẩm
    product.name = product_in.name
    product.price = product_in.price
    product.category_id = product_in.category_id
    product.material = product_in.material
    product.glb_url = product_in.glb_url
    product.description = product_in.description
    product.status = product_in.status
    product.is_new = product_in.is_new
    product.is_sale = product_in.is_sale
    product.discount_percent = product_in.discount_percent
    product.new_from = product_in.new_from
    product.new_to = product_in.new_to
    product.sale_from = product_in.sale_from
    product.sale_to = product_in.sale_to
    # Không đổi slug

    # Xóa ảnh cũ để thay thế danh sách mới
    await db.execute(text("DELETE FROM product_images WHERE product_id = :id"), {"id": product_id})

    for index, url in enumerate(product_in.image_urls):
        db.add(ProductImage(product_id=product.id, image_url=url,
                            is_primary=(index == 0), sort_order=index))

    # Cập nhật biến thể tại chỗ (ưu tiên khớp (color, size) trước để hoán đổi SKU giữ nguyên variant_id & AI tag, sau đó mới khớp theo SKU khi sửa tên màu/size)
    existing_by_pair = {
        (v.color.strip().lower(), v.size.strip().lower()): v for v in existing_variants
    }
    matched_existing_ids: set[int] = set()
    pair_list: list[tuple[ProductVariant | None, object]] = []
    unmatched_incoming: list[object] = []

    for variant in product_in.variants:
        pair_key = (variant.color.strip().lower(), variant.size.strip().lower())
        existing_var = existing_by_pair.get(pair_key)
        if existing_var and existing_var.id not in matched_existing_ids:
            matched_existing_ids.add(existing_var.id)
            pair_list.append((existing_var, variant))
        else:
            unmatched_incoming.append(variant)

    remaining_by_sku = {
        ev.sku: ev for ev in existing_variants if ev.id not in matched_existing_ids
    }
    for variant in unmatched_incoming:
        ev = remaining_by_sku.pop(variant.sku, None)
        if ev is not None:
            matched_existing_ids.add(ev.id)
            pair_list.append((ev, variant))
        else:
            pair_list.append((None, variant))

    for existing_var in existing_variants:
        if existing_var.id not in matched_existing_ids:
            await db.delete(existing_var)

    # Flush trước các bản ghi bị xóa và đổi tạm các SKU sắp thay đổi để tránh đụng UNIQUE constraint khi hoán đổi SKU
    await db.flush()
    sku_changing = [
        (ev, variant) for ev, variant in pair_list if ev is not None and ev.sku != variant.sku
    ]
    if sku_changing:
        temp_prefix = f"__TMP_{uuid.uuid4().hex[:8]}"
        for idx, (ev, _) in enumerate(sku_changing):
            ev.sku = f"{temp_prefix}_{idx}"
        await db.flush()

    for ev, variant in pair_list:
        if ev is not None:
            ev.color = variant.color
            ev.size = variant.size
            ev.sku = variant.sku
            ev.stock = variant.stock
            ev.price = None
        else:
            db.add(ProductVariant(
                product_id=product.id,
                color=variant.color,
                size=variant.size,
                sku=variant.sku,
                stock=variant.stock,
                price=None,
            ))

    try:
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        if "product_variants_sku_key" in str(e.orig):
            raise HTTPException(status_code=400, detail="Mã SKU đã tồn tại. Vui lòng nhập SKU khác!")
        elif "products_slug_key" in str(e.orig):
            raise HTTPException(status_code=400, detail="Đường dẫn (Slug) đã tồn tại.")
        raise HTTPException(status_code=400, detail="Lỗi dữ liệu: Có thể trùng lặp thông tin.")

    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalars().first()
    product.category_name = _build_category_name(product.category)

    new_semantic_state = (
        product.name,
        product.material or "",
        product.description or "",
        product.category_id,
        tuple(sorted((v.sku, v.color, v.size) for v in product.variants)),
    )
    if new_semantic_state != prev_semantic_state:
        background_tasks.add_task(schedule_product_embedding_sync, product.id)

    return product


# ============================================================
# 7. XÓA SẢN PHẨM — ADMIN
# ============================================================
@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT,
               summary="[Admin] Xóa sản phẩm")
async def delete_product(
    product_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    await db.delete(product)
    await db.commit()
    return None