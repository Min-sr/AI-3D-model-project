# backend/app/core/database.py
from typing import AsyncGenerator
from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine
)
from sqlalchemy.orm import DeclarativeBase
from app.core.config import settings
# Create asynchronous database engine
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    future=True,
    pool_pre_ping=True
)

# Async session factory
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False
)


class Base(DeclarativeBase):
    pass


async def init_db() -> None:
    """Initialize database extensions (e.g. pgvector), tables, and default style tags."""
    import app.models
    from app.services.ai_seed import seed_style_tags

    async with engine.begin() as conn:
        try:
            await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        except Exception as e:
            print(f"[Warning] Could not enable pgvector extension: {e}")

        await conn.run_sync(Base.metadata.create_all)
        try:
            await conn.execute(
                text("ALTER TABLE products ADD COLUMN IF NOT EXISTS glb_url VARCHAR(500);")
            )
            await conn.execute(
                text("ALTER TABLE products ADD COLUMN IF NOT EXISTS glb_config JSONB;")
            )
            await conn.execute(
                text("ALTER TABLE products ADD COLUMN IF NOT EXISTS avatar_pose JSONB;")
            )
            await conn.execute(
                text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_restored BOOLEAN NOT NULL DEFAULT FALSE;")
            )
        except Exception as e:
            print(f"[Warning] Could not alter existing tables: {e}")

        try:
            await conn.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS idx_variant_embeddings_hnsw "
                    "ON product_variant_embeddings USING hnsw (embedding vector_cosine_ops);"
                )
            )
        except Exception as e:
            print(f"[Warning] Could not create HNSW index: {e}")

    async with AsyncSessionLocal() as session:
        await seed_style_tags(session)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency to provide an async database session per request."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()
