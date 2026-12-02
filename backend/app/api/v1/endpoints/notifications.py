from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_admin, get_db
from app.models.site import AdminNotification
from app.models.user import User
from app.schemas.admin import AdminNotificationItem, AdminNotificationListResponse

router = APIRouter(tags=["Admin Notifications"])


@router.get(
    "/admin/notifications",
    response_model=AdminNotificationListResponse,
    summary="[Admin] Danh sách thông báo hệ thống",
)
async def list_admin_notifications(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    unread_only: bool = Query(False),
    limit: int = Query(30, ge=1, le=100),
):
    unread_count = int(
        (
            await db.execute(
                select(func.count(AdminNotification.id)).where(AdminNotification.is_read.is_(False))
            )
        ).scalar()
        or 0
    )
    total = int((await db.execute(select(func.count(AdminNotification.id)))).scalar() or 0)

    stmt = select(AdminNotification)
    if unread_only:
        stmt = stmt.where(AdminNotification.is_read.is_(False))
    stmt = stmt.order_by(AdminNotification.created_at.desc(), AdminNotification.id.desc()).limit(limit)
    rows = (await db.execute(stmt)).scalars().all()

    return AdminNotificationListResponse(
        items=[AdminNotificationItem.model_validate(item) for item in rows],
        unread_count=unread_count,
        total=total,
    )


@router.patch(
    "/admin/notifications/read-all",
    summary="[Admin] Đánh dấu tất cả thông báo đã đọc",
)
async def mark_all_admin_notifications_read(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    result = await db.execute(
        update(AdminNotification)
        .where(AdminNotification.is_read.is_(False))
        .values(is_read=True)
    )
    await db.commit()
    return {"updated": int(result.rowcount or 0)}


@router.patch(
    "/admin/notifications/{notification_id}/read",
    response_model=AdminNotificationItem,
    summary="[Admin] Đánh dấu 1 thông báo đã đọc",
)
async def mark_admin_notification_read(
    notification_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    notif = (
        await db.execute(select(AdminNotification).where(AdminNotification.id == notification_id))
    ).scalar_one_or_none()
    if not notif:
        raise HTTPException(status_code=404, detail="Không tìm thấy thông báo.")

    if not notif.is_read:
        notif.is_read = True
        await db.commit()
        await db.refresh(notif)

    return AdminNotificationItem.model_validate(notif)
