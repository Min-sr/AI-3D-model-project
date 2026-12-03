from datetime import datetime, timedelta, timezone
from typing import Annotated, Any, List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_db, get_optional_current_user
from app.core.rate_limit import limiter
from app.models.order import Order, OrderItem
from app.models.product import Category, Collection, CollectionProduct, Product
from app.models.site import CmsPage, NewsletterCampaign, NewsletterSubscriber, SiteSetting
from app.models.user import User
from app.schemas.admin import (
    CmsPageBase,
    CmsPageResponse,
    CmsPageUpdate,
    NewsletterCampaignItem,
    NewsletterSendRequest,
    NewsletterSendResponse,
    NewsletterSubscribeRequest,
    NewsletterSubscribeResponse,
    NewsletterSubscriberItem,
    SiteSettingsPayload,
)
from app.schemas.product import ProductResponse
from app.services.email import (
    dispatch_newsletter_campaign,
    render_newsletter_html,
    resolve_newsletter_recipients,
)
from app.services.size_advisor import validate_size_chart_rows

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
        "cta_link": "/products?filter=new",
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
            {"size": "XS", "height_min": 145, "height_max": 155, "weight_min": 38, "weight_max": 45, "chest_min": 74, "chest_max": 80, "waist_min": 60, "waist_max": 66, "hip_min": 82, "hip_max": 88, "note": "Nhỏ gọn"},
            {"size": "S", "height_min": 150, "height_max": 162, "weight_min": 42, "weight_max": 52, "chest_min": 78, "chest_max": 86, "waist_min": 64, "waist_max": 71, "hip_min": 86, "hip_max": 92, "note": "Vừa vặn / Dáng gọn"},
            {"size": "M", "height_min": 160, "height_max": 170, "weight_min": 50, "weight_max": 60, "chest_min": 84, "chest_max": 92, "waist_min": 70, "waist_max": 77, "hip_min": 90, "hip_max": 97, "note": "Chuẩn phổ thông"},
            {"size": "L", "height_min": 168, "height_max": 176, "weight_min": 58, "weight_max": 70, "chest_min": 90, "chest_max": 98, "waist_min": 76, "waist_max": 84, "hip_min": 95, "hip_max": 102, "note": "Thoải mái"},
            {"size": "XL", "height_min": 174, "height_max": 185, "weight_min": 68, "weight_max": 82, "chest_min": 96, "chest_max": 106, "waist_min": 83, "waist_max": 92, "hip_min": 100, "hip_max": 108, "note": "Rộng rãi"},
            {"size": "XXL", "height_min": 178, "height_max": 190, "weight_min": 78, "weight_max": 92, "chest_min": 104, "chest_max": 114, "waist_min": 90, "waist_max": 99, "hip_min": 106, "hip_max": 115, "note": "Rất rộng"},
        ],
    },
    "size_chart_default_male": {
        "unit": "cm / kg",
        "rows": [
            {"size": "S", "height_min": 158, "height_max": 166, "weight_min": 48, "weight_max": 57, "chest_min": 84, "chest_max": 90, "waist_min": 69, "waist_max": 75, "hip_min": 86, "hip_max": 92, "note": "Form Nam dáng gọn"},
            {"size": "M", "height_min": 164, "height_max": 173, "weight_min": 56, "weight_max": 66, "chest_min": 89, "chest_max": 96, "waist_min": 74, "waist_max": 81, "hip_min": 90, "hip_max": 97, "note": "Chuẩn phổ thông Nam"},
            {"size": "L", "height_min": 170, "height_max": 179, "weight_min": 65, "weight_max": 75, "chest_min": 95, "chest_max": 103, "waist_min": 80, "waist_max": 87, "hip_min": 95, "hip_max": 102, "note": "Thoải mái Nam"},
            {"size": "XL", "height_min": 175, "height_max": 185, "weight_min": 74, "weight_max": 86, "chest_min": 102, "chest_max": 110, "waist_min": 86, "waist_max": 94, "hip_min": 100, "hip_max": 109, "note": "Rộng rãi Nam"},
            {"size": "XXL", "height_min": 180, "height_max": 192, "weight_min": 84, "weight_max": 98, "chest_min": 108, "chest_max": 118, "waist_min": 92, "waist_max": 102, "hip_min": 106, "hip_max": 116, "note": "Big size Nam"},
        ],
    },
    "size_chart_default_female": {
        "unit": "cm / kg",
        "rows": [
            {"size": "XS", "height_min": 145, "height_max": 154, "weight_min": 37, "weight_max": 44, "chest_min": 74, "chest_max": 80, "waist_min": 58, "waist_max": 64, "hip_min": 82, "hip_max": 87, "note": "Nhỏ gọn Nữ"},
            {"size": "S", "height_min": 150, "height_max": 160, "weight_min": 43, "weight_max": 51, "chest_min": 78, "chest_max": 86, "waist_min": 62, "waist_max": 69, "hip_min": 85, "hip_max": 91, "note": "Dáng gọn Nữ"},
            {"size": "M", "height_min": 156, "height_max": 166, "weight_min": 50, "weight_max": 58, "chest_min": 84, "chest_max": 91, "waist_min": 68, "waist_max": 75, "hip_min": 90, "hip_max": 96, "note": "Chuẩn phổ thông Nữ"},
            {"size": "L", "height_min": 162, "height_max": 172, "weight_min": 57, "weight_max": 67, "chest_min": 90, "chest_max": 98, "waist_min": 74, "waist_max": 82, "hip_min": 95, "hip_max": 103, "note": "Thoải mái Nữ"},
            {"size": "XL", "height_min": 166, "height_max": 178, "weight_min": 66, "weight_max": 78, "chest_min": 96, "chest_max": 105, "waist_min": 81, "waist_max": 90, "hip_min": 101, "hip_max": 109, "note": "Rộng rãi Nữ"},
        ],
    },
    "appearance_hero_slides": {
        "enabled": True,
        "autoplay": False,
        "interval_seconds": 5,
        "slides": [
            {
                "id": "hero-1",
                "enabled": True,
                "media_type": "image",
                "media_url": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=85",
                "eyebrow": "Bộ sưu tập — Thu Đông 2026",
                "title": "Mặc đơn giản. Sống ý nghĩa.",
                "description": "Chất liệu tự nhiên. Cắt may tinh tế. Thiết kế cho mọi ngày, mọi người.",
                "cta_text": "Khám phá ngay",
                "cta_link": "/products?filter=new",
            }
        ],
    },
    "appearance_category_showcase": {
        "enabled": True,
        "eyebrow": "Danh mục",
        "heading": "Phong cách của bạn",
        "items": [
            {
                "id": "cat-nu",
                "category_slug": "nu",
                "enabled": True,
                "eyebrow_label": "Thanh lịch",
                "title": "Nữ",
                "cta_text": "Xem thêm",
                "images": ["https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=900&q=80"],
                "autoplay": False,
                "interval_seconds": 5,
            },
            {
                "id": "cat-nam",
                "category_slug": "nam",
                "enabled": True,
                "eyebrow_label": "Hiện đại",
                "title": "Nam",
                "cta_text": "Xem thêm",
                "images": ["https://images.unsplash.com/photo-1490578474895-699cd4e2cf59?w=900&q=80"],
                "autoplay": False,
                "interval_seconds": 5,
            },
            {
                "id": "cat-phu-kien",
                "category_slug": "phu-kien",
                "enabled": True,
                "eyebrow_label": "Hoàn thiện phong cách",
                "title": "Phụ Kiện",
                "cta_text": "Xem thêm",
                "images": ["https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80"],
                "autoplay": False,
                "interval_seconds": 5,
            },
        ],
    },
    "appearance_home_blocks": {
        "blocks": [
            {
                "id": "blk-best-sellers",
                "enabled": True,
                "kind": "best_sellers_30d",
                "eyebrow": "Nổi bật tuần này",
                "title": "Bán chạy nhất (30 ngày)",
                "cta_text": "Tất cả",
                "cta_link": "/products?filter=best_sellers",
            },
            {
                "id": "blk-new",
                "enabled": True,
                "kind": "new_arrivals",
                "eyebrow": "Bộ sưu tập mới",
                "title": "Mới về",
                "cta_text": "Xem thêm",
                "cta_link": "/products?filter=new",
            },
            {
                "id": "blk-sale",
                "enabled": True,
                "kind": "top_sales",
                "eyebrow": "Ưu đãi hấp dẫn",
                "title": "Sale",
                "cta_text": "Xem thêm",
                "cta_link": "/products?filter=sale",
            },
            {
                "id": "blk-subcat-nu-ao",
                "enabled": True,
                "kind": "subcategory_best",
                "eyebrow": "Gợi ý theo danh mục",
                "title": "Nữ - Áo nổi bật",
                "category_slug": "nu-ao",
                "cta_text": "Xem tất cả",
                "cta_link": "/category/nu-ao",
            },
        ]
    },
    "appearance_lookbook": {
        "enabled": True,
        "eyebrow": "Lookbook",
        "title": "Thu Đông 2026",
        "cover_image_url": "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800&q=85",
        "video_url": "",
        "max_video_mb": 50,
        "slides": [],
    },
    "appearance_tech_promo": {
        "enabled": True,
        "eyebrow": "Công nghệ thời trang",
        "heading": "Trải nghiệm thế hệ tiếp theo",
        "ai_card": {
            "enabled": True,
            "badge": "AI-Powered",
            "title": "AI Stylist",
            "description": "Nhập vóc dáng & sở thích, AI gợi ý trang phục & size chuẩn từ kho hàng thật.",
            "image_url": "https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=900&q=80",
            "cta_text": "Khám phá sản phẩm",
            "cta_link": "/products",
        },
        "tryon_card": {
            "enabled": True,
            "badge": "3D Experience",
            "title": "3D Try-On",
            "description": "Upload ảnh của bạn, trải nghiệm mô hình 3D trực quan ngay trên trình duyệt.",
            "image_url": "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=80",
            "cta_text": "Xem bộ sưu tập",
            "cta_link": "/products?filter=new",
        },
    },
    "appearance_footer_columns": {
        "columns": [
            {
                "id": "col-customer",
                "title": "Khách hàng",
                "enabled": True,
                "sort_order": 1,
                "links": [
                    {"id": "l-acc", "label": "Tài khoản của tôi", "href": "/account", "enabled": True, "sort_order": 1},
                    {"id": "l-ord", "label": "Theo dõi đơn hàng", "href": "/orders", "enabled": True, "sort_order": 2},
                    {"id": "l-ret", "label": "Đổi trả & Hoàn tiền", "href": "/returns", "enabled": True, "sort_order": 3},
                    {"id": "l-sup", "label": "Hỗ trợ khách hàng", "href": "/support", "enabled": True, "sort_order": 4},
                ],
            },
            {
                "id": "col-about",
                "title": "Về chúng tôi",
                "enabled": True,
                "sort_order": 2,
                "links": [
                    {"id": "l-abt", "label": "Câu chuyện thương hiệu", "href": "/about", "enabled": True, "sort_order": 1},
                    {"id": "l-phi", "label": "Triết lý thiết kế", "href": "/philosophy", "enabled": True, "sort_order": 2},
                    {"id": "l-sus", "label": "Bền vững & Môi trường", "href": "/sustainability", "enabled": True, "sort_order": 3},
                    {"id": "l-car", "label": "Tuyển dụng", "href": "/careers", "enabled": True, "sort_order": 4},
                ],
            },
            {
                "id": "col-explore",
                "title": "Khám phá",
                "enabled": True,
                "sort_order": 3,
                "links": [
                    {"id": "l-new", "label": "Hàng mới về", "href": "/products?filter=new", "enabled": True, "sort_order": 1},
                    {"id": "l-sale", "label": "Ưu đãi Sale", "href": "/products?filter=sale", "enabled": True, "sort_order": 2},
                    {"id": "l-blog", "label": "Blog thời trang", "href": "/blog", "enabled": True, "sort_order": 3},
                    {"id": "l-look", "label": "Lookbook", "href": "/lookbook", "enabled": True, "sort_order": 4},
                ],
            },
        ]
    },
}


