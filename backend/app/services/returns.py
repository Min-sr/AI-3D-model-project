from __future__ import annotations

from datetime import datetime, time, timedelta, timezone
import re
from typing import Iterable

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.order import Order, OrderReturn, ProductDestroyedLog
from app.models.product import Product, ProductVariant
from app.schemas.order import OrderReturnCreate, OrderReturnResponse, OrderReturnScheduleUpdate
from app.services.notifications import add_admin_notification

RETURN_WINDOW_HOURS = 168
VN_TZ = timezone(timedelta(hours=7))


async def find_variant_for_update(
    db: AsyncSession,
    product_id: int,
    size: str | None,
    color: str | None,
) -> ProductVariant | None:
    stmt = (
        select(ProductVariant)
        .where(ProductVariant.product_id == product_id)
        .with_for_update()
    )
    if size is not None:
        stmt = stmt.where(ProductVariant.size == size)
    if color is not None:
        stmt = stmt.where(ProductVariant.color == color)

    variants = (await db.execute(stmt)).scalars().all()
    if len(variants) != 1:
        return None
    return variants[0]


async def restore_order_stock_once(db: AsyncSession, order: Order) -> bool:
    """Hoàn tồn kho cho toàn bộ item trong đơn đúng 1 lần duy nhất (chống cộng trùng)."""
    if order.stock_restored:
        return False

    for item in order.items:
        if item.product_id is not None:
            variant = await find_variant_for_update(db, item.product_id, item.size, item.color)
            if variant:
                variant.stock += item.quantity

    order.stock_restored = True
    return True


def serialize_order_return(ret: OrderReturn) -> OrderReturnResponse:
    order = getattr(ret, "order", None)
    return OrderReturnResponse(
        id=ret.id,
        order_id=ret.order_id,
        user_id=ret.user_id,
        return_status=ret.return_status,  # type: ignore[arg-type]
        reason=ret.reason,
        reject_reason=ret.reject_reason,
        bank_name=ret.bank_name,
        bank_account_number=ret.bank_account_number,
        bank_account_holder=ret.bank_account_holder,
        pickup_address=ret.pickup_address,
        pickup_date=ret.pickup_date,
        pickup_time_slot=ret.pickup_time_slot,
        pickup_scheduled_at=ret.pickup_scheduled_at,
        approved_at=ret.approved_at,
        pickup_deadline_at=ret.pickup_deadline_at,
        picked_up_at=ret.picked_up_at,
        received_at=ret.received_at,
        refunded_at=ret.refunded_at,
        refund_amount=float(ret.refund_amount) if ret.refund_amount is not None else None,
        refund_note=ret.refund_note,
        stock_restored=bool(ret.stock_restored),
        created_at=ret.created_at,
        updated_at=ret.updated_at,
        order_code=order.order_code if order else None,
        order_total_amount=float(order.total_amount) if order else None,
        receiver_name=order.receiver_name if order else None,
        phone=order.phone if order else None,
    )


async def lazy_expire_returns(
    db: AsyncSession,
    returns: Iterable[OrderReturn],
    *,
    auto_commit: bool = True,
) -> bool:
    """Tự động chuyển các yêu cầu quá hạn 168 giờ (chưa hẹn hoặc chưa giao shipper) sang EXPIRED."""
    now = datetime.now(timezone.utc)
    changed = False
    for ret in returns:
        if (
            ret.return_status in ("APPROVED", "PICKUP_SCHEDULED")
            and ret.pickup_deadline_at is not None
            and now > ret.pickup_deadline_at
        ):
            ret.return_status = "EXPIRED"
            changed = True

    if changed and auto_commit:
        await db.commit()
    return changed


def _parse_slot_times(slot_text: str) -> tuple[time, time]:
    """Trích (giờ bắt đầu, giờ kết thúc) từ chuỗi khung giờ để kiểm tra hạn 168h."""
    matches = re.findall(r"(\d{1,2})\s*[:hH]\s*(\d{2})", slot_text or "")
    if not matches:
        return time(9, 0), time(17, 30)
    h1 = min(23, max(0, int(matches[0][0])))
    m1 = min(59, max(0, int(matches[0][1])))
    start_t = time(h1, m1)
    if len(matches) >= 2:
        h2 = min(23, max(0, int(matches[1][0])))
        m2 = min(59, max(0, int(matches[1][1])))
        end_t = time(h2, m2)
    else:
        end_t = time(min(23, h1 + 4), m1)
    return start_t, end_t


