import re
from typing import Annotated, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_db
from app.api.v1.endpoints.site import DEFAULT_SETTINGS
from app.core.rate_limit import limiter
from app.models.ai import (
    ProductAiMetadata,
    ProductVariantEmbedding,
    ProductVariantTag,
    StyleTag,
)
from app.models.product import Category, Product, ProductVariant
from app.models.site import SiteSetting
from app.services.embedding_service import (
    MODEL_NAME as EMBEDDING_MODEL_NAME,
    get_embedding_async,
)
from app.services.llm_service import (
    ParsedIntent,
    check_ollama_status,
    generate_stylist_reply,
    parse_user_query,
)
from app.services.media_helpers import get_primary_image_url
from app.services.pricing import calculate_effective_unit_price, effective_price_sql_expr
from app.services.size_advisor import recommend_size_from_rows

router = APIRouter(prefix="/ai", tags=["AI Client"])


class SearchQuery(BaseModel):
    query: str
    limit: int = Field(5, ge=1, le=20)
    only_in_stock: bool = True
    exclude_material: Optional[str] = None
    material: Optional[str] = None
    color: Optional[str] = None
    tag_ids: Optional[List[int]] = None
    exclude_tag_ids: Optional[List[int]] = None
    max_price: Optional[float] = None


class ProductSearchResult(BaseModel):
    variant_id: int
    product_id: int
    name: str
    slug: str
    color: str
    size: str
    price: float
    stock: int
    material: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    tags: List[str] = Field(default_factory=list)
    ai_context: Optional[str] = None
    distance: float


class ParseQueryRequest(BaseModel):
    query: str


class ParseQueryResponse(ParsedIntent):
    tag_ids: List[int] = Field(default_factory=list)
    exclude_tag_ids: List[int] = Field(default_factory=list)


class AiStatusResponse(BaseModel):
    embedding_model: str
    embeddings_count: int
    style_tags_count: int
    ollama_online: bool
    ollama_url: str
    configured_model: str
    model_ready: bool
    available_models: List[str] = Field(default_factory=list)


class SizeEvaluationItem(BaseModel):
    size: str
    fit_level: Literal["fit", "tight", "loose"]
    fit_status: str
    message: str


class SizeAdviceRequest(BaseModel):
    product_id: Optional[int] = None
    height_cm: Optional[float] = Field(None, ge=100, le=230)
    weight_kg: Optional[float] = Field(None, ge=25, le=200)
    chest_cm: Optional[float] = Field(None, ge=50, le=180)
    waist_cm: Optional[float] = Field(None, ge=40, le=180)
    hip_cm: Optional[float] = Field(None, ge=50, le=180)
    selected_size: Optional[str] = Field(None, max_length=20)
    fit_pref: Optional[str] = Field("Vừa vặn", max_length=30)
    product_type: Optional[Literal["TOP", "BOTTOM", "SET"]] = None


class SizeAdviceResult(BaseModel):
    recommended_size: str
    ideal_size: Optional[str] = None
    recommended_size_exists: bool = True
    available_sizes: list[str] = Field(default_factory=list)
    note: Optional[str] = None
    fit_reason: str
    fit_status: str = "Vừa vặn"
    fit_level: Literal["fit", "tight", "loose"] = "fit"
    message: Optional[str] = None
    bmi: Optional[float] = None
    bmi_category: Optional[str] = None
    warning: Optional[str] = None
    warning_level: Literal["none", "warning", "danger"] = "none"
    needs_direct_try: bool = False
    product_type: Optional[Literal["TOP", "BOTTOM", "SET"]] = None
    fit_pref: Optional[str] = "Vừa vặn"
    size_ao: Optional[str] = None
    size_quan: Optional[str] = None
    b_chuan: Optional[float] = None
    e_chuan: Optional[float] = None
    p_chuan: Optional[float] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    chest_cm: Optional[float] = None
    waist_cm: Optional[float] = None
    hip_cm: Optional[float] = None
    size_fits: dict[str, SizeEvaluationItem] = Field(default_factory=dict)
    source: Literal["product", "default"]


