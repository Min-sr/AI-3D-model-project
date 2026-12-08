import asyncio
import logging
import os
import threading
from typing import List

from app.core.config import settings

logger = logging.getLogger(__name__)

# Load model 1 lần duy nhất để tối ưu RAM (~2GB cho BAAI/bge-m3, vector 1024 chiều)
# Ưu tiên đường dẫn local EMBEDDING_MODEL_PATH (nếu cấu hình), mặc định dùng HuggingFace ID từ EMBEDDING_MODEL.
MODEL_NAME = settings.EMBEDDING_MODEL_PATH.strip() or settings.EMBEDDING_MODEL
_model = None
_model_lock = threading.Lock()


def get_model():
    """Tải lazy model BAAI/bge-m3 (thread-safe, ưu tiên cache offline để không chờ mạng)."""
    global _model
    if _model is not None:
        return _model

    with _model_lock:
        if _model is None:
            try:
                import torch
                from sentence_transformers import SentenceTransformer
            except ImportError as exc:
                raise RuntimeError(
                    "Chưa cài đặt thư viện sentence-transformers. "
                    "Vui lòng chạy: pip install -r backend/requirements.txt"
                ) from exc

            device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info("Đang load model embedding %s (device=%s)...", MODEL_NAME, device)
            is_local_dir = os.path.isdir(MODEL_NAME)
            if is_local_dir:
                _model = SentenceTransformer(MODEL_NAME, device=device)
            else:
                try:
                    # Ưu tiên đọc từ HuggingFace cache local trước để tránh chậm do check mạng
                    _model = SentenceTransformer(MODEL_NAME, device=device, local_files_only=True)
                except Exception:
                    _model = SentenceTransformer(MODEL_NAME, device=device)
            logger.info("Load model embedding %s thành công!", MODEL_NAME)
    return _model


def get_embedding(text: str) -> List[float]:
    """Chuyển văn bản tiếng Việt/Anh thành vector 1024 chiều đã chuẩn hóa L2."""
    if not text or not text.strip():
        return []
    model = get_model()
    vector = model.encode(text.strip(), normalize_embeddings=True)
    return vector.tolist()


async def get_embedding_async(text: str) -> List[float]:
    """Chạy hàm encode trên thread riêng để không block event loop của FastAPI."""
    return await asyncio.to_thread(get_embedding, text)


async def preload_embedding_model_async() -> None:
    """Nạp trước model embedding ở background khi FastAPI khởi động để tránh lag ở lượt chat đầu."""
    try:
        await asyncio.to_thread(get_model)
    except Exception as exc:
        logger.warning("Không thể preload model embedding %s: %s", MODEL_NAME, exc)
