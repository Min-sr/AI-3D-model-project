# backend/app/schemas/ai.py
from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


class SizeChartRow(BaseModel):
    size: str = Field(..., min_length=1, max_length=30)
    height_min: Optional[float] = None
    height_max: Optional[float] = None
    weight_min: Optional[float] = None
    weight_max: Optional[float] = None
    chest_min: Optional[float] = None
    chest_max: Optional[float] = None
    waist_min: Optional[float] = None
    waist_max: Optional[float] = None
    hip_min: Optional[float] = None
    hip_max: Optional[float] = None
    note: Optional[str] = None


class StyleTagResponse(BaseModel):
    id: int
    name: str
    slug: str
    tag_group: str
    pair_key: Optional[str] = None
    opposite_tag_id: Optional[int] = None

    model_config = ConfigDict(from_attributes=True)


class StyleTagCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    tag_group: Literal["Phong cách", "Bối cảnh"]


class VariantTagSummary(BaseModel):
    variant_id: int
    sku: str
    color: str
    size: str
    tag_ids: List[int] = Field(default_factory=list)


class VariantTagAssignment(BaseModel):
    variant_id: int
    tag_ids: List[int] = Field(default_factory=list)


class ProductAiInfoResponse(BaseModel):
    product_id: int
    ai_context: str = ""
    size_chart: List[SizeChartRow] = Field(default_factory=list)
    variants: List[VariantTagSummary] = Field(default_factory=list)
    embedding_count: int = 0
    updated_at: Optional[datetime] = None


class ProductAiInfoUpdate(BaseModel):
    ai_context: str = ""
    size_chart: List[SizeChartRow] = Field(default_factory=list)
    variant_tags: List[VariantTagAssignment] = Field(default_factory=list)


class ProductSizeChartResponse(BaseModel):
    product_id: int
    source: Literal["product", "default"]
    unit: str = "cm / kg"
    rows: List[SizeChartRow] = Field(default_factory=list)
