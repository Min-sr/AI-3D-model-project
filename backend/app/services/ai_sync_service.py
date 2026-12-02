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
from app.models.product import Product, ProductVariant
from app.services.embedding_service import MODEL_NAME, get_embedding_async

logger = logging.getLogger(__name__)


def _build_variant_source_text(
    product: Product,
    variant: ProductVariant,
    category_name: str,
    ai_context: str,
    tag_names: list[str],
) -> str:
    """Ghép toàn bộ ngữ nghĩa của sản phẩm (gồm tên, chất liệu, mô tả 1000 ký tự, AI context) thành văn bản embedding."""
    tags_text = ", ".join(tag_names) if tag_names else "Chưa gắn tag"
    material_text = (product.material or "").strip() or "Chưa cập nhật"
    desc_text = (product.description or "").strip()
    if len(desc_text) > 1000:
        desc_text = desc_text[:1000].rstrip() + "..."

    parts = [
        f"Sản phẩm: {product.name}.",
        f"Danh mục: {category_name or 'Chưa phân loại'}.",
        f"Chất liệu: {material_text}.",
        f"Màu sắc: {variant.color}. Size: {variant.size}.",
        f"Phong cách/Bối cảnh: {tags_text}.",
    ]
    if desc_text:
        parts.append(f"Mô tả sản phẩm: {desc_text}.")
    if ai_context:
        parts.append(f"Thông tin thêm cho AI: {ai_context}")
    return " ".join(parts)


async def sync_embeddings_for_product(db: AsyncSession, product_id: int) -> int:
    """Tạo và cập nhật vector embedding cho toàn bộ biến thể của một sản phẩm."""
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(
            selectinload(Product.category),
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
    category_name = product.category.name if product.category else ""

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
        tag_names = [vt.tag.name for vt in variant.variant_tags if vt.tag]
        source_text = _build_variant_source_text(
            product=product,
            variant=variant,
            category_name=category_name,
            ai_context=ai_context,
            tag_names=tag_names,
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
