from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    users,
    categories,
    products,
    addresses,
    wishlists,
    carts,
    orders,
    reviews,
    admin_analytics,
    site,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(categories.router)
api_router.include_router(products.router)
api_router.include_router(addresses.router)
api_router.include_router(wishlists.router)
api_router.include_router(carts.router)
api_router.include_router(orders.router)
api_router.include_router(reviews.router)
api_router.include_router(admin_analytics.router)
api_router.include_router(site.router)