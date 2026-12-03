# Tài Nguyên Nặng & Chiến Lược Lưu Trữ (Assets) — KHÔNG Commit File Lớn Vào Git

Tài liệu này thống kê toàn bộ dữ liệu AI, trọng số mô hình, mô hình 3D và media của dự án, trạng thái Git và cách nạp trong mã nguồn.

---

## 1. Bảng Thống Kê Tài Nguyên

| Loại tài nguyên | Vị trí hiện tại | Kích thước | Có trong Git? | Lưu trữ Cloud / Nguồn tải | Kế hoạch / Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Dataset train AI** | `backend/training/train_data.jsonl` | 395.6 KB (394 mẫu) | ✅ Có (< 500 KB) | Sinh lại bằng `backend/training/generate_dataset.py` | Nhỏ (< 1 MB), giữ trên Git để tái lập pipeline train nhanh; nếu mở rộng > 5 MB sẽ chuyển lên Google Drive / S3 và ignore. |
| **Model AI LLM (GGUF)** | `backend/training/outputs/muji-stylist-qwen2.5-0.5b-q8_0.gguf` | **506.47 MB** | ❌ Không (đã ignore `*.gguf` & `outputs/*`) | Nạp qua Ollama (`ollama create muji-stylist -f Modelfile.gguf`) hoặc tải base `Qwen/Qwen2.5-0.5B-Instruct` + train bằng Colab notebook | **Không bao giờ push Git**; dùng script `backend/training/MUJI_AI_Stylist_Colab_Train.ipynb` hoặc `run_local_pipeline.ps1` để tạo lại / tải về. |
| **Model AI Embedding** | Cache HuggingFace (`~/.cache/huggingface/`) hoặc thư mục local cấu hình qua `EMBEDDING_MODEL_PATH` | ~2.2 GB (`BAAI/bge-m3`) | ❌ Không | HuggingFace Hub (`BAAI/bge-m3`) tự động tải lần đầu hoặc đọc từ local path qua env | Đọc qua biến môi trường `EMBEDDING_MODEL` / `EMBEDDING_MODEL_PATH` trong `backend/app/core/config.py`. |
| **Model 3D Avatar & Mẫu Demo** | `fe/public/models/` (`avatar-male.glb`, `avatar-female.glb`, `ao-mau.glb`, `quan-mau.glb`) | Tổng **4.22 MB** (lớn nhất 2.67 MB) | ✅ Có (< 5 MB) | Phục vụ tĩnh từ Vite `fe/public/models/` | Cần thiết cho `fe/tests/phase3_tryon.test.mjs` và fallback offline khi sản phẩm chưa có `glb_url`. |
| **Model 3D Sản phẩm Admin Upload** | Upload qua `POST /api/v1/products/upload-glb` (≤ 25 MB) | Tối đa 25 MB/file | ❌ Không | **Cloudinary** (`folder="fashion_store/models_3d"`, `resource_type="raw"`) | Lưu URL `https://res.cloudinary.com/...` vào `products.glb_url` & `products.glb_config`. |
| **Ảnh & Video Sản phẩm / Banner** | Upload qua `/upload-image` (≤ 5 MB), `/upload-video` (≤ 50 MB) | Ảnh ≤ 5 MB, Video ≤ 50 MB | ❌ Không (chỉ có `fe/src/assets/images/hero.png` 219 KB fallback trang chủ) | **Cloudinary** (`fashion_store/products`, `fashion_store/videos`) | Thư mục `uploads/` và `backend/uploads/` đã ignore trong `.gitignore`. |

---

## 2. Chi Tiết Cách Tải & Cấu Hình Trong Mã Nguồn

### 2.1. Dataset Train & Fine-tune LoRA
- **File:** `backend/training/train_data.jsonl` (tạo từ `backend/training/generate_dataset.py`).
- **Đọc từ Env / CLI:** `backend/training/train_lora.py` hỗ trợ biến môi trường `DATA_PATH`, `MODEL_PATH`, `BASE_MODEL` (hoặc tham số CLI `--data`, `--output-dir`, `--base-model`).

### 2.2. Model AI Embedding (`BAAI/bge-m3`)
- **Code:** `backend/app/services/embedding_service.py` đọc `settings.EMBEDDING_MODEL_PATH` (nếu có thư mục model tải sẵn offline) hoặc `settings.EMBEDDING_MODEL` (mặc định `BAAI/bge-m3` tải từ HuggingFace).
- **Biến môi trường (`backend/.env`):**
  ```env
  EMBEDDING_MODEL=BAAI/bge-m3
  EMBEDDING_MODEL_PATH=
  ```

### 2.3. Model AI LLM Local (`muji-stylist`)
- **Code:** `backend/app/services/llm_service.py` gọi HTTP tới Ollama qua biến môi trường:
  ```env
  OLLAMA_BASE_URL=http://localhost:11434
  OLLAMA_MODEL=muji-stylist
  OLLAMA_CHAT_MODEL=
  OLLAMA_TIMEOUT_SECONDS=20.0
  ```
- **Vị trí file GGUF (nếu export local):** đặt tại `backend/training/outputs/muji-stylist-qwen2.5-0.5b-q8_0.gguf` (đã ignore trong `.gitignore`), sau đó chạy:
  ```bash
  cd backend/training
  ollama create muji-stylist -f Modelfile.gguf
  ```
- **Fallback:** Nếu Ollama chưa bật, `llm_service.py` tự fallback sang `_rule_based_parse` (regex + từ khóa tiếng Việt) và template reply bám sát dữ liệu DB, hệ thống vẫn chạy bình thường.

### 2.4. Model 3D (`.glb`)
- **Avatar & Demo fallback:** Đặt tại `fe/public/models/` (`avatar-male.glb`, `avatar-female.glb`, `ao-mau.glb`, `quan-mau.glb`).
- **Model sản phẩm thật:** Admin upload `.glb` lên Cloudinary thông qua `POST /api/v1/products/upload-glb` (kiểm tra header nhị phân `glTF`, giới hạn 25 MB).
- **Fallback trên UI:**
  - Nếu sản phẩm trong DB chưa có `glb_url`, `TryOnPage` (`fe/src/features/virtual-try-on/services/tryOnApi.ts`) dùng `DEFAULT_DEMO_MODELS` (`/models/ao-mau.glb`, `/models/quan-mau.glb`), còn trên trang chi tiết sản phẩm nút "Thử đồ 3D" được vô hiệu hóa kèm thông báo rõ ràng.
  - Nếu tải file `.glb` thất bại (lỗi mạng/URL hỏng), `TryOnViewer.tsx` giữ nguyên sân khấu Three.js/Avatar và hiển thị banner cảnh báo tiếng Việt mà không làm crash trang.

### 2.5. Ảnh & Video Sản phẩm
- Lưu hoàn toàn trên **Cloudinary** thông qua biến môi trường:
  ```env
  CLOUDINARY_CLOUD_NAME=your_cloud_name
  CLOUDINARY_API_KEY=your_api_key
  CLOUDINARY_API_SECRET=your_api_secret
  ```
- Không có thư mục `uploads/` chứa ảnh sản phẩm commit vào Git; `uploads/` và `backend/uploads/` đã được liệt kê trong `.gitignore`.
