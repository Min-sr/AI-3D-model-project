# backend/app/api/v1/endpoints/site.py
from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_admin, get_db
from app.models.site import CmsPage, NewsletterSubscriber, SiteSetting
from app.models.user import User
from app.schemas.admin import (
    CmsPageBase,
    CmsPageResponse,
    CmsPageUpdate,
    NewsletterSubscribeRequest,
    NewsletterSubscribeResponse,
    NewsletterSubscriberItem,
    SiteSettingsPayload,
)

router = APIRouter(tags=["Settings & CMS Pages"])

DEFAULT_SETTINGS: dict[str, dict] = {
    "store_info": {
        "store_name": "MUJI Style VN",
        "contact_email": "support@muji.vn",
        "contact_phone": "1900 1234",
        "store_address": "TP. Hồ Chí Minh, Việt Nam",
    },
    "appearance_banner": {
        "eyebrow": "Bộ sưu tập — Thu Đông 2026",
        "title": "Mặc đơn giản. Sống ý nghĩa.",
        "description": "Chất liệu tự nhiên. Cắt may tinh tế. Thiết kế cho mọi ngày, mọi người.",
        "cta_text": "Khám phá ngay",
        "cta_link": "/category/new-arrivals",
        "image_url": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=85",
        "enabled": True,
    },
    "appearance_sections": {
        "section_title": "Thiết kế từ sự tối giản",
        "section_content": "MUJI ra đời từ triết lý Vô danh phẩm chất — đẹp vì chất liệu tự nhiên và sự thoải mái.",
        "display_order": 1,
        "enabled": True,
    },
    "appearance_footer": {
        "footer_note": "Thời trang tối giản chất lượng cao. Thiết kế theo triết lý Vô danh.",
        "contact_email": "support@muji.vn",
        "contact_phone": "1900 1234",
        "address": "TP. Hồ Chí Minh, Việt Nam",
        "facebook": "https://facebook.com",
        "instagram": "https://instagram.com",
        "tiktok": "https://tiktok.com",
    },
    "size_chart_default": {
        "unit": "cm / kg",
        "rows": [
            {"size": "S", "height_min": 150, "height_max": 162, "weight_min": 42, "weight_max": 52, "chest_min": 78, "chest_max": 86, "note": "Vừa vặn / Dáng gọn"},
            {"size": "M", "height_min": 160, "height_max": 170, "weight_min": 50, "weight_max": 60, "chest_min": 84, "chest_max": 92, "note": "Chuẩn phổ thông"},
            {"size": "L", "height_min": 168, "height_max": 176, "weight_min": 58, "weight_max": 70, "chest_min": 90, "chest_max": 98, "note": "Thoải mái"},
            {"size": "XL", "height_min": 174, "height_max": 185, "weight_min": 68, "weight_max": 82, "chest_min": 96, "chest_max": 106, "note": "Rộng rãi"},
        ],
    },
}


async def _load_all_settings(db: AsyncSession) -> SiteSettingsPayload:
    rows = (await db.execute(select(SiteSetting))).scalars().all()
    data = {k: dict(v) for k, v in DEFAULT_SETTINGS.items()}
    for row in rows:
        if row.key in data and isinstance(row.value, dict):
            data[row.key] = {**data[row.key], **row.value}
    return SiteSettingsPayload(**data)


@router.get("/settings/public", response_model=SiteSettingsPayload, summary="Lấy cấu hình giao diện & cửa hàng (public)")
async def get_public_settings(db: Annotated[AsyncSession, Depends(get_db)]):
    return await _load_all_settings(db)


