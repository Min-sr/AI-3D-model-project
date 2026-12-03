from datetime import datetime, date
from sqlalchemy import Boolean, DateTime, Integer, String, func, Date, ForeignKey, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base

class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    fullname: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    role: Mapped[str] = mapped_column(String(20), default="customer", nullable=False)  # "customer", "admin"
    
    # Sửa default của is_active thành False để bắt buộc xác thực mail
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    
    # Thêm 2 cột lưu token xác thực
    verification_token: Mapped[str | None] = mapped_column(String(255), nullable=True)
    token_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reset_password_token: Mapped[str | None] = mapped_column(String(255), nullable=True)
    reset_password_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
    dob: Mapped[date | None] = mapped_column(Date, nullable=True)        
    gender: Mapped[str | None] = mapped_column(String(20), nullable=True)

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email} role={self.role}>"

class Address(Base):
    __tablename__ = "addresses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    receiver_name: Mapped[str] = mapped_column(String(100), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    province: Mapped[str] = mapped_column(String(100), nullable=False) # Tỉnh/Thành phố
    district: Mapped[str] = mapped_column(String(100), nullable=False) # Quận/Huyện
    ward: Mapped[str] = mapped_column(String(100), nullable=False)     # Phường/Xã
    detail_address: Mapped[str] = mapped_column(String(255), nullable=False) # Số nhà, đường
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)

    user = relationship("User", backref="addresses")

class Wishlist(Base):
    __tablename__ = "wishlists"
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id", ondelete="CASCADE"), nullable=False)
    
    # Ràng buộc: Một user không thể thả tim 1 sản phẩm 2 lần
    __table_args__ = (UniqueConstraint('user_id', 'product_id', name='uq_user_product_wishlist'),)

    # Relationship để lấy thông tin sản phẩm (nếu cần)
    product = relationship("Product")