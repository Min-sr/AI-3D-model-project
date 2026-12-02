from datetime import datetime, timezone

from app.models.product import Product


def is_product_sale_active(product: Product, now: datetime | None = None) -> bool:
    """Kiểm tra sản phẩm có đang trong chương trình giảm giá hợp lệ theo khung giờ hay không."""
    if not bool(product.is_sale) or int(product.discount_percent or 0) <= 0:
        return False
    cur = now or datetime.now(timezone.utc)
    if product.sale_from and product.sale_from > cur:
        return False
    if product.sale_to and product.sale_to < cur:
        return False
    return True


def calculate_effective_unit_price(product: Product, now: datetime | None = None) -> float:
    """Tính giá bán thực tế của 1 sản phẩm (1 sản phẩm = 1 giá, đã áp dụng sale nếu đang hiệu lực)."""
    base_price = float(product.price)
    if is_product_sale_active(product, now=now):
        discount = int(product.discount_percent or 0)
        clamped = min(100, max(0, discount))
        return float(round(base_price * (1 - clamped / 100)))
    return base_price


def effective_price_sql_expr(alias: str = "p") -> str:
    """Biểu thức PostgreSQL tính giá bán thực tế (khớp với calculate_effective_unit_price)."""
    return (
        f"(CASE "
        f"WHEN {alias}.is_sale = true "
        f"AND COALESCE({alias}.discount_percent, 0) > 0 "
        f"AND ({alias}.sale_from IS NULL OR {alias}.sale_from <= NOW()) "
        f"AND ({alias}.sale_to IS NULL OR {alias}.sale_to >= NOW()) "
        f"THEN ROUND({alias}.price * (100 - LEAST(100, GREATEST(0, {alias}.discount_percent))) / 100.0) "
        f"ELSE {alias}.price "
        f"END)"
    )
