from typing import List, Annotated
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_db, get_current_user
from app.models.user import User, Address
from app.schemas.user import AddressCreate, AddressResponse

router = APIRouter(prefix="/addresses", tags=["Addresses"])

@router.get("/", response_model=List[AddressResponse], summary="Lấy danh sách địa chỉ")
async def get_addresses(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Address).where(Address.user_id == current_user.id).order_by(Address.is_default.desc(), Address.id.desc())
    result = await db.execute(stmt)
    return result.scalars().all()

@router.post("/", response_model=AddressResponse, status_code=status.HTTP_201_CREATED, summary="Thêm địa chỉ mới")
async def create_address(
    data: AddressCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    # Nếu đặt làm mặc định, gỡ mặc định của các địa chỉ cũ
    if data.is_default:
        await db.execute(update(Address).where(Address.user_id == current_user.id).values(is_default=False))

    new_address = Address(**data.model_dump(), user_id=current_user.id)
    db.add(new_address)
    await db.commit()
    await db.refresh(new_address)
    return new_address

@router.put("/{address_id}", response_model=AddressResponse, summary="Cập nhật địa chỉ")
async def update_address(
    address_id: int,
    data: AddressCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Address).where(Address.id == address_id, Address.user_id == current_user.id)
    address = (await db.execute(stmt)).scalar_one_or_none()
    
    if not address:
        raise HTTPException(status_code=404, detail="Không tìm thấy địa chỉ")
        
    if data.is_default and not address.is_default:
        await db.execute(update(Address).where(Address.user_id == current_user.id).values(is_default=False))

    for key, value in data.model_dump().items():
        setattr(address, key, value)
        
    await db.commit()
    await db.refresh(address)
    return address

@router.delete("/{address_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Xóa địa chỉ")
async def delete_address(
    address_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(Address).where(Address.id == address_id, Address.user_id == current_user.id)
    address = (await db.execute(stmt)).scalar_one_or_none()
    
    if not address:
        raise HTTPException(status_code=404, detail="Không tìm thấy địa chỉ")
        
    await db.delete(address)
    await db.commit()
    return None