# Fashion Store - FastAPI Backend

Hệ thống Backend xây dựng bằng **FastAPI (Python)** kết nối **PostgreSQL + pgvector** phục vụ ứng dụng thương mại điện tử thời trang tích hợp mô hình 3D (Three.js) và AI RAG.

---

## 1. Cấu Trúc Thư Mục Backend

```
be/
├── app/
│   ├── api/
│   │   ├── deps.py                  # Dependency injection (get_db, get_current_user, role check)
│   │   └── v1/
│   │       ├── router.py            # Tổng hợp các route v1
│   │       └── endpoints/
│   │           ├── auth.py          # /auth/register, /auth/login, /auth/me
│   │           └── users.py         # /users/profile, /users/change-password, admin user management
│   ├── core/
│   │   ├── config.py                # Cấu hình Pydantic BaseSettings, biến môi trường
│   │   ├── database.py              # Kết nối SQLAlchemy 2.0 Async Session & init extension
│   │   └── security.py              # Mã hóa mật khẩu bcrypt, phát hành & xác thực JWT
│   ├── models/
│   │   └── user.py                  # SQLAlchemy Model cho bảng `users`
│   ├── schemas/
│   │   └── user.py                  # Pydantic Schemas (Register, Login, Update, Response...)
│   └── main.py                      # FastAPI Application Entrypoint, CORS & Lifespan
├── .env.example
├── .env
├── Dockerfile
├── requirements.txt
└── README.md
```

---

## 2. Hướng Dẫn Cài Đặt & Khởi Chạy

### Cách 1: Chạy bằng Docker Compose (Khuyên dùng - tự động dựng cả PostgreSQL pgvector)
Tại thư mục gốc dự án:
```bash
docker compose up -d
```
Hệ thống sẽ khởi chạy:
- **PostgreSQL + pgvector**: Port `5432`
- **FastAPI Backend**: Port `8000` (Tài liệu API Swagger tại `http://localhost:8000/docs`)
- **Frontend**: Port `5173`

---

### Cách 2: Chạy trực tiếp trên máy (Local Development)
1. Kích hoạt môi trường ảo Python (Python >= 3.10):
```bash
cd be
python -m venv venv
# Windows:
.\venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate
```

2. Cài đặt các thư viện:
```bash
pip install -r requirements.txt
```

3. Cấu hình biến môi trường trong file `.env`:
```env
POSTGRES_SERVER=localhost
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_DB=fashion_store
SECRET_KEY=supersecretjwtkey_please_change_in_production_min_32_chars
```

4. Chạy máy chủ FastAPI Uvicorn:
```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

5. Mở trình duyệt truy cập tài liệu API:
- Swagger UI: [http://localhost:8000/docs](http://localhost:8000/docs)
- ReDoc: [http://localhost:8000/redoc](http://localhost:8000/redoc)
