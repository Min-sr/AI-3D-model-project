from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_db
from app.models.order import Order
from app.models.product import Category, Product, ProductVariant
from app.models.site import CmsPage, SiteSetting
from app.models.user import User
from app.schemas.admin import (
    AdminReportsResponse,
    BestsellerProductItem,
    CategoryReportItem,
    DashboardStatsResponse,
    LowStockVariantItem,
    RecentOrderItem,
    RevenueSeriesPoint,
    StatusBreakdownItem,
)

router = APIRouter(prefix="/admin", tags=["Admin Analytics"])


def _vn_period_start(days: int) -> tuple[datetime, datetime]:
    vn_tz = timezone(timedelta(hours=7))
    now_vn = datetime.now(vn_tz)
    since = (
        now_vn.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days - 1)
    ).astimezone(timezone.utc)
    return now_vn, since


def _is_valid_revenue_order(order: Order) -> bool:
    return order.status != "CANCELLED" and order.payment_status not in ("UNPAID", "FAILED")


def _net_order_revenue(order: Order) -> float:
    """Tính doanh thu thực nhận của đơn: loại CANCELLED, UNPAID/FAILED và trừ tiền đã hoàn."""
    if not _is_valid_revenue_order(order):
        return 0.0
    total = float(order.total_amount)
    ret = order.return_request
    if ret and ret.return_status == "REFUNDED" and ret.refund_amount is not None:
        total -= float(ret.refund_amount)
    return max(0.0, total)


def _accumulate_product_sales(orders: list[Order], prod_map: dict[tuple[int | None, str], dict]) -> None:
    """Cộng dồn số lượng & doanh thu theo sản phẩm từ các đơn đã thanh toán thực tế."""
    for o in orders:
        net_rev = _net_order_revenue(o)
        if net_rev <= 0:
            continue
        gross = float(o.total_amount)
        ratio = min(1.0, net_rev / gross) if gross > 0 else 1.0
        for item in o.items:
            key = (item.product_id, item.product_name)
            entry = prod_map.setdefault(
                key,
                {
                    "product_id": item.product_id,
                    "product_name": item.product_name,
                    "product_image": item.product_image,
                    "units_sold": 0,
                    "revenue": 0.0,
                },
            )
            entry["units_sold"] += int(item.quantity)
            entry["revenue"] += round(float(item.subtotal) * ratio)


@router.get("/dashboard", response_model=DashboardStatsResponse, summary="[Admin] Số liệu tổng quan cửa hàng")
async def get_admin_dashboard(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(30, ge=1, le=365),
):
    vn_tz = timezone(timedelta(hours=7))
    now_vn, since = _vn_period_start(days)

    orders_in_period = (
        await db.execute(
            select(Order)
            .where(Order.created_at >= since)
            .options(selectinload(Order.items), selectinload(Order.return_request))
            .order_by(Order.created_at.desc())
        )
    ).scalars().all()

    valid_orders = [o for o in orders_in_period if _is_valid_revenue_order(o)]
    total_revenue = float(sum(_net_order_revenue(o) for o in valid_orders))
    total_orders = len(valid_orders)

    total_products = int(
        (await db.execute(select(func.count(Product.id)).where(Product.deleted_at.is_(None)))).scalar() or 0
    )
    active_products = int(
        (
            await db.execute(
                select(func.count(Product.id)).where(
                    Product.status == "ACTIVE", Product.deleted_at.is_(None)
                )
            )
        ).scalar()
        or 0
    )
    total_customers = int(
        (await db.execute(select(func.count(User.id)).where(User.role == "customer"))).scalar() or 0
    )
    published_pages = int(
        (await db.execute(select(func.count(CmsPage.id)).where(CmsPage.status == "PUBLISHED"))).scalar() or 0
    )
    appearance_setting = (
        await db.execute(select(SiteSetting).where(SiteSetting.key == "appearance_banner"))
    ).scalar_one_or_none()

    # 5 đơn mới nhất (trên toàn hệ thống)
    recent_raw = (
        await db.execute(select(Order).order_by(Order.created_at.desc()).limit(5))
    ).scalars().all()
    recent_orders = [
        RecentOrderItem(
            id=o.id,
            order_code=o.order_code,
            customer_name=o.receiver_name,
            status=o.status,
            total_amount=float(o.total_amount),
            created_at=o.created_at,
        )
        for o in recent_raw
    ]

    # Top sản phẩm bán chạy trong kỳ (đã thanh toán và chưa bị hoàn toàn bộ)
    bestseller_map: dict[tuple[int | None, str], dict] = {}
    _accumulate_product_sales(list(orders_in_period), bestseller_map)

    bestsellers = [
        BestsellerProductItem(**v)
        for v in sorted(bestseller_map.values(), key=lambda x: x["units_sold"], reverse=True)[:5]
    ]

    # Khởi tạo đầy đủ các mốc thời gian (kể cả mốc 0 đơn) theo tham số days
    buckets: dict[str, dict] = {}
    if days == 1:
        for h in range(now_vn.hour + 1):
            label = f"{h:02d}:00"
            buckets[label] = {"label": label, "revenue": 0.0, "orders_count": 0}
    else:
        start_date = now_vn.date() - timedelta(days=days - 1)
        for offset in range(days):
            d = start_date + timedelta(days=offset)
            label = d.strftime("%d/%m")
            buckets[label] = {"label": label, "revenue": 0.0, "orders_count": 0}

    for o in valid_orders:
        dt_vn = o.created_at.astimezone(vn_tz)
        bucket_label = dt_vn.strftime("%H:00") if days == 1 else dt_vn.strftime("%d/%m")
        if bucket_label not in buckets:
            continue
        buckets[bucket_label]["orders_count"] += 1
        buckets[bucket_label]["revenue"] += _net_order_revenue(o)

    revenue_series = [RevenueSeriesPoint(**v) for v in buckets.values()]

    return DashboardStatsResponse(
        days=days,
        total_revenue=total_revenue,
        total_orders=total_orders,
        total_products=total_products,
        active_products=active_products,
        total_customers=total_customers,
        published_pages=published_pages,
        has_appearance_config=appearance_setting is not None,
        recent_orders=recent_orders,
        bestsellers=bestsellers,
        revenue_series=revenue_series,
    )


