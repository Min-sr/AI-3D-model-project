from __future__ import annotations

from datetime import datetime, timedelta, timezone
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import AsyncSessionLocal
from app.models.order import Order
from app.services.notifications import add_admin_notification
from app.services.returns import restore_order_stock_once

logger = logging.getLogger(__name__)


async def expire_abandoned_vnpay_orders(
    db: AsyncSession,
    *,
    ttl_minutes: int | None = None,
) -> int:
    """Tự động hủy & hoàn kho các đơn VNPAY PENDING + UNPAID quá hạn thanh toán."""
    effective_ttl = max(1, int(ttl_minutes if ttl_minutes is not None else settings.VNPAY_EXPIRE_MINUTES))
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=effective_ttl)
    stmt = (
        select(Order)
        .where(
            Order.payment_method == "VNPAY",
            Order.payment_status == "UNPAID",
            Order.status == "PENDING",
            Order.created_at < cutoff,
        )
        .options(selectinload(Order.items))
        .with_for_update(skip_locked=True)
    )
    expired_orders = list((await db.execute(stmt)).scalars().all())
    if not expired_orders:
        return 0

    for order in expired_orders:
        await restore_order_stock_once(db, order)
        order.status = "CANCELLED"
        order.payment_status = "FAILED"
        order.cancel_reason = f"Quá thời hạn thanh toán VNPAY ({effective_ttl} phút)"
        add_admin_notification(
            db,
            event_type="ORDER_CANCELLED",
            title=f"Đơn VNPAY #{order.order_code} tự hủy do quá hạn",
            message=f"Đơn hàng VNPAY #{order.order_code} chưa thanh toán sau {effective_ttl} phút đã tự hủy và hoàn tồn kho.",
            link="/admin/orders",
        )

    await db.commit()
    return len(expired_orders)


async def run_vnpay_ttl_job() -> None:
    """Job định kỳ gọi bởi APScheduler để dọn đơn VNPAY bỏ dở."""
    try:
        async with AsyncSessionLocal() as db:
            cancelled = await expire_abandoned_vnpay_orders(db)
            if cancelled:
                logger.info("Đã tự động hủy %s đơn VNPAY quá hạn thanh toán.", cancelled)
    except Exception as exc:
        logger.warning("Lỗi job hủy đơn VNPAY quá hạn: %s", exc)
