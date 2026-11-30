from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime

class CategoryResponse(BaseModel):
    id: int
    name: str
    slug: str
    parent_id: Optional[int] = None
    status: str
    category_name: Optional[str] = None
    class Config:
        from_attributes = True

class ProductVariantResponse(BaseModel):
    id: int
    color: str
    size: str
    sku: str
    price: Optional[float] = None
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
    name: str
    slug: str
    description: Optional[str] = None
    price: float
    is_new: bool
    is_sale: bool
    discount_percent: int
    material: Optional[str] = None
    status: str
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
    price: Optional[float] = None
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
    image_urls: List[str] = []
    variants: List[ProductVariantCreate] = []
    new_from: Optional[datetime] = None
    new_to: Optional[datetime] = None
    sale_from: Optional[datetime] = None
    sale_to: Optional[datetime] = None
    status: str = "ACTIVE"