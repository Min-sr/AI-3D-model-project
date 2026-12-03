from typing import Annotated, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_current_user, get_db
from app.models.order import Order, OrderReturn
from app.models.user import User
from app.schemas.order import (
    OrderReturnCreate,
    OrderReturnRefundRequest,
    OrderReturnRejectRequest,
    OrderReturnResponse,
    OrderReturnScheduleUpdate,
)
from app.services.returns import (
    approve_return,
    cancel_return,
    create_return_request,
    lazy_expire_returns,
    mark_picked_up,
    mark_received,
    refund_return,
    reject_return,
    schedule_pickup,
    serialize_order_return,
)

router = APIRouter(tags=["Returns & Refunds"])


async def _load_return_or_404(
    db: AsyncSession,
    return_id: int,
    *,
    with_items: bool = False,
    for_update: bool = False,
) -> OrderReturn:
    order_opt = selectinload(OrderReturn.order)
    if with_items:
        order_opt = order_opt.selectinload(Order.items)
    stmt = select(OrderReturn).where(OrderReturn.id == return_id).options(order_opt)
    if for_update:
        stmt = stmt.with_for_update()
    ret = (await db.execute(stmt)).scalar_one_or_none()
    if not ret:
        raise HTTPException(status_code=404, detail="Không tìm thấy yêu cầu hoàn hàng.")
    return ret


# --- Khách hàng ---

@router.post(
    "/orders/{order_id}/returns",
    response_model=OrderReturnResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Khách hàng gửi yêu cầu hoàn hàng / hoàn tiền",
)
async def request_order_return(
    order_id: int,
    payload: OrderReturnCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    order = (
        await db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(selectinload(Order.return_request))
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")

    ret = await create_return_request(db, order, current_user.id, payload)
    return serialize_order_return(ret)


@router.get(
    "/orders/{order_id}/returns",
    response_model=OrderReturnResponse,
    summary="Xem thông tin yêu cầu hoàn hàng của đơn hàng",
)
async def get_order_return(
    order_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    order = (
        await db.execute(
            select(Order)
            .where(Order.id == order_id)
            .options(selectinload(Order.return_request))
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")
    if order.user_id != current_user.id and current_user.role.lower() != "admin":
        raise HTTPException(status_code=403, detail="Bạn không có quyền xem thông tin đơn hàng này.")
    if not order.return_request:
        raise HTTPException(status_code=404, detail="Đơn hàng này chưa có yêu cầu hoàn hàng.")

    await lazy_expire_returns(db, [order.return_request])
    order.return_request.order = order
    return serialize_order_return(order.return_request)


@router.patch(
    "/returns/{return_id}/schedule",
    response_model=OrderReturnResponse,
    summary="Khách cập nhật địa chỉ, lịch shipper lấy hàng (trong 168h) & tài khoản hoàn tiền",
)
async def update_return_schedule(
    return_id: int,
    payload: OrderReturnScheduleUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await schedule_pickup(db, ret, current_user.id, payload)
    return serialize_order_return(updated)


@router.post(
    "/returns/{return_id}/cancel",
    response_model=OrderReturnResponse,
    summary="Khách hủy yêu cầu hoàn hàng (chỉ trước khi shipper lấy hàng)",
)
async def cancel_order_return(
    return_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await cancel_return(db, ret, current_user.id)
    return serialize_order_return(updated)


# --- Admin ---

@router.get(
    "/admin/returns",
    response_model=List[OrderReturnResponse],
    summary="[Admin] Danh sách yêu cầu hoàn hàng / hoàn tiền",
)
async def admin_list_returns(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    return_status: Optional[str] = Query(None, alias="status"),
):
    stmt = (
        select(OrderReturn)
        .options(selectinload(OrderReturn.order))
        .order_by(OrderReturn.updated_at.desc())
    )
    rows = (await db.execute(stmt)).scalars().all()
    await lazy_expire_returns(db, rows)

    if return_status and return_status != "ALL":
        rows = [r for r in rows if r.return_status == return_status]

    return [serialize_order_return(r) for r in rows]


@router.patch(
    "/admin/returns/{return_id}/approve",
    response_model=OrderReturnResponse,
    summary="[Admin] Duyệt đồng ý cho phép hoàn hàng (bắt đầu tính hạn 168h)",
)
async def admin_approve_return(
    return_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await approve_return(db, ret)
    return serialize_order_return(updated)


@router.patch(
    "/admin/returns/{return_id}/reject",
    response_model=OrderReturnResponse,
    summary="[Admin] Từ chối yêu cầu hoàn hàng kèm lý do",
)
async def admin_reject_return(
    return_id: int,
    payload: OrderReturnRejectRequest,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await reject_return(db, ret, payload.reject_reason)
    return serialize_order_return(updated)


@router.patch(
    "/admin/returns/{return_id}/picked-up",
    response_model=OrderReturnResponse,
    summary="[Admin] Xác nhận Shipper đã lấy hàng hoàn thành công",
)
async def admin_mark_picked_up(
    return_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await mark_picked_up(db, ret)
    return serialize_order_return(updated)


@router.patch(
    "/admin/returns/{return_id}/received",
    response_model=OrderReturnResponse,
    summary="[Admin] Xác nhận hoàn hàng thành công (đã nhận lại hàng & cộng trả kho)",
)
async def admin_mark_received(
    return_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, with_items=True, for_update=True)
    updated = await mark_received(db, ret)
    return serialize_order_return(updated)


@router.patch(
    "/admin/returns/{return_id}/refund",
    response_model=OrderReturnResponse,
    summary="[Admin] Xác nhận đã hoàn tiền & hoàn tất quy trình hoàn hàng",
)
async def admin_refund_return(
    return_id: int,
    payload: OrderReturnRefundRequest,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    ret = await _load_return_or_404(db, return_id, for_update=True)
    updated = await refund_return(db, ret, payload.refund_amount, payload.refund_note)
    return serialize_order_return(updated)
