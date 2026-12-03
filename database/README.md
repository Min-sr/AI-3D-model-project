# Database (PostgreSQL 16 + pgvector)

Thư mục quản lý schema khởi tạo cho cơ sở dữ liệu `fashion_store` chạy trên Docker image `pgvector/pgvector:pg16`.

## Khởi tạo từ đầu

Tại thư mục gốc dự án (chỉ bật PostgreSQL khi phát triển local):

```bash
docker compose up -d postgres
```

Docker Compose sẽ tự động mount `database/init/01-init.sql` vào `/docker-entrypoint-initdb.d` để:
1. Kích hoạt extension `vector` (`pgvector`).
2. Tạo toàn bộ 26 bảng cốt lõi, AI RAG (`product_ai_metadata`, `style_tags`, `product_variant_tags`, `product_variant_embeddings`), trả hàng 168h (`order_returns`, `product_destroyed_log`), bộ sưu tập (`collections`, `collection_products`), thông báo & bản tin (`admin_notifications`, `newsletter_subscribers`, `newsletter_campaigns`), cùng bảng đếm hạn mức email (`email_quota_counters`).
3. Nạp sẵn 10 danh mục mẫu và 24 `style_tags` (kèm 5 cặp đối lập 2 chiều).

## Migration thủ công (khi nâng cấp DB đang chạy)

Các file SQL nâng cấp đặt trong `database/migrations/`:
- `001_drop_variant_price.sql`: Xóa cột dư `product_variants.price` (toàn bộ hệ thống dùng thống nhất `products.price` + `discount_percent`).
- `002_soft_delete_token_ver_and_order_cancel.sql`: Bổ sung `deleted_at`, `destroyed_qty` cho sản phẩm, `token_version` cho user, `cancel_reason` / `stock_restored` cho đơn hàng và bảng `product_destroyed_log`.

```powershell
Get-Content database\migrations\001_drop_variant_price.sql | docker exec -i fashion_store_db psql -U postgres -d fashion_store
Get-Content database\migrations\002_soft_delete_token_ver_and_order_cancel.sql | docker exec -i fashion_store_db psql -U postgres -d fashion_store
```

## Reset DB sạch khi có thay đổi schema

Lưu ý: `01-init.sql` chỉ chạy khi volume `postgres_data` chưa tồn tại. Nếu cần dựng lại schema mới hoàn toàn:

```bash
docker compose down -v
docker compose up -d postgres
```

Sau đó chạy lại seed ở `backend/`:

```bash
cd backend
python seed.py
python seed_embeddings.py
```

## Backup & Restore nhanh

```powershell
# Backup
docker exec fashion_store_db pg_dump -U postgres fashion_store > backup.sql

# Restore
Get-Content backup.sql | docker exec -i fashion_store_db psql -U postgres -d fashion_store
```
