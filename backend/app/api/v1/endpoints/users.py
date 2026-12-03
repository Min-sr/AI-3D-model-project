from typing import Annotated, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_active_admin, get_current_user, get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.user import User
from app.schemas.user import (
    ChangePasswordRequest,
    ChangePasswordResponse,
    MessageResponse,
    UserAdminUpdate,
    UserResponse,
    UserUpdate,
)

router = APIRouter(prefix="/users", tags=["Users"])


@router.put(
    "/profile",
    response_model=UserResponse,
    summary="Cập nhật thông tin tài khoản hiện tại"
)
async def update_profile(
    user_update: UserUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    if user_update.fullname is not None:
        current_user.fullname = user_update.fullname.strip()
    if user_update.phone is not None:
        current_user.phone = user_update.phone.strip()
    if "dob" in user_update.model_fields_set:
        current_user.dob = user_update.dob
    if "gender" in user_update.model_fields_set:
        current_user.gender = user_update.gender.strip() or None if user_update.gender else None

    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.put(
    "/change-password",
    response_model=ChangePasswordResponse,
    summary="Đổi mật khẩu người dùng"
)
async def change_password(
    password_data: ChangePasswordRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu hiện tại không chính xác!"
        )

    if password_data.current_password == password_data.new_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mật khẩu mới không được trùng với mật khẩu hiện tại!"
        )

    current_user.hashed_password = get_password_hash(password_data.new_password)
    current_user.token_version = int(current_user.token_version or 0) + 1
    await db.commit()
    new_token = create_access_token(
        subject=current_user.id,
        token_version=current_user.token_version,
    )
    return ChangePasswordResponse(
        message="Đổi mật khẩu thành công!",
        access_token=new_token,
    )


# --- Admin Endpoints ---

@router.get(
    "/",
    response_model=List[UserResponse],
    summary="[Admin] Danh sách tất cả người dùng"
)
async def list_users(
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)],
    skip: int = Query(0, ge=0, description="Bỏ qua N bản ghi đầu"),
    limit: int = Query(50, ge=1, le=100, description="Số lượng bản ghi lấy ra"),
    keyword: Optional[str] = Query(None, description="Tìm theo tên hoặc email")
):
    stmt = select(User)
    if keyword:
        kw = f"%{keyword.strip().lower()}%"
        stmt = stmt.where(
            or_(
                func.lower(User.email).like(kw),
                func.lower(User.fullname).like(kw)
            )
        )
    stmt = stmt.offset(skip).limit(limit).order_by(User.id.desc())
    result = await db.execute(stmt)
    users = result.scalars().all()
    return users


@router.get(
    "/{user_id}",
    response_model=UserResponse,
    summary="[Admin] Xem chi tiết thông tin người dùng theo ID"
)
async def get_user_by_id(
    user_id: int,
    _admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng này")
    return user


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    summary="[Admin] Cập nhật vai trò hoặc trạng thái hoạt động của người dùng"
)
async def admin_update_user(
    user_id: int,
    update_data: UserAdminUpdate,
    current_admin: Annotated[User, Depends(get_current_active_admin)],
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng này")

    if user.id == current_admin.id:
        if update_data.is_active is False:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Không thể tự khóa tài khoản Quản trị viên đang đăng nhập."
            )
        if update_data.role is not None and update_data.role.lower() != "admin":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Không thể tự hạ quyền Quản trị viên của chính bạn."
            )

    if update_data.fullname is not None:
        user.fullname = update_data.fullname.strip()
    if update_data.phone is not None:
        user.phone = update_data.phone.strip()
    if update_data.role is not None:
        user.role = update_data.role
    if update_data.is_active is not None:
        user.is_active = update_data.is_active
        if update_data.is_active is False:
            # Đánh dấu đã xác thực & thu hồi các token kích hoạt/đặt lại mật khẩu/JWT cũ
            user.is_verified = True
            user.verification_token = None
            user.token_expires_at = None
            user.reset_password_token = None
            user.token_version = int(user.token_version or 0) + 1
            user.reset_password_expires_at = None
    if "dob" in update_data.model_fields_set:
        user.dob = update_data.dob
    if "gender" in update_data.model_fields_set:
        user.gender = update_data.gender.strip() or None if update_data.gender else None

    await db.commit()
    await db.refresh(user)
    return user
