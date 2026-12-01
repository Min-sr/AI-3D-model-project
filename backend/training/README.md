# Huấn luyện & Đóng gói `Qwen2.5-0.5B` (LoRA → GGUF → Ollama)

Thư mục này chứa toàn bộ quy trình **Fine-tuning LoRA → Export `.gguf` → Nạp Ollama (`muji-stylist`)**:

## 1. Cấu trúc file
- `generate_dataset.py`: Sinh `train_data.jsonl` (394 mẫu tiếng Việt chuẩn theo 24 `style_tags`, gồm 5 cặp đối lập, phủ định chất liệu, chiều cao/cân nặng, ngân sách, phối đồ).
- `train_data.jsonl`: Dữ liệu huấn luyện định dạng ChatML.
- `train_lora.py`: Fine-tune `Qwen/Qwen2.5-0.5B-Instruct` bằng LoRA (`peft`), tự merge weights ra `outputs/muji-stylist-qwen2.5-0.5b/merged_hf`.
- `export_gguf.py`: Tự động clone `llama.cpp`, chuyển `merged_hf` sang `outputs/muji-stylist-qwen2.5-0.5b-q8_0.gguf` (`--outtype q8_0`), cập nhật `Modelfile.gguf` và gọi `ollama create`.
- `Modelfile.gguf`: Modelfile chuẩn Qwen2.5 ChatML template trỏ vào file `.gguf` đã fine-tune.
- `Modelfile`: Modelfile chạy nhanh trực tiếp từ `qwen2.5:0.5b` (không cần train).
- `run_local_pipeline.ps1`: Script chạy trọn gói trên máy Windows có GPU NVIDIA (RTX 5070 8GB) trong môi trường `venv_train` tách biệt hoàn toàn với `backend\venv`.
- `MUJI_AI_Stylist_Colab_Train.ipynb`: Notebook chạy trọn gói trên Google Colab GPU miễn phí (`T4`).

---

## 2. Cách 1 — Chạy trực tiếp trên máy Windows (RTX 5070 8GB)

1. Cài **Ollama** cho Windows tại: https://ollama.com/download (cài xong mở PowerShell kiểm tra `ollama --version`).
2. Chạy script trọn gói (tự tạo `venv_train`, cài PyTorch CUDA `cu128`, train LoRA 3 epochs, xuất `.gguf` và đăng ký `muji-stylist` vào Ollama):
   ```powershell
   cd backend\training
   powershell -ExecutionPolicy Bypass -File .\run_local_pipeline.ps1
   ```
3. Kiểm tra lại kết nối từ Backend (nhớ bật sẵn `uvicorn` ở `backend`):
   ```powershell
   ollama list
   python C:\Users\Admin\.gemini\antigravity\brain\5e3ed123-271c-4b0a-a4ce-def7bdc9a596\scratch\test_ai_stage4.py
   ```

---

## 3. Cách 2 — Train trên Google Colab GPU (`T4`) rồi nạp vào Ollama Windows

1. Mở [Google Colab](https://colab.research.google.com/), tải lên file `MUJI_AI_Stylist_Colab_Train.ipynb`.
2. Chọn `Runtime` → `Change runtime type` → `T4 GPU`, chạy các cell và upload `backend/training/train_data.jsonl` khi được hỏi.
3. Cuối notebook sẽ tự tải về file `muji-stylist-qwen2.5-0.5b-q8_0.gguf` (~530MB). Chép file đó vào `backend\training\outputs\muji-stylist-qwen2.5-0.5b-q8_0.gguf`.
4. Cài Ollama Windows (nếu chưa cài) rồi chạy:
   ```powershell
   cd backend\training
   ollama create muji-stylist -f Modelfile.gguf
   ```
