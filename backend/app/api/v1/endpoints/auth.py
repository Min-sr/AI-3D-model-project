from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta, timezone
import logging
import secrets
from app.core.rate_limit import limiter
from app.schemas.user import ForgotPasswordRequest, ResetPasswordRequest
from app.services.email import EmailRateLimitError, send_reset_password_email, send_verification_email
from app.api.deps import get_current_user, get_db
from app.core.security import create_access_token, get_password_hash, verify_password
from app.models.user import User
from app.schemas.user import TokenResponse, UserLogin, UserRegister, UserResponse, MessageResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)

LOCKED_ACCOUNT_MESSAGE = (
    "Tài khoản của bạn đã bị khóa do phát hiện hoạt động bất thường. "
    "Vui lòng liên hệ quản trị viên để được hỗ trợ!"
)


def _is_account_locked(user: User) -> bool:
    """Phân biệt tài khoản bị Admin khóa với tài khoản mới đăng ký chờ xác thực email."""
    return (not user.is_active) and (user.is_verified or user.verification_token is None)


@router.post(
    "/register",
    response_model=MessageResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Đăng ký tài khoản người dùng mới"
)
@limiter.limit("5/minute")
async def register(
    request: Request,
    user_in: UserRegister,
    db: Annotated[AsyncSession, Depends(get_db)]
):
    # 1. Kiểm tra email đã tồn tại chưa
    stmt = select(User).where(User.email == user_in.email.lower().strip())
    result = await db.execute(stmt)
    existing_user = result.scalar_one_or_none()

    # 2. Chặn đăng ký lại nếu email đang bị khóa hoặc đã kích hoạt
    if existing_user and _is_account_locked(existing_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email này thuộc tài khoản đã bị khóa do phát hiện hoạt động bất thường, không thể đăng ký mới!"
        )

    if existing_user and existing_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email này đã được sử dụng để đăng ký tài khoản!"
        )

    # 3. Sinh token xác thực mới (Đồng bộ múi giờ)
    verification_token = secrets.token_urlsafe(32)
    token_expires_at = datetime.now(timezone.utc) + timedelta(hours=24)

    if existing_user and not existing_user.is_active:
        # TRƯỜNG HỢP: Email tồn tại nhưng CHƯA kích hoạt -> Cập nhật lại thông tin & token mới
        existing_user.hashed_password = get_password_hash(user_in.password)
        existing_user.fullname = user_in.fullname.strip()
        existing_user.phone = user_in.phone.strip() if user_in.phone else None
        existing_user.dob = user_in.dob
        existing_user.gender = user_in.gender
        existing_user.verification_token = verification_token
        existing_user.token_expires_at = token_expires_at

        await db.flush()
        new_user = existing_user
    else:
        # TRƯỜNG HỢP: Email hoàn toàn mới -> Tạo mới
        new_user = User(
            email=user_in.email.lower().strip(),
            hashed_password=get_password_hash(user_in.password),
            fullname=user_in.fullname.strip(),
            phone=user_in.phone.strip() if user_in.phone else None,
            dob=user_in.dob,
            gender=user_in.gender,
            role="customer",
            is_active=False,
            is_verified=False,
            verification_token=verification_token,
            token_expires_at=token_expires_at,
        )
        db.add(new_user)
        await db.flush()

    # 4. Gửi email xác thực trước khi commit; nếu SMTP thất bại thì rollback và báo lỗi rõ ràng
    target_email = new_user.email
    target_fullname = new_user.fullname
    try:
        await send_verification_email(target_email, verification_token, target_fullname, db=db)
    except EmailRateLimitError as exc:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))
    except Exception as exc:
        await db.rollback()
        logger.exception("Lỗi gửi email xác thực cho %s: %s", target_email, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Không thể gửi email xác thực lúc này. Vui lòng kiểm tra cấu hình SMTP hoặc thử lại sau!",
        )

    await db.commit()
    return {"message": "Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản trước khi đăng nhập."}


