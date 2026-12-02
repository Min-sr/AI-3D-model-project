from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field

from app.schemas.product import ProductResponse


class CollectionBase(BaseModel):
    eyebrow: str = Field("Bộ sưu tập", min_length=1, max_length=100)
    title: str = Field(..., min_length=1, max_length=200)
    slug: str = Field(..., min_length=1, max_length=150)
    description: Optional[str] = Field(None, max_length=2000)
    status: Literal["ACTIVE", "HIDDEN"] = "ACTIVE"
    sort_order: int = 0


class CollectionCreate(CollectionBase):
    product_ids: List[int] = Field(default_factory=list)


class CollectionUpdate(BaseModel):
    eyebrow: Optional[str] = Field(None, min_length=1, max_length=100)
    title: Optional[str] = Field(None, min_length=1, max_length=200)
    slug: Optional[str] = Field(None, min_length=1, max_length=150)
    description: Optional[str] = Field(None, max_length=2000)
    status: Optional[Literal["ACTIVE", "HIDDEN"]] = None
    sort_order: Optional[int] = None


class CollectionProductsUpdate(BaseModel):
    product_ids: List[int] = Field(default_factory=list)


class CollectionSummaryResponse(BaseModel):
    id: int
    eyebrow: str
    title: str
    slug: str
    description: Optional[str] = None
    status: str
    sort_order: int
    product_count: int = 0
    product_ids: List[int] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CollectionDetailResponse(BaseModel):
    id: int
    eyebrow: str
    title: str
    slug: str
    description: Optional[str] = None
    status: str
    sort_order: int
    products: List[ProductResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
