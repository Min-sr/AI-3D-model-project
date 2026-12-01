# Database (PostgreSQL 16 + pgvector)

Thư mục quản lý schema khởi tạo cho cơ sở dữ liệu `fashion_store` chạy trên Docker image `pgvector/pgvector:pg16`.

## Khởi tạo từ đầu

Tại thư mục gốc dự án:

```bash
docker compose up -d
```

Docker Compose sẽ tự động mount `database/init/01-init.sql` vào `/docker-entrypoint-initdb.d` để:
1. Kích hoạt extension `vector` (`pgvector`).
2. Tạo toàn bộ 15 bảng: `users`, `categories`, `products`, `product_variants`, `product_images`, `addresses`, `wishlists`, `carts`, `cart_items`, `orders`, `order_items`, `reviews`, `site_settings`, `cms_pages`, `newsletter_subscribers`.
3. Nạp sẵn 10 danh mục mẫu và reset sequence `categories_id_seq`.

## Reset DB sạch khi có thay đổi schema

Lưu ý: `01-init.sql` chỉ chạy khi volume `postgres_data` chưa tồn tại. Nếu cần dựng lại schema mới hoàn toàn:

```bash
docker compose down -v
docker compose up -d
```

Sau đó chạy lại seed admin ở `backend/`:

```bash
cd backend
python seed.py
```

## Backup & Restore nhanh

```bash
# Backup
docker exec fashion_store_db pg_dump -U postgres fashion_store > backup.sql

# Restore
Get-Content backup.sql | docker exec -i fashion_store_db psql -U postgres -d fashion_store
```
