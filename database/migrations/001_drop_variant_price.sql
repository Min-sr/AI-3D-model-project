-- Migration 001: Xóa cột dư thừa `price` khỏi bảng `product_variants`.
-- Toàn bộ hệ thống (checkout, giỏ hàng, AI, Admin) dùng thống nhất `products.price` & `discount_percent`.
ALTER TABLE product_variants DROP COLUMN IF EXISTS price;
