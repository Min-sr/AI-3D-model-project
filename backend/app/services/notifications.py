from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.site import AdminNotification


def build_admin_notification(
    *,
    event_type: str,
    title: str,
    message: str,
    link: str = "/admin",
) -> AdminNotification:
    """Khởi tạo bản ghi thông báo quản trị viên để lưu cùng transaction."""
    return AdminNotification(
        event_type=event_type[:50],
        title=title[:255],
        message=message,
        link=link[:255],
        is_read=False,
    )


def add_admin_notification(
    db: AsyncSession,
    *,
    event_type: str,
    title: str,
    message: str,
    link: str = "/admin",
) -> AdminNotification:
    """Thêm một thông báo Admin vào session hiện tại."""
    item = build_admin_notification(
        event_type=event_type,
        title=title,
        message=message,
        link=link,
    )
    db.add(item)
    return item