class ChatHistoryItem(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=1000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    product_id: Optional[int] = None
    limit: int = Field(4, ge=1, le=10)
    history: List[ChatHistoryItem] = Field(default_factory=list, max_length=20)


class ChatResponse(BaseModel):
    reply: str
    parsed: ParseQueryResponse
    suggested_products: List[ProductSearchResult] = Field(default_factory=list)
    size_advice: Optional[SizeAdviceResult] = None
    reply_source: Literal["ollama", "template_fallback"]


async def _load_effective_size_rows(
    db: AsyncSession,
    product_id: Optional[int],
) -> tuple[list[dict], Literal["product", "default"]]:
    if product_id is not None:
        meta = (
            await db.execute(
                select(ProductAiMetadata).where(ProductAiMetadata.product_id == product_id)
            )
        ).scalar_one_or_none()
        if meta and meta.size_chart:
            return list(meta.size_chart), "product"

    default_row = (
        await db.execute(select(SiteSetting).where(SiteSetting.key == "size_chart_default"))
    ).scalar_one_or_none()
    fallback = dict(DEFAULT_SETTINGS["size_chart_default"])
    if default_row and isinstance(default_row.value, dict):
        fallback = {**fallback, **default_row.value}
    return list(fallback.get("rows") or []), "default"


async def _resolve_size_advice(
    db: AsyncSession,
    product_id: Optional[int],
    height_cm: Optional[float],
    weight_kg: Optional[float],
    chest_cm: Optional[float] = None,
    waist_cm: Optional[float] = None,
    hip_cm: Optional[float] = None,
    selected_size: Optional[str] = None,
    fit_pref: Optional[str] = "Vừa vặn",
    product_type: Optional[Literal["TOP", "BOTTOM", "SET"]] = None,
) -> Optional[SizeAdviceResult]:
    if (
        height_cm is None
        and weight_kg is None
        and chest_cm is None
        and waist_cm is None
        and hip_cm is None
    ):
        return None
    rows, source = await _load_effective_size_rows(db, product_id)

    category_name: Optional[str] = None
    product_name: Optional[str] = None
    available_sizes: list[str] = []
    if product_id is not None:
        prod = (
            await db.execute(
                select(Product)
                .where(Product.id == product_id)
                .options(
                    selectinload(Product.category).selectinload(Category.parent),
                    selectinload(Product.variants),
                )
            )
        ).scalar_one_or_none()
        if prod:
            product_name = prod.name
            if prod.category:
                category_name = (
                    f"{prod.category.parent.name} {prod.category.name}"
                    if prod.category.parent
                    else prod.category.name
                )
            seen_sizes: set[str] = set()
            for v in prod.variants or []:
                if getattr(v, "status", "ACTIVE") != "ACTIVE":
                    continue
                s = str(getattr(v, "size", "") or "").strip()
                if s and s.upper() != "NONE" and s.upper() not in seen_sizes:
                    seen_sizes.add(s.upper())
                    available_sizes.append(s)

    rec = recommend_size_from_rows(
        rows,
        height_cm,
        weight_kg,
        chest_cm=chest_cm,
        waist_cm=waist_cm,
        hip_cm=hip_cm,
        selected_size=selected_size,
        fit_pref=fit_pref,
        product_type=product_type,
        category_name=category_name,
        product_name=product_name,
        available_sizes=available_sizes or None,
    )
    if not rec:
        return None
    return SizeAdviceResult(**rec, source=source)


async def _query_variant_candidates(
    db: AsyncSession,
    *,
    query_vec: list[float],
    fetch_limit: int,
    only_in_stock: bool,
    exclude_material: Optional[str],
    material: Optional[str],
    color: Optional[str],
    tag_ids: Optional[List[int]],
    exclude_tag_ids: Optional[List[int]],
    max_price: Optional[float],
    preferred_size: Optional[str] = None,
    deduplicate_products: bool = False,
) -> list[ProductSearchResult]:
    vec_str = "[" + ",".join(f"{float(v):.8f}" for v in query_vec) + "]"

    conditions = ["p.status = 'ACTIVE'"]
    params: dict[str, object] = {"vec": vec_str, "limit": fetch_limit}

    if only_in_stock:
        conditions.append("pv.stock > 0 AND pv.status = 'ACTIVE'")

    if max_price is not None:
        conditions.append(f"{effective_price_sql_expr('p')} <= :max_price")
        params["max_price"] = max_price

    if exclude_material and exclude_material.strip():
        conditions.append(
            "LOWER(COALESCE(p.material, '')) NOT LIKE :exclude_mat "
            "AND LOWER(COALESCE(p.name, '')) NOT LIKE :exclude_mat"
        )
        params["exclude_mat"] = f"%{exclude_material.strip().lower()}%"

    if material and material.strip():
        conditions.append(
            "(LOWER(COALESCE(p.material, '')) LIKE :req_mat "
            "OR LOWER(COALESCE(p.name, '')) LIKE :req_mat)"
        )
        params["req_mat"] = f"%{material.strip().lower()}%"

    if color and color.strip():
        conditions.append("LOWER(pv.color) LIKE :req_color")
        params["req_color"] = f"%{color.strip().lower()}%"

    if tag_ids:
        conditions.append(
            "EXISTS (SELECT 1 FROM product_variant_tags pvt "
            "WHERE pvt.variant_id = pv.id AND pvt.tag_id = ANY(:tag_ids))"
        )
        params["tag_ids"] = tag_ids

    if exclude_tag_ids:
        conditions.append(
            "NOT EXISTS (SELECT 1 FROM product_variant_tags pvt "
            "WHERE pvt.variant_id = pv.id AND pvt.tag_id = ANY(:exclude_tag_ids))"
        )
        params["exclude_tag_ids"] = exclude_tag_ids

    where_clause = " AND ".join(conditions)
    if tag_ids:
        matched_tags_expr = (
            "COALESCE(("
            "SELECT COUNT(DISTINCT pvt.tag_id) "
            "FROM product_variant_tags pvt "
            "WHERE pvt.variant_id = pv.id AND pvt.tag_id = ANY(:tag_ids)"
            "), 0)"
        )
        inner_tag_order = f"{matched_tags_expr} DESC, "
        outer_tag_order = "matched_tags DESC, "
    else:
        matched_tags_expr = "0"
        inner_tag_order = ""
        outer_tag_order = ""

    if deduplicate_products:
        size_order = ""
        if preferred_size and preferred_size.strip():
            params["pref_size"] = preferred_size.strip().upper()
            size_order = "CASE WHEN UPPER(TRIM(pv.size)) = :pref_size THEN 0 ELSE 1 END, "
        raw_sql = text(
            f"""
            SELECT variant_id, distance
            FROM (
                SELECT DISTINCT ON (p.id)
                    e.variant_id,
                    (e.embedding <=> CAST(:vec AS vector)) AS distance,
                    {matched_tags_expr} AS matched_tags
                FROM product_variant_embeddings e
                JOIN product_variants pv ON pv.id = e.variant_id
                JOIN products p ON p.id = pv.product_id
                WHERE {where_clause}
                ORDER BY p.id, {size_order}{inner_tag_order}(e.embedding <=> CAST(:vec AS vector)) ASC
            ) AS deduped
            ORDER BY {outer_tag_order}distance ASC
            LIMIT :limit
            """
        )
    else:
        raw_sql = text(
            f"""
            SELECT e.variant_id, (e.embedding <=> CAST(:vec AS vector)) AS distance
            FROM product_variant_embeddings e
            JOIN product_variants pv ON pv.id = e.variant_id
            JOIN products p ON p.id = pv.product_id
            WHERE {where_clause}
            ORDER BY {inner_tag_order}distance ASC
            LIMIT :limit
            """
        )

    rows = (await db.execute(raw_sql, params)).fetchall()
    if not rows:
        return []

    variant_ids = [row.variant_id for row in rows]
    detail_stmt = (
        select(ProductVariant)
        .where(ProductVariant.id.in_(variant_ids))
        .options(
            selectinload(ProductVariant.product).selectinload(Product.images),
            selectinload(ProductVariant.product).selectinload(Product.ai_metadata),
            selectinload(ProductVariant.variant_tags).selectinload(ProductVariantTag.tag),
        )
    )
    variants = (await db.execute(detail_stmt)).scalars().all()
    variant_map = {v.id: v for v in variants}

    # Nếu cần gộp theo sản phẩm và có size gợi ý, ưu tiên chọn biến thể đúng size đó
    distance_by_vid = {row.variant_id: float(row.distance) for row in rows}
    ordered_vids = [row.variant_id for row in rows]

    if preferred_size and deduplicate_products:
        pref_upper = preferred_size.strip().upper()
        ordered_vids.sort(
            key=lambda vid: (
                0 if (variant_map.get(vid) and variant_map[vid].size.strip().upper() == pref_upper) else 1,
                distance_by_vid.get(vid, 99.0),
            )
        )

    results: list[ProductSearchResult] = []
    seen_products: set[int] = set()
    for vid in ordered_vids:
        v = variant_map.get(vid)
        if not v or not v.product:
            continue
        if deduplicate_products:
            if v.product.id in seen_products:
                continue
            seen_products.add(v.product.id)

        img_url = get_primary_image_url(v.product.images)
        tag_names = [vt.tag.name for vt in v.variant_tags if vt.tag]
        raw_meta = v.product.ai_metadata
        meta = raw_meta[0] if isinstance(raw_meta, list) and raw_meta else raw_meta
        ai_ctx = (meta.ai_context or "").strip() if isinstance(meta, ProductAiMetadata) else None
        raw_desc = (v.product.description or "").strip()
        desc_snippet = raw_desc[:500].rstrip() if raw_desc else None

        results.append(
            ProductSearchResult(
                variant_id=v.id,
                product_id=v.product.id,
                name=v.product.name,
                slug=v.product.slug,
                color=v.color,
                size=v.size,
                price=calculate_effective_unit_price(v.product),
                stock=int(v.stock),
                material=v.product.material,
                description=desc_snippet,
                image_url=img_url,
                tags=tag_names,
                ai_context=ai_ctx or None,
                distance=distance_by_vid[vid],
            )
        )

    return results


async def _load_context_product_result(
    db: AsyncSession,
    product_id: int,
    preferred_size: Optional[str] = None,
) -> Optional[ProductSearchResult]:
    """Lấy biến thể còn hàng của sản phẩm khách đang xem để AI đọc chất liệu & mô tả trực tiếp."""
    stmt = (
        select(Product)
        .where(Product.id == product_id, Product.status == "ACTIVE")
        .options(
            selectinload(Product.images),
            selectinload(Product.ai_metadata),
            selectinload(Product.variants)
            .selectinload(ProductVariant.variant_tags)
            .selectinload(ProductVariantTag.tag),
        )
    )
    prod = (await db.execute(stmt)).scalar_one_or_none()
    if not prod:
        return None
    active_vars = [v for v in prod.variants if v.status == "ACTIVE" and int(v.stock or 0) > 0]
    if not active_vars:
        return None
    if preferred_size:
        pref_upper = preferred_size.strip().upper()
        active_vars.sort(key=lambda v: 0 if v.size.strip().upper() == pref_upper else 1)
    v = active_vars[0]

    img_url = get_primary_image_url(prod.images)
    tag_names = [vt.tag.name for vt in v.variant_tags if vt.tag]
    raw_meta = prod.ai_metadata
    meta = raw_meta[0] if isinstance(raw_meta, list) and raw_meta else raw_meta
    ai_ctx = (meta.ai_context or "").strip() if isinstance(meta, ProductAiMetadata) else None
    raw_desc = (prod.description or "").strip()

    return ProductSearchResult(
        variant_id=v.id,
        product_id=prod.id,
        name=prod.name,
        slug=prod.slug,
        color=v.color,
        size=v.size,
        price=calculate_effective_unit_price(prod),
        stock=int(v.stock),
        material=prod.material,
        description=raw_desc[:500].rstrip() if raw_desc else None,
        image_url=img_url,
        tags=tag_names,
        ai_context=ai_ctx or None,
        distance=0.0,
    )


@router.post(
    "/search",
    response_model=List[ProductSearchResult],
    summary="Tìm kiếm sản phẩm theo ngữ nghĩa bằng AI (RAG + pgvector)",
)
async def semantic_search(
    payload: SearchQuery,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    if not payload.query or not payload.query.strip():
        return []

    try:
        query_vec = await get_embedding_async(payload.query)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    if not query_vec:
        return []

    return await _query_variant_candidates(
        db,
        query_vec=query_vec,
        fetch_limit=payload.limit,
        only_in_stock=payload.only_in_stock,
        exclude_material=payload.exclude_material,
        material=payload.material,
        color=payload.color,
        tag_ids=payload.tag_ids,
        exclude_tag_ids=payload.exclude_tag_ids,
        max_price=payload.max_price,
    )


@router.get(
    "/status",
    response_model=AiStatusResponse,
    summary="Kiểm tra trạng thái hệ thống AI (Embedding, pgvector, Ollama Local LLM)",
)
async def get_ai_status(db: Annotated[AsyncSession, Depends(get_db)]):
    emb_count = (
        await db.execute(select(func.count(ProductVariantEmbedding.variant_id)))
    ).scalar_one()
    tag_count = (await db.execute(select(func.count(StyleTag.id)))).scalar_one()
    ollama_info = await check_ollama_status()
    return AiStatusResponse(
        embedding_model=EMBEDDING_MODEL_NAME,
        embeddings_count=int(emb_count or 0),
        style_tags_count=int(tag_count or 0),
        **ollama_info,
    )


@router.post(
    "/parse",
    response_model=ParseQueryResponse,
    summary="Phân tích câu hỏi tiếng Việt sang JSON tham số (Ollama Qwen2.5-0.5B / Fallback)",
)
async def parse_query_endpoint(
    payload: ParseQueryRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    if not payload.query or not payload.query.strip():
        raise HTTPException(status_code=400, detail="Vui lòng nhập nội dung câu hỏi.")

    all_tags = (await db.execute(select(StyleTag))).scalars().all()
    tag_name_to_id = {t.name: t.id for t in all_tags}
    available_names = [t.name for t in all_tags]

    parsed = await parse_user_query(payload.query, available_tag_names=available_names)
    tag_ids = [tag_name_to_id[name] for name in parsed.tags if name in tag_name_to_id]
    exclude_tag_ids = [
        tag_name_to_id[name] for name in parsed.exclude_tags if name in tag_name_to_id
    ]
    return ParseQueryResponse(
        **parsed.model_dump(),
        tag_ids=tag_ids,
        exclude_tag_ids=exclude_tag_ids,
    )


@router.post(
    "/size-advice",
    response_model=Optional[SizeAdviceResult],
    summary="Tư vấn chọn Size theo chiều cao, cân nặng, BMI & 3 vòng dựa trên bảng Size",
)
async def size_advice_endpoint(
    payload: SizeAdviceRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    if payload.height_cm is None and payload.weight_kg is None:
        raise HTTPException(
            status_code=400,
            detail="Vui lòng nhập chiều cao (cm) và cân nặng (kg).",
        )
    return await _resolve_size_advice(
        db,
        product_id=payload.product_id,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        chest_cm=payload.chest_cm,
        waist_cm=payload.waist_cm,
        hip_cm=payload.hip_cm,
        selected_size=payload.selected_size,
        fit_pref=payload.fit_pref,
        product_type=payload.product_type,
    )


async def _extract_cheaper_reference_price(
    db: AsyncSession,
    message: str,
    history: list[dict[str, str]],
    product_id: Optional[int],
) -> Optional[float]:
    """Khi khách chỉ nói 'rẻ hơn' không kèm số, lấy giá sản phẩm vừa xem/vừa gợi ý làm ngưỡng trần."""
    lower = message.lower()
    if not any(
        cue in lower
        for cue in ("rẻ hơn", "thấp hơn", "giá mềm hơn", "ít tiền hơn", "rẻ chút", "rẻ nữa")
    ):
        return None

    for h in reversed(history):
        if h.get("role") != "assistant":
            continue
        matches = re.findall(r"(\d{1,3}(?:[.,]\d{3})+)\s*đ", str(h.get("content") or ""), flags=re.IGNORECASE)
        prices = []
        for raw in matches:
            try:
                val = float(raw.replace(".", "").replace(",", ""))
                if val > 0:
                    prices.append(val)
            except ValueError:
                continue
        if prices:
            return max(1_000.0, min(prices) - 1_000.0)

    if product_id is not None:
        prod = (
            await db.execute(select(Product).where(Product.id == product_id, Product.status == "ACTIVE"))
        ).scalar_one_or_none()
        if prod is not None:
            eff = calculate_effective_unit_price(prod)
            if eff > 0:
                return max(1_000.0, eff - 1_000.0)
    return None


@router.post(
    "/chat",
    response_model=ChatResponse,
    summary="Trợ lý Thời trang AI Stylist (NLU -> RAG pgvector -> Tư vấn Size -> Phản hồi thực tế)",
)
@limiter.limit("20/minute")
async def ai_stylist_chat(
    request: Request,
    payload: ChatRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    clean_message = payload.message.strip()
    if not clean_message:
        raise HTTPException(status_code=400, detail="Vui lòng nhập câu hỏi.")

    # Bước 1: Phân tích ý định & ràng buộc bằng Ollama LoRA (hoặc rule fallback)
    all_tags = (await db.execute(select(StyleTag))).scalars().all()
    tag_name_to_id = {t.name: t.id for t in all_tags}
    available_names = [t.name for t in all_tags]

    history_payload = [h.model_dump() for h in payload.history[-6:]]
    parsed = await parse_user_query(
        clean_message,
        available_tag_names=available_names,
        history=history_payload,
    )
    if parsed.max_price is None:
        ref_max = await _extract_cheaper_reference_price(
            db, clean_message, history_payload, payload.product_id
        )
        if ref_max is not None:
            parsed.max_price = ref_max
    tag_ids = [tag_name_to_id[name] for name in parsed.tags if name in tag_name_to_id]
    exclude_tag_ids = [
        tag_name_to_id[name] for name in parsed.exclude_tags if name in tag_name_to_id
    ]
    parsed_resp = ParseQueryResponse(
        **parsed.model_dump(),
        tag_ids=tag_ids,
        exclude_tag_ids=exclude_tag_ids,
    )

    # Bước 2: Tư vấn Size trước nếu khách có cung cấp số đo để ưu tiên biến thể đúng size
    size_advice = await _resolve_size_advice(
        db,
        product_id=payload.product_id,
        height_cm=parsed.height_cm,
        weight_kg=parsed.weight_kg,
    )

    # Bước 3: RAG pgvector tìm sản phẩm thật đang ACTIVE & còn tồn kho
    suggested: list[ProductSearchResult] = []
    should_search = parsed.intent != "general_chat" or any(
        [tag_ids, parsed.color, parsed.material, parsed.exclude_material, parsed.max_price]
    )

    if should_search:
        search_text = parsed.search_query or clean_message
        prev_user_msgs = [h["content"].strip() for h in history_payload if h["role"] == "user" and h["content"].strip()]
        is_topic_switch = any(
            cue in clean_message.lower()
            for cue in ("thôi", "đổi", "sang", "chuyển", "mẫu khác", "kiểu khác")
        )
        if (
            prev_user_msgs
            and not is_topic_switch
            and not tag_ids
            and not parsed.material
            and not parsed.exclude_material
            and (parsed.color or parsed.max_price or parsed.height_cm or parsed.weight_kg)
            and len(clean_message.split()) <= 8
        ):
            search_text = f"{prev_user_msgs[-1]} {search_text}"

        try:
            query_vec = await get_embedding_async(search_text)
        except RuntimeError:
            query_vec = []

        if query_vec:
            pref_size = size_advice.recommended_size if size_advice else None
            fetch_cap = max(payload.limit, 4) if payload.product_id is None else max(payload.limit + 1, 5)

            # Lượt 1: Khớp chặt theo tags + chất liệu + màu sắc + điều kiện phủ định
            suggested = await _query_variant_candidates(
                db,
                query_vec=query_vec,
                fetch_limit=fetch_cap,
                only_in_stock=True,
                exclude_material=parsed.exclude_material,
                material=parsed.material,
                color=parsed.color,
                tag_ids=tag_ids or None,
                exclude_tag_ids=exclude_tag_ids or None,
                max_price=parsed.max_price,
                preferred_size=pref_size,
                deduplicate_products=True,
            )

            # Lượt 2: Nếu filter tag/màu/chất liệu cứng không ra kết quả, nới tag/màu nhưng giữ chặt ràng buộc phủ định & giá
            if not suggested and (tag_ids or parsed.color or parsed.material):
                suggested = await _query_variant_candidates(
                    db,
                    query_vec=query_vec,
                    fetch_limit=fetch_cap,
                    only_in_stock=True,
                    exclude_material=parsed.exclude_material,
                    material=None,
                    color=None,
                    tag_ids=None,
                    exclude_tag_ids=exclude_tag_ids or None,
                    max_price=parsed.max_price,
                    preferred_size=pref_size,
                    deduplicate_products=True,
                )

            suggested = suggested[: payload.limit]

    # Nếu khách đang đứng ở trang sản phẩm cụ thể, ưu tiên đưa đúng sản phẩm đó lên đầu tài liệu tư vấn
    if payload.product_id is not None and parsed.intent != "general_chat":
        pref_size = size_advice.recommended_size if size_advice else None
        ctx_item = await _load_context_product_result(db, payload.product_id, pref_size)
        if ctx_item is not None:
            suggested = [ctx_item] + [s for s in suggested if s.product_id != ctx_item.product_id]
            suggested = suggested[: payload.limit]

    # Nếu chưa có size_advice theo product_id nhưng tìm thấy sản phẩm khớp có bảng size riêng, tính lại theo sản phẩm top 1
    if (
        (parsed.height_cm is not None or parsed.weight_kg is not None)
        and payload.product_id is None
        and suggested
    ):
        refined_size = await _resolve_size_advice(
            db,
            product_id=suggested[0].product_id,
            height_cm=parsed.height_cm,
            weight_kg=parsed.weight_kg,
        )
        if refined_size:
            size_advice = refined_size

    # Bước 4: Sinh câu trả lời tư vấn dựa hoàn toàn trên dữ liệu thật vừa truy vấn
    reply_text, reply_source = await generate_stylist_reply(
        clean_message,
        parsed,
        [item.model_dump() for item in suggested],
        size_advice.model_dump() if size_advice else None,
        history=history_payload,
    )

    return ChatResponse(
        reply=reply_text,
        parsed=parsed_resp,
        suggested_products=suggested,
        size_advice=size_advice,
        reply_source=reply_source,
    )
