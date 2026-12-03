# backend/app/api/v1/endpoints/products.py
from datetime import datetime, timedelta, timezone
import re
import unicodedata
import uuid
from typing import Callable, List, Literal, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, Query, UploadFile, File, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy import and_, delete, func, or_, select, text
from sqlalchemy.orm import selectinload
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_active_admin
from app.models.ai import ProductVariantEmbedding
from app.models.order import Order, OrderItem, OrderReturn
from app.models.product import Product, ProductImage, ProductVariant, Category
from app.models.user import User
from app.schemas.product import ProductResponse, ProductCreate, Product3dConfigUpdate
from app.services.ai_sync_service import schedule_product_embedding_sync
from app.services.cloudinary_service import upload_media_to_cloudinary
from app.services.notifications import add_admin_notification
from app.services.returns import restore_order_stock_once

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


def _is_valid_video_magic(contents: bytes) -> bool:
    """Kiểm tra magic bytes của file video (MP4/MOV/M4V/WebM/AVI) chống giả mạo MIME."""
    if len(contents) < 12:
        return False
    if contents[4:8] == b"ftyp":  # MP4 / MOV / M4V
        return True
    if contents.startswith(b"\x1a\x45\xdf\xa3"):  # WebM / MKV (EBML)
        return True
    if contents[:4] == b"RIFF" and contents[8:12] == b"AVI ":  # AVI
        return True
    return False


def _is_valid_glb_magic(contents: bytes) -> bool:
    """Kiểm tra header nhị phân chuẩn glTF Binary (.glb): 4 byte đầu là b'glTF'."""
    return len(contents) >= 12 and contents[:4] == b"glTF"


def _validate_safe_media_url(url: str, label: str = "URL") -> None:
    cleaned = (url or "").strip()
    if not cleaned:
        return
    lower = cleaned.lower()
    if lower.startswith(("https://", "http://", "/models/")):
        return
    raise HTTPException(
        status_code=400,
        detail=f"{label} không hợp lệ (chỉ chấp nhận https://, http:// hoặc /models/...).",
    )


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
# HELPER: build category_name & category_gender từ cây Category
# ============================================================
def _normalize_ascii_tokens(text: str | None) -> set[str]:
    if not text:
        return set()
    decomposed = unicodedata.normalize("NFD", text)
    stripped = "".join(ch for ch in decomposed if unicodedata.category(ch) != "Mn")
    ascii_text = stripped.replace("đ", "d").replace("Đ", "d").lower()
    return {tok for tok in re.split(r"[\s\-_/,]+", ascii_text) if tok}


def _infer_gender_from_category(category: Category | None) -> Literal["male", "female"] | None:
    """Đi ngược lên cây danh mục cha: danh mục con của Nữ -> female, của Nam -> male."""
    cur = category
    seen: set[int] = set()
    while cur is not None and cur.id not in seen:
        seen.add(cur.id)
        tokens = _normalize_ascii_tokens(cur.name) | _normalize_ascii_tokens(cur.slug)
        if tokens & {"nu", "women", "woman", "female"}:
            return "female"
        if tokens & {"nam", "men", "man", "male"}:
            return "male"
        cur = cur.__dict__.get("parent")
    return None


def _build_category_name(category: Category | None) -> str | None:
    if not category:
        return None
    if category.parent:
        return f"{category.parent.name} - {category.name}"
    return category.name


def _attach_category_meta(product: Product) -> None:
    product.category_name = _build_category_name(product.category)
    product.category_gender = _infer_gender_from_category(product.category)


async def _resolve_gender_by_category_id(
    db: AsyncSession, category_id: int | None
) -> Literal["male", "female"] | None:
    if category_id is None:
        return None
    all_cats = (await db.execute(select(Category))).scalars().all()
    by_id = {c.id: c for c in all_cats}
    cur = by_id.get(category_id)
    seen: set[int] = set()
    while cur is not None and cur.id not in seen:
        seen.add(cur.id)
        tokens = _normalize_ascii_tokens(cur.name) | _normalize_ascii_tokens(cur.slug)
        if tokens & {"nu", "women", "woman", "female"}:
            return "female"
        if tokens & {"nam", "men", "man", "male"}:
            return "male"
        cur = by_id.get(cur.parent_id) if cur.parent_id is not None else None
    return None


