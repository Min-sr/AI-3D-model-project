import asyncio
from sqlalchemy import select

from app.core.database import AsyncSessionLocal, init_db
from app.models.product import Product
from app.services.ai_sync_service import sync_embeddings_for_product


async def seed_all() -> None:
    print("Đang kiểm tra schema DB & nạp model embedding BAAI/bge-m3...")
    await init_db()

    async with AsyncSessionLocal() as db:
        products = (
            await db.execute(select(Product).order_by(Product.id.asc()))
        ).scalars().all()
        if not products:
            print("Chưa có sản phẩm nào trong kho để tạo embedding.")
            return

        total_variants = 0
        for p in products:
            print(f"Đang xử lý sản phẩm ID {p.id}: {p.name}...")
            synced = await sync_embeddings_for_product(db, p.id)
            total_variants += synced
            print(f"  -> Đã đồng bộ {synced} biến thể.")

    print(f"Hoàn tất tạo vector embedding cho {len(products)} sản phẩm ({total_variants} biến thể)!")


if __name__ == "__main__":
    asyncio.run(seed_all())
