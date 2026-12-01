# Kiến Trúc Hệ Thống (System Architecture)

## 1. Bản Đồ Công Nghệ Đang Vận Hành

| Thành phần | Công nghệ lựa chọn | Vai trò cụ thể trong hệ thống |
| :--- | :--- | :--- |
| **Frontend (`fe/`)** | **React 19 + TypeScript + Vite + Tailwind CSS + Zustand** | Giao diện Storefront (Trang chủ, Danh mục, Tìm kiếm, Chi tiết sản phẩm, Giỏ hàng, Thanh toán COD/VNPAY Sandbox, Tài khoản & Đánh giá) và Admin Portal (`/admin/*`). |
| **Backend (`backend/`)** | **FastAPI (Python) + SQLAlchemy 2.0 Async + asyncpg** | RESTful API bất đồng bộ cho Auth (JWT + bcrypt + SMTP), Catalog, Cart, Atomic Order & Inventory, Reviews, Admin Analytics, Site Settings, CMS Pages và Newsletter. |
| **Cơ sở dữ liệu (`database/`)** | **PostgreSQL 16 + pgvector** (`pgvector/pgvector:pg16`) | Lưu 15 bảng quan hệ cốt lõi và sẵn sàng extension `vector` cho tìm kiếm ngữ nghĩa / RAG. |
| **Lưu trữ tệp** | **Cloudinary** | Lưu ảnh sản phẩm & banner trang chủ; DB chỉ lưu URL. |
| **Mở rộng (Giai đoạn 4)** | **Three.js + `ai-service/`** | Khung thư mục `ai-service/` và `fe/src/features/virtual-try-on/`, `fe/src/features/ai-assistant/` đã được chuẩn bị sẵn để tích hợp ở giai đoạn sau. |

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể

```
+-------------------------------------------------------------------+
|                   Client Layer (Trình duyệt)                      |
|   - React + TypeScript + Vite + Tailwind CSS                      |
|   - Zustand Stores (authStore, cartStore, wishlistStore)          |
|   - Storefront (/, /products, /product/:id, /checkout, /account)  |
|   - Admin Portal (/admin/*)                                       |
+---------------------------------+---------------------------------+
                                  | HTTP/REST (JSON + Bearer JWT)
                                  v
+-------------------------------------------------------------------+
|                  FastAPI Backend (Port 8000)                      |
|   - /api/v1/auth, /users, /addresses, /wishlists                  |
|   - /api/v1/categories, /products, /carts                         |
|   - /api/v1/orders (COD & VNPAY), /reviews                        |
|   - /api/v1/admin/dashboard, /admin/reports                       |
|   - /api/v1/settings/*, /pages/*, /newsletter/*                   |
+------------------------+-----------------------+------------------+
                         |                       |
          SQLAlchemy 2.0 |                       | Upload / SMTP
            (asyncpg)    v                       v
+--------------------------------+     +----------------------------+
|   PostgreSQL 16 + pgvector     |     |   External Integrations    |
| - 15 bảng quan hệ ACID         |     | - Cloudinary (Product &    |
| - Sẵn extension vector (RAG)   |     |   Banner images)           |
|                                |     | - SMTP (Verify & Reset     |
|                                |     |   Password emails)         |
+--------------------------------+     +----------------------------+
```

---

## 3. Luồng Xác Thực & Nghiệp Vụ Chính

1. **Auth & Session**:
   - Đăng ký (`POST /api/v1/auth/register`) tạo user `is_active=False`, gửi link xác thực email (`POST /api/v1/auth/verify-email`).
   - Đăng nhập (`POST /api/v1/auth/login`) cấp JWT Bearer Token; Frontend lưu `accessToken` trong `localStorage` và tự khôi phục phiên (`fetchCurrentUser` → `fetchCart` + `fetchWishlist`) khi tải/F5 ứng dụng.
   - `ProtectedRoute` và `AdminRoute` bảo vệ các trang người dùng và trang quản trị `/admin/*`.
2. **Đặt hàng & Tồn kho Atomic**:
   - `POST /api/v1/orders/` tính lại giá sale theo khung giờ (`new_from..sale_to`) trên server, khóa dòng biến thể (`SELECT ... FOR UPDATE`), kiểm tra & trừ tồn kho, tạo `orders`/`order_items`, và xóa `cart_items` trong cùng một transaction.
   - Hủy đơn `PENDING` (`POST /api/v1/orders/{id}/cancel` hoặc Admin đổi trạng thái sang `CANCELLED`) tự hoàn lại tồn kho.
   - Đơn VNPAY đi qua trang giả lập Sandbox (`/payment/vnpay-mock`) hoặc VNPAY thật (khi cấu hình `VNPAY_TMN_CODE`/`VNPAY_HASH_SECRET`) và cập nhật qua `POST /api/v1/orders/vnpay-callback`.
3. **Đánh giá sản phẩm & CMS**:
   - Chỉ đơn hàng ở trạng thái `COMPLETED` mới mở quyền đánh giá từng sản phẩm đã mua (`POST /api/v1/reviews/`).
   - Admin có thể cập nhật `site_settings` (Hiển thị ra `HeroSection`, `BrandStorySection`, `Footer`) và quản lý trang nội dung `cms_pages` (Hiển thị tại `/about`, `/privacy`, `/terms`, ...).
