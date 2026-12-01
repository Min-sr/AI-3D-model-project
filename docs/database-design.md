# Thiết Kế Cơ Sở Dữ Liệu (PostgreSQL + pgvector)

## 1. Tổng Quan Cơ Sở Dữ Liệu
Hệ thống sử dụng **PostgreSQL 16** tích hợp extension **pgvector** (`pgvector/pgvector:pg16`):
- Script khởi tạo chuẩn nằm tại [database/init/01-init.sql](../database/init/01-init.sql), đồng bộ 100% với các SQLAlchemy 2.0 models trong `backend/app/models/`.
- Extension `vector` được kích hoạt sẵn cho các tính năng tìm kiếm tương đồng / RAG ở giai đoạn mở rộng (`ai-service`).
- Toàn bộ 15 bảng hiện đang vận hành trên database `fashion_store`:
  1. `users` — Tài khoản người dùng & Admin
  2. `addresses` — Sổ địa chỉ giao hàng
  3. `wishlists` — Danh sách yêu thích
  4. `categories` — Danh mục đa cấp (tự tham chiếu `parent_id`)
  5. `products` — Sản phẩm & khung giờ `is_new` / `is_sale`
  6. `product_variants` — Biến thể (`color`, `size`, `sku`, `stock`)
  7. `product_images` — Ảnh sản phẩm (`is_primary`, `sort_order`)
  8. `carts` — Giỏ hàng gắn duy nhất theo `user_id`
  9. `cart_items` — Sản phẩm trong giỏ (`UNIQUE(cart_id, product_id, size, color)`)
  10. `orders` — Đơn hàng (`COD` / `VNPAY`, `payment_status`, `status`)
  11. `order_items` — Snapshot sản phẩm tại thời điểm đặt hàng
  12. `reviews` — Đánh giá từng sản phẩm sau khi đơn `COMPLETED` (`UNIQUE(user_id, product_id, order_id)`)
  13. `site_settings` — Cấu hình cửa hàng, banner, section, footer dạng `JSONB`
  14. `cms_pages` — Trang nội dung tĩnh quản trị qua CMS (`slug`, `PUBLISHED`/`DRAFT`)
  15. `newsletter_subscribers` — Email đăng ký nhận bản tin

---

## 2. Nhóm Tài Khoản, Địa Chỉ & Yêu Thích

### 2.1. `users`
- `id` (`SERIAL PRIMARY KEY`), `email` (`VARCHAR(255) UNIQUE NOT NULL`), `hashed_password` (`VARCHAR(255) NOT NULL`), `fullname` (`VARCHAR(100) NOT NULL`), `phone` (`VARCHAR(20)`).
- `role` (`'customer' | 'admin'`, default `'customer'`).
- `is_active` (`BOOLEAN DEFAULT FALSE`), `is_verified` (`BOOLEAN DEFAULT FALSE`).
- `verification_token`, `token_expires_at`, `reset_password_token`, `reset_password_expires_at`.
- `dob` (`DATE`), `gender` (`'male' | 'female' | 'other'`).
- `created_at`, `updated_at` (`TIMESTAMP WITH TIME ZONE`).

### 2.2. `addresses`
- `id` (`SERIAL PRIMARY KEY`), `user_id` (`REFERENCES users(id) ON DELETE CASCADE`).
- `receiver_name`, `phone`, `province`, `district`, `ward`, `detail_address`, `is_default` (`BOOLEAN DEFAULT FALSE`).

### 2.3. `wishlists`
- `id` (`SERIAL PRIMARY KEY`), `user_id` (`ON DELETE CASCADE`), `product_id` (`ON DELETE CASCADE`).
- Ràng buộc `UNIQUE(user_id, product_id)`.

---

## 3. Nhóm Catalog & Giỏ Hàng

### 3.1. `categories`
- `id` (`SERIAL PRIMARY KEY`), `parent_id` (`REFERENCES categories(id) ON DELETE CASCADE`), `name`, `slug` (`UNIQUE`), `description`, `status` (`'ACTIVE' | 'INACTIVE'`).
- Đã seed 10 danh mục mẫu (`Nữ`, `Nam`, `Phụ Kiện` và các danh mục con) kèm `setval('categories_id_seq', ...)`.

### 3.2. `products`, `product_variants`, `product_images`
- `products`: `id`, `category_id` (`REFERENCES categories(id) ON DELETE SET NULL`), `name`, `slug` (`UNIQUE`), `description`, `price` (`NUMERIC(12,2)`), `is_new`, `is_sale`, `discount_percent`, `new_from`, `new_to`, `sale_from`, `sale_to`, `material`, `status` (`'ACTIVE' | 'HIDDEN'`), `created_at`, `updated_at`.
- `product_variants`: `id`, `product_id` (`ON DELETE CASCADE`), `color`, `size`, `sku` (`UNIQUE`), `price` (nullable), `stock`, `status`.
- `product_images`: `id`, `product_id` (`ON DELETE CASCADE`), `image_url`, `is_primary`, `sort_order`.

### 3.3. `carts` & `cart_items`
- `carts`: `id`, `user_id` (`UNIQUE REFERENCES users(id) ON DELETE CASCADE`).
- `cart_items`: `id`, `cart_id` (`ON DELETE CASCADE`), `product_id` (`ON DELETE CASCADE`), `quantity`, `size`, `color`.
- Ràng buộc `UNIQUE(cart_id, product_id, size, color)`.

---

## 4. Nhóm Đơn Hàng & Đánh Giá

### 4.1. `orders` & `order_items`
- `orders`: `id`, `order_code` (`UNIQUE`), `user_id` (`ON DELETE CASCADE`), `receiver_name`, `phone`, `shipping_address`, `note`, `total_amount` (`NUMERIC(12,2)`), `payment_method` (`'COD' | 'VNPAY'`), `payment_status` (`'UNPAID' | 'PAID' | 'FAILED'`), `status` (`'PENDING' | 'SHIPPING' | 'COMPLETED' | 'CANCELLED'`), `vnpay_txn_ref`, `paid_at`, `created_at`, `updated_at`.
- `order_items`: `id`, `order_id` (`ON DELETE CASCADE`), `product_id` (`REFERENCES products(id) ON DELETE SET NULL`), `product_name`, `product_image`, `size`, `color`, `unit_price`, `quantity`, `subtotal`.

### 4.2. `reviews`
- `id`, `user_id`, `product_id`, `order_id` (`ON DELETE CASCADE`), `rating` (`CHECK rating >= 1 AND rating <= 5`), `comment`, `created_at`.
- Ràng buộc `UNIQUE(user_id, product_id, order_id)` — mỗi sản phẩm trong một đơn hàng `COMPLETED` chỉ được đánh giá 1 lần.

---

## 5. Nhóm Cài Đặt Hệ Thống, CMS & Newsletter

- `site_settings`: `id`, `key` (`UNIQUE`: `store_info`, `appearance_banner`, `appearance_sections`, `appearance_footer`), `value` (`JSONB`), `updated_at`.
- `cms_pages`: `id`, `title`, `slug` (`UNIQUE`), `content` (`TEXT`), `status` (`'PUBLISHED' | 'DRAFT'`), `updated_at`.
- `newsletter_subscribers`: `id`, `email` (`UNIQUE`), `created_at`.

---

## 6. Định Hướng Mở Rộng (Giai Đoạn 4)
- Bổ sung cột `model_3d_url` vào `products` cho tính năng xem/thử đồ 3D (`.glb`).
- Thêm bảng lưu vector embeddings sản phẩm với `pgvector` cho microservice `ai-service`.