async def create_return_request(
    db: AsyncSession,
    order: Order,
    user_id: int,
    payload: OrderReturnCreate,
) -> OrderReturn:
    if order.user_id != user_id:
        raise HTTPException(status_code=403, detail="Bạn không có quyền thao tác đơn hàng này.")
    if order.status != "COMPLETED":
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể yêu cầu hoàn hàng đối với đơn hàng đã Hoàn thành.",
        )
    if order.return_request is not None:
        raise HTTPException(
            status_code=400,
            detail="Đơn hàng này đã có yêu cầu hoàn hàng trước đó.",
        )

    clean_reason = payload.reason.strip()
    if len(clean_reason) < 5:
        raise HTTPException(status_code=400, detail="Vui lòng nhập lý do hoàn hàng rõ ràng (tối thiểu 5 ký tự).")

    ret = OrderReturn(
        order_id=order.id,
        user_id=user_id,
        return_status="REQUESTED",
        reason=clean_reason,
        bank_name=payload.bank_name.strip() if payload.bank_name else None,
        bank_account_number=payload.bank_account_number.strip() if payload.bank_account_number else None,
        bank_account_holder=payload.bank_account_holder.strip() if payload.bank_account_holder else None,
    )
    db.add(ret)
    add_admin_notification(
        db,
        event_type="RETURN_REQUEST",
        title=f"Yêu cầu hoàn hàng #{order.order_code}",
        message=f"Khách hàng yêu cầu hoàn hàng: {clean_reason[:120]}",
        link="/admin/orders",
    )
    await db.commit()
    await db.refresh(ret)
    ret.order = order
    return ret


async def approve_return(db: AsyncSession, order_return: OrderReturn) -> OrderReturn:
    if order_return.return_status != "REQUESTED":
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể duyệt yêu cầu đang ở trạng thái Chờ duyệt (REQUESTED).",
        )
    now = datetime.now(timezone.utc)
    order_return.return_status = "APPROVED"
    order_return.approved_at = now
    order_return.pickup_deadline_at = now + timedelta(hours=RETURN_WINDOW_HOURS)
    order_return.reject_reason = None
    await db.commit()
    await db.refresh(order_return)
    return order_return


async def reject_return(
    db: AsyncSession,
    order_return: OrderReturn,
    reject_reason: str,
) -> OrderReturn:
    if order_return.return_status != "REQUESTED":
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể từ chối yêu cầu đang ở trạng thái Chờ duyệt (REQUESTED).",
        )
    clean_reason = reject_reason.strip()
    if len(clean_reason) < 3:
        raise HTTPException(status_code=400, detail="Vui lòng nhập lý do từ chối hoàn hàng.")

    order_return.return_status = "REJECTED"
    order_return.reject_reason = clean_reason
    await db.commit()
    await db.refresh(order_return)
    return order_return


async def schedule_pickup(
    db: AsyncSession,
    order_return: OrderReturn,
    user_id: int,
    payload: OrderReturnScheduleUpdate,
) -> OrderReturn:
    if order_return.user_id != user_id:
        raise HTTPException(status_code=403, detail="Bạn không có quyền cập nhật yêu cầu này.")

    await lazy_expire_returns(db, [order_return])

    if order_return.return_status not in ("APPROVED", "PICKUP_SCHEDULED"):
        if order_return.return_status == "EXPIRED":
            raise HTTPException(
                status_code=400,
                detail="Đã quá thời hạn 168 giờ kể từ khi duyệt. Yêu cầu trả hàng đã hết hạn thất bại.",
            )
        raise HTTPException(
            status_code=400,
            detail="Chỉ có thể cập nhật lịch lấy hàng sau khi Admin đã duyệt và trước khi shipper lấy hàng.",
        )

    now = datetime.now(timezone.utc)
    approved_at = order_return.approved_at
    deadline = order_return.pickup_deadline_at
    if approved_at is None or deadline is None:
        raise HTTPException(status_code=400, detail="Thiếu mốc thời gian duyệt hoàn hàng.")

    if now > deadline:
        order_return.return_status = "EXPIRED"
        await db.commit()
        raise HTTPException(
            status_code=400,
            detail="Đã quá 168 giờ kể từ lúc Admin duyệt. Yêu cầu trả hàng đã hết hạn.",
        )

    now_local = now.astimezone(VN_TZ)
    approved_local = approved_at.astimezone(VN_TZ)
    deadline_local = deadline.astimezone(VN_TZ)
    slot_start, slot_end = _parse_slot_times(payload.pickup_time_slot)
    scheduled_local = datetime.combine(payload.pickup_date, slot_start, tzinfo=VN_TZ)
    scheduled_slot_end = datetime.combine(payload.pickup_date, slot_end, tzinfo=VN_TZ)

    # Không cho phép chọn ngày hoặc khung giờ đã trôi qua so với hiện tại
    if payload.pickup_date < now_local.date() or scheduled_slot_end <= now_local:
        raise HTTPException(
            status_code=400,
            detail="Không thể hẹn shipper vào ngày hoặc khung giờ đã qua.",
        )

    # Kiểm tra ngày/giờ lấy hàng nằm trong đúng cửa sổ 168 giờ kể từ khi duyệt
    if payload.pickup_date < approved_local.date() or scheduled_slot_end < approved_local:
        raise HTTPException(
            status_code=400,
            detail="Ngày và khung giờ lấy hàng không thể trước thời điểm Admin duyệt hoàn hàng.",
        )
    if payload.pickup_date > deadline_local.date() or scheduled_local > deadline_local:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Chỉ được hẹn lịch lấy hàng trong vòng 168 giờ (7 ngày) kể từ lúc duyệt, "
                f"tức trước {deadline_local.strftime('%H:%M %d/%m/%Y')}."
            ),
        )

    order_return.pickup_address = payload.pickup_address.strip()
    order_return.pickup_date = payload.pickup_date
    order_return.pickup_time_slot = payload.pickup_time_slot.strip()
    order_return.pickup_scheduled_at = now
    order_return.bank_name = payload.bank_name.strip()
    order_return.bank_account_number = payload.bank_account_number.strip()
    order_return.bank_account_holder = payload.bank_account_holder.strip()
    order_return.return_status = "PICKUP_SCHEDULED"
    add_admin_notification(
        db,
        event_type="RETURN_SCHEDULED",
        title=f"Khách đã hẹn shipper lấy hàng hoàn (Đơn #{order_return.order_id})",
        message=f"Lịch lấy hàng: {payload.pickup_date.strftime('%d/%m/%Y')} ({payload.pickup_time_slot.strip()})",
        link="/admin/orders",
    )

    await db.commit()
    await db.refresh(order_return)
    return order_return


