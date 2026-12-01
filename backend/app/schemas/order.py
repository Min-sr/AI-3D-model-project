from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class OrderCreate(BaseModel):
    address_id: Optional[int] = None
    receiver_name: Optional[str] = Field(None, max_length=100)
    phone: Optional[str] = Field(None, max_length=20)
    shipping_address: Optional[str] = Field(None, max_length=500)
    note: Optional[str] = Field(None, max_length=1000)
    payment_method: Literal["COD", "VNPAY"] = "COD"


class OrderItemResponse(BaseModel):
    id: int
    product_id: Optional[int] = None
    product_name: str
    product_image: Optional[str] = None
    size: Optional[str] = None
    color: Optional[str] = None
    unit_price: float
    quantity: int
    subtotal: float
    is_reviewed: bool = False

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: int
    order_code: str
    user_id: int
    receiver_name: str
    phone: str
    shipping_address: str
    note: Optional[str] = None
    total_amount: float
    payment_method: str
    payment_status: str
    status: str
    vnpay_txn_ref: Optional[str] = None
    paid_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse] = []

    model_config = ConfigDict(from_attributes=True)


class OrderCheckoutResponse(BaseModel):
    order: OrderResponse
    payment_url: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    status: Literal["PENDING", "SHIPPING", "COMPLETED", "CANCELLED"]


class VnpayCallbackRequest(BaseModel):
    order_id: int
    txn_ref: str
    success: bool = True
    vnp_params: Optional[dict[str, str]] = None


class ReviewCreate(BaseModel):
    product_id: int
    order_id: int
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = Field(None, max_length=2000)


class ReviewResponse(BaseModel):
    id: int
    user_id: int
    user_fullname: str
    product_id: int
    product_name: Optional[str] = None
    product_image: Optional[str] = None
    order_id: int
    rating: int
    comment: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProductReviewsSummaryResponse(BaseModel):
    average_rating: float
    total_reviews: int
    reviews: List[ReviewResponse] = []


class ReviewableProductItem(BaseModel):
    order_id: int
    order_code: str
    product_id: int
    product_name: str
    product_image: Optional[str] = None
    size: Optional[str] = None
    color: Optional[str] = None
    purchased_at: datetime
    already_reviewed: bool = False
    review: Optional[ReviewResponse] = None
