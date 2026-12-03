# Báo Cáo Rà Soát Bảo Mật Git & Vệ Sinh Repository (Phase 1)

**Ngày rà soát:** 2026-12-03  
**Phạm vi:** Toàn bộ lịch sử Git (`git log --all`), danh sách file được track (`git ls-files`), `.gitignore`, `.env.example`, và tài nguyên dung lượng lớn.

---

## 1. Kiểm Tra Secret Bị Lộ Trong Git & Local

| Hạng mục kiểm tra | Lệnh / Đối tượng | Kết quả thực tế | Trạng thái |
| :--- | :--- | :--- | :--- |
| Lịch sử commit `.env*`, `config*.py`, `settings*.py` | `git log --all --full-history -- "**/.env*" "**/config*.py" "**/settings*.py"` | Không có commit nào chứa file `.env` thật (`.env`, `backend/.env`, `fe/.env`). Chỉ track `.env.example`, `backend/.env.example`, `fe/.env.example` và `backend/app/core/config.py`. | ✅ An toàn |
| Truy vết secret thật trong toàn bộ `git rev-list --all` | `git log --all -S` với chuỗi Gmail SMTP (`tuminh2114`, App Password) và Cloudinary API key/secret đang có trong `backend/.env` local | **0 commit khớp** — thông tin SMTP và Cloudinary thật chỉ tồn tại ở file `backend/.env` local (untracked + gitignored), chưa từng bị push lên Git. | ✅ Không lộ trên Git |
| Giá trị mặc định dev trong lịch sử `config.py` / `.env.example` | `SECRET_KEY="supersecretjwtkey_please_change_in_production_min_32_chars"`, `POSTGRES_PASSWORD="postgres"` | Có trong lịch sử và giá trị default dev của `backend/app/core/config.py`. Tuy nhiên `Settings.assemble_db_url()` đã **chặn khởi động** nếu `ENVIRONMENT=production` vẫn dùng các giá trị mặc định này. | ⚠️ Cần rotate khi lên Production |
| Kiểm tra file `.env` hiện tại có bị track không | `git ls-files \| grep -i env` | Chỉ có 3 file mẫu: `.env.example`, `backend/.env.example`, `fe/.env.example`. | ✅ An toàn |

### Khuyến nghị Rotate Secret (bắt buộc trước khi deploy Production / chia sẻ máy)
1. **JWT `SECRET_KEY`:** Tạo chuỗi ngẫu nhiên ≥ 32 ký tự (`python -c "import secrets; print(secrets.token_urlsafe(48))"`) thay cho `supersecretjwtkey_please_change_in_production_min_32_chars` trong `.env` và `backend/.env`.
2. **PostgreSQL Password (`POSTGRES_PASSWORD`):** Đổi mật khẩu khác `'postgres'` trong `.env`, `backend/.env` và `DATABASE_URL` trước khi đặt `ENVIRONMENT=production`.
3. **Gmail SMTP App Password & Cloudinary API Secret** trong `backend/.env` local: Chưa lộ trên Git; nếu có người khác dùng chung máy dev hoặc trước khi nộp/deploy công khai, nên revoke App Password cũ tại Google Account và regenerate API Secret trên Cloudinary Dashboard.
4. **VNPAY (`VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`):** Hiện đang để trống ở mode dev (`VNPAY_ALLOW_MOCK=true`). Khi chạy cổng thật phải đặt `VNPAY_ALLOW_MOCK=false` và điền key thật vào biến môi trường (không commit).
5. **Chú ý nhỏ ở `.env` root:** `VITE_API_BASE_URL` ở `.env` root đang là `http://localhost:8000/api` (`.env.example` là `http://localhost:8000/api/v1`) — backend mount cả 2 prefix nhưng nên thống nhất `/api/v1`.

---

## 2. Kiểm Tra `.gitignore`

| Quy tắc cần ignore | Trước rà soát | Sau cập nhật `.gitignore` |
| :--- | :--- | :--- |
| `.env`, `*.env`, `.env.*` (trừ `.env.example`) | Thiếu `*.env` | ✅ Đã bổ sung `*.env` |
| `venv/`, `.venv/`, `__pycache__/`, `node_modules/`, `dist/` | Đã có | ✅ Đạt |
| `*.log`, `uploads/`, `backend/uploads/` | Đã có | ✅ Đạt |
| `*.db`, `*.sqlite`, `*.sqlite3` | Thiếu | ✅ Đã bổ sung |
| `*.pkl`, `*.pt`, `*.h5`, `*.onnx`, `*.gguf`, `backend/models/` | Chỉ có `*.gguf` và `outputs/*` | ✅ Đã bổ sung đầy đủ |
| `.coverage`, `htmlcov/`, `coverage.xml` | Thiếu (khiến `backend/.coverage` bị track) | ✅ Đã bổ sung & chạy `git rm --cached backend/.coverage` |
| `.vscode/`, `.idea/` | Đã có `.vscode/` và `.idea` | ✅ Đã bổ sung `.idea/` |

> **Lưu ý về `.glb`:** 4 file demo/avatar cơ bản trong `fe/public/models/` (`quan-mau.glb` 2.67 MB, `ao-mau.glb` 0.88 MB, `avatar-female.glb` 0.41 MB, `avatar-male.glb` 0.26 MB) đều **< 5 MB** và là tài nguyên bắt buộc của unit test `fe/tests/phase3_tryon.test.mjs` cũng như Three.js local fallback, nên tiếp tục giữ trên Git. Các model 3D nặng do admin upload (tối đa 25 MB) được đẩy thẳng lên **Cloudinary** (`POST /api/v1/products/upload-glb`), không lưu local trong repo.

---

## 3. Kiểm Tra File Lớn Bị Track (> 5 MB)

- Đã quét toàn bộ file đang track bằng `git ls-files`: **0 file > 5 MB** bị track trên Git.
- Top file lớn nhất đang track:
  1. `fe/public/models/quan-mau.glb` — `2,734.3 KB` (~2.67 MB)
  2. `fe/public/models/ao-mau.glb` — `906.0 KB`
  3. `fe/public/models/avatar-female.glb` — `421.8 KB`
  4. `backend/training/train_data.jsonl` — `395.6 KB`
  5. `fe/public/models/avatar-male.glb` — `264.1 KB`
- File nặng duy nhất trên ổ đĩa (> 5 MB) là `backend/training/outputs/muji-stylist-qwen2.5-0.5b-q8_0.gguf` (**506.47 MB**) — đã được ignore bởi `.gitignore` (`backend/training/outputs/*` & `*.gguf`) và **không** nằm trong Git.
- File `backend/.coverage` (76 KB) đã được gỡ khỏi Git index bằng `git rm --cached backend/.coverage`.

---

## 4. Đối Chiếu `.env.example`

- Đã đối chiếu toàn bộ trường trong `backend/app/core/config.py` với `backend/.env.example`:
  - Trước rà soát thiếu: `REDIS_URL`, `VNPAY_EXPIRE_MINUTES`, `VNPAY_TTL_CHECK_MINUTES`, `EMBEDDING_MODEL`, `EMBEDDING_MODEL_PATH`.
  - **Đã bổ sung đầy đủ** vào `backend/.env.example` (không chứa giá trị thật).
- `.env.example` (root) và `fe/.env.example` đã khớp biến cho Docker Compose và Vite Frontend.
