# backend/app/schemas/admin.py
from datetime import datetime
from typing import Any, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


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
    size_chart_default_male: dict[str, Any] = Field(default_factory=dict)
    size_chart_default_female: dict[str, Any] = Field(default_factory=dict)
    appearance_hero_slides: dict[str, Any] = Field(default_factory=dict)
    appearance_category_showcase: dict[str, Any] = Field(default_factory=dict)
    appearance_home_blocks: dict[str, Any] = Field(default_factory=dict)
    appearance_lookbook: dict[str, Any] = Field(default_factory=dict)
    appearance_tech_promo: dict[str, Any] = Field(default_factory=dict)
    appearance_footer_columns: dict[str, Any] = Field(default_factory=dict)

    @model_validator(mode="after")
    def validate_appearance_rules(self) -> "SiteSettingsPayload":
        hero = self.appearance_hero_slides or {}
        if hero.get("autoplay"):
            interval = int(hero.get("interval_seconds") or 0)
            if interval < 3 or interval > 15:
                raise ValueError(
                    "Thời gian tự động chuyển slide Banner trang chủ phải từ 3 đến 15 giây."
                )

        showcase = self.appearance_category_showcase or {}
        for idx, item in enumerate(showcase.get("items") or []):
            if isinstance(item, dict) and item.get("autoplay"):
                interval = int(item.get("interval_seconds") or 0)
                if interval < 3 or interval > 15:
                    raise ValueError(
                        f"Thời gian tự chuyển ảnh danh mục số {idx + 1} phải từ 3 đến 15 giây."
                    )

        blocks_cfg = self.appearance_home_blocks or {}
        if "blocks" in blocks_cfg:
            blocks = blocks_cfg.get("blocks") or []
            if len(blocks) < 3 or len(blocks) > 10:
                raise ValueError(
                    "Danh sách block sản phẩm trang chủ phải có tối thiểu 3 và tối đa 10 mục."
                )
        return self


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


class AdminNotificationItem(BaseModel):
    id: int
    event_type: str
    title: str
    message: str
    link: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdminNotificationListResponse(BaseModel):
    items: List[AdminNotificationItem]
    unread_count: int
    total: int


class NewsletterSendRequest(BaseModel):
    subject: str = Field(..., min_length=2, max_length=255)
    content: str = Field(..., min_length=5, max_length=20000)
    mode: Literal["all", "only", "except"] = "all"
    subscriber_ids: List[int] = Field(default_factory=list)


class NewsletterCampaignItem(BaseModel):
    id: int
    subject: str
    mode: str
    recipient_count: int
    sent_count: int
    failed_count: int
    status: str
    created_at: datetime
    completed_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class NewsletterSendResponse(BaseModel):
    campaign: NewsletterCampaignItem
    message: str
