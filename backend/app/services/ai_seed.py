# backend/app/services/ai_seed.py
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.ai import ProductVariantTag, StyleTag

DEFAULT_STYLE_TAGS: list[dict] = [
    # 5 cặp thuộc tính đối lập (ID 1..10 cố định)
    {"id": 1, "name": "Đơn giản", "slug": "don-gian", "tag_group": "Cặp đối lập", "pair_key": "simple_luxury", "opposite_id": 2},
    {"id": 2, "name": "Quý phái", "slug": "quy-phai", "tag_group": "Cặp đối lập", "pair_key": "simple_luxury", "opposite_id": 1},
    {"id": 3, "name": "Mát mẻ", "slug": "mat-me", "tag_group": "Cặp đối lập", "pair_key": "cool_warm", "opposite_id": 4},
    {"id": 4, "name": "Ấm áp", "slug": "am-ap", "tag_group": "Cặp đối lập", "pair_key": "cool_warm", "opposite_id": 3},
    {"id": 5, "name": "Thanh lịch", "slug": "thanh-lich", "tag_group": "Cặp đối lập", "pair_key": "dynamic_elegant", "opposite_id": 6},
    {"id": 6, "name": "Năng động", "slug": "nang-dong", "tag_group": "Cặp đối lập", "pair_key": "dynamic_elegant", "opposite_id": 5},
    {"id": 7, "name": "Dễ thương", "slug": "de-thuong", "tag_group": "Cặp đối lập", "pair_key": "cute_mature", "opposite_id": 8},
    {"id": 8, "name": "Trưởng thành", "slug": "truong-thanh", "tag_group": "Cặp đối lập", "pair_key": "cute_mature", "opposite_id": 7},
    {"id": 9, "name": "Trong sáng", "slug": "trong-sang", "tag_group": "Cặp đối lập", "pair_key": "innocent_sensual", "opposite_id": 10},
    {"id": 10, "name": "Gợi cảm", "slug": "goi-cam", "tag_group": "Cặp đối lập", "pair_key": "innocent_sensual", "opposite_id": 9},
    # Nhóm Phong cách (ID 11..16)
    {"id": 11, "name": "Tối giản", "slug": "toi-gian", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    {"id": 12, "name": "Streetwear", "slug": "streetwear", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    {"id": 13, "name": "Vintage", "slug": "vintage", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    {"id": 14, "name": "Hàn Quốc", "slug": "han-quoc", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    {"id": 15, "name": "Preppy / Học đường", "slug": "preppy", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    {"id": 16, "name": "Y2K", "slug": "y2k", "tag_group": "Phong cách", "pair_key": None, "opposite_id": None},
    # Nhóm Bối cảnh (ID 17..24)
    {"id": 17, "name": "Đi làm / Công sở", "slug": "di-lam", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 18, "name": "Đi học", "slug": "di-hoc", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 19, "name": "Đi chơi / Dạo phố", "slug": "di-choi", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 20, "name": "Dự tiệc", "slug": "du-tiec", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 21, "name": "Ở nhà", "slug": "o-nha", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 22, "name": "Mùa hè", "slug": "mua-he", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 23, "name": "Mùa đông", "slug": "mua-dong", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
    {"id": 24, "name": "Du lịch / Đi biển", "slug": "du-lich", "tag_group": "Bối cảnh", "pair_key": None, "opposite_id": None},
]


async def seed_style_tags(db: AsyncSession) -> None:
    """Nạp idempotent 24 style_tags (gồm 5 cặp đối lập ID 1..10) và đồng bộ nếu DB có bản nháp cũ."""
    existing_rows = (await db.execute(select(StyleTag).order_by(StyleTag.id.asc()))).scalars().all()
    existing_by_id = {row.id: row for row in existing_rows}

    # Kiểm tra nếu DB có dữ liệu nháp cũ trước khi có product_variant_tags
    needs_resync = False
    for item in DEFAULT_STYLE_TAGS:
        cur = existing_by_id.get(item["id"])
        if cur and (cur.slug != item["slug"] or cur.name != item["name"] or cur.tag_group != item["tag_group"]):
            needs_resync = True
            break

    if needs_resync:
        has_variant_refs = (await db.execute(select(ProductVariantTag.tag_id).limit(1))).scalar_one_or_none() is not None
        if not has_variant_refs:
            await db.execute(delete(StyleTag).where(StyleTag.id <= 26))
            await db.commit()
            existing_rows = []
            existing_by_id = {}

    # Bước 1: Chèn các tag còn thiếu với opposite_tag_id=None
    added = False
    existing_slugs = {row.slug for row in existing_rows}
    for item in DEFAULT_STYLE_TAGS:
        if item["id"] not in existing_by_id and item["slug"] not in existing_slugs:
            db.add(
                StyleTag(
                    id=item["id"],
                    name=item["name"],
                    slug=item["slug"],
                    tag_group=item["tag_group"],
                    pair_key=item["pair_key"],
                    opposite_tag_id=None,
                )
            )
            added = True

    if added:
        await db.flush()

    # Bước 2: Gắn opposite_tag_id 2 chiều cho 5 cặp đối lập
    all_tags = {t.id: t for t in (await db.execute(select(StyleTag))).scalars().all()}
    updated = False
    for item in DEFAULT_STYLE_TAGS:
        opp_id = item["opposite_id"]
        tag = all_tags.get(item["id"])
        if tag and opp_id is not None and tag.opposite_tag_id != opp_id:
            tag.opposite_tag_id = opp_id
            updated = True

    if added or updated or needs_resync:
        await db.execute(text("SELECT setval('style_tags_id_seq', COALESCE((SELECT MAX(id) FROM style_tags), 1));"))
        await db.commit()
