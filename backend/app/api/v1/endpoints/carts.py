# backend/app/api/v1/endpoints/carts.py
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_user
from app.models.user import User
from app.models.product import Cart, CartItem, Category, Product, ProductVariant
from app.schemas.product import CartResponse

router = APIRouter(prefix="/carts", tags=["Carts"])


class CartItemRequest(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1, description="Số lượng sản phẩm (tối thiểu 1)")
    size: str | None = None
    color: str | None = None


def _build_category_name(category: Category | None) -> str | None:
    if not category:
        return None
    if category.parent:
        return f"{category.parent.name} - {category.name}"
    return category.name


async def _find_matching_variant(
    db: AsyncSession,
    product_id: int,
    size: str | None,
    color: str | None,
    require_exact: bool = False,
) -> ProductVariant | None:
    stmt = select(ProductVariant).where(ProductVariant.product_id == product_id)
    if size is not None:
        stmt = stmt.where(ProductVariant.size == size)
    if color is not None:
        stmt = stmt.where(ProductVariant.color == color)

    variants = (await db.execute(stmt)).scalars().all()
    if not variants:
        return None
    if len(variants) > 1:
        if require_exact:
            raise HTTPException(
                status_code=400,
                detail="Vui lòng chọn đầy đủ màu sắc và kích thước.",
            )
        return None
    return variants[0]


@router.get("/", response_model=CartResponse, summary="Lấy giỏ hàng hiện tại")
async def get_cart(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = (
        select(Cart)
        .where(Cart.user_id == current_user.id)
        .options(
            selectinload(Cart.items)
            .selectinload(CartItem.product)
            .selectinload(Product.images),
            selectinload(Cart.items)
            .selectinload(CartItem.product)
            .selectinload(Product.category)
            .selectinload(Category.parent),
        )
    )
    cart = (await db.execute(stmt)).scalar_one_or_none()

    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        await db.commit()
        return {"items": []}

    for item in cart.items:
        if item.product:
            item.product.category_name = _build_category_name(item.product.category)

    return {"items": cart.items}


@router.post("/items", status_code=status.HTTP_201_CREATED, summary="Thêm sản phẩm vào giỏ")
async def add_to_cart(
    data: CartItemRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    if data.quantity <= 0:
        raise HTTPException(status_code=400, detail="Số lượng sản phẩm phải lớn hơn 0.")

    prod = (
        await db.execute(select(Product).where(Product.id == data.product_id))
    ).scalar_one_or_none()
    if not prod or prod.deleted_at is not None:
        raise HTTPException(status_code=404, detail="Sản phẩm không tồn tại")
    if prod.status != "ACTIVE":
        raise HTTPException(status_code=400, detail="Sản phẩm này hiện đã ngừng kinh doanh.")

    size_val = data.size.strip() if data.size else None
    color_val = data.color.strip() if data.color else None

    variant = await _find_matching_variant(
        db,
        product_id=data.product_id,
        size=size_val,
        color=color_val,
        require_exact=True,
    )

    if not variant or variant.status != "ACTIVE":
        raise HTTPException(status_code=400, detail="Biến thể (màu/size) này không tồn tại hoặc đã ngừng kinh doanh.")

    if variant.stock <= 0:
        raise HTTPException(status_code=400, detail="Sản phẩm với size/màu này đã hết hàng.")

    stmt = select(Cart).where(Cart.user_id == current_user.id)
    cart = (await db.execute(stmt)).scalar_one_or_none()
    if not cart:
        cart = Cart(user_id=current_user.id)
        db.add(cart)
        await db.flush()

    stmt_item = select(CartItem).where(
        CartItem.cart_id == cart.id,
        CartItem.product_id == data.product_id,
        CartItem.size == variant.size,
        CartItem.color == variant.color,
    )
    existing_item = (await db.execute(stmt_item)).scalar_one_or_none()

    if existing_item:
        if existing_item.quantity + data.quantity > variant.stock:
            raise HTTPException(status_code=400, detail=f"Chỉ còn {variant.stock} sản phẩm trong kho.")
        existing_item.quantity += data.quantity
    else:
        if data.quantity > variant.stock:
            raise HTTPException(status_code=400, detail=f"Chỉ còn {variant.stock} sản phẩm trong kho.")
        new_item = CartItem(
            cart_id=cart.id,
            product_id=data.product_id,
            quantity=data.quantity,
            size=variant.size,
            color=variant.color,
        )
        db.add(new_item)

    await db.commit()
    return {"message": "Đã thêm vào giỏ hàng"}


@router.put("/items/{item_id}", summary="Cập nhật số lượng")
async def update_cart_item(
    item_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
    quantity: int = Query(..., ge=1, description="Số lượng mới (tối thiểu 1)"),
):
    stmt = (
        select(CartItem)
        .join(Cart)
        .where(CartItem.id == item_id, Cart.user_id == current_user.id)
        .options(selectinload(CartItem.product))
    )
    item = (await db.execute(stmt)).scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="Không tìm thấy món hàng này")

    if not item.product or item.product.status != "ACTIVE" or item.product.deleted_at is not None:
        raise HTTPException(status_code=400, detail="Sản phẩm này hiện đã ngừng kinh doanh.")

    variant = await _find_matching_variant(
        db,
        product_id=item.product_id,
        size=item.size,
        color=item.color,
        require_exact=False,
    )

    if not variant or variant.status != "ACTIVE" or variant.stock <= 0:
        raise HTTPException(status_code=400, detail="Biến thể sản phẩm này đã hết hàng hoặc ngừng kinh doanh.")

    if quantity > variant.stock:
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

    for item in list(cart.items):
        if not item.product or item.product.status != "ACTIVE" or item.product.deleted_at is not None:
            prod_name = item.product.name if item.product else f"#{item.product_id}"
            invalid_items.append({
                "item_id": item.id,
                "reason": f"Sản phẩm '{prod_name}' hiện đã ngừng kinh doanh và đã bị xóa khỏi giỏ.",
            })
            await db.delete(item)
            updated = True
            continue

        variant = await _find_matching_variant(
            db,
            product_id=item.product_id,
            size=item.size,
            color=item.color,
            require_exact=False,
        )

        if not variant or variant.status != "ACTIVE" or variant.stock <= 0:
            invalid_items.append({
                "item_id": item.id,
                "reason": f"Sản phẩm '{item.product.name}' (Size {item.size}, màu {item.color}) đã hết hàng và đã bị xóa khỏi giỏ.",
            })
            await db.delete(item)
            updated = True
        elif item.quantity > variant.stock:
            invalid_items.append({
                "item_id": item.id,
                "reason": f"Sản phẩm '{item.product.name}' (Size {item.size}, màu {item.color}) chỉ còn {variant.stock} sản phẩm. Đã tự động giảm số lượng.",
            })
            item.quantity = variant.stock
            updated = True

    if updated:
        await db.commit()

    return {
        "has_errors": len(invalid_items) > 0,
        "invalid_items": invalid_items,
        "updated": updated,
    }