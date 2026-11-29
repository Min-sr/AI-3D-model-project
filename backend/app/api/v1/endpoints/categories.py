from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_db
from app.models.product import Category
from app.schemas.product import CategoryResponse

router = APIRouter(prefix="/categories", tags=["Categories"])

@router.get("/", response_model=List[CategoryResponse], summary="Lấy danh sách danh mục")
async def get_categories(
    db: AsyncSession = Depends(get_db),
    is_root: bool = Query(False, description="Chỉ lấy danh mục cấp 1 (Nữ, Nam, Phụ kiện)"),
    parent_id: int | None = Query(None, description="Lấy danh mục con của một ID cụ thể")
):
    stmt = select(Category).where(Category.status == "ACTIVE")
    
    if is_root:
        stmt = stmt.where(Category.parent_id == None)
        
    if parent_id is not None:
        stmt = stmt.where(Category.parent_id == parent_id)

    result = await db.execute(stmt)
    return result.scalars().all()