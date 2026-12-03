import asyncio
import logging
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
    """Tải lazy model BAAI/bge-m3 (thread-safe, chỉ tải khi cần dùng)."""
    global _model
    if _model is not None:
        return _model

    with _model_lock:
        if _model is None:
            try:
                from sentence_transformers import SentenceTransformer
            except ImportError as exc:
                raise RuntimeError(
                    "Chưa cài đặt thư viện sentence-transformers. "
                    "Vui lòng chạy: pip install -r backend/requirements.txt"
                ) from exc

            logger.info("Đang load model embedding %s...", MODEL_NAME)
            _model = SentenceTransformer(MODEL_NAME)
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
