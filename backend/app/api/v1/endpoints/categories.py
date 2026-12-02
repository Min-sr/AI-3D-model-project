from typing import List
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_active_admin, get_optional_current_user
from app.models.product import Category
from app.models.user import User
from app.schemas.product import CategoryCreate, CategoryResponse, CategoryUpdate

router = APIRouter(prefix="/categories", tags=["Categories"])


async def _validate_parent_category(
    db: AsyncSession,
    parent_id: int | None,
    self_id: int | None = None,
) -> None:
    if parent_id is None:
        return

    if self_id is not None and parent_id == self_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Danh mục không thể là danh mục cha của chính nó.",
        )

    cur_id: int | None = parent_id
    visited: set[int] = set()
    while cur_id is not None:
        if cur_id in visited:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cây danh mục bị vòng lặp không hợp lệ.",
            )
        visited.add(cur_id)

        parent = (await db.execute(select(Category).where(Category.id == cur_id))).scalar_one_or_none()
        if not parent:
            if cur_id == parent_id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Danh mục cha không tồn tại.",
                )
            break

        if self_id is not None and parent.parent_id == self_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Không thể chọn danh mục con làm danh mục cha.",
            )
        cur_id = parent.parent_id


# ============================================================
# 1. LẤY DANH SÁCH DANH MỤC (public / admin include_inactive)
# ============================================================
@router.get("/", response_model=List[CategoryResponse], summary="Lấy danh sách danh mục")
async def get_categories(
    db: AsyncSession = Depends(get_db),
    current_user: User | None = Depends(get_optional_current_user),
    is_root: bool = Query(False, description="Chỉ lấy danh mục cấp 1 (Nữ, Nam, Phụ kiện)"),
    parent_id: int | None = Query(None, description="Lấy danh mục con của một ID cụ thể"),
    include_inactive: bool = Query(False, description="Bao gồm cả danh mục đang ẩn (INACTIVE)"),
):
    if include_inactive and (not current_user or current_user.role.lower() != "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Chỉ Quản trị viên mới có quyền xem danh mục đang ẩn.",
        )
    stmt = select(Category)
    if not include_inactive:
        stmt = stmt.where(Category.status == "ACTIVE")

    if is_root:
        stmt = stmt.where(Category.parent_id.is_(None))
    if parent_id is not None:
        stmt = stmt.where(Category.parent_id == parent_id)

    stmt = stmt.order_by(Category.id.asc())
    result = await db.execute(stmt)
    return result.scalars().all()


# ============================================================
# 2. TẠO DANH MỤC — ADMIN
# ============================================================
@router.post(
    "/",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="[Admin] Tạo danh mục mới",
)
async def create_category(
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    clean_name = payload.name.strip()
    clean_slug = payload.slug.strip().lstrip("/")
    if not clean_name:
        raise HTTPException(status_code=400, detail="Tên danh mục không được để trống.")
    if not clean_slug:
        raise HTTPException(status_code=400, detail="Slug danh mục không được để trống.")

    await _validate_parent_category(db, payload.parent_id)

    new_cat = Category(
        name=clean_name,
        slug=clean_slug,
        parent_id=payload.parent_id,
        description=payload.description.strip() if payload.description else None,
        status=payload.status,
    )
    db.add(new_cat)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Slug danh mục đã tồn tại.")

    await db.refresh(new_cat)
    return new_cat


# ============================================================
# 3. SỬA DANH MỤC — ADMIN
# ============================================================
@router.put(
    "/{category_id}",
    response_model=CategoryResponse,
    summary="[Admin] Cập nhật danh mục",
)
async def update_category(
    category_id: int,
    payload: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    cat = (await db.execute(select(Category).where(Category.id == category_id))).scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    if payload.name is not None:
        clean_name = payload.name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="Tên danh mục không được để trống.")
        cat.name = clean_name

    if payload.slug is not None:
        clean_slug = payload.slug.strip().lstrip("/")
        if not clean_slug:
            raise HTTPException(status_code=400, detail="Slug danh mục không được để trống.")
        cat.slug = clean_slug

    if "parent_id" in payload.model_fields_set:
        await _validate_parent_category(db, payload.parent_id, self_id=category_id)
        cat.parent_id = payload.parent_id

    if "description" in payload.model_fields_set:
        cat.description = payload.description.strip() if payload.description else None

    if payload.status is not None:
        cat.status = payload.status

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=400, detail="Slug danh mục đã tồn tại.")

    await db.refresh(cat)
    return cat


# ============================================================
# 4. XÓA DANH MỤC — ADMIN
# ============================================================
@router.delete(
    "/{category_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="[Admin] Xóa danh mục",
)
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),
):
    cat = (await db.execute(select(Category).where(Category.id == category_id))).scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    await db.execute(delete(Category).where(Category.id == category_id))
    await db.commit()
    return None