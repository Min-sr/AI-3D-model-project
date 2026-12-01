# backend/app/api/v1/endpoints/products.py
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, HTTPException, status
from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import selectinload
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_active_admin
from app.models.product import Product, ProductImage, ProductVariant, Category
from app.models.user import User
from app.schemas.product import ProductResponse, ProductCreate
from app.services.cloudinary_service import upload_image_to_cloudinary

router = APIRouter(prefix="/products", tags=["Products"])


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
    keyword: Optional[str] = Query(None, description="Tìm kiếm theo tên, mô tả hoặc chất liệu"),
    skip: int = Query(0, ge=0, description="Số lượng bỏ qua (để phân trang)"),
    limit: int = Query(100, ge=1, le=200, description="Số lượng lấy ra (để phân trang)"),
):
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
    if keyword and keyword.strip():
        kw = f"%{keyword.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(Product.name).like(kw),
                func.lower(func.coalesce(Product.description, "")).like(kw),
                func.lower(func.coalesce(Product.material, "")).like(kw),
            )
        )

    stmt = stmt.order_by(Product.created_at.desc()).offset(skip).limit(limit)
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
# 4. UPLOAD ẢNH — ADMIN
# ============================================================
@router.post("/upload-image", summary="[Admin] Upload ảnh sản phẩm lên Cloudinary")
async def upload_image(
    file: UploadFile = File(...),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    if not (file.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="File phải là hình ảnh")

    contents = await file.read()
    image_url = await upload_image_to_cloudinary(contents)

    if not image_url:
        raise HTTPException(status_code=500, detail="Lỗi khi upload ảnh lên Cloudinary")

    return {"image_url": image_url}


# ============================================================
# 5. TẠO SẢN PHẨM — ADMIN
# ============================================================
@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED,
             summary="[Admin] Tạo sản phẩm mới")
async def create_product(
    product_in: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    # 1. KIỂM TRA BIẾN THỂ (Chặn sản phẩm không có biến thể)
    if not product_in.variants or len(product_in.variants) == 0:
        raise HTTPException(
            status_code=400, 
            detail="Sản phẩm bắt buộc phải có ít nhất 1 biến thể (Màu, Size, Tồn kho)."
        )
    
    # 2. KIỂM TRA DỮ LIỆU BIẾN THỂ KHÔNG ĐƯỢC ĐỂ TRỐNG
    for variant in product_in.variants:
        if not variant.color or not variant.size or not variant.sku:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng điền đầy đủ thông tin cho tất cả các biến thể (Màu, Size, Mã SKU)."
            )

    # Kiểm tra danh mục tồn tại nếu có category_id
    if product_in.category_id is not None:
        cat_exists = (
            await db.execute(select(Category.id).where(Category.id == product_in.category_id))
        ).scalar_one_or_none()
        if not cat_exists:
            raise HTTPException(status_code=400, detail="Danh mục được chọn không tồn tại.")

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
                price=variant.price,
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
    return product

# ============================================================
# 6. SỬA SẢN PHẨM — ADMIN (KHÔNG đổi slug)
# ============================================================
@router.put("/{product_id}", response_model=ProductResponse, summary="[Admin] Cập nhật sản phẩm")
async def update_product(
    product_id: int,
    product_in: ProductCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

    # 1. KIỂM TRA BIẾN THỂ (Chặn sản phẩm không có biến thể)
    if not product_in.variants or len(product_in.variants) == 0:
        raise HTTPException(
            status_code=400, 
            detail="Sản phẩm bắt buộc phải có ít nhất 1 biến thể (Màu, Size, Tồn kho)."
        )
    
    # 2. KIỂM TRA DỮ LIỆU BIẾN THỂ KHÔNG ĐƯỢC ĐỂ TRỐNG
    for variant in product_in.variants:
        if not variant.color or not variant.size or not variant.sku:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng điền đầy đủ thông tin cho tất cả các biến thể (Màu, Size, Mã SKU)."
            )

    if product_in.category_id is not None:
        cat_exists = (
            await db.execute(select(Category.id).where(Category.id == product_in.category_id))
        ).scalar_one_or_none()
        if not cat_exists:
            raise HTTPException(status_code=400, detail="Danh mục được chọn không tồn tại.")

    # 3. Cập nhật thông tin sản phẩm
    product.name = product_in.name
    product.price = product_in.price
    product.category_id = product_in.category_id
    product.material = product_in.material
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

    # Cập nhật biến thể tại chỗ theo SKU để giữ nguyên variant_id (tránh mất tags/embeddings)
    existing_variants = (
        await db.execute(select(ProductVariant).where(ProductVariant.product_id == product_id))
    ).scalars().all()
    existing_by_sku = {v.sku: v for v in existing_variants}
    incoming_skus: set[str] = set()

    for variant in product_in.variants:
        if variant.sku in incoming_skus:
            raise HTTPException(
                status_code=400,
                detail=f"Mã SKU '{variant.sku}' bị trùng trong danh sách biến thể.",
            )
        incoming_skus.add(variant.sku)
        existing_var = existing_by_sku.get(variant.sku)
        if existing_var:
            existing_var.color = variant.color
            existing_var.size = variant.size
            existing_var.stock = variant.stock
            existing_var.price = variant.price
        else:
            db.add(ProductVariant(
                product_id=product.id, color=variant.color, size=variant.size,
                sku=variant.sku, stock=variant.stock, price=variant.price,
            ))

    for existing_var in existing_variants:
        if existing_var.sku not in incoming_skus:
            await db.delete(existing_var)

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