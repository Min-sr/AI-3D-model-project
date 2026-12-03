#backend/app/api/v1/endpoints/ai_admin.py
import logging
import re
import unicodedata
from typing import Annotated, List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_db, get_optional_current_user
from app.api.v1.endpoints.site import DEFAULT_SETTINGS
from app.models.ai import (
    ProductAiMetadata,
    ProductVariantEmbedding,
    ProductVariantTag,
    StyleTag,
)
from app.models.product import Product
from app.models.site import SiteSetting
from app.models.user import User
from app.schemas.ai import (
    ProductAiInfoResponse,
    ProductAiInfoUpdate,
    ProductSizeChartResponse,
    SizeChartRow,
    StyleTagCreate,
    StyleTagResponse,
    VariantTagSummary,
)
from app.services.ai_sync_service import schedule_product_embedding_sync
from app.services.size_advisor import validate_size_chart_rows

logger = logging.getLogger(__name__)
router = APIRouter(tags=["AI Metadata & Style Tags"])


def _slugify(text: str) -> str:
    """Chuyển tên tiếng Việt sang slug chuẩn không dấu."""
    normalized = unicodedata.normalize("NFD", text.strip())
    no_marks = "".join(ch for ch in normalized if unicodedata.category(ch) != "Mn")
    no_marks = no_marks.replace("đ", "d").replace("Đ", "d").lower()
    slug = re.sub(r"[^a-z0-9\s-]", "", no_marks)
    slug = re.sub(r"[\s-]+", "-", slug).strip("-")
    return slug


async def _get_product_with_variants(db: AsyncSession, product_id: int) -> Product:
    stmt = (
        select(Product)
        .where(Product.id == product_id)
        .options(selectinload(Product.variants))
    )
    product = (await db.execute(stmt)).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm.")
    return product


async def _build_product_ai_info(db: AsyncSession, product: Product) -> ProductAiInfoResponse:
    meta = (
        await db.execute(
            select(ProductAiMetadata).where(ProductAiMetadata.product_id == product.id)
        )
    ).scalar_one_or_none()

    variant_ids = [v.id for v in product.variants]
    tags_by_variant: dict[int, list[int]] = {vid: [] for vid in variant_ids}
    embedding_count = 0

    if variant_ids:
        tag_rows = (
            await db.execute(
                select(ProductVariantTag)
                .where(ProductVariantTag.variant_id.in_(variant_ids))
                .order_by(ProductVariantTag.tag_id.asc())
            )
        ).scalars().all()
        for row in tag_rows:
            tags_by_variant.setdefault(row.variant_id, []).append(row.tag_id)

        embedding_count = (
            await db.execute(
                select(func.count(ProductVariantEmbedding.variant_id)).where(
                    ProductVariantEmbedding.variant_id.in_(variant_ids)
                )
            )
        ).scalar_one()

    sorted_variants = sorted(product.variants, key=lambda v: v.id)
    variant_summaries = [
        VariantTagSummary(
            variant_id=v.id,
            sku=v.sku,
            color=v.color,
            size=v.size,
            tag_ids=tags_by_variant.get(v.id, []),
        )
        for v in sorted_variants
    ]

    parsed_rows = [SizeChartRow(**row) for row in (meta.size_chart if meta else [])]
    return ProductAiInfoResponse(
        product_id=product.id,
        ai_context=meta.ai_context if meta else "",
        size_chart=parsed_rows,
        variants=variant_summaries,
        embedding_count=int(embedding_count or 0),
        updated_at=meta.updated_at if meta else None,
    )


@router.get(
    "/style-tags/",
    response_model=List[StyleTagResponse],
    summary="Danh sách toàn bộ Style Tags (cặp đối lập, phong cách, bối cảnh)",
)
async def list_style_tags(db: Annotated[AsyncSession, Depends(get_db)]):
    rows = (await db.execute(select(StyleTag).order_by(StyleTag.id.asc()))).scalars().all()
    return rows


