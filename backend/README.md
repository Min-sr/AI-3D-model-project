# Fashion Store - FastAPI Backend

Hệ thống Backend xây dựng bằng **FastAPI (Python)** kết nối **PostgreSQL + pgvector** phục vụ ứng dụng thương mại điện tử thời trang.

---

## 1. Cấu Trúc Thư Mục Backend

```text
backend/
├── app/
│   ├── api/
│   │   ├── deps.py                  # Dependency injection (get_db, get_current_user, get_current_active_admin)
│   │   └── v1/
│   │       ├── router.py            # Tổng hợp các route v1
│   │       └── endpoints/
│   │           ├── addresses.py     # CRUD sổ địa chỉ giao hàng
│   │           ├── admin_analytics.py # Dashboard & Báo cáo thống kê Admin
│   │           ├── ai_admin.py      # Style tags, AI metadata/size chart & đồng bộ embedding
│   │           ├── ai_client.py     # /ai/status, /ai/parse, /ai/search, /ai/size-advice, /ai/chat
│   │           ├── auth.py          # /auth/register, /verify-email, /login, /me, /forgot-password, /reset-password
│   │           ├── carts.py         # Giỏ hàng & kiểm tra tồn kho
│   │           ├── categories.py    # Danh mục sản phẩm (cha/con, include_inactive, chống vòng lặp)
│   │           ├── collections.py   # CRUD Bộ sưu tập Admin & /collections/{slug}
│   │           ├── notifications.py # Xem & đánh dấu đã đọc thông báo vận hành Admin
│   │           ├── orders.py        # Đặt hàng COD/VNPAY, hủy đơn & hoàn kho chống trùng
│   │           ├── products.py      # CRUD sản phẩm, biến thể, tìm kiếm, upload ảnh/video/GLB Cloudinary, size chart
│   │           ├── returns.py       # Quy trình Hoàn hàng / Trả tiền 168h cho Khách & Admin
│   │           ├── reviews.py       # Đánh giá sản phẩm đã mua
│   │           ├── site.py          # Cài đặt cửa hàng, giao diện, CMS pages, size_chart_default & Newsletter
│   │           ├── users.py         # Hồ sơ, đổi mật khẩu, Admin quản lý user
│   │           └── wishlists.py     # Danh sách yêu thích
│   ├── core/
│   │   ├── config.py                # Cấu hình Pydantic BaseSettings (DB, JWT, Mail, Cloudinary, VNPAY, Ollama)
│   │   ├── database.py              # Kết nối SQLAlchemy 2.0 Async Session & init_db()
│   │   ├── rate_limit.py            # Limiter slowapi chống spam Auth, Newsletter & AI
│   │   └── security.py              # Mã hóa bcrypt, phát hành & xác thực JWT
│   ├── models/
│   │   ├── ai.py                    # VectorType(1024), StyleTag, ProductAiMetadata, ProductVariantTag, ProductVariantEmbedding
│   │   ├── order.py                 # Order, OrderItem, OrderReturn, Review
│   │   ├── product.py               # Category, Product, ProductVariant, ProductImage, Collection, CollectionProduct, ProductDestroyedLog, Cart, CartItem
│   │   ├── site.py                  # SiteSetting, CmsPage, AdminNotification, EmailQuotaCounter, NewsletterSubscriber, NewsletterCampaign
│   │   └── user.py                  # User, Address, Wishlist
│   ├── schemas/
│   │   ├── admin.py                 # Schemas Dashboard, Reports, Settings, CMS Pages, Notifications, Newsletter
│   │   ├── ai.py                    # Schemas StyleTag, ProductAiInfo, SizeChartRow
│   │   ├── collection.py            # Schemas Bộ sưu tập & sắp xếp sản phẩm
│   │   ├── order.py                 # Schemas Order, Checkout, VNPAY, Returns, Review
│   │   ├── product.py               # Schemas Category, Product, Variant, Cart
│   │   └── user.py                  # Schemas Auth, User, Address
│   ├── services/
│   │   ├── ai_seed.py               # Seed 24 style_tags (5 cặp đối lập) & size_chart_default
│   │   ├── ai_sync_service.py       # Đồng bộ vector embedding BAAI/bge-m3 cho biến thể
│   │   ├── cloudinary_service.py    # Upload ảnh/video/GLB bất đồng bộ lên Cloudinary
│   │   ├── email.py                 # Gửi email SMTP có quota ngày (xác thực, quên MK, newsletter)
│   │   ├── embedding_service.py     # Load lazy BAAI/bge-m3 & encode vector 1024 chiều
│   │   ├── llm_service.py           # Parse NLU qua Ollama muji-stylist (+ fallback) & sinh câu trả lời chuẩn DB
│   │   ├── media_helpers.py         # Tiện ích trích xuất URL ảnh đại diện sản phẩm
│   │   ├── notifications.py         # Tạo thông báo vận hành cho Admin
│   │   ├── order_ttl.py             # Job APScheduler hủy đơn VNPAY quá hạn & hoàn kho
│   │   ├── pricing.py               # Tính giá bán hiệu lực theo khung giờ sale
│   │   ├── returns.py               # Nghiệp vụ hoàn kho chống trùng & quy trình trả hàng 168h
│   │   └── size_advisor.py          # Gợi ý size theo chiều cao, cân nặng & 3 vòng
│   └── main.py                      # FastAPI Application Entrypoint, CORS, Rate Limit & Lifespan
├── tests/                           # Bộ kiểm thử unit, integration & concurrency Backend
├── training/                        # Pipeline train LoRA Qwen2.5-0.5B → GGUF → Ollama
├── .env.example
├── cleanup_db.py                    # Dọn dữ liệu test & seed trang chính sách CMS mặc định
├── Dockerfile
├── requirements.txt
├── seed.py                          # Khởi tạo tài khoản Admin/Customer, danh mục, sản phẩm & AI seed
└── seed_embeddings.py               # Tạo embedding hàng loạt cho các biến thể hiện có
```

---

## 2. Hướng Dẫn Cài Đặt & Khởi Chạy

1. Khởi chạy PostgreSQL + pgvector bằng Docker Compose ở thư mục gốc:
   ```bash
   docker compose up -d postgres
   ```
2. Kích hoạt môi trường ảo Python (Python >= 3.11) tại thư mục `backend/`:
   ```bash
   cd backend
   python -m venv venv
   # Windows:
   .\venv\Scripts\activate
   # Linux/macOS:
   source venv/bin/activate
   ```
3. Cài đặt thư viện & cấu hình `.env`:
   ```bash
   pip install -r requirements.txt
   cp .env.example .env
   ```
4. Seed dữ liệu mẫu (Admin `admin@muji.com` / `admin123`, Customer `customer@muji.com` / `123456`, danh mục, sản phẩm & bộ sưu tập):
   ```bash
   python seed.py
   python seed_embeddings.py
   ```
   *(Nếu nâng cấp từ DB cũ còn cột `product_variants.price`, chạy thêm migration `database/migrations/001_drop_variant_price.sql`; nếu cần dọn dữ liệu test cũ & nạp metadata 8 SP mẫu, chạy `python cleanup_db.py --dry-run` rồi `python cleanup_db.py`).*
5. Chạy FastAPI Uvicorn:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   *(Khi chạy Production: đặt `ENVIRONMENT=production` trong `.env` và bỏ `--reload`).*
6. Tài liệu API:
   - Swagger UI: `http://localhost:8000/docs`
   - ReDoc: `http://localhost:8000/redoc`
