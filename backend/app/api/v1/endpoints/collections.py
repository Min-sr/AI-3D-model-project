from typing import Annotated, List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_active_admin, get_db
from app.models.product import Category, Collection, CollectionProduct, Product
from app.models.user import User
from app.schemas.collection import (
    CollectionCreate,
    CollectionDetailResponse,
    CollectionProductsUpdate,
    CollectionSummaryResponse,
    CollectionUpdate,
)

router = APIRouter(tags=["Collections"])


def _build_category_name(category: Category | None) -> str | None:
    if not category:
        return None
    if category.parent:
        return f"{category.parent.name} - {category.name}"
    return category.name


def _serialize_summary(col: Collection) -> CollectionSummaryResponse:
    ordered_items = sorted(col.items, key=lambda item: item.sort_order)
    pids = [item.product_id for item in ordered_items]
    return CollectionSummaryResponse(
        id=col.id,
        eyebrow=col.eyebrow,
        title=col.title,
        slug=col.slug,
        description=col.description,
        status=col.status,
        sort_order=col.sort_order,
        product_count=len(pids),
        product_ids=pids,
        created_at=col.created_at,
        updated_at=col.updated_at,
    )


async def _replace_collection_products(
    db: AsyncSession,
    collection_id: int,
    product_ids: list[int],
) -> None:
    unique_ids = list(dict.fromkeys(product_ids))
    if len(unique_ids) < 4 or len(unique_ids) > 30:
        raise HTTPException(
            status_code=400,
            detail="Bộ sưu tập phải có tối thiểu 4 và tối đa 30 sản phẩm.",
        )

    valid_rows = (
        await db.execute(select(Product.id).where(Product.id.in_(unique_ids)))
    ).scalars().all()
    valid_set = set(valid_rows)
    valid_ordered = [pid for pid in unique_ids if pid in valid_set]
    if len(valid_ordered) < 4 or len(valid_ordered) > 30:
        raise HTTPException(
            status_code=400,
            detail="Số lượng sản phẩm hợp lệ trong bộ sưu tập phải từ 4 đến 30.",
        )

    await db.execute(
        delete(CollectionProduct).where(CollectionProduct.collection_id == collection_id)
    )
    for order_idx, pid in enumerate(valid_ordered, start=1):
        db.add(
            CollectionProduct(
                collection_id=collection_id,
                product_id=pid,
                sort_order=order_idx,
            )
        )


# --- Public ---

@router.get(
    "/collections/{slug}",
    response_model=CollectionDetailResponse,
    summary="Xem chi tiết Bộ sưu tập & toàn bộ sản phẩm theo thứ tự",
)
async def get_collection_by_slug(
    slug: str,
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Collection)
        .where(Collection.slug == slug, Collection.status == "ACTIVE")
        .options(
            selectinload(Collection.items)
            .selectinload(CollectionProduct.product)
            .selectinload(Product.images),
            selectinload(Collection.items)
            .selectinload(CollectionProduct.product)
            .selectinload(Product.variants),
            selectinload(Collection.items)
            .selectinload(CollectionProduct.product)
            .selectinload(Product.category)
            .selectinload(Category.parent),
        )
    )
    col = (await db.execute(stmt)).scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Không tìm thấy bộ sưu tập.")

    ordered_products: list[Product] = []
    for item in sorted(col.items, key=lambda it: it.sort_order):
        p = item.product
        if p and p.status == "ACTIVE" and p.deleted_at is None:
            p.category_name = _build_category_name(p.category)
            ordered_products.append(p)

    return CollectionDetailResponse(
        id=col.id,
        eyebrow=col.eyebrow,
        title=col.title,
        slug=col.slug,
        description=col.description,
        status=col.status,
        sort_order=col.sort_order,
        products=ordered_products,
    )


# --- Admin ---

