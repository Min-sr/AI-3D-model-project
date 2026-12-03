# backend/app/models/__init__.py
from app.models.user import User, Address, Wishlist
from app.models.product import (
    Cart,
    CartItem,
    Category,
    Collection,
    CollectionProduct,
    Product,
    ProductImage,
    ProductVariant,
)
from app.models.order import Order, OrderItem, OrderReturn, ProductDestroyedLog, Review
from app.models.site import (
    AdminNotification,
    CmsPage,
    EmailQuotaCounter,
    NewsletterCampaign,
    NewsletterSubscriber,
    SiteSetting,
)
from app.models.ai import ProductAiMetadata, StyleTag, ProductVariantTag, ProductVariantEmbedding

__all__ = [
    "User",
    "Address",
    "Wishlist",
    "Category",
    "Product",
    "ProductVariant",
    "ProductImage",
    "Cart",
    "CartItem",
    "Collection",
    "CollectionProduct",
    "Order",
    "OrderItem",
    "OrderReturn",
    "ProductDestroyedLog",
    "Review",
    "SiteSetting",
    "CmsPage",
    "NewsletterSubscriber",
    "AdminNotification",
    "NewsletterCampaign",
    "EmailQuotaCounter",
    "ProductAiMetadata",
    "StyleTag",
    "ProductVariantTag",
    "ProductVariantEmbedding",
]