async def cancel_return(
    db: AsyncSession,
    order_return: OrderReturn,
    user_id: int,
) -> OrderReturn:
    if order_return.user_id != user_id:
        raise HTTPException(status_code=403, detail="Bạn không có quyền hủy yêu cầu này.")

    await lazy_expire_returns(db, [order_return])

    if order_return.return_status not in ("REQUESTED", "APPROVED", "PICKUP_SCHEDULED"):
        if order_return.return_status in ("PICKED_UP", "RECEIVED", "REFUNDED"):
            raise HTTPException(
                status_code=400,
                detail="Shipper đã lấy hàng thành công nên không thể hủy yêu cầu hoàn hàng nữa.",
            )
        raise HTTPException(
            status_code=400,
            detail="Không thể hủy yêu cầu hoàn hàng ở trạng thái hiện tại.",
        )

    order_return.return_status = "CANCELLED_BY_USER"
    await db.commit()
    await db.refresh(order_return)
    return order_return


async def mark_picked_up(db: AsyncSession, order_return: OrderReturn) -> OrderReturn:
    await lazy_expire_returns(db, [order_return])
    if order_return.return_status != "PICKUP_SCHEDULED":
        raise HTTPException(
            status_code=400,
            detail="Chỉ xác nhận Shipper đã lấy hàng khi khách hàng đã cập nhật địa chỉ & lịch lấy hàng.",
        )
    order_return.return_status = "PICKED_UP"
    order_return.picked_up_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order_return)
    return order_return


async def mark_received(db: AsyncSession, order_return: OrderReturn) -> OrderReturn:
    if order_return.return_status != "PICKED_UP":
        raise HTTPException(
            status_code=400,
            detail="Chỉ xác nhận Hoàn hàng thành công sau khi Shipper đã lấy hàng.",
        )
    order = order_return.order
    if order is not None and not order_return.stock_restored and not order.stock_restored:
        for item in order.items:
            if item.product_id is not None:
                prod = (
                    await db.execute(
                        select(Product).where(Product.id == item.product_id).with_for_update()
                    )
                ).scalar_one_or_none()
                if prod is not None and prod.deleted_at is not None:
                    prod.destroyed_qty = int(prod.destroyed_qty or 0) + int(item.quantity)
                    db.add(
                        ProductDestroyedLog(
                            product_id=prod.id,
                            product_name_snapshot=item.product_name,
                            qty=int(item.quantity),
                            reason="HOAN_HANG_SP_DA_XOA",
                            order_return_id=order_return.id,
                        )
                    )
                    continue
                variant = await find_variant_for_update(db, item.product_id, item.size, item.color)
                if variant:
                    variant.stock += item.quantity
        order_return.stock_restored = True
        order.stock_restored = True
    elif order is not None and order.stock_restored:
        order_return.stock_restored = True

    order_return.return_status = "RECEIVED"
    order_return.received_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order_return)
    return order_return


async def refund_return(
    db: AsyncSession,
    order_return: OrderReturn,
    refund_amount: float,
    refund_note: str | None,
) -> OrderReturn:
    if order_return.return_status != "RECEIVED":
        raise HTTPException(
            status_code=400,
            detail="Chỉ thực hiện hoàn tiền sau khi đã nhận được hàng hoàn về kho (RECEIVED).",
        )
    max_total = float(order_return.order.total_amount) if order_return.order else refund_amount
    if refund_amount <= 0 or refund_amount > max_total:
        raise HTTPException(
            status_code=400,
            detail=f"Số tiền hoàn phải lớn hơn 0 và không vượt quá tổng đơn hàng ({int(max_total)}đ).",
        )

    order_return.return_status = "REFUNDED"
    order_return.refund_amount = refund_amount
    order_return.refund_note = refund_note.strip() if refund_note else None
    order_return.refunded_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(order_return)
    return order_return