def _normalize_3d_fields(
    glb_url: str | None,
    glb_config: dict | None,
    avatar_pose: dict | None,
    cat_gender: Literal["male", "female"] | None,
) -> tuple[str | None, dict | None, dict | None]:
    """Chuẩn hóa models_by_color, tự đồng bộ glb_url và ép giới tính Avatar theo danh mục."""
    clean_url = (glb_url or "").strip() or None
    cfg = dict(glb_config) if isinstance(glb_config, dict) else None
    pose = dict(avatar_pose) if isinstance(avatar_pose, dict) else None

    if cfg is not None and isinstance(cfg.get("models_by_color"), dict):
        cleaned_models = {
            str(k).strip(): str(v).strip()
            for k, v in cfg["models_by_color"].items()
            if str(k).strip() and str(v or "").strip()
        }
        cfg["models_by_color"] = cleaned_models
        if cleaned_models and (not clean_url or clean_url not in cleaned_models.values()):
            clean_url = next(iter(cleaned_models.values()))
        elif not cleaned_models and glb_url is not None and not clean_url:
            clean_url = None

    if cat_gender is not None:
        if pose is not None:
            pose["gender"] = cat_gender
        if cfg is not None and isinstance(cfg.get("poses_by_color"), dict):
            cfg["poses_by_color"] = {
                k: ({**v, "gender": cat_gender} if isinstance(v, dict) else v)
                for k, v in cfg["poses_by_color"].items()
            }

    return clean_url, cfg, pose


# ============================================================
# 1. LẤY DANH SÁCH SẢN PHẨM (public)
# ============================================================
@router.get("/", response_model=List[ProductResponse], summary="Lấy danh sách sản phẩm cho khách")
async def get_products(
    db: AsyncSession = Depends(get_db),
    category_id: Optional[int] = Query(None, description="Lọc theo ID danh mục"),
    is_sale: Optional[bool] = Query(None, description="Chỉ lấy sản phẩm đang giảm giá"),
    filter_type: Optional[Literal["new", "sale", "best_sellers"]] = Query(
        None,
        alias="filter",
        description="Lọc nhanh hàng mới (new), giảm giá (sale) hoặc bán chạy 30 ngày (best_sellers)",
    ),
    keyword: Optional[str] = Query(None, description="Tìm kiếm theo tên, mô tả hoặc chất liệu"),
    skip: int = Query(0, ge=0, description="Số lượng bỏ qua (để phân trang)"),
    limit: int = Query(100, ge=1, le=200, description="Số lượng lấy ra (để phân trang)"),
):
    now = datetime.now(timezone.utc)
    stmt = (
        select(Product)
        .where(Product.status == "ACTIVE", Product.deleted_at.is_(None))
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            # Load category + parent + grandparent trong 1 query duy nhất (fix N+1)
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
    )

    sold_sub = None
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
    elif filter_type == "best_sellers":
        cutoff = now - timedelta(days=30)
        sold_sub = (
            select(
                OrderItem.product_id.label("product_id"),
                func.sum(OrderItem.quantity).label("sold_qty"),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(
                Order.status == "COMPLETED",
                Order.created_at >= cutoff,
                OrderItem.product_id.is_not(None),
            )
            .group_by(OrderItem.product_id)
            .subquery()
        )
        stmt = stmt.join(sold_sub, sold_sub.c.product_id == Product.id)
    if keyword and keyword.strip():
        kw = f"%{keyword.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Product.name).like(kw),
                func.lower(func.coalesce(Product.description, "")).like(kw),
                func.lower(func.coalesce(Product.material, "")).like(kw),
            )
        )

    if filter_type == "best_sellers" and sold_sub is not None:
        stmt = stmt.order_by(sold_sub.c.sold_qty.desc(), Product.created_at.desc())
    elif filter_type == "sale":
        stmt = stmt.order_by(Product.discount_percent.desc(), Product.created_at.desc())
    else:
        stmt = stmt.order_by(Product.created_at.desc())

    stmt = stmt.offset(skip).limit(limit)
    result = await db.execute(stmt)
    products = result.scalars().all()

    # Không còn query phụ trong loop
    for p in products:
        _attach_category_meta(p)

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
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
        .order_by(Product.created_at.desc())
    )
    result = await db.execute(stmt)
    products = result.scalars().all()

    for p in products:
        _attach_category_meta(p)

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
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    _attach_category_meta(product)
    return product