def _collect_descendants(categories: list[Category], root_id: int) -> list[int]:
    visited = {root_id}
    queue = [root_id]
    while queue:
        cid = queue.pop(0)
        for cat in categories:
            if cat.parent_id == cid and cat.id not in visited:
                visited.add(cat.id)
                queue.append(cat.id)
    return list(visited)


def _format_product_list(products: list[Product]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for p in products:
        if p.category:
            p.category_name = f"{p.category.parent.name} - {p.category.name}" if p.category.parent else p.category.name
        else:
            p.category_name = None
        out.append(ProductResponse.model_validate(p).model_dump())
    return out


async def _load_products_by_ids_ordered(db: AsyncSession, ordered_ids: list[int]) -> list[Product]:
    if not ordered_ids:
        return []
    stmt = (
        select(Product)
        .where(Product.id.in_(ordered_ids), Product.status == "ACTIVE", Product.deleted_at.is_(None))
        .options(
            selectinload(Product.images),
            selectinload(Product.variants),
            selectinload(Product.category).selectinload(Category.parent),
        )
    )
    rows = (await db.execute(stmt)).scalars().all()
    by_id = {p.id: p for p in rows}
    return [by_id[pid] for pid in ordered_ids if pid in by_id]


def _resolve_best_sellers_cta_link(raw_link: Any, cat_slug: str) -> str:
    default_link = (
        f"/category/{cat_slug}?filter=best_sellers"
        if cat_slug
        else "/products?filter=best_sellers"
    )
    cleaned = str(raw_link or "").strip()
    if not cleaned:
        return default_link
    if not cat_slug and cleaned == "/products":
        return default_link
    if cat_slug and cleaned in ("/products", f"/category/{cat_slug}"):
        return default_link
    return cleaned


async def _resolve_home_block_products(
    db: AsyncSession,
    block: dict[str, Any],
    all_categories: list[Category],
    now: datetime,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    kind = block.get("kind") or "new_arrivals"
    limit = 10

    if kind == "best_sellers_30d":
        cutoff = now - timedelta(days=30)
        cat_slug = (block.get("category_slug") or "").strip()
        resolved_cta_link = _resolve_best_sellers_cta_link(block.get("cta_link"), cat_slug)
        conditions = [
            Order.status == "COMPLETED",
            Order.created_at >= cutoff,
            OrderItem.product_id.is_not(None),
            Product.status == "ACTIVE",
            Product.deleted_at.is_(None),
        ]
        if cat_slug:
            target_cat = next((c for c in all_categories if c.slug == cat_slug), None)
            if not target_cat:
                return [], {"cta_link": resolved_cta_link}
            cat_ids = _collect_descendants(all_categories, target_cat.id)
            conditions.append(Product.category_id.in_(cat_ids))

        stmt = (
            select(OrderItem.product_id, func.sum(OrderItem.quantity).label("sold_qty"))
            .join(Order, Order.id == OrderItem.order_id)
            .join(Product, Product.id == OrderItem.product_id)
            .where(*conditions)
            .group_by(OrderItem.product_id)
            .order_by(desc("sold_qty"))
            .limit(limit)
        )
        rows = (await db.execute(stmt)).fetchall()
        ordered_ids = [int(r.product_id) for r in rows if r.product_id is not None]
        prods = await _load_products_by_ids_ordered(db, ordered_ids)
        return _format_product_list(prods), {"cta_link": resolved_cta_link}

    if kind == "new_arrivals":
        stmt = (
            select(Product)
            .where(
                Product.status == "ACTIVE",
                Product.deleted_at.is_(None),
                Product.is_new.is_(True),
                or_(Product.new_from.is_(None), Product.new_from <= now),
                or_(Product.new_to.is_(None), Product.new_to >= now),
            )
            .options(
                selectinload(Product.images),
                selectinload(Product.variants),
                selectinload(Product.category).selectinload(Category.parent),
            )
            .order_by(Product.created_at.desc())
            .limit(limit)
        )
        prods = list((await db.execute(stmt)).scalars().all())
        return _format_product_list(prods), {"cta_link": block.get("cta_link") or "/products?filter=new"}

    if kind == "top_sales":
        stmt = (
            select(Product)
            .where(
                Product.status == "ACTIVE",
                Product.deleted_at.is_(None),
                Product.is_sale.is_(True),
                Product.discount_percent > 0,
                or_(Product.sale_from.is_(None), Product.sale_from <= now),
                or_(Product.sale_to.is_(None), Product.sale_to >= now),
            )
            .options(
                selectinload(Product.images),
                selectinload(Product.variants),
                selectinload(Product.category).selectinload(Category.parent),
            )
            .order_by(Product.discount_percent.desc(), Product.created_at.desc())
            .limit(limit)
        )
        prods = list((await db.execute(stmt)).scalars().all())
        return _format_product_list(prods), {"cta_link": block.get("cta_link") or "/products?filter=sale"}

    if kind == "subcategory_best":
        cat_slug = (block.get("category_slug") or "").strip()
        target_cat = next((c for c in all_categories if c.slug == cat_slug), None)
        if not target_cat:
            return [], {}
        cat_ids = _collect_descendants(all_categories, target_cat.id)
        cutoff = now - timedelta(days=30)

        sold_sub = (
            select(OrderItem.product_id, func.sum(OrderItem.quantity).label("sold_qty"))
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.status == "COMPLETED", Order.created_at >= cutoff)
            .group_by(OrderItem.product_id)
            .subquery()
        )
        stmt = (
            select(Product)
            .outerjoin(sold_sub, sold_sub.c.product_id == Product.id)
            .where(Product.status == "ACTIVE", Product.deleted_at.is_(None), Product.category_id.in_(cat_ids))
            .options(
                selectinload(Product.images),
                selectinload(Product.variants),
                selectinload(Product.category).selectinload(Category.parent),
            )
            .order_by(func.coalesce(sold_sub.c.sold_qty, 0).desc(), Product.created_at.desc())
            .limit(limit)
        )
        prods = list((await db.execute(stmt)).scalars().all())
        return _format_product_list(prods), {
            "cta_link": block.get("cta_link") or f"/category/{cat_slug}"
        }

    if kind == "collection":
        col_slug = (block.get("collection_slug") or "").strip()
        col = (
            await db.execute(
                select(Collection)
                .where(Collection.slug == col_slug, Collection.status == "ACTIVE")
                .options(selectinload(Collection.items))
            )
        ).scalar_one_or_none()
        if not col:
            return [], {}
        ordered_ids = [
            it.product_id for it in sorted(col.items, key=lambda item: item.sort_order)
        ][:limit]
        prods = await _load_products_by_ids_ordered(db, ordered_ids)
        meta_patch = {
            "eyebrow": block.get("eyebrow") or col.eyebrow,
            "title": block.get("title") or col.title,
            "cta_link": block.get("cta_link") or f"/collections/{col.slug}",
        }
        return _format_product_list(prods), meta_patch

    return [], {}


def _clamp_slide_interval(raw: Any, default: int = 5) -> int:
    try:
        val = int(raw) if raw is not None else default
    except (TypeError, ValueError):
        val = default
    return min(15, max(3, val))


async def _load_all_settings(db: AsyncSession) -> SiteSettingsPayload:
    rows = (await db.execute(select(SiteSetting))).scalars().all()
    data: dict[str, Any] = {k: dict(v) for k, v in DEFAULT_SETTINGS.items()}
    for row in rows:
        if row.key in data and isinstance(row.value, dict):
            data[row.key] = {**data[row.key], **row.value}

    hero_cfg = data.get("appearance_hero_slides")
    if isinstance(hero_cfg, dict) and "interval_seconds" in hero_cfg:
        data["appearance_hero_slides"] = {
            **hero_cfg,
            "interval_seconds": _clamp_slide_interval(hero_cfg.get("interval_seconds")),
        }

    showcase_cfg = data.get("appearance_category_showcase")
    if isinstance(showcase_cfg, dict) and isinstance(showcase_cfg.get("items"), list):
        normalized_items = [
            {
                **item,
                "interval_seconds": _clamp_slide_interval(item.get("interval_seconds")),
            }
            if isinstance(item, dict) and "interval_seconds" in item
            else item
            for item in showcase_cfg["items"]
        ]
        data["appearance_category_showcase"] = {**showcase_cfg, "items": normalized_items}

    blocks_cfg = data.get("appearance_home_blocks", {}).get("blocks")
    if isinstance(blocks_cfg, list):
        normalized_blocks = []
        for blk in blocks_cfg:
            if isinstance(blk, dict) and blk.get("kind") == "best_sellers_30d":
                cat_slug = str(blk.get("category_slug") or "").strip()
                normalized_blocks.append(
                    {
                        **blk,
                        "cta_link": _resolve_best_sellers_cta_link(blk.get("cta_link"), cat_slug),
                    }
                )
            else:
                normalized_blocks.append(blk)
        data["appearance_home_blocks"] = {**data["appearance_home_blocks"], "blocks": normalized_blocks}

    return SiteSettingsPayload(**data)


async def _save_settings_payload(
    db: AsyncSession,
    payload: SiteSettingsPayload,
) -> SiteSettingsPayload:
    incoming = payload.model_dump()
    for chart_key in ("size_chart_default", "size_chart_default_male", "size_chart_default_female"):
        chart_cfg = incoming.get(chart_key)
        if isinstance(chart_cfg, dict) and isinstance(chart_cfg.get("rows"), list) and chart_cfg["rows"]:
            chart_errors = validate_size_chart_rows(chart_cfg["rows"])
            if chart_errors:
                raise HTTPException(status_code=400, detail=chart_errors[0])
    for key, val in incoming.items():
        if not val:
            continue
        existing = (
            await db.execute(select(SiteSetting).where(SiteSetting.key == key))
        ).scalar_one_or_none()
        if existing:
            existing.value = {**(existing.value or {}), **val}
        else:
            db.add(SiteSetting(key=key, value={**DEFAULT_SETTINGS.get(key, {}), **val}))

    await db.commit()
    return await _load_all_settings(db)


@router.get("/settings/public", response_model=SiteSettingsPayload, summary="Lấy cấu hình giao diện & cửa hàng (public)")
async def get_public_settings(db: Annotated[AsyncSession, Depends(get_db)]):
    return await _load_all_settings(db)


@router.get("/home-feed", summary="Dữ liệu trang chủ động (Hero, Danh mục Phong cách, Carousels, Lookbook, Tech Promo, Footer)")
async def get_home_feed(db: Annotated[AsyncSession, Depends(get_db)]):
    settings_payload = await _load_all_settings(db)
    all_categories = list(
        (await db.execute(select(Category).where(Category.status == "ACTIVE").order_by(Category.id.asc())))
        .scalars()
        .all()
    )
    now = datetime.now(timezone.utc)
    blocks_cfg = (settings_payload.appearance_home_blocks or {}).get("blocks") or []

    resolved_blocks: list[dict[str, Any]] = []
    explicit_collection_slugs: set[str] = set()
    for raw_block in blocks_cfg:
        if not isinstance(raw_block, dict) or not raw_block.get("enabled", True):
            continue
        if raw_block.get("kind") == "collection" and raw_block.get("collection_slug"):
            explicit_collection_slugs.add(str(raw_block.get("collection_slug")).strip())
        products, meta_patch = await _resolve_home_block_products(db, raw_block, all_categories, now)
        resolved_blocks.append(
            {
                **raw_block,
                **meta_patch,
                "products": products,
            }
        )


    active_collections = (
        await db.execute(
            select(Collection)
            .where(Collection.status == "ACTIVE")
            .options(selectinload(Collection.items))
            .order_by(Collection.sort_order.asc(), Collection.id.desc())
        )
    ).scalars().all()
    for col in active_collections:
        if col.slug in explicit_collection_slugs:
            continue
        ordered_ids = [
            it.product_id for it in sorted(col.items, key=lambda item: item.sort_order)
        ][:10]
        prods = await _load_products_by_ids_ordered(db, ordered_ids)
        if not prods:
            continue
        resolved_blocks.append(
            {
                "id": f"auto-col-{col.id}",
                "enabled": True,
                "kind": "collection",
                "eyebrow": col.eyebrow,
                "title": col.title,
                "collection_slug": col.slug,
                "cta_text": "Xem tất cả",
                "cta_link": f"/collections/{col.slug}",
                "products": _format_product_list(prods),
            }
        )

    return {
        "settings": settings_payload.model_dump(),
        "blocks": resolved_blocks,
    }


@router.get("/settings/admin", response_model=SiteSettingsPayload, summary="[Admin] Lấy toàn bộ cài đặt")
@router.get("/admin/appearance", response_model=SiteSettingsPayload, summary="[Admin] Lấy cấu hình giao diện (alias)")
async def get_admin_settings(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await _load_all_settings(db)


@router.put("/settings/admin", response_model=SiteSettingsPayload, summary="[Admin] Lưu cài đặt cửa hàng & giao diện")
@router.put("/admin/appearance", response_model=SiteSettingsPayload, summary="[Admin] Lưu cấu hình giao diện (alias)")
async def update_admin_settings(
    payload: SiteSettingsPayload,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    return await _save_settings_payload(db, payload)




@router.get("/pages/", response_model=List[CmsPageResponse], summary="Danh sách trang nội dung")
async def list_cms_pages(
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
    include_draft: bool = Query(False),
):
    if include_draft and (not current_user or current_user.role.lower() != "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Quản trị viên mới có quyền xem các trang nháp (DRAFT).",
        )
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



@router.post("/newsletter/subscribe", response_model=NewsletterSubscribeResponse, summary="Đăng ký nhận bản tin")
@limiter.limit("5/minute")
async def subscribe_newsletter(
    request: Request,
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
    q: str | None = Query(None),
):
    stmt = select(NewsletterSubscriber)
    if q and q.strip():
        kw = f"%{q.strip().lower()}%"
        stmt = stmt.where(func.lower(NewsletterSubscriber.email).like(kw))
    stmt = stmt.order_by(NewsletterSubscriber.created_at.desc())
    return (await db.execute(stmt)).scalars().all()


@router.get("/newsletter/campaigns", response_model=List[NewsletterCampaignItem], summary="[Admin] Lịch sử chiến dịch gửi bản tin")
async def list_newsletter_campaigns(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = select(NewsletterCampaign).order_by(NewsletterCampaign.created_at.desc()).limit(30)
    return (await db.execute(stmt)).scalars().all()


@router.post("/newsletter/send", response_model=NewsletterSendResponse, summary="[Admin] Gửi email bản tin cho khách đăng ký")
async def send_newsletter_campaign(
    payload: NewsletterSendRequest,
    background_tasks: BackgroundTasks,
    admin_user: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    subscribers = (
        await db.execute(select(NewsletterSubscriber).order_by(NewsletterSubscriber.id.asc()))
    ).scalars().all()
    if not subscribers:
        raise HTTPException(status_code=400, detail="Chưa có người đăng ký nhận bản tin nào.")

    if payload.mode == "only" and not payload.subscriber_ids:
        raise HTTPException(
            status_code=400,
            detail="Vui lòng chọn ít nhất 1 người nhận khi dùng chế độ 'Chỉ gửi cho người được chọn'.",
        )

    recipients = resolve_newsletter_recipients(subscribers, payload.mode, payload.subscriber_ids)
    if not recipients:
        raise HTTPException(
            status_code=400,
            detail="Không có người nhận phù hợp với bộ lọc đã chọn.",
        )

    subject = payload.subject.strip()
    html_body = render_newsletter_html(subject, payload.content)
    campaign = NewsletterCampaign(
        subject=subject,
        body_html=html_body,
        mode=payload.mode,
        target_emails=recipients,
        recipient_count=len(recipients),
        sent_count=0,
        failed_count=0,
        status="QUEUED",
        created_by=admin_user.id,
    )
    db.add(campaign)
    await db.commit()
    await db.refresh(campaign)

    background_tasks.add_task(
        dispatch_newsletter_campaign,
        campaign.id,
        subject,
        html_body,
        recipients,
    )

    return NewsletterSendResponse(
        campaign=NewsletterCampaignItem.model_validate(campaign),
        message=f"Đã đưa chiến dịch gửi tới {len(recipients)} email vào hàng đợi xử lý nền.",
    )
