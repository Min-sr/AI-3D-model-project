from pydantic import BaseModel, ConfigDict, Field
from typing import Any, Optional, List, Literal
from datetime import datetime


class Vector3Config(BaseModel):
    x: float = 0.0
    y: float = 0.0
    z: float = 0.0


class GarmentTransformConfig(BaseModel):
    position: Vector3Config = Field(default_factory=Vector3Config)
    scale: Vector3Config = Field(default_factory=lambda: Vector3Config(x=1.0, y=1.0, z=1.0))
    rotation: Vector3Config = Field(default_factory=Vector3Config)


class GlbConfigPayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    target: Literal["ao", "quan"] = "ao"
    ao: Optional[GarmentTransformConfig] = None
    quan: Optional[GarmentTransformConfig] = None
    models_by_color: Optional[dict[str, str]] = None
    configs_by_color: Optional[dict[str, Any]] = None
    poses_by_color: Optional[dict[str, Any]] = None


class AvatarPosePayload(BaseModel):
    model_config = ConfigDict(extra="allow")

    preset: Literal["a-pose", "t-pose", "custom"] = "a-pose"
    gender: Literal["male", "female"] = "male"
    shoulder_angle: float = Field(50.0, ge=-45.0, le=90.0)
    elbow_angle: float = Field(10.0, ge=-30.0, le=90.0)
    hip_angle: float = Field(0.0, ge=-30.0, le=45.0)


class Product3dConfigUpdate(BaseModel):
    glb_url: Optional[str] = Field(None, max_length=500)
    glb_config: Optional[GlbConfigPayload] = None
    avatar_pose: Optional[AvatarPosePayload] = None

class CategoryBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    slug: str = Field(..., min_length=1, max_length=120)
    parent_id: Optional[int] = None
    description: Optional[str] = Field(None, max_length=500)
    status: Literal["ACTIVE", "INACTIVE"] = "ACTIVE"


class CategoryCreate(CategoryBase):
    pass


class CategoryUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    slug: Optional[str] = Field(None, min_length=1, max_length=120)
    parent_id: Optional[int] = None
    description: Optional[str] = Field(None, max_length=500)
    status: Optional[Literal["ACTIVE", "INACTIVE"]] = None


class CategoryResponse(BaseModel):
    id: int
    name: str
    slug: str
    parent_id: Optional[int] = None
    description: Optional[str] = None
    status: str
    category_name: Optional[str] = None
    model_config = ConfigDict(from_attributes=True)

class ProductVariantResponse(BaseModel):
    id: int
    color: str
    size: str
    sku: str
    stock: int
    status: str
    class Config:
        from_attributes = True

class ProductImageResponse(BaseModel):
    id: int
    image_url: str
    is_primary: bool
    sort_order: int
    class Config:
        from_attributes = True

class ProductResponse(BaseModel):
    id: int
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    category_gender: Optional[Literal["male", "female"]] = None
    name: str
    slug: str
    description: Optional[str] = None
    price: float
    is_new: bool
    is_sale: bool
    discount_percent: int
    material: Optional[str] = None
    glb_url: Optional[str] = None
    glb_config: Optional[dict[str, Any]] = None
    avatar_pose: Optional[dict[str, Any]] = None
    status: str
    deleted_at: Optional[datetime] = None
    destroyed_qty: int = 0
    created_at: datetime
    images: List[ProductImageResponse] = []
    variants: List[ProductVariantResponse] = []
    new_from: Optional[datetime] = None
    new_to: Optional[datetime] = None
    sale_from: Optional[datetime] = None
    sale_to: Optional[datetime] = None
    class Config:
        from_attributes = True

class ProductVariantCreate(BaseModel):
    color: str
    size: str
    sku: str
    stock: int = 0

class ProductCreate(BaseModel):
    category_id: Optional[int] = None
    name: str
    slug: str
    description: Optional[str] = None
    price: float
    is_new: bool = True
    is_sale: bool = False
    discount_percent: int = 0
    material: Optional[str] = None
    glb_url: Optional[str] = None
    glb_config: Optional[GlbConfigPayload] = None
    avatar_pose: Optional[AvatarPosePayload] = None
    image_urls: List[str] = []
    variants: List[ProductVariantCreate] = []
    new_from: Optional[datetime] = None
    new_to: Optional[datetime] = None
    sale_from: Optional[datetime] = None
    sale_to: Optional[datetime] = None
    status: str = "ACTIVE"


class CartItemProductResponse(BaseModel):
    id: int
    name: str
    price: float
    is_new: bool = True
    is_sale: bool = False
    discount_percent: int = 0
    new_from: Optional[datetime] = None
    new_to: Optional[datetime] = None
    sale_from: Optional[datetime] = None
    sale_to: Optional[datetime] = None
    status: str = "ACTIVE"
    category_name: Optional[str] = None
    images: List[ProductImageResponse] = []

    model_config = ConfigDict(from_attributes=True)


class CartItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    size: Optional[str] = None
    color: Optional[str] = None
    product: CartItemProductResponse

    model_config = ConfigDict(from_attributes=True)


class CartResponse(BaseModel):
    items: List[CartItemResponse] = []

    model_config = ConfigDict(from_attributes=True)