from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    users,
    categories,
    collections,
    products,
    addresses,
    wishlists,
    carts,
    orders,
    returns,
    reviews,
    admin_analytics,
    notifications,
    site,
    ai_admin,
    ai_client,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(categories.router)
api_router.include_router(collections.router)
api_router.include_router(products.router)
api_router.include_router(addresses.router)
api_router.include_router(wishlists.router)
api_router.include_router(carts.router)
api_router.include_router(orders.router)
api_router.include_router(returns.router)
api_router.include_router(reviews.router)
api_router.include_router(admin_analytics.router)
api_router.include_router(notifications.router)
api_router.include_router(site.router)
api_router.include_router(ai_admin.router)
api_router.include_router(ai_client.router)