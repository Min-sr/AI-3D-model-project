from datetime import date, datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

ReturnStatusType = Literal[
    "REQUESTED",
    "APPROVED",
    "PICKUP_SCHEDULED",
    "PICKED_UP",
    "RECEIVED",
    "REFUNDED",
    "REJECTED",
    "CANCELLED_BY_USER",
    "EXPIRED",
]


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


class OrderReturnCreate(BaseModel):
    reason: str = Field(..., min_length=5, max_length=2000)
    bank_name: Optional[str] = Field(None, max_length=100)
    bank_account_number: Optional[str] = Field(None, max_length=100)
    bank_account_holder: Optional[str] = Field(None, max_length=120)


class OrderReturnScheduleUpdate(BaseModel):
    pickup_address: str = Field(..., min_length=5, max_length=500)
    pickup_date: date
    pickup_time_slot: str = Field(..., min_length=2, max_length=60)
    bank_name: str = Field(..., min_length=2, max_length=100)
    bank_account_number: str = Field(..., min_length=4, max_length=100)
    bank_account_holder: str = Field(..., min_length=2, max_length=120)


class OrderReturnRejectRequest(BaseModel):
    reject_reason: str = Field(..., min_length=3, max_length=1000)


class OrderReturnRefundRequest(BaseModel):
    refund_amount: float = Field(..., gt=0)
    refund_note: Optional[str] = Field(None, max_length=1000)


class OrderReturnResponse(BaseModel):
    id: int
    order_id: int
    user_id: int
    return_status: ReturnStatusType
    reason: str
    reject_reason: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_account_holder: Optional[str] = None
    pickup_address: Optional[str] = None
    pickup_date: Optional[date] = None
    pickup_time_slot: Optional[str] = None
    pickup_scheduled_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    pickup_deadline_at: Optional[datetime] = None
    picked_up_at: Optional[datetime] = None
    received_at: Optional[datetime] = None
    refunded_at: Optional[datetime] = None
    refund_amount: Optional[float] = None
    refund_note: Optional[str] = None
    stock_restored: bool = False
    created_at: datetime
    updated_at: datetime
    order_code: Optional[str] = None
    order_total_amount: Optional[float] = None
    receiver_name: Optional[str] = None
    phone: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: int
    order_code: str
    user_id: int
    receiver_name: str
    phone: str
    shipping_address: str
    note: Optional[str] = None
    cancel_reason: Optional[str] = None
    total_amount: float
    payment_method: str
    payment_status: str
    status: str
    vnpay_txn_ref: Optional[str] = None
    paid_at: Optional[datetime] = None
    stock_restored: bool = False
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse] = []
    return_request: Optional[OrderReturnResponse] = None

    model_config = ConfigDict(from_attributes=True)


class OrderCheckoutResponse(BaseModel):
    order: OrderResponse
    payment_url: Optional[str] = None


class OrderStatusUpdate(BaseModel):
    status: Literal["PENDING", "CONFIRMED", "SHIPPING", "COMPLETED", "CANCELLED"]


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
    product_id: Optional[int] = None
    product_name: str
    product_image: Optional[str] = None
    size: Optional[str] = None
    color: Optional[str] = None
    purchased_at: datetime
    already_reviewed: bool = False
    product_status: Literal["ACTIVE", "HIDDEN", "DELETED"] = "ACTIVE"
    review: Optional[ReviewResponse] = None