@router.post(
    "/admin/style-tags",
    response_model=StyleTagResponse,
    status_code=status.HTTP_201_CREATED,
    summary="[Admin] Thêm mới tag Phong cách hoặc Bối cảnh",
)
async def create_style_tag(
    payload: StyleTagCreate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    clean_name = payload.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Tên tag không được để trống.")

    slug = _slugify(clean_name)
    if not slug:
        raise HTTPException(status_code=400, detail="Tên tag không hợp lệ để tạo slug.")

    duplicate = (
        await db.execute(
            select(StyleTag).where(
                or_(
                    func.lower(StyleTag.name) == clean_name.lower(),
                    StyleTag.slug == slug,
                )
            )
        )
    ).scalar_one_or_none()
    if duplicate:
        raise HTTPException(status_code=400, detail="Tag hoặc slug đã tồn tại trong hệ thống.")

    new_tag = StyleTag(
        name=clean_name,
        slug=slug,
        tag_group=payload.tag_group,
        pair_key=None,
        opposite_tag_id=None,
    )
    db.add(new_tag)
    await db.commit()
    await db.refresh(new_tag)
    return new_tag


@router.delete(
    "/admin/style-tags/{tag_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="[Admin] Xóa tag Phong cách / Bối cảnh (chặn xóa 5 cặp đối lập cốt lõi)",
)
async def delete_style_tag(
    tag_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    tag = (await db.execute(select(StyleTag).where(StyleTag.id == tag_id))).scalar_one_or_none()
    if not tag:
        raise HTTPException(status_code=404, detail="Không tìm thấy tag.")

    if tag.id <= 10 or tag.tag_group == "Cặp đối lập" or tag.pair_key is not None:
        raise HTTPException(
            status_code=400,
            detail="Không thể xóa tag thuộc 5 cặp thuộc tính đối lập cốt lõi.",
        )

    await db.delete(tag)
    await db.commit()


@router.get(
    "/admin/products/{product_id}/ai-info",
    response_model=ProductAiInfoResponse,
    summary="[Admin] Lấy thông tin AI, bảng size và style tags theo biến thể",
)
async def get_product_ai_info(
    product_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    product = await _get_product_with_variants(db, product_id)
    return await _build_product_ai_info(db, product)


@router.patch(
    "/admin/products/{product_id}/ai-info",
    response_model=ProductAiInfoResponse,
    summary="[Admin] Cập nhật thông tin AI, bảng size riêng & tags cho biến thể",
)
async def update_product_ai_info(
    product_id: int,
    payload: ProductAiInfoUpdate,
    background_tasks: BackgroundTasks,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    product = await _get_product_with_variants(db, product_id)
    valid_variant_ids = {v.id for v in product.variants}

    # Kiểm tra các variant_id đều thuộc sản phẩm này
    requested_tag_ids: set[int] = set()
    for assignment in payload.variant_tags:
        if assignment.variant_id not in valid_variant_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Biến thể ID={assignment.variant_id} không thuộc sản phẩm ID={product_id}.",
            )
        requested_tag_ids.update(assignment.tag_ids)

    tags_by_id: dict[int, StyleTag] = {}
    if requested_tag_ids:
        found_tags = (
            await db.execute(select(StyleTag).where(StyleTag.id.in_(requested_tag_ids)))
        ).scalars().all()
        tags_by_id = {t.id: t for t in found_tags}
        missing_ids = sorted(requested_tag_ids - set(tags_by_id.keys()))
        if missing_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Không tìm thấy style_tag với ID: {missing_ids}.",
            )

    # Kiểm tra xung đột cặp đối lập trên từng biến thể
    normalized_assignments: list[tuple[int, list[int]]] = []
    for assignment in payload.variant_tags:
        dedup_ids = list(dict.fromkeys(assignment.tag_ids))
        selected_set = set(dedup_ids)
        seen_pair_keys: dict[str, StyleTag] = {}

        for tid in dedup_ids:
            tag = tags_by_id[tid]
            if tag.opposite_tag_id and tag.opposite_tag_id in selected_set:
                opp_name = tags_by_id[tag.opposite_tag_id].name
                raise HTTPException(
                    status_code=400,
                    detail=f"Biến thể không thể gắn đồng thời hai tag đối lập ({tag.name} / {opp_name}).",
                )
            if tag.pair_key:
                prev_tag = seen_pair_keys.get(tag.pair_key)
                if prev_tag and prev_tag.id != tag.id:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Biến thể không thể chọn trùng cặp thuộc tính đối lập ({prev_tag.name} / {tag.name}).",
                    )
                seen_pair_keys[tag.pair_key] = tag

        normalized_assignments.append((assignment.variant_id, dedup_ids))

    # Upsert product_ai_metadata
    serialized_chart = [row.model_dump() for row in payload.size_chart]
    chart_errors = validate_size_chart_rows(serialized_chart)
    if chart_errors:
        raise HTTPException(status_code=400, detail=chart_errors[0])
    meta = (
        await db.execute(
            select(ProductAiMetadata).where(ProductAiMetadata.product_id == product.id)
        )
    ).scalar_one_or_none()
    if meta:
        meta.ai_context = payload.ai_context.strip()
        meta.size_chart = serialized_chart
    else:
        db.add(
            ProductAiMetadata(
                product_id=product.id,
                ai_context=payload.ai_context.strip(),
                size_chart=serialized_chart,
            )
        )

    # Cập nhật tags cho các biến thể được gửi lên
    for variant_id, tag_ids in normalized_assignments:
        await db.execute(
            delete(ProductVariantTag).where(ProductVariantTag.variant_id == variant_id)
        )
        for tid in tag_ids:
            db.add(ProductVariantTag(variant_id=variant_id, tag_id=tid))

    await db.commit()

    # Kích hoạt đồng bộ vector embedding ở background để tránh timeout cho Admin UI
    background_tasks.add_task(schedule_product_embedding_sync, product.id)

    return await _build_product_ai_info(db, product)


@router.get(
    "/products/{product_id}/size-chart",
    response_model=ProductSizeChartResponse,
    summary="Lấy bảng size sản phẩm (ưu tiên bảng riêng, fallback về cấu hình chuẩn)",
)
async def get_product_size_chart(
    product_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User | None, Depends(get_optional_current_user)],
):
    prod = (
        await db.execute(select(Product).where(Product.id == product_id))
    ).scalar_one_or_none()
    if not prod or prod.deleted_at is not None or (
        prod.status != "ACTIVE"
        and (not current_user or current_user.role.lower() != "admin")
    ):
        raise HTTPException(status_code=404, detail="Không tìm thấy sản phẩm.")

    meta = (
        await db.execute(
            select(ProductAiMetadata).where(ProductAiMetadata.product_id == product_id)
        )
    ).scalar_one_or_none()

    if meta and meta.size_chart:
        return ProductSizeChartResponse(
            product_id=product_id,
            source="product",
            unit="cm / kg",
            rows=[SizeChartRow(**row) for row in meta.size_chart],
        )

    default_row = (
        await db.execute(select(SiteSetting).where(SiteSetting.key == "size_chart_default"))
    ).scalar_one_or_none()
    fallback = dict(DEFAULT_SETTINGS["size_chart_default"])
    if default_row and isinstance(default_row.value, dict):
        fallback = {**fallback, **default_row.value}

    return ProductSizeChartResponse(
        product_id=product_id,
        source="default",
        unit=str(fallback.get("unit") or "cm / kg"),
        rows=[SizeChartRow(**row) for row in (fallback.get("rows") or [])],
    )
