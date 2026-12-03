from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


# Request Schemas
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="Mật khẩu tối thiểu 6 ký tự")
    fullname: str = Field(..., min_length=1, max_length=100, description="Họ và tên")
    phone: Optional[str] = Field(None, max_length=20, description="Số điện thoại")
    dob: Optional[date] = None       # <--- Thêm dòng này
    gender: Optional[str] = None     # <--- Thêm dòng này


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserUpdate(BaseModel):
    fullname: Optional[str] = Field(None, min_length=1, max_length=100)
    phone: Optional[str] = Field(None, max_length=20)
    dob: Optional[date] = None       # <--- Thêm dòng này
    gender: Optional[str] = None     # <--- Thêm dòng này


class UserAdminUpdate(BaseModel):
    fullname: Optional[str] = Field(None, min_length=1, max_length=100)
    phone: Optional[str] = Field(None, max_length=20)
    role: Optional[str] = Field(None, pattern="^(customer|admin)$")
    is_active: Optional[bool] = None
    dob: Optional[date] = None       # <--- Thêm dòng này
    gender: Optional[str] = None     # <--- Thêm dòng này


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6, description="Mật khẩu mới tối thiểu 6 ký tự")


# Response Schemas
class UserResponse(BaseModel):
    id: int
    email: str
    fullname: str
    phone: Optional[str] = None
    role: str
    is_active: bool
    is_verified: bool
    dob: Optional[date] = None       # <--- Thêm dòng này
    gender: Optional[str] = None     # <--- Thêm dòng này
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class MessageResponse(BaseModel):
    message: str


class ChangePasswordResponse(MessageResponse):
    access_token: str
    token_type: str = "bearer"
class ForgotPasswordRequest(BaseModel):
    email: EmailStr

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(..., min_length=6, description="Mật khẩu mới tối thiểu 6 ký tự")

class AddressCreate(BaseModel):
    receiver_name: str
    phone: str
    province: str
    district: str
    ward: str
    detail_address: str
    is_default: bool = False

class AddressResponse(AddressCreate):
    id: int
    user_id: int
    
    model_config = ConfigDict(from_attributes=True)