@router.get("/settings/admin", response_model=SiteSettingsPayload, summary="[Admin] Lấy toàn bộ cài đặt")
async def get_admin_settings(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await _load_all_settings(db)


@router.put("/settings/admin", response_model=SiteSettingsPayload, summary="[Admin] Lưu cài đặt cửa hàng & giao diện")
async def update_admin_settings(
    payload: SiteSettingsPayload,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    incoming = payload.model_dump()
    for key, val in incoming.items():
        if not val:
            continue
        existing = (await db.execute(select(SiteSetting).where(SiteSetting.key == key))).scalar_one_or_none()
        if existing:
            existing.value = {**(existing.value or {}), **val}
        else:
            db.add(SiteSetting(key=key, value={**DEFAULT_SETTINGS.get(key, {}), **val}))

    await db.commit()
    return await _load_all_settings(db)


# --- CMS Pages (/pages) ---

@router.get("/pages/", response_model=List[CmsPageResponse], summary="Danh sách trang nội dung")
async def list_cms_pages(
    db: Annotated[AsyncSession, Depends(get_db)],
    include_draft: bool = Query(False),
):
    stmt = select(CmsPage).order_by(CmsPage.id.asc())
    if not include_draft:
        stmt = stmt.where(CmsPage.status == "PUBLISHED")
    return (await db.execute(stmt)).scalars().all()


@router.get("/pages/{slug}", response_model=CmsPageResponse, summary="Xem nội dung trang theo slug")
async def get_cms_page_by_slug(
    slug: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    page = (
        await db.execute(
            select(CmsPage).where(CmsPage.slug == slug, CmsPage.status == "PUBLISHED")
        )
    ).scalar_one_or_none()
    if not page:
        raise HTTPException(status_code=404, detail="Không tìm thấy trang nội dung.")
    return page


@router.post("/pages/", response_model=CmsPageResponse, status_code=status.HTTP_201_CREATED, summary="[Admin] Tạo trang nội dung")
async def create_cms_page(
    payload: CmsPageBase,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    clean_slug = payload.slug.strip().lstrip("/")
    page = CmsPage(
        title=payload.title.strip(),
        slug=clean_slug,
        content=payload.content,
        status=payload.status,
    )
    try:
        db.add(page)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Đường dẫn (slug) trang nội dung đã tồn tại.")
    await db.refresh(page)
    return page


@router.put("/pages/{page_id}", response_model=CmsPageResponse, summary="[Admin] Cập nhật trang nội dung")
async def update_cms_page(
    page_id: int,
    payload: CmsPageUpdate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    page = (await db.execute(select(CmsPage).where(CmsPage.id == page_id))).scalar_one_or_none()
    if not page:
        raise HTTPException(status_code=404, detail="Không tìm thấy trang nội dung.")

    if payload.title is not None:
        page.title = payload.title.strip()
    if payload.slug is not None:
        clean_slug = payload.slug.strip().lstrip("/")
        if not clean_slug:
            raise HTTPException(status_code=400, detail="Đường dẫn (slug) không được để trống.")
        page.slug = clean_slug
    if payload.content is not None:
        page.content = payload.content
    if payload.status is not None:
        page.status = payload.status

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Đường dẫn (slug) trang nội dung đã tồn tại.")
    await db.refresh(page)
    return page


@router.delete("/pages/{page_id}", status_code=status.HTTP_204_NO_CONTENT, summary="[Admin] Xóa trang nội dung")
async def delete_cms_page(
    page_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    page = (await db.execute(select(CmsPage).where(CmsPage.id == page_id))).scalar_one_or_none()
    if not page:
        raise HTTPException(status_code=404, detail="Không tìm thấy trang nội dung.")
    await db.delete(page)
    await db.commit()
    return None


# --- Newsletter (/newsletter) ---

@router.post("/newsletter/subscribe", response_model=NewsletterSubscribeResponse, summary="Đăng ký nhận bản tin")
async def subscribe_newsletter(
    payload: NewsletterSubscribeRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    normalized_email = payload.email.strip().lower()
    existing = (
        await db.execute(select(NewsletterSubscriber).where(NewsletterSubscriber.email == normalized_email))
    ).scalar_one_or_none()
    if existing:
        return NewsletterSubscribeResponse(
            email=existing.email,
            message="Email này đã đăng ký nhận tin trước đó.",
            already_subscribed=True,
            created_at=existing.created_at,
        )

    sub = NewsletterSubscriber(email=normalized_email)
    db.add(sub)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        existing = (
            await db.execute(select(NewsletterSubscriber).where(NewsletterSubscriber.email == normalized_email))
        ).scalar_one()
        return NewsletterSubscribeResponse(
            email=existing.email,
            message="Email này đã đăng ký nhận tin trước đó.",
            already_subscribed=True,
            created_at=existing.created_at,
        )

    await db.refresh(sub)
    return NewsletterSubscribeResponse(
        email=sub.email,
        message="Đăng ký nhận tin thành công! Cảm ơn bạn đã theo dõi.",
        already_subscribed=False,
        created_at=sub.created_at,
    )


@router.get("/newsletter/subscribers", response_model=List[NewsletterSubscriberItem], summary="[Admin] Danh sách email đăng ký nhận tin")
async def list_newsletter_subscribers(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = select(NewsletterSubscriber).order_by(NewsletterSubscriber.created_at.desc())
    return (await db.execute(stmt)).scalars().all()
