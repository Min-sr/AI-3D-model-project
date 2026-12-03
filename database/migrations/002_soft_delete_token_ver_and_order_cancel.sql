-- Migration 002:
-- 1. Soft delete & destroyed inventory log cho sản phẩm (Lỗi 4 / Phụ lục A)
-- 2. Ghi nhận cancel_reason trên orders (Lỗi 4 & Lỗi 7)
-- 3. Thu hồi JWT cũ qua token_version trên users (Lỗi 8)

ALTER TABLE products ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE NULL;
ALTER TABLE products ADD COLUMN IF NOT EXISTS destroyed_qty INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_products_deleted_at
    ON products(deleted_at) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS product_destroyed_log (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name_snapshot VARCHAR(255) NOT NULL,
    qty INTEGER NOT NULL,
    reason VARCHAR(100) NOT NULL,
    order_return_id INTEGER REFERENCES order_returns(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancel_reason TEXT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0;
