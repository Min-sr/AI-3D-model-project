# backend/app/api/v1/endpoints/carts.py
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.product import Cart, CartItem, Product, ProductVariant

router = APIRouter(prefix="/carts", tags=["Carts"])

class CartItemRequest(BaseModel):
    product_id: int
    quantity: int = 1
    size: str | None = None
    color: str | None = None

@router.get("/", summary="Lấy giỏ hàng hiện tại")
async def get_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Cart).where(Cart.user_id == current_user.id).options(
        selectinload(Cart.items).selectinload(CartItem.product).selectinload(Product.images)
    )
    cart = (await db.execute(stmt)).scalar_one_or_none()
    
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        await db.commit()
        return {"items": []}
        
    return {"items": cart.items}

@router.post("/items", status_code=status.HTTP_201_CREATED, summary="Thêm sản phẩm vào giỏ")
async def add_to_cart(
    data: CartItemRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    prod = (await db.execute(select(Product).where(Product.id == data.product_id))).scalar_one_or_none()
    if not prod:
        raise HTTPException(status_code=404, detail="Sản phẩm không tồn tại")

    # TÌM BIẾN THỂ CHÍNH XÁC (Phải khớp cả product_id, size và color)
    variant_stmt = select(ProductVariant).where(
        ProductVariant.product_id == data.product_id
    )
    if data.size:
        variant_stmt = variant_stmt.where(ProductVariant.size == data.size)
    if data.color:
        variant_stmt = variant_stmt.where(ProductVariant.color == data.color)
        
    variant = (await db.execute(variant_stmt)).scalar_one_or_none()
    
    if not variant:
        raise HTTPException(status_code=400, detail="Biến thể (màu/size) này không tồn tại hoặc đã ngừng kinh doanh.")
    
    if variant.stock <= 0:
        raise HTTPException(status_code=400, detail="Sản phẩm với size/màu này đã hết hàng.")
    
    stmt = select(Cart).where(Cart.user_id == current_user.id)
    cart = (await db.execute(stmt)).scalar_one_or_none()
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        await db.flush()
        
    # Kiểm tra xem trong giỏ đã có sản phẩm này (cùng product, size, color) chưa
    stmt_item = select(CartItem).where(
        CartItem.cart_id == cart.id,
        CartItem.product_id == data.product_id,
        CartItem.size == data.size,
        CartItem.color == data.color  # <-- Thêm điều kiện màu
    )
    existing_item = (await db.execute(stmt_item)).scalar_one_or_none()
    
    if existing_item:
        if existing_item.quantity + data.quantity > variant.stock:
            raise HTTPException(status_code=400, detail=f"Chỉ còn {variant.stock} sản phẩm trong kho.")
        existing_item.quantity += data.quantity
    else:
        new_item = CartItem(
            cart_id=cart.id,
            product_id=data.product_id,
            quantity=data.quantity,
            size=data.size,
            color=data.color
        )
        db.add(new_item)
        
    await db.commit()
    return {"message": "Đã thêm vào giỏ hàng"}

@router.put("/items/{item_id}", summary="Cập nhật số lượng")
async def update_cart_item(
    item_id: int,
    quantity: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(CartItem).join(Cart).where(
        CartItem.id == item_id,
        Cart.user_id == current_user.id
    )
    item = (await db.execute(stmt)).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Không tìm thấy món hàng này")
        
    # Tìm biến thể dựa trên CẢ size và color của item trong giỏ
    variant_stmt = select(ProductVariant).where(
        ProductVariant.product_id == item.product_id,
        ProductVariant.size == item.size
    )
    if item.color:
        variant_stmt = variant_stmt.where(ProductVariant.color == item.color)
        
    variant = (await db.execute(variant_stmt)).scalar_one_or_none()
    
    if variant and quantity > variant.stock:
        raise HTTPException(status_code=400, detail=f"Chỉ còn {variant.stock} sản phẩm trong kho.")
       
    item.quantity = quantity
    await db.commit()
    return {"message": "Cập nhật thành công"}

@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Xóa sản phẩm khỏi giỏ")
async def remove_cart_item(
    item_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(CartItem).join(Cart).where(
        CartItem.id == item_id,
        Cart.user_id == current_user.id
    )
    item = (await db.execute(stmt)).scalar_one_or_none()
    if item:
        await db.delete(item)
        await db.commit()
    return None

@router.get("/check-stock", summary="Kiểm tra và tự động đồng bộ tồn kho giỏ hàng")
async def check_stock(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Cart).where(Cart.user_id == current_user.id).options(
        selectinload(Cart.items).selectinload(CartItem.product)
    )
    cart = (await db.execute(stmt)).scalar_one_or_none()
    if not cart:
        return {"has_errors": False, "invalid_items": [], "updated": False}

    invalid_items = []
    updated = False

    for item in cart.items:
        # Tìm biến thể CHÍNH XÁC (cả size và color)
        variant_stmt = select(ProductVariant).where(
            ProductVariant.product_id == item.product_id,
            ProductVariant.size == item.size
        )
        if item.color:
            variant_stmt = variant_stmt.where(ProductVariant.color == item.color)
            
        variant = (await db.execute(variant_stmt)).scalar_one_or_none()
        
        if not variant or variant.stock <= 0:
            invalid_items.append({ 
                "item_id": item.id, 
                "reason": f"Sản phẩm '{item.product.name}' (Size {item.size}, màu {item.color}) đã hết hàng và đã bị xóa khỏi giỏ." 
            })
            await db.delete(item)
            updated = True
        elif item.quantity > variant.stock:
            invalid_items.append({ 
                "item_id": item.id, 
                "reason": f"Sản phẩm '{item.product.name}' (Size {item.size}, màu {item.color}) chỉ còn {variant.stock} sản phẩm. Đã tự động giảm số lượng." 
            })
            item.quantity = variant.stock
            updated = True
            
    if updated:
        await db.commit()
            
    return { 
        "has_errors": len(invalid_items) > 0, 
        "invalid_items": invalid_items,
        "updated": updated
    }