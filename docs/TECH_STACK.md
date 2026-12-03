# Ngăn Xếp Công Nghệ (Tech Stack) — Fashion Store (MUJI Style + AI Stylist)

Tài liệu này đối chiếu 100% với mã nguồn thực tế trong `backend/requirements.txt`, `fe/package.json`, `docker-compose.yml`, `backend/app/` và `fe/src/`.

---

## 1. Bảng Tổng Hợp Công Nghệ

| Layer | Công nghệ | Version (`requirements.txt` / `package.json` / thực tế) | Dùng ở đâu |
| :--- | :--- | :--- | :--- |
| **Backend API** | FastAPI + Uvicorn | `fastapi>=0.111.0` (0.165.0), `uvicorn[standard]>=0.30.0` (0.55.0) | `backend/app/main.py`, `backend/app/api/v1/endpoints/*` |
| **ORM & DB Driver** | SQLAlchemy 2.0 Async + asyncpg + greenlet | `sqlalchemy[asyncio]>=2.0.30` (2.1.9), `greenlet>=3.0.0` (3.5.6), `asyncpg>=0.29.0` (0.32.0) | `backend/app/core/database.py`, `backend/app/models/*` |
| **Database** | PostgreSQL 16 + pgvector | `pgvector/pgvector:pg16` (Docker) | `docker-compose.yml`, `database/init/01-init.sql`, `database/migrations/*` |
| **Validation & Config** | Pydantic v2 + Pydantic Settings | `pydantic>=2.7.0` (2.14.4), `pydantic-settings>=2.2.1` (2.16.3) | `backend/app/schemas/*`, `backend/app/core/config.py` |
| **Auth & Security** | PyJWT (HS256) + bcrypt | `pyjwt[crypto]>=2.8.0` (2.15.1), `bcrypt>=4.1.2` (5.0.0) *(không dùng python-jose)* | `backend/app/core/security.py`, `backend/app/api/deps.py` |
| **Rate Limiting** | SlowAPI | `slowapi>=0.1.9` (0.1.10) | `backend/app/core/rate_limit.py`, `backend/app/main.py`, `auth.py`, `ai_client.py`, `site.py` |
| **Scheduler / TTL** | APScheduler (`AsyncIOScheduler`) | `apscheduler>=3.10.4` (3.11.3) | `backend/app/services/order_ttl.py`, `backend/app/main.py` |
| **Email SMTP** | fastapi-mail + email-validator | `fastapi-mail` (1.6.8), `email-validator>=2.1.0` (2.4.0) | `backend/app/services/email.py`, `auth.py`, `site.py` |
| **Media Storage** | Cloudinary + python-multipart | `cloudinary` (1.47.0), `python-multipart>=0.0.9` (0.0.34) | `backend/app/services/cloudinary_service.py`, `backend/app/api/v1/endpoints/products.py` |
| **AI Embedding (RAG)** | Sentence-Transformers (`BAAI/bge-m3`) | `sentence-transformers>=3.0.0` (6.3.0), `numpy>=1.26.0` (2.4.6) | `backend/app/services/embedding_service.py`, `ai_sync_service.py`, `ai_client.py` |
| **AI LLM (Local NLU)** | Ollama + Qwen2.5-0.5B-Instruct LoRA (`muji-stylist`) | `httpx>=0.27.0` (0.29.0) + Ollama local | `backend/app/services/llm_service.py`, `backend/training/*` |
| **3D Virtual Try-On** | Three.js (`GLTFLoader`, `OrbitControls`) | `three@^0.187.0`, `@types/three@^0.187.0` | `fe/src/features/virtual-try-on/components/TryOnViewer.tsx`, `Admin3dEditorPage.tsx` |
| **Frontend Core** | React + TypeScript + Vite | `react@^19.2.8`, `typescript~6.0.2`, `vite@^8.3.0` | `fe/src/*` |
| **FE Routing / State / HTTP** | React Router + Zustand + Axios | `react-router-dom@^7.18.4`, `zustand@^5.0.15`, `axios@^1.20.0` | `fe/src/routes/*`, `fe/src/stores/*`, `fe/src/services/apiClient.ts` |
| **FE Styling & Icons** | Tailwind CSS + PostCSS + Lucide React | `tailwindcss@^3.4.19`, `postcss@^8.5.30`, `lucide-react@^1.57.0` | `fe/src/styles/*`, `fe/tailwind.config.js` |
| **Testing & Lint** | Python `unittest` + `coverage` · Node `node --test` + `oxlint` | `coverage` (7.18.0), `oxlint@^1.81.0` | `backend/tests/*`, `fe/tests/*`, `.github/workflows/ci.yml` |

---

## 2. Kết Quả Đối Chiếu Thư Viện & Kiến Trúc

### 2.1. Kiểm tra `alembic` và `ai-service/`
- **Alembic:** Đã bỏ hoàn toàn khỏi repo và `backend/requirements.txt`. Schema được quản lý bằng SQLAlchemy `init_db()` (`Base.metadata.create_all` + `ALTER TABLE IF NOT EXISTS` trong `backend/app/core/database.py`), file khởi tạo chuẩn [database/init/01-init.sql](../database/init/01-init.sql) và các file SQL nâng cấp trong [database/migrations/](../database/migrations/).
- **Thư mục `ai-service/`:** Đã xóa hoàn toàn (gộp kiến trúc thành Modular Monolith trong `backend/app/services/` và `backend/app/api/v1/endpoints/ai_*.py`).

### 2.2. Đối chiếu `backend/requirements.txt`
- Tất cả các gói chính (`fastapi`, `uvicorn`, `slowapi`, `sqlalchemy[asyncio]`, `greenlet`, `asyncpg`, `pydantic`, `pydantic-settings`, `pyjwt`, `bcrypt`, `python-multipart`, `email-validator`, `apscheduler`, `fastapi-mail`, `cloudinary`, `httpx`, `sentence-transformers`) đều đang được sử dụng trực tiếp trong runtime hoặc qua FastAPI/Pydantic/SQLAlchemy Async.
- **Ghi chú 2 gói phụ trợ:**
  - `python-dotenv`: được `pydantic-settings` sử dụng tự động khi nạp `env_file = ".env"`.
  - `numpy`: thư viện nền của `sentence-transformers` (vector embedding).
  - `psycopg2-binary`: hiện không import trực tiếp trong `backend/app/` (do runtime dùng `asyncpg`), giữ lại chỉ để tương thích nếu chạy script sync ngoài; có thể bỏ nếu muốn tối giản image Docker.
- **Dev/CI:** `coverage` được cài thêm khi đo độ phủ test (đã khai báo trong `.github/workflows/ci.yml`).

### 2.3. Đối chiếu `fe/package.json`
- **Dependencies (8/8 đang sử dụng):** `react`, `react-dom`, `react-router-dom`, `zustand`, `axios`, `three`, `@types/three`, `lucide-react` đều có import thực tế trong `fe/src/`.
- **DevDependencies (10/10 đang sử dụng):** `@types/node` (cho `fe/tests/*.mjs`), `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `autoprefixer`, `oxlint`, `postcss`, `tailwindcss`, `typescript`, `vite` — không có thư viện khai báo thừa.
