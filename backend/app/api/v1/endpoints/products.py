from itertools import product
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, HTTPException, status
from sqlalchemy import select, text
from sqlalchemy.orm import selectinload
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db
from app.models.product import Product, ProductImage, ProductVariant, Category
from app.schemas.product import ProductResponse, ProductCreate
from app.services.cloudinary_service import upload_image_to_cloudinary

router = APIRouter(prefix="/products", tags=["Products"])

# 1. API Lấy danh sách sản phẩm
@router.get("/", response_model=List[ProductResponse], summary="Lấy danh sách sản phẩm cho khách")
async def get_products(
    db: AsyncSession = Depends(get_db),
    category_id: Optional[int] = Query(None, description="Lọc theo ID danh mục"),
    is_sale: Optional[bool] = Query(None, description="Chỉ lấy sản phẩm đang giảm giá"),
    skip: int = Query(0, description="Số lượng bỏ qua (để phân trang)"),
    limit: int = Query(20, description="Số lượng lấy ra (để phân trang)")
):
    stmt = select(Product).where(Product.status == "ACTIVE")
    stmt = stmt.options(selectinload(Product.images), selectinload(Product.variants), selectinload(Product.category))

    if category_id is not None:
        stmt = stmt.where(Product.category_id == category_id)
    if is_sale is not None:
        stmt = stmt.where(Product.is_sale == is_sale)

    stmt = stmt.order_by(Product.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(stmt)
    products = result.scalars().all()

    for p in products:
        if p.category:
            if p.category.parent_id:
                stmt_parent = select(Category).where(Category.id == p.category.parent_id)
                parent = (await db.execute(stmt_parent)).scalar_one_or_none()
                if parent:
                    p.category_name = f"{parent.name} - {p.category.name}"
            else:
                p.category_name = p.category.name
            
    return products

# 2. API Upload ảnh
@router.post("/upload-image", summary="[Admin] Upload ảnh sản phẩm lên Cloudinary")
async def upload_image(file: UploadFile = File(...)):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File phải là hình ảnh")
    
    contents = await file.read()
    image_url = await upload_image_to_cloudinary(contents)
    
    if not image_url:
        raise HTTPException(status_code=500, detail="Lỗi khi upload ảnh lên Cloudinary")
        
    return {"image_url": image_url}

# 3. API Tạo sản phẩm
@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED, summary="[Admin] Tạo sản phẩm mới")
async def create_product(
    product_in: ProductCreate,
    db: AsyncSession = Depends(get_db)
):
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
        sale_to=product_in.sale_to
    )
    db.add(new_product)
    await db.flush() # Lấy ID

    for index, url in enumerate(product_in.image_urls):
        db.add(ProductImage(
            product_id=new_product.id,
            image_url=url,
            is_primary=(index == 0),
            sort_order=index
        ))

    for variant in product_in.variants:
        db.add(ProductVariant(
            product_id=new_product.id,
            color=variant.color,
            size=variant.size,
            sku=variant.sku,
            price=variant.price,
            stock=variant.stock
        ))

    try:
        await db.commit()
    except IntegrityError as e:
        await db.rollback()
        if "product_variants_sku_key" in str(e.orig):
            raise HTTPException(status_code=400, detail="Mã SKU đã tồn tại. Vui lòng nhập SKU khác!")
        else:
            raise HTTPException(status_code=400, detail="Lỗi dữ liệu: Có thể trùng lặp thông tin.")
    
    stmt = select(Product).where(Product.id == new_product.id).options(
        selectinload(Product.images), selectinload(Product.variants)
    )
    result = await db.execute(stmt)
    return result.scalars().first()
# --- API SỬA SẢN PHẨM ---
@router.put("/{product_id}", response_model=ProductResponse, summary="[Admin] Cập nhật sản phẩm")
async def update_product(product_id: int, product_in: ProductCreate, db: AsyncSession = Depends(get_db)):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")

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

    # Xóa ảnh/biến thể cũ
    await db.execute(text("DELETE FROM product_images WHERE product_id = :id"), {"id": product_id})
    await db.execute(text("DELETE FROM product_variants WHERE product_id = :id"), {"id": product_id})

    # Thêm lại ảnh/biến thể mới
    for index, url in enumerate(product_in.image_urls):
        db.add(ProductImage(product_id=product.id, image_url=url, is_primary=(index == 0), sort_order=index))

    for variant in product_in.variants:
        db.add(ProductVariant(
            product_id=product.id, color=variant.color, size=variant.size, 
            sku=variant.sku, stock=variant.stock, price=variant.price
        ))

    try:
        await db.commit()
    except IntegrityError as e:
        await db.rollback() # Hoàn tác nếu lỗi
        if "product_variants_sku_key" in str(e.orig):
            raise HTTPException(status_code=400, detail="Mã SKU đã tồn tại. Vui lòng nhập SKU khác!")
        elif "products_slug_key" in str(e.orig):
            raise HTTPException(status_code=400, detail="Đường dẫn (Slug) đã tồn tại. Vui lòng đổi tên sản phẩm!")
        else:
            raise HTTPException(status_code=400, detail="Lỗi dữ liệu: Có thể trùng lặp thông tin.")
    
    # Trả về data đã update
    stmt = select(Product).where(Product.id == product_id).options(selectinload(Product.images), selectinload(Product.variants))
    return (await db.execute(stmt)).scalars().first()

# --- API XÓA SẢN PHẨM ---
@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, summary="[Admin] Xóa sản phẩm")
async def delete_product(product_id: int, db: AsyncSession = Depends(get_db)):
    stmt = select(Product).where(Product.id == product_id)
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm")
    
    await db.delete(product)
    await db.commit()
    return None

@router.get("/admin/all", response_model=List[ProductResponse], summary="[Admin] Lấy tất cả sản phẩm (kể cả đã ẩn)")
async def get_all_products_admin(db: AsyncSession = Depends(get_db)):
    stmt = select(Product).options(
        selectinload(Product.images), 
        selectinload(Product.variants), 
        selectinload(Product.category)
    )
    result = await db.execute(stmt)
    products = result.scalars().all()

    # Map lại category_name
    for p in products:
        if p.category:
            if p.category.parent_id:
                stmt_parent = select(Category).where(Category.id == p.category.parent_id)
                parent = (await db.execute(stmt_parent)).scalar_one_or_none()
                if parent:
                    p.category_name = f"{parent.name} - {p.category.name}"
            else:
                p.category_name = p.category.name
            
    return products