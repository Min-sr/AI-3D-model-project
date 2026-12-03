from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user, get_db
from app.models.order import Order, OrderItem, Review
from app.models.product import Product
from app.models.user import User
from app.schemas.order import (
    ProductReviewsSummaryResponse,
    ReviewableProductItem,
    ReviewCreate,
    ReviewResponse,
)
from app.services.media_helpers import get_primary_image_url

router = APIRouter(prefix="/reviews", tags=["Reviews"])


def _to_review_response(review: Review) -> ReviewResponse:
    return ReviewResponse(
        id=review.id,
        user_id=review.user_id,
        user_fullname=review.user.fullname if review.user else "Khách hàng",
        product_id=review.product_id,
        product_name=review.product.name if review.product else None,
        product_image=get_primary_image_url(review.product.images) if review.product else None,
        order_id=review.order_id,
        rating=review.rating,
        comment=review.comment,
        created_at=review.created_at,
    )


@router.get("/product/{product_id}", response_model=ProductReviewsSummaryResponse, summary="Lấy danh sách đánh giá của sản phẩm")
async def get_product_reviews(
    product_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Review)
        .where(Review.product_id == product_id)
        .options(
            selectinload(Review.user),
            selectinload(Review.product).selectinload(Product.images),
        )
        .order_by(Review.created_at.desc())
    )
    reviews = (await db.execute(stmt)).scalars().all()
    total = len(reviews)
    avg = round(sum(r.rating for r in reviews) / total, 1) if total > 0 else 0.0

    return ProductReviewsSummaryResponse(
        average_rating=avg,
        total_reviews=total,
        reviews=[_to_review_response(r) for r in reviews],
    )


@router.get("/me", response_model=List[ReviewableProductItem], summary="Danh sách sản phẩm đã mua có thể đánh giá / đã đánh giá")
async def get_my_reviewable_items(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    orders_stmt = (
        select(Order)
        .where(Order.user_id == current_user.id, Order.status == "COMPLETED")
        .options(selectinload(Order.items).selectinload(OrderItem.product))
        .order_by(Order.created_at.desc())
    )
    completed_orders = (await db.execute(orders_stmt)).scalars().all()

    reviews_stmt = (
        select(Review)
        .where(Review.user_id == current_user.id)
        .options(
            selectinload(Review.user),
            selectinload(Review.product).selectinload(Product.images),
        )
    )
    my_reviews = (await db.execute(reviews_stmt)).scalars().all()
    review_map = {(r.order_id, r.product_id): _to_review_response(r) for r in my_reviews}

    result: list[ReviewableProductItem] = []
    seen_order_products: set[tuple[int, int]] = set()

    for order in completed_orders:
        for item in order.items:
            key_pid = item.product_id if item.product_id is not None else -item.id
            key = (order.id, key_pid)
            if key in seen_order_products:
                continue
            seen_order_products.add(key)

            prod = item.product
            if prod is None or prod.deleted_at is not None:
                prod_status = "DELETED"
            elif prod.status == "HIDDEN":
                prod_status = "HIDDEN"
            else:
                prod_status = "ACTIVE"

            existing_rev = (
                review_map.get((order.id, item.product_id))
                if item.product_id is not None
                else None
            )
            result.append(
                ReviewableProductItem(
                    order_id=order.id,
                    order_code=order.order_code,
                    product_id=item.product_id,
                    product_name=item.product_name,
                    product_image=item.product_image,
                    size=item.size,
                    color=item.color,
                    purchased_at=order.created_at,
                    already_reviewed=existing_rev is not None,
                    product_status=prod_status,  # type: ignore[arg-type]
                    review=existing_rev,
                )
            )

    return result


@router.post("/", response_model=ReviewResponse, status_code=status.HTTP_201_CREATED, summary="Đánh giá sản phẩm đã mua")
async def create_product_review(
    payload: ReviewCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    order = (
        await db.execute(
            select(Order)
            .where(Order.id == payload.order_id, Order.user_id == current_user.id)
            .options(selectinload(Order.items))
        )
    ).scalar_one_or_none()

    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")
    if order.status != "COMPLETED":
        raise HTTPException(status_code=400, detail="Chỉ được đánh giá sản phẩm sau khi đơn hàng đã hoàn thành.")

    has_product = any(item.product_id == payload.product_id for item in order.items)
    if not has_product:
        raise HTTPException(status_code=400, detail="Sản phẩm này không có trong đơn hàng đã chọn.")

    existing = (
        await db.execute(
            select(Review).where(
                Review.user_id == current_user.id,
                Review.product_id == payload.product_id,
                Review.order_id == payload.order_id,
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="Bạn đã đánh giá sản phẩm này cho đơn hàng này rồi.")

    new_review = Review(
        user_id=current_user.id,
        product_id=payload.product_id,
        order_id=payload.order_id,
        rating=payload.rating,
        comment=(payload.comment or "").strip() or None,
    )
    db.add(new_review)
    await db.commit()

    saved = (
        await db.execute(
            select(Review)
            .where(Review.id == new_review.id)
            .options(
                selectinload(Review.user),
                selectinload(Review.product).selectinload(Product.images),
            )
        )
    ).scalar_one()
    return _to_review_response(saved)
