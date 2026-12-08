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
from app.models.site import CmsPage, SiteSetting
from app.services.embedding_service import (
    MODEL_NAME as EMBEDDING_MODEL_NAME,
    get_embedding_async,
)
from app.services.llm_service import (
    DISLIKE_CUES,
    ParsedIntent,
    _rule_based_parse,
    check_ollama_status,
    detect_policy_topic,
    generate_stylist_reply,
    get_conflicting_tags,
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
    item_type: Optional[str] = None
    exclude_material: Optional[str] = None
    material: Optional[str] = None
    color: Optional[str] = None
    tag_ids: Optional[List[int]] = None
    exclude_tag_ids: Optional[List[int]] = None
    max_price: Optional[float] = None
    only_new: bool = False
    gender: Optional[Literal["male", "female"]] = None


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
    gender: Optional[Literal["male", "female", "unisex"]] = None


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
    match_level: Literal["exact", "relaxed_attributes", "similar_style", "none"] = "exact"


async def _load_effective_size_rows(
    db: AsyncSession,
    product_id: Optional[int],
    gender: Optional[str] = None,
) -> tuple[list[dict], Literal["product", "default"]]:
    if product_id is not None:
        meta = (
            await db.execute(
                select(ProductAiMetadata).where(ProductAiMetadata.product_id == product_id)
            )
        ).scalar_one_or_none()
        if meta and meta.size_chart:
            return list(meta.size_chart), "product"

    setting_key = "size_chart_default"
    if gender == "male":
        setting_key = "size_chart_default_male"
    elif gender == "female":
        setting_key = "size_chart_default_female"

    default_row = (
        await db.execute(select(SiteSetting).where(SiteSetting.key == setting_key))
    ).scalar_one_or_none()
    fallback = dict(DEFAULT_SETTINGS.get(setting_key) or DEFAULT_SETTINGS["size_chart_default"])
    if default_row and isinstance(default_row.value, dict):
        fallback = {**fallback, **default_row.value}
    return list(fallback.get("rows") or []), "default"


def _infer_gender_from_cat(category: Optional[Category]) -> Optional[Literal["male", "female"]]:
    cur = category
    seen: set[int] = set()
    while cur is not None and cur.id not in seen:
        seen.add(cur.id)
        tokens = set(re.split(r"[\s\-_/,]+", f"{cur.name or ''} {cur.slug or ''}".lower()))
        if tokens & {"nữ", "nu", "women", "woman", "female"}:
            return "female"
        if tokens & {"nam", "men", "man", "male"}:
            return "male"
        cur = cur.parent
    return None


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
    gender: Optional[Literal["male", "female", "unisex"]] = None,
) -> Optional[SizeAdviceResult]:
    if (
        height_cm is None
        and weight_kg is None
        and chest_cm is None
        and waist_cm is None
        and hip_cm is None
    ):
        return None

    category_name: Optional[str] = None
    product_name: Optional[str] = None
    available_sizes: list[str] = []
    resolved_gender: Optional[str] = gender
    if product_id is not None:
        prod = (
            await db.execute(
                select(Product)
                .where(Product.id == product_id, Product.deleted_at.is_(None))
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
                if not resolved_gender:
                    resolved_gender = _infer_gender_from_cat(prod.category)
            seen_sizes: set[str] = set()
            for v in prod.variants or []:
                if getattr(v, "status", "ACTIVE") != "ACTIVE":
                    continue
                s = str(getattr(v, "size", "") or "").strip()
                if s and s.upper() != "NONE" and s.upper() not in seen_sizes:
                    seen_sizes.add(s.upper())
                    available_sizes.append(s)

    rows, source = await _load_effective_size_rows(db, product_id, gender=resolved_gender)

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


_ITEM_TYPE_TERMS: dict[str, tuple[str, ...]] = {
    "áo sơ mi": ("%sơ mi%", "%so mi%", "%oxford%", "%poplin%"),
    "áo dài": ("%áo dài%",),
    "áo vest": ("%vest%",),
    "áo blazer": ("%blazer%",),
    "áo phao": ("%áo phao%",),
    "áo croptop": ("%croptop%", "%crop top%"),
    "áo hai dây": ("%hai dây%", "%2 dây%"),
    "áo ba lỗ": ("%ba lỗ%", "%tank%"),
    "áo trễ vai": ("%trễ vai%",),
    "áo khoác": ("%áo khoác%", "%hoodie%", "%jacket%", "%cardigan%"),
    "áo polo": ("%polo%",),
    "áo len": ("%áo len%", "%len %"),
    "áo thun": ("%áo thun%", "%áo phông%", "%t-shirt%"),
    "quần short": ("%short%", "%quần đùi%"),
    "quần jean": ("%jean%", "%denim%", "%quần bò%"),
    "quần kaki": ("%kaki%", "%chinos%"),
    "quần ống rộng": ("%ống rộng%", "%suông%"),
    "quần jogger": ("%jogger%",),
    "quần yếm": ("%yếm%",),
    "quần legging": ("%legging%",),
    "quần tây": ("%quần tây%", "%quần âu%"),
    "váy dạ hội": ("%dạ hội%", "%váy cưới%"),
    "đầm body": ("%body%",),
    "đầm maxi": ("%maxi%",),
    "chân váy": ("%chân váy%", "%váy midi%", "%xếp ly%"),
    "đầm": ("%đầm%", "%váy%"),
    "set đồ": ("%set %", "%bộ %"),
    "túi tote": ("%túi tote%", "%tote%"),
    "balo": ("%balo%", "%ba lô%"),
    "túi đeo chéo": ("%đeo chéo%",),
    "túi": ("%túi%",),
    "giày cao gót": ("%cao gót%",),
    "giày tây": ("%giày tây%", "%giày da%"),
    "dép": ("%dép%", "%sandal%"),
    "giày": ("%giày%", "%sneaker%"),
    "mũ": ("%mũ%", "%nón%"),
    "áo": ("%áo%",),
    "quần": ("%quần%",),
}

_MATERIAL_SYNONYMS: dict[str, tuple[str, ...]] = {
    "jean": ("%jean%", "%denim%"),
    "denim": ("%denim%", "%jean%"),
    "thun": ("%thun%", "%cotton%"),
    "len": ("%len%",),
}

_COLOR_SYNONYMS: dict[str, tuple[str, ...]] = {
    "be": ("%be%", "%kem%", "%trắng ngà%"),
    "kem": ("%kem%", "%be%", "%trắng ngà%"),
}


async def _resolve_gender_category_ids(
    db: AsyncSession,
    gender: Optional[Literal["male", "female"]],
    *,
    include_accessories: bool = False,
) -> Optional[list[int]]:
    """Tìm toàn bộ ID danh mục (cha + con) thuộc nhóm Nam hoặc Nữ (kèm Phụ Kiện nếu cần)."""
    if not gender:
        return None
    all_cats = (await db.execute(select(Category))).scalars().all()
    by_id = {c.id: c for c in all_cats}
    matched_ids: list[int] = []
    for cat in all_cats:
        cur: Optional[Category] = cat
        seen: set[int] = set()
        resolved_g: Optional[str] = None
        is_accessory = False
        while cur is not None and cur.id not in seen:
            seen.add(cur.id)
            raw_tokens = set(
                re.split(r"[\s\-_/,]+", f"{cur.name or ''} {cur.slug or ''}".lower())
            )
            if raw_tokens & {"nữ", "nu", "women", "woman", "female"}:
                resolved_g = "female"
                break
            if raw_tokens & {"nam", "men", "man", "male"}:
                resolved_g = "male"
                break
            if raw_tokens & {"phụ", "kiện", "giày", "phu", "kien", "giay"}:
                is_accessory = True
            cur = by_id.get(cur.parent_id) if cur.parent_id is not None else None
        if resolved_g == gender or (include_accessories and is_accessory):
            matched_ids.append(cat.id)
    return matched_ids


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
    only_new: bool = False,
    gender_cat_ids: Optional[List[int]] = None,
    item_type: Optional[str] = None,
    exclude_product_ids: Optional[List[int]] = None,
    require_all_tag_ids: bool = False,
) -> list[ProductSearchResult]:
    vec_str = "[" + ",".join(f"{float(v):.8f}" for v in query_vec) + "]"

    conditions = ["p.status = 'ACTIVE'", "p.deleted_at IS NULL"]
    params: dict[str, object] = {"vec": vec_str, "limit": fetch_limit}

    if only_in_stock:
        conditions.append("pv.stock > 0 AND pv.status = 'ACTIVE'")

    if exclude_product_ids:
        conditions.append("p.id != ALL(:exclude_product_ids)")
        params["exclude_product_ids"] = exclude_product_ids

    if only_new:
        conditions.append(
            "p.is_new = true "
            "AND (p.new_from IS NULL OR p.new_from <= NOW()) "
            "AND (p.new_to IS NULL OR p.new_to >= NOW())"
        )

    if gender_cat_ids is not None:
        if not gender_cat_ids:
            return []
        conditions.append("p.category_id = ANY(:gender_cat_ids)")
        params["gender_cat_ids"] = gender_cat_ids

    if max_price is not None:
        conditions.append(f"{effective_price_sql_expr('p')} <= :max_price")
        params["max_price"] = max_price

    if exclude_material and exclude_material.strip():
        ex_mat_key = exclude_material.strip().lower()
        ex_terms = _MATERIAL_SYNONYMS.get(ex_mat_key, (f"%{ex_mat_key}%",))
        ex_clauses: list[str] = []
        for idx, term in enumerate(ex_terms):
            pkey = f"exclude_mat_{idx}"
            params[pkey] = term
            ex_clauses.append(
                f"(LOWER(COALESCE(p.material, '')) NOT LIKE :{pkey} "
                f"AND LOWER(COALESCE(p.name, '')) NOT LIKE :{pkey})"
            )
        conditions.append(" AND ".join(ex_clauses))

    if material and material.strip():
        mat_key = material.strip().lower()
        mat_terms = _MATERIAL_SYNONYMS.get(mat_key, (f"%{mat_key}%",))
        mat_clauses: list[str] = []
        for idx, term in enumerate(mat_terms):
            pkey = f"req_mat_{idx}"
            params[pkey] = term
            mat_clauses.append(
                f"LOWER(COALESCE(p.material, '')) LIKE :{pkey} "
                f"OR LOWER(COALESCE(p.name, '')) LIKE :{pkey}"
            )
        conditions.append("(" + " OR ".join(mat_clauses) + ")")

    if color and color.strip():
        col_key = color.strip().lower()
        col_terms = _COLOR_SYNONYMS.get(col_key, (f"%{col_key}%",))
        col_clauses: list[str] = []
        for idx, term in enumerate(col_terms):
            pkey = f"req_color_{idx}"
            params[pkey] = term
            col_clauses.append(f"LOWER(pv.color) LIKE :{pkey}")
        conditions.append("(" + " OR ".join(col_clauses) + ")")

    name_match_expr = "0"
    if item_type and item_type.strip():
        it_key = item_type.strip().lower()
        it_terms = _ITEM_TYPE_TERMS.get(it_key, (f"%{it_key}%",))
        it_clauses: list[str] = []
        name_only_clauses: list[str] = []
        for idx, term in enumerate(it_terms):
            pkey = f"item_term_{idx}"
            params[pkey] = term
            name_only_clauses.append(f"LOWER(p.name) LIKE :{pkey}")
            it_clauses.append(
                f"LOWER(p.name) LIKE :{pkey} OR LOWER(COALESCE(c.name, '')) LIKE :{pkey}"
            )
        conditions.append("(" + " OR ".join(it_clauses) + ")")
        name_match_expr = f"CASE WHEN ({' OR '.join(name_only_clauses)}) THEN 1 ELSE 0 END"

    if tag_ids:
        if require_all_tag_ids and len(set(tag_ids)) > 1:
            params["req_tag_count"] = len(set(tag_ids))
            conditions.append(
                "(SELECT COUNT(DISTINCT pvt.tag_id) FROM product_variant_tags pvt "
                "WHERE pvt.variant_id = pv.id AND pvt.tag_id = ANY(:tag_ids)) = :req_tag_count"
            )
        else:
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

    outer_name_order = "name_match DESC, " if item_type else ""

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
                    {matched_tags_expr} AS matched_tags,
                    {name_match_expr} AS name_match
                FROM product_variant_embeddings e
                JOIN product_variants pv ON pv.id = e.variant_id
                JOIN products p ON p.id = pv.product_id
                LEFT JOIN categories c ON c.id = p.category_id
                WHERE {where_clause}
                ORDER BY p.id, {size_order}{inner_tag_order}(e.embedding <=> CAST(:vec AS vector)) ASC
            ) AS deduped
            ORDER BY {outer_name_order}{outer_tag_order}distance ASC
            LIMIT :limit
            """
        )
    else:
        inner_name_order = f"{name_match_expr} DESC, " if item_type else ""
        raw_sql = text(
            f"""
            SELECT e.variant_id, (e.embedding <=> CAST(:vec AS vector)) AS distance
            FROM product_variant_embeddings e
            JOIN product_variants pv ON pv.id = e.variant_id
            JOIN products p ON p.id = pv.product_id
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE {where_clause}
            ORDER BY {inner_name_order}{inner_tag_order}distance ASC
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
        .where(Product.id == product_id, Product.status == "ACTIVE", Product.deleted_at.is_(None))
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
@limiter.limit("30/minute")
async def semantic_search(
    request: Request,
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

    gender_cat_ids = await _resolve_gender_category_ids(db, payload.gender)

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
        only_new=payload.only_new,
        gender_cat_ids=gender_cat_ids,
        item_type=payload.item_type,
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
@limiter.limit("30/minute")
async def parse_query_endpoint(
    request: Request,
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
    conflict_tag_ids = [
        tag_name_to_id[name]
        for name in get_conflicting_tags(parsed.tags)
        if name in tag_name_to_id and tag_name_to_id[name] not in tag_ids
    ]
    effective_exclude_tag_ids = list(dict.fromkeys(exclude_tag_ids + conflict_tag_ids))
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
    has_full_hw = payload.height_cm is not None and payload.weight_kg is not None
    has_body_measure = (
        payload.chest_cm is not None
        or payload.waist_cm is not None
        or payload.hip_cm is not None
    )
    if not has_full_hw and not has_body_measure:
        raise HTTPException(
            status_code=400,
            detail="Cần nhập đủ chiều cao (cm) + cân nặng (kg) hoặc số đo vòng ngực/eo/mông.",
        )
    res = await _resolve_size_advice(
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
        gender=payload.gender,
    )
    if res is None:
        raise HTTPException(
            status_code=400,
            detail="Cần nhập đủ chiều cao (cm) + cân nặng (kg) hoặc số đo vòng phù hợp với loại sản phẩm.",
        )
    return res


async def _extract_cheaper_reference_price(
    db: AsyncSession,
    message: str,
    history: list[dict[str, str]],
    product_id: Optional[int],
) -> Optional[float]:
    """Khi khách nói 'rẻ hơn' / 'đắt quá' không kèm số, lấy giá sản phẩm vừa xem/vừa gợi ý làm ngưỡng trần."""
    lower = message.lower()
    if not any(
        cue in lower
        for cue in (
            "rẻ hơn",
            "thấp hơn",
            "giá mềm hơn",
            "ít tiền hơn",
            "rẻ chút",
            "rẻ nữa",
            "mềm hơn",
            "đắt quá",
            "mắc quá",
            "hơi đắt",
            "hơi mắc",
            "hơi chát",
            "chát quá",
            "giá cao",
            "cao quá",
            "vượt ngân sách",
        )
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
            await db.execute(
                select(Product).where(
                    Product.id == product_id,
                    Product.status == "ACTIVE",
                    Product.deleted_at.is_(None),
                )
            )
        ).scalar_one_or_none()
        if prod is not None:
            eff = calculate_effective_unit_price(prod)
            if eff > 0:
                return max(1_000.0, eff - 1_000.0)
    return None


async def _load_policy_context(
    db: AsyncSession,
    topic: Optional[str],
) -> Optional[str]:
    """Truy xuất chính sách thật từ cms_pages (PUBLISHED) & site_settings để AI trả lời chuẩn."""
    if not topic:
        return None

    pages = (
        await db.execute(
            select(CmsPage).where(CmsPage.status == "PUBLISHED").order_by(CmsPage.id.asc())
        )
    ).scalars().all()

    slug_hints = {
        "return_policy": ("returns", "doi-tra", "chinh-sach-doi-tra", "hoan-hang"),
        "warranty": ("warranty", "bao-hanh", "support", "ho-tro"),
        "payment": ("payment", "thanh-toan", "shipping", "support", "ho-tro"),
        "contact": ("contact", "lien-he", "about", "support"),
    }.get(topic, ())

    matched_page = next(
        (p for p in pages if (p.slug or "").lower() in slug_hints),
        None,
    )
    if matched_page is None:
        kw_map = {
            "return_policy": ("đổi trả", "hoàn hàng", "168"),
            "warranty": ("bảo hành", "đổi size"),
            "payment": ("thanh toán", "vnpay", "cod", "giao hàng"),
            "contact": ("liên hệ", "địa chỉ", "hotline"),
        }.get(topic, ())
        matched_page = next(
            (
                p
                for p in pages
                if any(kw in f"{p.title} {p.content}".lower() for kw in kw_map)
            ),
            None,
        )

    if matched_page and (matched_page.content or "").strip():
        clean_content = " ".join(matched_page.content.split())
        if len(clean_content) > 420:
            clean_content = clean_content[:420].rsplit(" ", 1)[0] + "..."
        return f"**{matched_page.title}**: {clean_content} (Xem chi tiết tại trang /{matched_page.slug})."

    if topic == "contact":
        info_row = (
            await db.execute(select(SiteSetting).where(SiteSetting.key == "store_info"))
        ).scalar_one_or_none()
        info = dict(DEFAULT_SETTINGS["store_info"])
        if info_row and isinstance(info_row.value, dict):
            info = {**info, **info_row.value}
        return (
            f"Thông tin liên hệ **{info.get('store_name')}**: "
            f"Hotline **{info.get('contact_phone')}**, email **{info.get('contact_email')}**, "
            f"địa chỉ **{info.get('store_address')}**."
        )

    if topic == "return_policy":
        return (
            "MUJI hỗ trợ **hoàn hàng / hoàn tiền** cho đơn hàng đã **Hoàn thành** "
            "(khách có **168 giờ = 7 ngày** sau khi Admin duyệt để hẹn shipper lấy hàng hoàn về kho)."
        )
    if topic == "payment":
        return "MUJI hỗ trợ thanh toán **COD** (khi nhận hàng) và **VNPAY** trực tuyến."
    return None


async def _extract_previously_shown_product_ids(
    db: AsyncSession,
    history: list[dict[str, str]],
    product_id: Optional[int] = None,
) -> list[int]:
    """Tìm ID các sản phẩm vừa được AI nhắc ở lượt trước (hoặc khách đang xem) để loại trừ khi khách chê."""
    excluded: list[int] = []
    if product_id is not None:
        excluded.append(product_id)

    assistant_texts = [
        str(h.get("content") or "").lower()
        for h in history
        if h.get("role") == "assistant" and str(h.get("content") or "").strip()
    ]
    if not assistant_texts:
        return excluded

    combined_assistant = "\n".join(assistant_texts[-3:])
    rows = (
        await db.execute(
            select(Product.id, Product.name).where(
                Product.status == "ACTIVE",
                Product.deleted_at.is_(None),
            )
        )
    ).all()
    for pid, pname in rows:
        clean_name = (pname or "").strip().lower()
        if clean_name and clean_name in combined_assistant and pid not in excluded:
            excluded.append(pid)
    return excluded


def _find_prior_user_search_message(
    history: list[dict[str, str]],
    allowed_set: set[str],
) -> Optional[tuple[str, ParsedIntent]]:
    """Tìm câu tìm kiếm sản phẩm gần nhất trước khi khách phản hồi chê/giá cao/tinh chỉnh ngắn."""
    for h in reversed(history):
        if h.get("role") != "user":
            continue
        txt = str(h.get("content") or "").strip()
        if not txt:
            continue
        parsed_prev = _rule_based_parse(txt, allowed_set)
        if parsed_prev.intent not in ("feedback_dislike", "feedback_like", "price_objection", "general_chat"):
            return txt, parsed_prev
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
    allowed_set = set(available_names)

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

    lower_msg = clean_message.lower()
    dislike_acknowledged = parsed.intent == "feedback_dislike" or any(
        re.search(rf"\b{re.escape(cue)}\b", lower_msg) for cue in DISLIKE_CUES
    )

    # Bước 1b: Kế thừa ngữ cảnh tìm kiếm khi khách chê / chê đắt / tinh chỉnh ngắn
    prior_search = _find_prior_user_search_message(history_payload, allowed_set) if history_payload else None
    is_topic_switch = any(
        cue in lower_msg
        for cue in ("thôi", "đổi", "sang", "chuyển", "mẫu khác", "kiểu khác")
    )
    inherited_query_prefix = ""
    if parsed.intent in ("feedback_dislike", "price_objection") and prior_search:
        prev_txt, prev_parsed = prior_search
        inherited_query_prefix = prev_txt
        if not parsed.item_type and prev_parsed.item_type:
            parsed.item_type = prev_parsed.item_type
        if not parsed.tags and prev_parsed.tags:
            parsed.tags = prev_parsed.tags
        if not parsed.exclude_tags and prev_parsed.exclude_tags:
            parsed.exclude_tags = prev_parsed.exclude_tags
        if not parsed.exclude_material and prev_parsed.exclude_material:
            parsed.exclude_material = prev_parsed.exclude_material
        if not parsed.gender and prev_parsed.gender:
            parsed.gender = prev_parsed.gender
        if parsed.intent == "feedback_dislike" and any(w in lower_msg for w in ("sến", "già")):
            for extra_style in ("Tối giản", "Hàn Quốc"):
                if extra_style in allowed_set and extra_style not in parsed.tags:
                    parsed.tags.append(extra_style)
            for avoid_style in ("Quý phái", "Trưởng thành"):
                if avoid_style in allowed_set and avoid_style not in parsed.exclude_tags:
                    parsed.exclude_tags.append(avoid_style)
                    if avoid_style in parsed.tags:
                        parsed.tags.remove(avoid_style)

    tag_ids = [tag_name_to_id[name] for name in parsed.tags if name in tag_name_to_id]
    exclude_tag_ids = [
        tag_name_to_id[name] for name in parsed.exclude_tags if name in tag_name_to_id
    ]
    conflict_tag_ids = [
        tag_name_to_id[name]
        for name in get_conflicting_tags(parsed.tags)
        if name in tag_name_to_id and tag_name_to_id[name] not in tag_ids
    ]
    effective_exclude_tag_ids = list(dict.fromkeys(exclude_tag_ids + conflict_tag_ids))
    parsed_resp = ParseQueryResponse(
        **parsed.model_dump(),
        tag_ids=tag_ids,
        exclude_tag_ids=exclude_tag_ids,
    )

    # Bước 2: Tư vấn Size trước nếu khách có cung cấp số đo để ưu tiên biến thể đúng size
    policy_topic = detect_policy_topic(clean_message)
    policy_context = await _load_policy_context(db, policy_topic)

    size_advice = await _resolve_size_advice(
        db,
        product_id=payload.product_id,
        height_cm=parsed.height_cm,
        weight_kg=parsed.weight_kg,
        chest_cm=parsed.chest_cm,
        waist_cm=parsed.waist_cm,
        hip_cm=parsed.hip_cm,
        fit_pref=parsed.fit_pref,
        gender=parsed.gender,
    )

    # Bước 3: RAG pgvector tìm sản phẩm thật đang ACTIVE & còn tồn kho (3 tầng rõ ràng)
    suggested: list[ProductSearchResult] = []
    match_level: Literal["exact", "relaxed_attributes", "similar_style", "none"] = "exact"
    missing_criteria: list[str] = []
    tags_matched = True

    has_product_criteria = any(
        [
            parsed.item_type,
            tag_ids,
            parsed.color,
            parsed.material,
            parsed.exclude_material,
            parsed.max_price,
            parsed.only_new,
            parsed.gender,
        ]
    )

    should_search = (
        not policy_topic or has_product_criteria
    ) and (
        parsed.intent not in ("general_chat", "feedback_like")
        or has_product_criteria
    )
    if parsed.intent == "feedback_dislike" and prior_search is None and not has_product_criteria:
        should_search = False

    exclude_product_ids: list[int] = []
    if dislike_acknowledged or parsed.intent == "price_objection":
        exclude_product_ids = await _extract_previously_shown_product_ids(
            db,
            history_payload,
            product_id=payload.product_id,
        )

    if should_search:
        search_text = parsed.search_query or clean_message
        prev_user_msgs = [h["content"].strip() for h in history_payload if h["role"] == "user" and h["content"].strip()]
        if inherited_query_prefix:
            search_text = f"{inherited_query_prefix} {search_text}"
        elif (
            prev_user_msgs
            and not is_topic_switch
            and not parsed.item_type
            and not tag_ids
            and not parsed.material
            and not parsed.exclude_material
            and not parsed.gender
            and not parsed.only_new
            and (parsed.color or parsed.max_price or parsed.height_cm or parsed.weight_kg)
            and len(clean_message.split()) <= 8
        ):
            search_text = f"{prev_user_msgs[-1]} {search_text}"
            if prior_search:
                _, prev_parsed = prior_search
                if not parsed.item_type and prev_parsed.item_type:
                    parsed.item_type = prev_parsed.item_type
                if not parsed.gender and prev_parsed.gender:
                    parsed.gender = prev_parsed.gender

        try:
            query_vec = await get_embedding_async(search_text)
        except RuntimeError:
            query_vec = []

        if query_vec:
            pref_size = size_advice.recommended_size if size_advice else None
            fetch_cap = max(payload.limit, 4) if payload.product_id is None else max(payload.limit + 1, 5)
            include_accessories = parsed.item_type in (
                "túi", "túi tote", "balo", "túi đeo chéo",
                "giày", "giày cao gót", "giày tây", "dép", "mũ",
            )
            gender_cat_ids = await _resolve_gender_category_ids(
                db, parsed.gender, include_accessories=include_accessories
            )

            # Tầng 1 (Exact): Khớp chặt item_type + ĐỦ tất cả tags + chất liệu + màu sắc + giới tính + hàng mới + giá + phủ định
            suggested = await _query_variant_candidates(
                db,
                query_vec=query_vec,
                fetch_limit=fetch_cap,
                only_in_stock=True,
                exclude_material=parsed.exclude_material,
                material=parsed.material,
                color=parsed.color,
                tag_ids=tag_ids or None,
                exclude_tag_ids=effective_exclude_tag_ids or None,
                max_price=parsed.max_price,
                preferred_size=pref_size,
                deduplicate_products=True,
                only_new=parsed.only_new,
                gender_cat_ids=gender_cat_ids,
                item_type=parsed.item_type,
                exclude_product_ids=exclude_product_ids or None,
                require_all_tag_ids=bool(tag_ids),
            )

            # Tầng 2 (Same item/style, relaxed color/material/new): Giữ item_type + ĐỦ tags bối cảnh + gender + giá
            if not suggested and (parsed.color or parsed.material or parsed.only_new):
                if parsed.color:
                    missing_criteria.append(f"màu {parsed.color}")
                if parsed.material:
                    missing_criteria.append(f"chất liệu {parsed.material}")
                if parsed.only_new:
                    missing_criteria.append("hàng mới về")

                suggested = await _query_variant_candidates(
                    db,
                    query_vec=query_vec,
                    fetch_limit=fetch_cap,
                    only_in_stock=True,
                    exclude_material=parsed.exclude_material,
                    material=None,
                    color=None,
                    tag_ids=tag_ids or None,
                    exclude_tag_ids=effective_exclude_tag_ids or None,
                    max_price=parsed.max_price,
                    preferred_size=pref_size,
                    deduplicate_products=True,
                    only_new=False,
                    gender_cat_ids=gender_cat_ids,
                    item_type=parsed.item_type,
                    exclude_product_ids=exclude_product_ids or None,
                    require_all_tag_ids=bool(tag_ids),
                )
                if suggested:
                    match_level = "relaxed_attributes"

            # Tầng 2b: Nếu cùng loại SP & tags vẫn chưa ra do quá khắt khe tags hoặc giá, giữ item_type/gender và nới tags
            if not suggested and parsed.item_type and (tag_ids or parsed.max_price):
                if parsed.max_price and parsed.intent != "price_objection":
                    price_str = f"{int(parsed.max_price):,}đ".replace(",", ".")
                    if f"giá dưới {price_str}" not in missing_criteria:
                        missing_criteria.append(f"giá dưới {price_str}")
                suggested = await _query_variant_candidates(
                    db,
                    query_vec=query_vec,
                    fetch_limit=fetch_cap,
                    only_in_stock=True,
                    exclude_material=parsed.exclude_material,
                    material=None,
                    color=None,
                    tag_ids=None,
                    exclude_tag_ids=effective_exclude_tag_ids or None,
                    max_price=parsed.max_price if parsed.intent == "price_objection" else None,
                    preferred_size=pref_size,
                    deduplicate_products=True,
                    only_new=False,
                    gender_cat_ids=gender_cat_ids,
                    item_type=parsed.item_type,
                    exclude_product_ids=exclude_product_ids or None,
                )
                if suggested:
                    match_level = "relaxed_attributes"
                    if tag_ids and parsed.tags:
                        tags_matched = False
                        missing_criteria.append(", ".join(parsed.tags[:2]))

            # Tầng 3 (Similar Style/Context): Không có đúng loại sản phẩm/tổ hợp -> Gợi ý sản phẩm khác cùng style/bối cảnh (vẫn chặn tag xung khắc)
            if not suggested and (parsed.item_type or tag_ids or parsed.color or parsed.material or parsed.only_new or parsed.max_price):
                if parsed.item_type and parsed.item_type not in missing_criteria:
                    missing_criteria.insert(0, parsed.item_type)
                if parsed.max_price and parsed.intent != "price_objection":
                    price_str = f"{int(parsed.max_price):,}đ".replace(",", ".")
                    if f"giá dưới {price_str}" not in missing_criteria:
                        missing_criteria.append(f"giá dưới {price_str}")

                # Với price_objection, ưu tiên giữ max_price ở tầng 3 để vẫn tìm đồ rẻ hơn!
                tier3_max_price = parsed.max_price if parsed.intent == "price_objection" else None
                suggested = await _query_variant_candidates(
                    db,
                    query_vec=query_vec,
                    fetch_limit=fetch_cap,
                    only_in_stock=True,
                    exclude_material=parsed.exclude_material,
                    material=None,
                    color=None,
                    tag_ids=tag_ids or None,
                    exclude_tag_ids=effective_exclude_tag_ids or None,
                    max_price=tier3_max_price,
                    preferred_size=pref_size,
                    deduplicate_products=True,
                    only_new=False,
                    gender_cat_ids=gender_cat_ids,
                    item_type=None,
                    exclude_product_ids=exclude_product_ids or None,
                    require_all_tag_ids=bool(tag_ids),
                )
                if not suggested and tag_ids:
                    primary_ctx_names = {
                        "Dự tiệc", "Mùa đông", "Mùa hè", "Du lịch / Đi biển",
                        "Đi làm / Công sở", "Đi học", "Đi chơi / Dạo phố", "Ở nhà",
                    }
                    primary_tag_ids = [
                        tag_name_to_id[t]
                        for t in parsed.tags
                        if t in primary_ctx_names and t in tag_name_to_id
                    ]
                    if primary_tag_ids and len(primary_tag_ids) < len(tag_ids):
                        suggested = await _query_variant_candidates(
                            db,
                            query_vec=query_vec,
                            fetch_limit=fetch_cap,
                            only_in_stock=True,
                            exclude_material=parsed.exclude_material,
                            material=None,
                            color=None,
                            tag_ids=primary_tag_ids,
                            exclude_tag_ids=effective_exclude_tag_ids or None,
                            max_price=tier3_max_price,
                            preferred_size=pref_size,
                            deduplicate_products=True,
                            only_new=False,
                            gender_cat_ids=gender_cat_ids,
                            item_type=None,
                            exclude_product_ids=exclude_product_ids or None,
                            require_all_tag_ids=True,
                        )
                if not suggested and tag_ids:
                    suggested = await _query_variant_candidates(
                        db,
                        query_vec=query_vec,
                        fetch_limit=fetch_cap,
                        only_in_stock=True,
                        exclude_material=parsed.exclude_material,
                        material=None,
                        color=None,
                        tag_ids=None,
                        exclude_tag_ids=effective_exclude_tag_ids or None,
                        max_price=tier3_max_price,
                        preferred_size=pref_size,
                        deduplicate_products=True,
                        only_new=False,
                        gender_cat_ids=gender_cat_ids,
                        item_type=None,
                        exclude_product_ids=exclude_product_ids or None,
                    )
                    if suggested and parsed.tags:
                        tags_matched = False
                        missing_criteria.append(", ".join(parsed.tags[:2]))
                if suggested:
                    match_level = "similar_style"

            if not suggested:
                match_level = "none"
                if parsed.tags and not any(t in " ".join(missing_criteria) for t in parsed.tags[:2]):
                    missing_criteria.append(", ".join(parsed.tags[:2]))
            suggested = suggested[: payload.limit]

    # Nếu khách đang đứng ở trang sản phẩm cụ thể (không phải chê/đắt), ưu tiên đưa đúng sản phẩm đó lên đầu
    if (
        payload.product_id is not None
        and parsed.intent not in ("general_chat", "feedback_dislike", "price_objection")
        and not dislike_acknowledged
    ):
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
            chest_cm=parsed.chest_cm,
            waist_cm=parsed.waist_cm,
            hip_cm=parsed.hip_cm,
            fit_pref=parsed.fit_pref,
            gender=parsed.gender,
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
        policy_context=policy_context,
        match_level=match_level,
        missing_criteria=missing_criteria,
        dislike_acknowledged=dislike_acknowledged,
        tags_matched=tags_matched,
    )

    return ChatResponse(
        reply=reply_text,
        parsed=parsed_resp,
        suggested_products=suggested,
        size_advice=size_advice,
        reply_source=reply_source,
        match_level=match_level,
    )
