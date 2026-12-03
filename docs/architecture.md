# Kiến Trúc Hệ Thống (System Architecture)

## 1. Bản Đồ Công Nghệ Đang Vận Hành

| Thành phần | Công nghệ lựa chọn | Vai trò cụ thể trong hệ thống |
| :--- | :--- | :--- |
| **Frontend (`fe/`)** | **React 19 + TypeScript + Vite + Tailwind CSS + Zustand + Three.js** | Giao diện Storefront (Trang chủ động, Danh mục, Tìm kiếm, Chi tiết sản phẩm, Thử đồ 3D Three.js, Trợ lý AI Stylist, Giỏ hàng, Thanh toán COD/VNPAY, Hoàn trả 168h, Đánh giá) và Admin Portal (`/admin/*`, cấu hình 3D, AI Metadata/Tags). |
| **Backend (`backend/`)** | **FastAPI (Python) + SQLAlchemy 2.0 Async + asyncpg + slowapi** | Kiến trúc modular monolith: RESTful API bất đồng bộ cho Auth (JWT + bcrypt + SMTP quota), Catalog, Upload Media (Ảnh/Video/GLB), Cart, Atomic Order & Inventory, Returns 168h, Reviews, Collections, Notifications, Admin Analytics, Site Settings, CMS Pages, Newsletter & AI RAG/Size Advisor. |
| **AI / RAG & LLM (`backend/training/`, Ollama)** | **BAAI/bge-m3 (1024-dim) + pgvector HNSW + Qwen2.5-0.5B LoRA (`muji-stylist`)** | Parse NLU ý định khách hàng qua Ollama (`muji-stylist` + rule-based fallback), truy vấn vector `pgvector` + lọc SQL giá sale/tồn kho/giới tính/hàng mới/tags đối lập, tư vấn size toán học (`size_advisor.py`). |
| **Cơ sở dữ liệu (`database/`)** | **PostgreSQL 16 + pgvector** (`pgvector/pgvector:pg16`) | Lưu 26 bảng quan hệ ACID và vector embedding `vector(1024)` (chỉ mục HNSW cosine). |
| **Lưu trữ tệp** | **Cloudinary** | Lưu ảnh sản phẩm (≤5MB), video lookbook/banner (≤50MB), mô hình 3D `.glb` (≤25MB) có kiểm tra magic bytes. |

---

## 2. Sơ Đồ Kiến Trúc Tổng Thể

```
+-----------------------------------------------------------------------+
|                     Client Layer (Trình duyệt)                        |
|   - React 19 + TypeScript + Vite (Code-splitting React.lazy)          |
|   - Zustand (authStore, cartStore, wishlistStore, uiStore)            |
|   - Three.js Try-On 3D + AI Stylist Chat + Admin 3D/AI Configurator   |
+-----------------------------------+-----------------------------------+
                                    | HTTP/REST (JSON + Bearer JWT)
                                    v
+-----------------------------------------------------------------------+
|                    FastAPI Backend (Port 8000)                        |
|   - /api/v1/auth, /users, /addresses, /wishlists                      |
|   - /api/v1/categories, /collections, /products (+ /3d-config)        |
|   - /api/v1/carts, /orders (COD & VNPAY), /returns (168h), /reviews   |
|   - /api/v1/admin/* (dashboard, reports, notifications, collections)  |
|   - /api/v1/ai/* (/status, /parse, /search, /size-advice, /chat)      |
|   - /api/v1/settings/*, /home-feed, /pages/*, /newsletter/*           |
+------------+---------------------------+------------------------------+
             | SQLAlchemy 2.0 Async      | Local AI / External APIs
             v                           v
+-------------------------------+  +------------------------------------+
| PostgreSQL 16 + pgvector      |  | - Ollama (localhost:11434)         |
| - 26 bảng quan hệ ACID        |  | - BAAI/bge-m3 SentenceTransformer  |
| - pgvector HNSW vector(1024)  |  | - Cloudinary (Image / Video / GLB) |
+-------------------------------+  | - Gmail SMTP + Quota / VNPAY       |
                                   +------------------------------------+
```

---

## 3. Luồng Nghiệp Vụ Cốt Lõi

1. **Auth, Bảo mật & Rate Limit**:
   - Đăng ký (`POST /api/v1/auth/register`) gửi email xác thực có giới hạn cooldown + quota ngày (`email_quota_counters`).
   - `slowapi` bảo vệ `/auth/login`, `/auth/register`, `/auth/forgot-password`, `/newsletter/subscribe`, `/ai/chat`, `/ai/search`, `/ai/parse`.
   - Khi `ENVIRONMENT=production`, ẩn `/docs`, `/redoc`, `openapi.json`, chặn `VNPAY_ALLOW_MOCK=True`, chặn mật khẩu PostgreSQL mặc định và `SECRET_KEY` mặc định.
2. **Đặt hàng, Hoàn kho & Trả hàng 168 giờ**:
   - `POST /api/v1/orders/` tính giá sale hiệu lực từ `products.price` & khung giờ sale (`pricing.py`), khóa dòng biến thể (`SELECT ... FOR UPDATE`), trừ tồn kho và tạo đơn atomic.
   - Hủy đơn khi `PENDING`, VNPAY `FAILED`, hoặc Admin hủy đơn chưa hoàn thành tự hoàn kho an toàn (`stock_restored`).
   - Khách yêu cầu hoàn trả -> Admin duyệt mở hạn 168h hẹn shipper (`PICKUP_SCHEDULED` -> `PICKED_UP` -> `RECEIVED` -> `REFUNDED`, hoàn kho đúng 1 lần khi nhận/hoàn tiền).
3. **AI Stylist RAG & Tư vấn Size**:
   - NLU `parse_user_query` (Ollama `muji-stylist` hoặc rule-based fallback) tách `tags`, `exclude_tags`, `material`, `exclude_material`, `color`, `gender`, `only_new`, `fit_pref`, `max_price` (kèm ngữ cảnh `"rẻ hơn"` từ `history`), và số đo cơ thể (`height_cm`, `weight_kg`, `chest_cm`, `waist_cm`, `hip_cm`).
   - Tìm kiếm `pgvector` HNSW lọc SQL sản phẩm `ACTIVE`, còn tồn kho, giá sau giảm thực tế, deduplicate theo `product_id` (`DISTINCT ON`), xếp hạng ưu tiên số lượng style tag khớp nhiều hơn.
   - `size_advisor.py` tư vấn riêng theo nhóm `TOP` / `BOTTOM` / `SET`, có xử lý nhập thiếu 1 chỉ số (`_recommend_from_single_metric` kèm cảnh báo), gu mặc (`fit_pref`), BMI và tồn kho size thực tế.