@router.post(
    "/verify-email",
    response_model=MessageResponse,
    summary="Xác thực email bằng token trong mail"
)
async def verify_email(
    token: str,
    db: Annotated[AsyncSession, Depends(get_db)]
):
    # Tìm user có token này
    stmt = select(User).where(User.verification_token == token)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=400, detail="Token không hợp lệ hoặc đã được sử dụng!")

    if _is_account_locked(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=LOCKED_ACCOUNT_MESSAGE,
        )
    
    # So sánh thời gian (Đồng bộ múi giờ)
    if user.token_expires_at and user.token_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Token đã hết hạn. Vui lòng đăng ký lại!")

    # Kích hoạt tài khoản
    user.is_active = True
    user.is_verified = True
    user.verification_token = None # Xóa token sau khi dùng
    user.token_expires_at = None
    
    await db.commit()

    return {"message": "Xác thực email thành công! Bạn có thể đăng nhập ngay bây giờ."}


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Đăng nhập tài khoản"
)
@limiter.limit("5/minute")
async def login(
    request: Request,
    login_data: UserLogin,
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(User).where(User.email == login_data.email.lower().strip())
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Email hoặc mật khẩu không chính xác!",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Chặn đăng nhập nếu tài khoản bị khóa hoặc chưa xác thực mail
    if not user.is_active:
        if _is_account_locked(user):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=LOCKED_ACCOUNT_MESSAGE,
            )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản chưa được xác thực. Vui lòng kiểm tra email để kích hoạt!"
        )

    access_token = create_access_token(subject=user.id, token_version=int(user.token_version or 0))
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserResponse.model_validate(user)
    )


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Lấy thông tin tài khoản hiện tại từ Access Token"
)
async def get_me(
    current_user: Annotated[User, Depends(get_current_user)]
):
    return current_user
# --- CÁC API QUÊN MẬT KHẨU ---

@router.post("/forgot-password", response_model=MessageResponse, summary="Yêu cầu đặt lại mật khẩu")
@limiter.limit("5/minute")
async def forgot_password(
    request: Request,
    data: ForgotPasswordRequest,
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(User).where(User.email == data.email.lower().strip())
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        return {
            "message": "Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu!"
        }

    if _is_account_locked(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=LOCKED_ACCOUNT_MESSAGE,
        )

    # Sinh token reset (hạn 1 giờ)
    reset_token = secrets.token_urlsafe(32)
    reset_expires = datetime.now(timezone.utc) + timedelta(hours=1)

    target_email = user.email
    target_fullname = user.fullname
    user.reset_password_token = reset_token
    user.reset_password_expires_at = reset_expires
    await db.flush()

    try:
        await send_reset_password_email(target_email, reset_token, target_fullname, db=db)
    except EmailRateLimitError as exc:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))
    except Exception as exc:
        await db.rollback()
        logger.exception("Lỗi gửi email đặt lại mật khẩu cho %s: %s", target_email, exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Không thể gửi email đặt lại mật khẩu lúc này. Vui lòng thử lại sau!",
        )

    await db.commit()
    return {"message": "Đã gửi email chứa link đặt lại mật khẩu. Vui lòng kiểm tra hộp thư!"}


@router.post("/reset-password", response_model=MessageResponse, summary="Đặt mật khẩu mới")
async def reset_password(
    data: ResetPasswordRequest,
    db: Annotated[AsyncSession, Depends(get_db)]
):
    stmt = select(User).where(User.reset_password_token == data.token)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(status_code=400, detail="Token không hợp lệ hoặc đã được sử dụng!")

    if _is_account_locked(user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=LOCKED_ACCOUNT_MESSAGE,
        )

    if user.reset_password_expires_at and user.reset_password_expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="Link đặt lại mật khẩu đã hết hạn!")

    # Cập nhật mật khẩu mới & tăng token_version để vô hiệu hóa toàn bộ JWT cũ
    user.hashed_password = get_password_hash(data.new_password)
    user.token_version = int(user.token_version or 0) + 1
    user.reset_password_token = None
    user.reset_password_expires_at = None
    await db.commit()

    return {"message": "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới."}