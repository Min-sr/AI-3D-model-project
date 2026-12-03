# backend/app/api/v1/endpoints/wishlists.py
from typing import List, Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload # BẮT BUỘC PHẢI CÓ DÒNG NÀY ĐỂ LOAD ẢNH
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_db, get_current_user
from app.models.user import User, Wishlist
from app.models.product import Product, Category
from app.schemas.product import ProductResponse

router = APIRouter(prefix="/wishlists", tags=["Wishlists"])

@router.get("/ids", response_model=List[int], summary="Lấy danh sách ID sản phẩm đã yêu thích")
async def get_wishlist_ids(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = (
        select(Wishlist.product_id)
        .join(Product, Product.id == Wishlist.product_id)
        .where(
            Wishlist.user_id == current_user.id,
            Product.status == "ACTIVE",
            Product.deleted_at.is_(None),
        )
    )
    result = await db.execute(stmt)
    return result.scalars().all()

@router.get("/", response_model=List[ProductResponse], summary="Lấy danh sách chi tiết sản phẩm yêu thích")
async def get_wishlist_products(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    # Load kèm images, variants và category để serialize ProductResponse đầy đủ (chỉ SP ACTIVE)
    stmt = (
        select(Product)
        .join(Wishlist)
        .where(
            Wishlist.user_id == current_user.id,
            Product.status == "ACTIVE",
            Product.deleted_at.is_(None),
        )
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent)
        )
    )
    result = await db.execute(stmt)
    products = result.scalars().all()
    
    # Format lại category_name cho giống bên API products
    for p in products:
        if p.category:
            p.category_name = f"{p.category.parent.name} - {p.category.name}" if p.category.parent else p.category.name
            
    return products

@router.post("/{product_id}", status_code=status.HTTP_201_CREATED, summary="Thêm sản phẩm vào yêu thích")
async def add_to_wishlist(
    product_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    prod = await db.execute(
        select(Product).where(
            Product.id == product_id,
            Product.status == "ACTIVE",
            Product.deleted_at.is_(None),
        )
    )
    if not prod.scalar_one_or_none():
        raise HTTPException(status_code=404, detail="Sản phẩm không tồn tại hoặc đã ngừng kinh doanh")

    existing = await db.execute(
        select(Wishlist).where(Wishlist.user_id == current_user.id, Wishlist.product_id == product_id)
    )
    if existing.scalar_one_or_none():
        return {"message": "Đã có trong danh sách yêu thích"}

    new_item = Wishlist(user_id=current_user.id, product_id=product_id)
    db.add(new_item)
    await db.commit()
    return {"message": "Đã thêm vào yêu thích"}

@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Xóa sản phẩm khỏi yêu thích")
async def remove_from_wishlist(
    product_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Wishlist).where(Wishlist.user_id == current_user.id, Wishlist.product_id == product_id)
    item = (await db.execute(stmt)).scalar_one_or_none()
    
    if item:
        await db.delete(item)
        await db.commit()
    return None