# ============================================================
# 3. LẤY CHI TIẾT SẢN PHẨM (public)
#    ⚠️ Route động — phải đặt SAU route tĩnh /admin/all
# ============================================================
@router.get("/{product_id}", response_model=ProductResponse, summary="Lấy chi tiết sản phẩm")
async def get_product_detail(product_id: int, db: AsyncSession = Depends(get_db)):
    stmt = (
        select(Product)
        .where(
            Product.id == product_id,
            Product.status == "ACTIVE",
            Product.deleted_at.is_(None),
        )
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Sản phẩm không còn tồn tại")

    _attach_category_meta(product)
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
        validator=_is_valid_video_magic,
        invalid_detail="File video không hợp lệ (chỉ chấp nhận MP4, MOV, WebM, AVI).",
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
        validator=_is_valid_glb_magic,
        invalid_detail="Tệp .glb không đúng định dạng glTF nhị phân hợp lệ.",
    )


def _validate_product_input(product_in: ProductCreate) -> None:
    for url in product_in.image_urls:
        _validate_safe_media_url(url, "URL ảnh sản phẩm")
    if product_in.glb_url:
        _validate_safe_media_url(product_in.glb_url, "URL mô hình 3D")
    if product_in.glb_config and product_in.glb_config.models_by_color:
        for col_url in product_in.glb_config.models_by_color.values():
            _validate_safe_media_url(col_url, "URL mô hình 3D theo màu")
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
    cat_gender = await _resolve_gender_by_category_id(db, product_in.category_id)

    resolved_glb_url, resolved_glb_config, resolved_avatar_pose = _normalize_3d_fields(
        product_in.glb_url,
        product_in.glb_config.model_dump() if product_in.glb_config is not None else None,
        product_in.avatar_pose.model_dump() if product_in.avatar_pose is not None else None,
        cat_gender,
    )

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
        glb_url=resolved_glb_url,
        glb_config=resolved_glb_config,
        avatar_pose=resolved_avatar_pose,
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
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
    )
    result = await db.execute(stmt)
    product = result.scalars().first()
    _attach_category_meta(product)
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
    if product.deleted_at is not None:
        raise HTTPException(status_code=400, detail="Sản phẩm đã bị xóa vĩnh viễn, không thể chỉnh sửa.")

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
    cat_gender = await _resolve_gender_by_category_id(db, product_in.category_id)
    next_url_raw = product_in.glb_url
    next_cfg_raw = (
        product_in.glb_config.model_dump()
        if "glb_config" in product_in.model_fields_set and product_in.glb_config is not None
        else (None if "glb_config" in product_in.model_fields_set else product.glb_config)
    )
    next_pose_raw = (
        product_in.avatar_pose.model_dump()
        if "avatar_pose" in product_in.model_fields_set and product_in.avatar_pose is not None
        else (None if "avatar_pose" in product_in.model_fields_set else product.avatar_pose)
    )
    norm_url, norm_cfg, norm_pose = _normalize_3d_fields(
        next_url_raw, next_cfg_raw, next_pose_raw, cat_gender
    )
    product.glb_url = norm_url
    product.glb_config = norm_cfg
    product.avatar_pose = norm_pose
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
        else:
            db.add(ProductVariant(
                product_id=product.id,
                color=variant.color,
                size=variant.size,
                sku=variant.sku,
                stock=variant.stock,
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
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
        )
    )
    product = (await db.execute(stmt)).scalars().first()
    _attach_category_meta(product)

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


