# Thiết Kế Cơ Sở Dữ Liệu (PostgreSQL + pgvector)

## 1. Tổng Quan Cơ Sở Dữ Liệu
Hệ thống sử dụng **PostgreSQL 16** tích hợp extension **pgvector** (`pgvector/pgvector:pg16`):
- Script khởi tạo chuẩn nằm tại [database/init/01-init.sql](../database/init/01-init.sql), kèm script nâng cấp trong [database/migrations/](../database/migrations/), đồng bộ với SQLAlchemy 2.0 models trong `backend/app/models/`.
- Extension `vector` kích hoạt sẵn cho tìm kiếm tương đồng HNSW cosine 1024 chiều (`BAAI/bge-m3`).
- Toàn bộ **26 bảng** đang vận hành trên database `fashion_store`:
  1. `users` — Tài khoản người dùng & Admin (kèm `token_version` thu hồi JWT khi đổi/reset mật khẩu)
  2. `addresses` — Sổ địa chỉ giao hàng
  3. `wishlists` — Danh sách yêu thích
  4. `categories` — Danh mục đa cấp (tự tham chiếu `parent_id`)
  5. `products` — Sản phẩm, khung giờ `is_new` / `is_sale`, xóa mềm (`deleted_at`, `destroyed_qty`) & cấu hình 3D (`glb_url`, `glb_config`, `avatar_pose`)
  6. `product_variants` — Biến thể (`color`, `size`, `sku`, `stock`, `status`) — giá bán dùng thống nhất từ `products.price`
  7. `product_images` — Ảnh sản phẩm (`is_primary`, `sort_order`)
  8. `collections` — Bộ sưu tập (`eyebrow`, `title`, `slug`, `status`, `sort_order`)
  9. `collection_products` — Bảng nối N-N giữa `collections` và `products`
  10. `carts` — Giỏ hàng gắn duy nhất theo `user_id`
  11. `cart_items` — Sản phẩm trong giỏ (`UNIQUE(cart_id, product_id, size, color)`)
  12. `orders` — Đơn hàng (`COD` / `VNPAY`, `payment_status`, `status`, `stock_restored`, `cancel_reason`)
  13. `order_items` — Snapshot sản phẩm tại thời điểm đặt hàng
  14. `order_returns` — Quy trình hoàn hàng / trả tiền 168 giờ (`REQUESTED`..`REFUNDED`, `stock_restored`)
  15. `product_destroyed_log` — Nhật ký ghi nhận hàng hoàn về đối với sản phẩm đã xóa mềm (`destroyed_qty`)
  16. `reviews` — Đánh giá từng sản phẩm sau khi đơn `COMPLETED` (`UNIQUE(user_id, product_id, order_id)`)
  17. `product_ai_metadata` — Ngữ cảnh AI (`ai_context`) & bảng size riêng (`size_chart` JSON)
  18. `style_tags` — Nhãn phong cách / bối cảnh & cặp đối lập 2 chiều (`opposite_tag_id`)
  19. `product_variant_tags` — Bảng nối N-N giữa `product_variants` và `style_tags`
  20. `product_variant_embeddings` — Vector embedding `vector(1024)` + `source_text` cho từng biến thể (chỉ mục HNSW)
  21. `site_settings` — Cấu hình cửa hàng, banner, lookbook, footer & `size_chart_default` dạng `JSONB`
  22. `cms_pages` — Trang nội dung tĩnh quản trị qua CMS (`slug`, `PUBLISHED`/`DRAFT`)
  23. `admin_notifications` — Thông báo vận hành cho Admin (`is_read`, `event_type`)
  24. `newsletter_subscribers` — Email đăng ký nhận bản tin
  25. `newsletter_campaigns` — Lịch sử chiến dịch gửi bản tin (`mode`, `target_emails`, `sent_count`, `failed_count`)
  26. `email_quota_counters` — Bộ đếm hạn mức gửi email theo ngày/kênh (`auth` vs `newsletter`)

---

