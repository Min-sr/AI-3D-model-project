# Kiến Trúc Hệ Thống (System Architecture)

## 1. Bản Đồ Công Nghệ Lựa Chọn

| Thành phần | Công nghệ lựa chọn | Vai trò cụ thể trong hệ thống |
| :--- | :--- | :--- |
| **Frontend (Giao diện)** | **HTML, CSS, JavaScript (React + Vite) + Three.js** | Xây dựng giao diện web thời trang tương tác cao, hiển thị các trang bán hàng và sử dụng thư viện Three.js để tải, render và điều chỉnh hiển thị mô hình 3D `.glb` của trang phục trực quan. |
| **Backend (Máy chủ)** | **FastAPI (Python)** | Xử lý logic nghiệp vụ, cung cấp các API RESTful bất đồng bộ (async), kết nối Database và Frontend; đồng thời là nền tảng tối ưu nhất để tích hợp các tính năng AI, Machine Learning và RAG sau này. |
| **Cơ sở dữ liệu (Database)** | **PostgreSQL + pgvector** | Cân tất cả trong một: Vừa quản lý bảng quan hệ (Tài khoản người dùng, sản phẩm, biến thể size, kho hàng, đơn hàng), vừa lưu trữ vector embedding để phục vụ tính năng AI thông minh (RAG). |
| **Lưu trữ tệp (File Storage)** | **Cloudinary / S3 / Local Storage** | Lưu trữ các tệp nặng như mô hình 3D (`.glb`), hình ảnh sản phẩm, tài liệu huấn luyện... Hệ thống chỉ lưu đường dẫn (URL) của chúng vào PostgreSQL. |

---

## 2. Sơ Đồ Khối Kiến Trúc

```
+-----------------------------------------------------------+
|              Client Layer (Trình duyệt)                   |
|   - React + Vite + Tailwind CSS                           |
|   - Three.js WebGL 3D Canvas (.glb Clothes Viewer)        |
|   - Zustand State Management (authStore, cartStore)       |
+-----------------------------+-----------------------------+
                              | HTTP/REST (JSON + JWT)
                              v
+-----------------------------------------------------------+
|               FastAPI Backend (Port 8000)                 |
|   - Auth & Users (JWT, bcrypt, Role-based Access)         |
|   - Products & 3D Models Metadata                         |
|   - Cart & Orders Management                              |
|   - AI / RAG Pipeline (Embeddings, LangChain/LlamaIndex)  |
+----------------------+--------------------+---------------+
                       |                    |
        SQLAlchemy 2.0 |                    | Storage URL
          (asyncpg)    v                    v
+-----------------------------+   +-------------------------+
|    PostgreSQL + pgvector    |   |  File Storage Service   |
| - Bảng quan hệ: users,      |   | - 3D Models (.glb)      |
|   products, orders...       |   | - Product Photos        |
| - Vector embeddings:        |   | - Cloudinary / S3 /     |
|   semantic search, RAG      |   |   Local Uploads         |
+-----------------------------+   +-------------------------+
```

---

## 3. Quy Trình Xác Thực & Quản Lý Tài Khoản (Authentication Flow)
1. **Đăng ký (Register)**:
   - Client gửi `email`, `password`, `fullname`, `phone`.
   - FastAPI kiểm tra trùng email, mã hóa mật khẩu bằng `bcrypt`.
   - Lưu vào PostgreSQL bảng `users`.
   - Trả về thông tin người dùng kèm `access_token` JWT.
2. **Đăng nhập (Login)**:
   - Client gửi `email` và `password`.
   - FastAPI kiểm tra thông tin và hash bcrypt.
   - Phát hành JWT Access Token.
3. **Gọi API được bảo vệ (Protected Request)**:
   - Client đính kèm `Authorization: Bearer <access_token>`.
   - FastAPI middleware giải mã JWT và nạp `current_user` qua Dependency Injection.