@router.get("/reports", response_model=AdminReportsResponse, summary="[Admin] Báo cáo & thống kê chi tiết")
async def get_admin_reports(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    days: int = Query(30, ge=1, le=365),
):
    _, since = _vn_period_start(days)

    orders = (
        await db.execute(
            select(Order)
            .where(Order.created_at >= since)
            .options(selectinload(Order.items), selectinload(Order.return_request))
        )
    ).scalars().all()

    status_map: dict[str, dict] = {
        s: {"status": s, "orders_count": 0, "total_amount": 0.0}
        for s in ["PENDING", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"]
    }
    prod_map: dict[tuple[int | None, str], dict] = {}

    for o in orders:
        st_entry = status_map.setdefault(o.status, {"status": o.status, "orders_count": 0, "total_amount": 0.0})
        st_entry["orders_count"] += 1
        # Doanh thu thực nhận (đơn hủy/chưa thanh toán luôn tính 0đ doanh thu; tách riêng số lượng đơn CANCELLED)
        st_entry["total_amount"] += 0.0 if o.status == "CANCELLED" else _net_order_revenue(o)

    _accumulate_product_sales(list(orders), prod_map)

    revenue_by_status = [StatusBreakdownItem(**v) for v in status_map.values()]
    top_products = [
        BestsellerProductItem(**v)
        for v in sorted(prod_map.values(), key=lambda x: x["units_sold"], reverse=True)[:10]
    ]

    # Biến thể tồn kho thấp (<= 5)
    low_stock_raw = (
        await db.execute(
            select(ProductVariant)
            .join(Product)
            .where(ProductVariant.stock <= 5, Product.status == "ACTIVE", Product.deleted_at.is_(None))
            .options(selectinload(ProductVariant.product))
            .order_by(ProductVariant.stock.asc())
            .limit(15)
        )
    ).scalars().all()
    low_stock_variants = [
        LowStockVariantItem(
            variant_id=v.id,
            product_id=v.product_id,
            product_name=v.product.name if v.product else f"#{v.product_id}",
            color=v.color,
            size=v.size,
            sku=v.sku,
            stock=v.stock,
        )
        for v in low_stock_raw
    ]

    # Thống kê theo danh mục
    categories = (
        await db.execute(
            select(Category).options(
                selectinload(Category.parent),
                selectinload(Category.products).selectinload(Product.variants),
            )
        )
    ).scalars().all()
    category_breakdown = []
    for cat in categories:
        cat_name = f"{cat.parent.name} - {cat.name}" if cat.parent else cat.name
        active_prods = [p for p in cat.products if p.deleted_at is None]
        cat_stock = sum(
            v.stock for p in active_prods for v in p.variants
        )
        category_breakdown.append(
            CategoryReportItem(
                category_id=cat.id,
                category_name=cat_name,
                products_count=len(active_prods),
                total_stock=cat_stock,
            )
        )

    return AdminReportsResponse(
        days=days,
        revenue_by_status=revenue_by_status,
        top_products=top_products,
        low_stock_variants=low_stock_variants,
        category_breakdown=category_breakdown,
    )
