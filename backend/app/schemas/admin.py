# backend/app/schemas/admin.py
from datetime import datetime
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RecentOrderItem(BaseModel):
    id: int
    order_code: str
    customer_name: str
    status: str
    total_amount: float
    created_at: datetime


class BestsellerProductItem(BaseModel):
    product_id: Optional[int] = None
    product_name: str
    product_image: Optional[str] = None
    units_sold: int
    revenue: float


class RevenueSeriesPoint(BaseModel):
    label: str
    revenue: float
    orders_count: int


class DashboardStatsResponse(BaseModel):
    days: int
    total_revenue: float
    total_orders: int
    total_products: int
    active_products: int
    total_customers: int
    published_pages: int
    has_appearance_config: bool
    recent_orders: List[RecentOrderItem] = []
    bestsellers: List[BestsellerProductItem] = []
    revenue_series: List[RevenueSeriesPoint] = []


class StatusBreakdownItem(BaseModel):
    status: str
    orders_count: int
    total_amount: float


class LowStockVariantItem(BaseModel):
    variant_id: int
    product_id: int
    product_name: str
    color: str
    size: str
    sku: str
    stock: int


class CategoryReportItem(BaseModel):
    category_id: int
    category_name: str
    products_count: int
    total_stock: int


class AdminReportsResponse(BaseModel):
    days: int
    revenue_by_status: List[StatusBreakdownItem] = []
    top_products: List[BestsellerProductItem] = []
    low_stock_variants: List[LowStockVariantItem] = []
    category_breakdown: List[CategoryReportItem] = []


class SiteSettingsPayload(BaseModel):
    store_info: dict[str, Any] = Field(default_factory=dict)
    appearance_banner: dict[str, Any] = Field(default_factory=dict)
    appearance_sections: dict[str, Any] = Field(default_factory=dict)
    appearance_footer: dict[str, Any] = Field(default_factory=dict)
    size_chart_default: dict[str, Any] = Field(default_factory=dict)


class CmsPageBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    slug: str = Field(..., min_length=1, max_length=150)
    content: str = ""
    status: Literal["PUBLISHED", "DRAFT"] = "PUBLISHED"


class CmsPageUpdate(BaseModel):
    title: Optional[str] = Field(None, min_length=1, max_length=255)
    slug: Optional[str] = Field(None, min_length=1, max_length=150)
    content: Optional[str] = None
    status: Optional[Literal["PUBLISHED", "DRAFT"]] = None


class CmsPageResponse(CmsPageBase):
    id: int
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr


class NewsletterSubscribeResponse(BaseModel):
    email: str
    message: str
    already_subscribed: bool = False
    created_at: datetime


class NewsletterSubscriberItem(BaseModel):
    id: int
    email: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
