# backend/app/models/__init__.py
from app.models.user import User, Address, Wishlist
from app.models.product import Category, Product, ProductVariant, ProductImage, Cart, CartItem
from app.models.order import Order, OrderItem, Review
from app.models.site import SiteSetting, CmsPage, NewsletterSubscriber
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
    "Order",
    "OrderItem",
    "Review",
    "SiteSetting",
    "CmsPage",
    "NewsletterSubscriber",
    "ProductAiMetadata",
    "StyleTag",
    "ProductVariantTag",
    "ProductVariantEmbedding",
]