## 2. Nhóm Tài Khoản, Địa Chỉ & Yêu Thích
- `users`: `id`, `email` (`UNIQUE`), `hashed_password`, `fullname`, `phone`, `role` (`'customer' | 'admin'`), `is_active`, `is_verified`, `verification_token`, `token_expires_at`, `reset_password_token`, `reset_password_expires_at`, `dob`, `gender`, `created_at`, `updated_at`.
- `addresses`: `id`, `user_id` (`ON DELETE CASCADE`), `receiver_name`, `phone`, `province`, `district`, `ward`, `detail_address`, `is_default`.
- `wishlists`: `id`, `user_id`, `product_id`, `UNIQUE(user_id, product_id)`.

---

## 3. Nhóm Catalog, Bộ Sưu Tập & 3D Try-On
- `categories`: `id`, `parent_id` (`ON DELETE CASCADE`), `name`, `slug` (`UNIQUE`), `description`, `status`. Seed 10 danh mục (`Nữ`, `Nam`, `Phụ Kiện` và danh mục con).
- `products`: `id`, `category_id` (`ON DELETE SET NULL`), `name`, `slug` (`UNIQUE`), `description`, `price` (`NUMERIC(12,2)`), `is_new`, `is_sale`, `discount_percent`, `new_from`, `new_to`, `sale_from`, `sale_to`, `material`, `glb_url`, `glb_config` (`JSONB`), `avatar_pose` (`JSONB`), `status` (`'ACTIVE' | 'HIDDEN'`), `created_at`, `updated_at`.
- `product_variants`: `id`, `product_id` (`ON DELETE CASCADE`), `color`, `size`, `sku` (`UNIQUE`), `stock`, `status`. *(Cột `price` dư đã được loại bỏ qua `database/migrations/001_drop_variant_price.sql`.)*
- `product_images`: `id`, `product_id` (`ON DELETE CASCADE`), `image_url`, `is_primary`, `sort_order`.
- `collections` & `collection_products`: Quản lý các bộ sưu tập hiển thị trên trang chủ và `/collections/{slug}`.

---

## 4. Nhóm Giỏ Hàng, Đơn Hàng, Hoàn Trả 168h & Đánh Giá
- `carts` & `cart_items`: Mỗi user một giỏ, `UNIQUE(cart_id, product_id, size, color)`.
- `orders`: `id`, `order_code` (`UNIQUE`), `user_id`, `receiver_name`, `phone`, `shipping_address`, `note`, `total_amount`, `payment_method` (`'COD' | 'VNPAY'`), `payment_status` (`'UNPAID' | 'PAID' | 'FAILED'`), `status` (`'PENDING' | 'CONFIRMED' | 'SHIPPING' | 'COMPLETED' | 'CANCELLED'`), `vnpay_txn_ref`, `paid_at`, `created_at`, `updated_at`.
- `order_items`: Snapshot `product_id` (`ON DELETE SET NULL`), `product_name`, `product_image`, `size`, `color`, `unit_price`, `quantity`, `subtotal`.
- `order_returns`: Theo dõi `return_status` (`REQUESTED` → `APPROVED` → `PICKUP_SCHEDULED` → `PICKED_UP` → `RECEIVED` → `REFUNDED` | `REJECTED` | `CANCELLED_BY_USER` | `EXPIRED`), thông tin ngân hàng, hạn chót `pickup_deadline_at` (168h sau khi duyệt) và cờ `stock_restored` chống hoàn kho trùng.
- `reviews`: `UNIQUE(user_id, product_id, order_id)`, `rating` 1–5 sao.

---

## 5. Nhóm AI RAG, Cài Đặt & Vận Hành
- `product_ai_metadata`: `product_id` (`PRIMARY KEY`), `ai_context` (`TEXT`), `size_chart` (`JSON`), `updated_at`.
- `style_tags`: 24 nhãn mặc định (5 cặp đối lập 2 chiều qua `opposite_tag_id` + nhóm Phong cách & Bối cảnh).
- `product_variant_tags` & `product_variant_embeddings`: Gán tag theo biến thể và lưu `embedding vector(1024)` cùng `source_text` (tên, danh mục cha-con, chất liệu, màu, size, style/bối cảnh, mô tả, AI context, bảng size).
- `site_settings`, `cms_pages`, `admin_notifications`, `newsletter_subscribers`, `newsletter_campaigns`, `email_quota_counters`.