@router.get(
    "/admin/collections",
    response_model=List[CollectionSummaryResponse],
    summary="[Admin] Danh sách Bộ sưu tập",
)
async def admin_list_collections(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    stmt = (
        select(Collection)
        .options(selectinload(Collection.items))
        .order_by(Collection.sort_order.asc(), Collection.id.desc())
    )
    cols = (await db.execute(stmt)).scalars().all()
    return [_serialize_summary(c) for c in cols]


@router.post(
    "/admin/collections",
    response_model=CollectionSummaryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="[Admin] Tạo Bộ sưu tập mới",
)
async def admin_create_collection(
    payload: CollectionCreate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    clean_slug = payload.slug.strip().lstrip("/")
    if not clean_slug:
        raise HTTPException(status_code=400, detail="Slug bộ sưu tập không được để trống.")

    col = Collection(
        eyebrow=payload.eyebrow.strip() or "Bộ sưu tập",
        title=payload.title.strip(),
        slug=clean_slug,
        description=payload.description.strip() if payload.description else None,
        status=payload.status,
        sort_order=payload.sort_order,
    )
    db.add(col)
    try:
        await db.flush()
        await _replace_collection_products(db, col.id, payload.product_ids)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Slug bộ sưu tập đã tồn tại.")

    col = (
        await db.execute(
            select(Collection).where(Collection.id == col.id).options(selectinload(Collection.items))
        )
    ).scalar_one()
    return _serialize_summary(col)


@router.put(
    "/admin/collections/{collection_id}",
    response_model=CollectionSummaryResponse,
    summary="[Admin] Cập nhật thông tin Bộ sưu tập",
)
async def admin_update_collection(
    collection_id: int,
    payload: CollectionUpdate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    col = (
        await db.execute(
            select(Collection).where(Collection.id == collection_id).options(selectinload(Collection.items))
        )
    ).scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Không tìm thấy bộ sưu tập.")

    if payload.eyebrow is not None:
        col.eyebrow = payload.eyebrow.strip() or "Bộ sưu tập"
    if payload.title is not None:
        col.title = payload.title.strip()
    if payload.slug is not None:
        clean_slug = payload.slug.strip().lstrip("/")
        if not clean_slug:
            raise HTTPException(status_code=400, detail="Slug bộ sưu tập không được để trống.")
        col.slug = clean_slug
    if "description" in payload.model_fields_set:
        col.description = payload.description.strip() if payload.description else None
    if payload.status is not None:
        col.status = payload.status
    if payload.sort_order is not None:
        col.sort_order = payload.sort_order

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Slug bộ sưu tập đã tồn tại.")

    col = (
        await db.execute(
            select(Collection).where(Collection.id == collection_id).options(selectinload(Collection.items))
        )
    ).scalar_one()
    return _serialize_summary(col)


@router.put(
    "/admin/collections/{collection_id}/products",
    response_model=CollectionSummaryResponse,
    summary="[Admin] Gán & sắp xếp thứ tự sản phẩm (1 -> hết) trong Bộ sưu tập",
)
async def admin_update_collection_products(
    collection_id: int,
    payload: CollectionProductsUpdate,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    col = (
        await db.execute(select(Collection).where(Collection.id == collection_id))
    ).scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Không tìm thấy bộ sưu tập.")

    await _replace_collection_products(db, collection_id, payload.product_ids)
    await db.commit()

    col = (
        await db.execute(
            select(Collection).where(Collection.id == collection_id).options(selectinload(Collection.items))
        )
    ).scalar_one()
    return _serialize_summary(col)


@router.delete(
    "/admin/collections/{collection_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="[Admin] Xóa Bộ sưu tập",
)
async def admin_delete_collection(
    collection_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
):
    col = (
        await db.execute(select(Collection).where(Collection.id == collection_id))
    ).scalar_one_or_none()
    if not col:
        raise HTTPException(status_code=404, detail="Không tìm thấy bộ sưu tập.")
    await db.delete(col)
    await db.commit()
    return None
