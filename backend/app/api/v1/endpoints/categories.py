from typing import List
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_db, get_current_active_admin
from app.models.product import Category
from app.models.user import User
from app.schemas.product import CategoryResponse

router = APIRouter(prefix="/categories", tags=["Categories"])


# ============================================================
# 1. LẤY DANH SÁCH DANH MỤC (public)
# ============================================================
@router.get("/", response_model=List[CategoryResponse], summary="Lấy danh sách danh mục")
async def get_categories(
    db: AsyncSession = Depends(get_db),
    is_root: bool = Query(False, description="Chỉ lấy danh mục cấp 1 (Nữ, Nam, Phụ kiện)"),
    parent_id: int | None = Query(None, description="Lấy danh mục con của một ID cụ thể"),
):
    stmt = select(Category).where(Category.status == "ACTIVE")

    if is_root:
        stmt = stmt.where(Category.parent_id.is_(None))
    if parent_id is not None:
        stmt = stmt.where(Category.parent_id == parent_id)

    result = await db.execute(stmt)
    return result.scalars().all()


# ============================================================
# 2. TẠO DANH MỤC — ADMIN
# ============================================================
from pydantic import BaseModel
from typing import Optional

class CategoryCreate(BaseModel):
    name: str
    slug: str
    parent_id: Optional[int] = None
    description: Optional[str] = None
    status: str = "ACTIVE"


@router.post("/", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED,
             summary="[Admin] Tạo danh mục mới")
async def create_category(
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    new_cat = Category(
        name=payload.name,
        slug=payload.slug,
        parent_id=payload.parent_id,
        description=payload.description,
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
@router.put("/{category_id}", response_model=CategoryResponse,
            summary="[Admin] Cập nhật danh mục")
async def update_category(
    category_id: int,
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    cat = (await db.execute(select(Category).where(Category.id == category_id))).scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    cat.name = payload.name
    cat.slug = payload.slug
    cat.parent_id = payload.parent_id
    cat.description = payload.description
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
@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT,
               summary="[Admin] Xóa danh mục")
async def delete_category(
    category_id: int,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_active_admin),   # ✅ BẢO VỆ
):
    cat = (await db.execute(select(Category).where(Category.id == category_id))).scalar_one_or_none()
    if not cat:
        raise HTTPException(status_code=404, detail="Không tìm thấy danh mục")

    await db.delete(cat)
    await db.commit()
    return None