@router.put(
    "/{product_id}/3d-config",
    response_model=ProductResponse,
    summary="[Admin] Lưu cấu hình căn chỉnh mô hình 3D (glb_config & avatar_pose)",
)
async def update_product_3d_config(
    product_id: int,
    payload: Product3dConfigUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")
    if product.deleted_at is not None:
        raise HTTPException(status_code=400, detail="Sản phẩm đã bị xóa vĩnh viễn, không thể chỉnh sửa.")

    fields_set = payload.model_fields_set
    if "glb_url" in fields_set and payload.glb_url:
        _validate_safe_media_url(payload.glb_url, "URL mô hình 3D")
    if "glb_config" in fields_set and payload.glb_config and payload.glb_config.models_by_color:
        for col_url in payload.glb_config.models_by_color.values():
            _validate_safe_media_url(col_url, "URL mô hình 3D theo màu")
    next_url_raw = (payload.glb_url or "").strip() or None if "glb_url" in fields_set else product.glb_url
    next_cfg_raw = (
        payload.glb_config.model_dump() if payload.glb_config is not None else None
    ) if "glb_config" in fields_set else product.glb_config
    next_pose_raw = (
        payload.avatar_pose.model_dump() if payload.avatar_pose is not None else None
    ) if "avatar_pose" in fields_set else product.avatar_pose

    cat_gender = await _resolve_gender_by_category_id(db, product.category_id)
    norm_url, norm_cfg, norm_pose = _normalize_3d_fields(
        next_url_raw, next_cfg_raw, next_pose_raw, cat_gender
    )
    product.glb_url = norm_url
    product.glb_config = norm_cfg
    product.avatar_pose = norm_pose

    await db.commit()

    refreshed = (
        await db.execute(
            select(Product)
            .where(Product.id == product_id)
            .options(
                selectinload(Product.images),
                selectinload(Product.variants),
                selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
            )
        )
    ).scalars().first()
    assert refreshed is not None
    _attach_category_meta(refreshed)
    return refreshed


# ============================================================
# 7. XÓA MỀM SẢN PHẨM — ADMIN (Phụ lục A)
# ============================================================
@router.delete(
    "/{product_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="[Admin] Xóa mềm sản phẩm (giữ lịch sử đơn & review)",
)
async def delete_product(
    product_id: int,
    confirm: bool = Query(False, description="Xác nhận hủy đơn chưa giao / giữ đơn đang giao khi xóa SP"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.variants))
        .with_for_update()
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product or product.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    order_ids_stmt = (
        select(OrderItem.order_id)
        .where(OrderItem.product_id == product_id)
        .distinct()
    )
    affected_order_ids = list((await db.execute(order_ids_stmt)).scalars().all())

    orders: list[Order] = []
    if affected_order_ids:
        orders = list(
            (
                await db.execute(
                    select(Order)
                    .where(Order.id.in_(affected_order_ids))
                    .options(selectinload(Order.items), selectinload(Order.return_request))
                    .with_for_update()
                )
            ).scalars().all()
        )

    unshipped_orders = [o for o in orders if o.status in ("PENDING", "CONFIRMED")]
    shipping_orders = [o for o in orders if o.status == "SHIPPING"]

    if (unshipped_orders or shipping_orders) and not confirm:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={
                "requires_confirm": True,
                "detail": (
                    f"Sản phẩm đang liên quan tới {len(unshipped_orders)} đơn chưa giao "
                    f"(sẽ tự hủy, hoàn kho & hoàn tiền 100% nếu đã thanh toán) "
                    f"và {len(shipping_orders)} đơn đang giao (vẫn giao tiếp). "
                    "Bạn có chắc chắn muốn xóa?"
                ),
                "unshipped_orders": [o.order_code for o in unshipped_orders],
                "shipping_orders": [o.order_code for o in shipping_orders],
            },
        )

    now = datetime.now(timezone.utc)

    # Trường hợp A: Đơn chưa giao (PENDING / CONFIRMED) -> CANCELLED + hoàn kho + tự tạo refund 100% nếu PAID
    for uo in unshipped_orders:
        await restore_order_stock_once(db, uo)
        uo.status = "CANCELLED"
        uo.cancel_reason = "Sản phẩm không còn tồn tại"
        if uo.payment_status == "PAID" and uo.return_request is None:
            db.add(
                OrderReturn(
                    order_id=uo.id,
                    user_id=uo.user_id,
                    return_status="REFUNDED",
                    reason="Sản phẩm trong đơn đã ngừng kinh doanh / bị xóa",
                    refund_amount=float(uo.total_amount),
                    refund_note="Tự động hoàn tiền 100% do sản phẩm bị xóa",
                    approved_at=now,
                    refunded_at=now,
                    stock_restored=True,
                )
            )
        add_admin_notification(
            db,
            event_type="ORDER_CANCELLED",
            title=f"Đơn #{uo.order_code} tự hủy do xóa SP #{product.id}",
            message=f"Đã hoàn kho và tự động xử lý hoàn tiền cho đơn #{uo.order_code} ({uo.payment_status}).",
            link="/admin/orders",
        )

    # Soft delete vĩnh viễn qua deleted_at (KHÔNG đụng status)
    product.deleted_at = now

    variant_ids = [v.id for v in (product.variants or [])]
    if variant_ids:
        await db.execute(
            delete(ProductVariantEmbedding).where(ProductVariantEmbedding.variant_id.in_(variant_ids))
        )

    await db.commit()
    return None