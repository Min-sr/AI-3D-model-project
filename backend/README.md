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
│   │           ├── auth.py          # /auth/register, /verify-email, /login, /me, /forgot-password, /reset-password
│   │           ├── carts.py         # Giỏ hàng & kiểm tra tồn kho
│   │           ├── categories.py    # Danh mục sản phẩm (cha/con, include_inactive, chống vòng lặp)
│   │           ├── orders.py        # Đặt hàng COD/VNPAY, hủy đơn, Admin cập nhật trạng thái
│   │           ├── products.py      # CRUD sản phẩm, biến thể, tìm kiếm, upload ảnh Cloudinary
│   │           ├── reviews.py       # Đánh giá sản phẩm đã mua
│   │           ├── site.py          # Cài đặt cửa hàng, giao diện, CMS pages & Newsletter
│   │           ├── users.py         # Hồ sơ, đổi mật khẩu, Admin quản lý user
│   │           └── wishlists.py     # Danh sách yêu thích
│   ├── core/
│   │   ├── config.py                # Cấu hình Pydantic BaseSettings
│   │   ├── database.py              # Kết nối SQLAlchemy 2.0 Async Session & init_db()
│   │   └── security.py              # Mã hóa bcrypt, phát hành & xác thực JWT
│   ├── models/
│   │   ├── order.py                 # Order, OrderItem, Review
│   │   ├── product.py               # Category, Product, ProductVariant, ProductImage, Cart, CartItem
│   │   ├── site.py                  # SiteSetting, CmsPage, NewsletterSubscriber
│   │   └── user.py                  # User, Address, Wishlist
│   ├── schemas/
│   │   ├── admin.py                 # Schemas Dashboard, Reports, Settings, CMS Pages, Newsletter
│   │   ├── order.py                 # Schemas Order, Checkout, VNPAY, Review
│   │   ├── product.py               # Schemas Product, Variant, Category, Cart
│   │   └── user.py                  # Schemas Auth, User, Address
│   ├── services/
│   │   ├── cloudinary_service.py    # Upload ảnh bất đồng bộ lên Cloudinary
│   │   └── email.py                 # Gửi email xác thực & đặt lại mật khẩu
│   └── main.py                      # FastAPI Application Entrypoint, CORS & Lifespan
├── .env.example
├── Dockerfile
├── requirements.txt
└── seed.py                          # Khởi tạo tài khoản Admin & 10 danh mục mẫu
```

---

## 2. Hướng Dẫn Cài Đặt & Khởi Chạy

1. Khởi chạy PostgreSQL + pgvector bằng Docker Compose ở thư mục gốc:
   ```bash
   docker compose up -d
   ```
2. Kích hoạt môi trường ảo Python (Python >= 3.10) tại thư mục `backend/`:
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
4. Seed dữ liệu mẫu (tài khoản Admin `admin@muji.com` / `admin123` và 10 danh mục):
   ```bash
   python seed.py
   ```
5. Chạy FastAPI Uvicorn:
   ```bash
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
6. Tài liệu API:
   - Swagger UI: `http://localhost:8000/docs`
   - ReDoc: `http://localhost:8000/redoc`
