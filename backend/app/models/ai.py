# backend/app/models/ai.py
from datetime import datetime
from typing import Any
from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, backref, mapped_column, relationship
from sqlalchemy.types import UserDefinedType

from app.core.database import Base


class VectorType(UserDefinedType):
    """Kiểu cột PostgreSQL pgvector(dim) tương thích SQLAlchemy 2.0 & asyncpg."""

    cache_ok = True

    def __init__(self, dim: int = 1024) -> None:
        self.dim = dim

    def get_col_spec(self, **kw: Any) -> str:
        return f"vector({self.dim})"

    def bind_processor(self, dialect: Any):
        def process(value: Any):
            if value is None or isinstance(value, str):
                return value
            return "[" + ",".join(f"{float(v):.8f}" for v in value) + "]"

        return process

    def result_processor(self, dialect: Any, coltype: Any):
        def process(value: Any):
            if value is None or isinstance(value, list):
                return value
            if isinstance(value, str):
                stripped = value.strip().strip("[]")
                if not stripped:
                    return []
                return [float(x) for x in stripped.split(",")]
            return list(value)

        return process


class ProductAiMetadata(Base):
    __tablename__ = "product_ai_metadata"

    product_id: Mapped[int] = mapped_column(
        ForeignKey("products.id", ondelete="CASCADE"),
        primary_key=True,
    )
    ai_context: Mapped[str] = mapped_column(Text, default="", nullable=False)
    size_chart: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    product = relationship("Product", backref=backref("ai_metadata", uselist=False))


class StyleTag(Base):
    __tablename__ = "style_tags"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True, nullable=False)
    tag_group: Mapped[str] = mapped_column(String(50), nullable=False)  # Phong cách | Bối cảnh | Cặp đối lập
    pair_key: Mapped[str | None] = mapped_column(String(50), nullable=True)
    opposite_tag_id: Mapped[int | None] = mapped_column(
        ForeignKey("style_tags.id", ondelete="SET NULL"),
        nullable=True,
    )

    opposite_tag = relationship("StyleTag", remote_side=[id], post_update=True)


class ProductVariantTag(Base):
    __tablename__ = "product_variant_tags"

    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        primary_key=True,
    )
    tag_id: Mapped[int] = mapped_column(
        ForeignKey("style_tags.id", ondelete="CASCADE"),
        primary_key=True,
    )

    variant = relationship("ProductVariant", backref="variant_tags")
    tag = relationship("StyleTag")


class ProductVariantEmbedding(Base):
    __tablename__ = "product_variant_embeddings"

    variant_id: Mapped[int] = mapped_column(
        ForeignKey("product_variants.id", ondelete="CASCADE"),
        primary_key=True,
    )
    source_text: Mapped[str] = mapped_column(Text, default="", nullable=False)
    embedding: Mapped[list[float]] = mapped_column(VectorType(1024), nullable=False)
    model_name: Mapped[str] = mapped_column(String(100), default="BAAI/bge-m3", nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    variant = relationship("ProductVariant", backref="ai_embedding")
