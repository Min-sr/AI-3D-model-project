# Thiết Kế Cơ Sở Dữ Liệu (PostgreSQL + pgvector)

## 1. Tổng Quan Kiến Trúc Cơ Sở Dữ Liệu
Hệ thống sử dụng **PostgreSQL 16** tích hợp extension **pgvector** (`pgvector/pgvector:pg16`):
- Quản lý các quan hệ ACID tiêu chuẩn (Users, Products, Categories, Orders, Cart...).
- Hỗ trợ kiểu dữ liệu `vector` để lưu trữ vector embeddings phục vụ tính năng tìm kiếm tương đồng AI (Semantic Search, Recommendation & RAG) trong cùng một cơ sở dữ liệu duy nhất mà không cần thêm Vector DB phụ.

---

## 2. Bảng `users` (Tài khoản người dùng)

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    fullname VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) NOT NULL DEFAULT 'customer', -- 'customer' | 'admin'
    avatar_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

### Giải thích các trường:
| Trường | Kiểu dữ liệu | Ràng buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `SERIAL` / `INT` | Primary Key, Auto Increment | Định danh duy nhất của người dùng |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL, INDEX | Email đăng nhập chính |
| `hashed_password` | `VARCHAR(255)` | NOT NULL | Mật khẩu được mã hóa an toàn bằng thuật toán bcrypt |
| `fullname` | `VARCHAR(100)` | NOT NULL | Tên đầy đủ hiển thị |
| `phone` | `VARCHAR(20)` | NULL | Số điện thoại liên hệ |
| `role` | `VARCHAR(20)` | NOT NULL, DEFAULT `'customer'` | Phân quyền người dùng (`customer` hoặc `admin`) |
| `avatar_url` | `VARCHAR(500)` | NULL | Đường dẫn ảnh đại diện (lưu trên Cloudinary / S3 / Local) |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Trạng thái hoạt động tài khoản (dùng để khóa nếu vi phạm) |
| `is_verified` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Trạng thái xác minh email/SĐT |
| `created_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `NOW()` | Thời điểm tạo tài khoản |
| `updated_at` | `TIMESTAMP WITH TIME ZONE` | NOT NULL, DEFAULT `NOW()` | Thời điểm cập nhật thông tin gần nhất |

---

## 3. Lộ Trình Mở Rộng Bảng Sắp Tới
- `products`: Thông tin sản phẩm, mã SKU, mô tả, danh mục, file 3D `.glb` URL, hình ảnh.
- `product_variants`: Biến thể kích thước (S, M, L, XL), màu sắc, số lượng tồn kho.
- `product_embeddings`: Bảng lưu vector embedding (`embedding vector(1536)` hoặc `vector(768)`) phục vụ tìm kiếm AI bằng ngữ nghĩa và gợi ý trang phục Three.js.
- `carts` & `cart_items`: Giỏ hàng người dùng.
- `orders` & `order_items`: Đơn đặt hàng và trạng thái thanh toán/giao vận.
