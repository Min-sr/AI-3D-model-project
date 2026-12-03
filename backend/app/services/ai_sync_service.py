import logging
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import AsyncSessionLocal
from app.models.ai import (
    ProductAiMetadata,
    ProductVariantEmbedding,
    ProductVariantTag,
)
from app.models.product import Category, Product, ProductVariant
from app.services.embedding_service import MODEL_NAME, get_embedding_async

logger = logging.getLogger(__name__)


def _build_variant_source_text(
    product: Product,
    variant: ProductVariant,
    category_name: str,
    ai_context: str,
    tag_names: list[str],
    style_tags: list[str] | None = None,
    occasion_tags: list[str] | None = None,
    size_summary: str = "",
) -> str:
    """Ghép toàn bộ ngữ nghĩa của sản phẩm (tên, chất liệu, mô tả, phong cách, bối cảnh, AI context, size) thành văn bản embedding."""
    style_text = ", ".join(style_tags) if style_tags else (", ".join(tag_names) if tag_names else "Chưa gắn")
    occasion_text = ", ".join(occasion_tags) if occasion_tags else "Đa dụng"
    material_text = (product.material or "").strip() or "Chưa cập nhật"
    desc_text = (product.description or "").strip()
    if len(desc_text) > 1000:
        desc_text = desc_text[:1000].rstrip() + "..."

    parts = [
        f"Sản phẩm: {product.name}.",
        f"Danh mục: {category_name or 'Chưa phân loại'}.",
        f"Chất liệu: {material_text}.",
        f"Màu sắc: {variant.color}. Size: {variant.size}.",
        f"Phong cách: {style_text}.",
        f"Bối cảnh: {occasion_text}.",
    ]
    if desc_text and desc_text.lower() != "đang cập nhật":
        parts.append(f"Mô tả sản phẩm: {desc_text}.")
    if ai_context:
        parts.append(f"AI Context: {ai_context}.")
    if size_summary:
        parts.append(f"Bảng size: {size_summary}.")
    return " ".join(parts)


async def sync_embeddings_for_product(db: AsyncSession, product_id: int) -> int:
    """Tạo và cập nhật vector embedding cho toàn bộ biến thể của một sản phẩm."""
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(
            selectinload(Product.category).selectinload(Category.parent).selectinload(Category.parent),
            selectinload(Product.ai_metadata),
            selectinload(Product.variants)
            .selectinload(ProductVariant.variant_tags)
            .selectinload(ProductVariantTag.tag),
        )
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        return 0

    raw_meta = product.ai_metadata
    ai_meta: ProductAiMetadata | None = raw_meta[0] if isinstance(raw_meta, list) and raw_meta else (
        raw_meta if isinstance(raw_meta, ProductAiMetadata) else None
    )
    ai_context = (ai_meta.ai_context or "").strip() if ai_meta else ""
    size_chart_rows = (ai_meta.size_chart or []) if ai_meta else []
    size_summary = ", ".join(
        str(r.get("size") or "").strip()
        for r in size_chart_rows
        if isinstance(r, dict) and str(r.get("size") or "").strip()
    )
    cat_parts: list[str] = []
    cur_cat = product.category
    seen_cat_ids: set[int] = set()
    while cur_cat is not None and cur_cat.id not in seen_cat_ids:
        seen_cat_ids.add(cur_cat.id)
        if cur_cat.name:
            cat_parts.append(cur_cat.name.strip())
        cur_cat = cur_cat.__dict__.get("parent")
    category_name = " - ".join(reversed(cat_parts))

    variant_ids = [v.id for v in product.variants]
    existing_by_vid: dict[int, ProductVariantEmbedding] = {}
    if variant_ids:
        existing_rows = (
            await db.execute(
                select(ProductVariantEmbedding).where(
                    ProductVariantEmbedding.variant_id.in_(variant_ids)
                )
            )
        ).scalars().all()
        existing_by_vid = {row.variant_id: row for row in existing_rows}

    synced_count = 0
    for variant in product.variants:
        all_tags = [vt.tag for vt in variant.variant_tags if vt.tag]
        tag_names = [t.name for t in all_tags]
        style_tags = [t.name for t in all_tags if t.tag_group != "Bối cảnh"]
        occasion_tags = [t.name for t in all_tags if t.tag_group == "Bối cảnh"]
        source_text = _build_variant_source_text(
            product=product,
            variant=variant,
            category_name=category_name,
            ai_context=ai_context,
            tag_names=tag_names,
            style_tags=style_tags,
            occasion_tags=occasion_tags,
            size_summary=size_summary,
        )

        vector = await get_embedding_async(source_text)
        if not vector:
            continue

        existing_emb = existing_by_vid.get(variant.id)
        if existing_emb:
            existing_emb.source_text = source_text
            existing_emb.embedding = vector
            existing_emb.model_name = MODEL_NAME
        else:
            db.add(
                ProductVariantEmbedding(
                    variant_id=variant.id,
                    source_text=source_text,
                    embedding=vector,
                    model_name=MODEL_NAME,
                )
            )
        synced_count += 1

    await db.commit()
    return synced_count


async def schedule_product_embedding_sync(product_id: int) -> None:
    """Task nền dùng AsyncSession riêng để đồng bộ lại embedding sau khi cập nhật sản phẩm hoặc AI info."""
    try:
        async with AsyncSessionLocal() as bg_db:
            await sync_embeddings_for_product(bg_db, product_id)
    except Exception as exc:
        logger.warning("Lỗi đồng bộ background embedding cho product_id=%s: %s", product_id, exc)
