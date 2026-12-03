# Checklist Bảo Mật & Cấu Hình Production (Phase 5)

**Ngày kiểm tra:** 2026-12-03  
**Đối tượng rà soát:** `backend/app/main.py`, `backend/app/core/config.py`, `backend/app/core/security.py`, `backend/app/api/deps.py`, `backend/app/core/rate_limit.py`, và toàn bộ `backend/app/api/v1/endpoints/*.py`.

---

## Bảng Kiểm Tra Bảo Mật & Cấu Hình

| Hạng mục | Kiểm tra thực tế trong mã nguồn | Trạng thái | Ghi chú / Hành động khi deploy Production |
| :--- | :--- | :---: | :--- |
| **1. CORS (`allow_origins`)** | `backend/app/main.py` đọc `settings.BACKEND_CORS_ORIGINS` (mặc định danh sách cụ thể `http://localhost:5173`, `127.0.0.1:5173`, `5174`, `3000`). **Không** dùng `["*"]`. | ✅ Đạt | Khi deploy, cấu hình `BACKEND_CORS_ORIGINS=["https://yourdomain.com"]` trong `.env` server. |
| **2. Debug mode & Swagger Docs** | `backend/app/core/config.py` định nghĩa `ENVIRONMENT: Literal["development", "production"]`. Khi `ENVIRONMENT=production`, `main.py` set `docs_url=None`, `redoc_url=None`, `openapi_url=None` và `global_exception_handler` ẩn chi tiết stacktrace (`detail="Đã xảy ra lỗi hệ thống, vui lòng thử lại sau."`). Không có `DEBUG=True` cứng. | ✅ Đạt | Bắt buộc set `ENVIRONMENT=production` và bỏ `--reload` ở `uvicorn`. |
| **3. JWT Secret** | `backend/app/core/config.py` (`assemble_db_url`) **chặn khởi động** (`ValueError`) nếu `ENVIRONMENT=production` mà `SECRET_KEY` vẫn là giá trị mặc định, bắt đầu bằng `CHANGE_ME`, hoặc `< 32` ký tự. Token kèm `ver` (`token_version`) thu hồi ngay khi đổi/reset mật khẩu. | ✅ Đạt | Sinh secret ngẫu nhiên ≥ 32 ký tự trước khi chạy production. |
| **4. Password Hash** | `backend/app/core/security.py` dùng `bcrypt.hashpw(..., bcrypt.gensalt())` và `bcrypt.checkpw(...)`. Không lưu plain text ở bất kỳ bảng nào. | ✅ Đạt | — |
| **5. SQL Injection** | Đã `git grep` toàn bộ `text(` và `execute(` trong `backend/app/`: toàn bộ truy vấn động dùng SQLAlchemy ORM (`select(...)`) hoặc `text(...)` với bound params (`:id`, `:emb`, ...). Không có f-string nối input người dùng vào SQL. | ✅ Đạt | — |
| **6. File Upload (Size & Loại file)** | `backend/app/api/v1/endpoints/products.py` kiểm tra giới hạn chunked (`_read_upload_with_limit`: Ảnh ≤ 5 MB, Video ≤ 50 MB, GLB ≤ 25 MB), Content-Type/đuôi file **và magic bytes** (`_is_valid_image_magic`, `_is_valid_video_magic`, `_is_valid_glb_magic`), chặn SVG/HTML/EXE giả mạo MIME. | ✅ Đạt | — |
| **7. Rate Limit** | `backend/app/core/rate_limit.py` dùng `slowapi` bảo vệ `/auth/register` (`5/min`), `/auth/login` (`5/min`), `/auth/forgot-password` (`5/min`), `/newsletter/subscribe` (`5/min`), `/ai/chat` (`20/min`), `/ai/parse` & `/ai/search` (`30/min`). Hỗ trợ `REDIS_URL` cho nhiều worker; email còn có DB quota (`email_quota_counters`). | ✅ Đạt | Nếu chạy nhiều worker Uvicorn trên production, cấu hình `REDIS_URL=redis://...`. |
| **8. HTTPS (Production)** | Docker / FastAPI phục vụ HTTP nội bộ (`8000`) và FE Nginx (`80`). | ⚠️ Hạ tầng ngoài repo | Khi deploy thực tế phải đặt sau Reverse Proxy (Nginx / Cloudflare / ALB) có SSL/TLS và redirect HTTP → HTTPS (`Strict-Transport-Security`). |
| **9. Admin Routes Authorization** | Đã rà soát toàn bộ `@router.*` trong `admin_analytics.py`, `ai_admin.py`, `notifications.py`, `collections.py`, `orders.py` (`/admin/*`), `products.py` (`/admin/*`, `POST/PUT/DELETE`, `upload-*`), `categories.py` (`POST/PUT/DELETE`), `returns.py` (`/admin/*`), `users.py` (`GET /`, `GET /{id}`, `PATCH /{id}`), `site.py` (`/settings/admin`, `/admin/appearance`, `POST/PUT/DELETE /pages/*`, `/newsletter/subscribers|campaigns|send`): tất cả đều gắn `Depends(get_current_active_admin)`. Các route đọc chung (`get_categories(include_inactive)`, `list_cms_pages(include_draft)`) cũng kiểm tra quyền admin rõ ràng. | ✅ Đạt | — |
| **10. VNPAY Callback Signature** | `POST /api/v1/orders/vnpay-callback` (`orders.py`) yêu cầu `current_user` sở hữu đơn hàng, khóa dòng `Order` (`.with_for_update()`), kiểm tra `vnp_TxnRef`, kiểm tra `vnp_Amount == round(total_amount * 100)` và xác thực chữ ký `HMAC-SHA512` (`hmac.compare_digest`). `config.py` **cấm** `VNPAY_ALLOW_MOCK=True` khi `ENVIRONMENT=production`. | ✅ Đạt | Khi chạy cổng thật, điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL` và set `VNPAY_ALLOW_MOCK=false`. |
| **11. Bảo mật DB Password Production** | `config.py` chặn khởi động ở `production` nếu `POSTGRES_PASSWORD == "postgres"` hoặc URL chứa `postgres:postgres@`. | ✅ Đạt | Đổi mật khẩu DB trước khi deploy. |

---

## Kết Luận Phase 5
- **10/11 hạng mục đạt trực tiếp trong mã nguồn**, **1 hạng mục (HTTPS)** thuộc tầng reverse proxy khi triển khai server.
- Không còn lỗ hổng cơ bản (wildcard CORS, lộ Swagger ở production, secret mặc định ở production, bypass admin route, upload không kiểm tra magic bytes, hay giả mạo callback VNPAY).
