from slowapi import Limiter
from slowapi.util import get_remote_address
from app.core.config import settings

# Limiter dùng chung cho các endpoint công khai nhạy cảm (auth, newsletter, AI chat).
# Khi cấu hình REDIS_URL (ví dụ redis://localhost:6379/0), SlowAPI tự chia sẻ quota giữa nhiều worker.
_storage_uri = settings.REDIS_URL.strip() or None
limiter = Limiter(key_func=get_remote_address, storage_uri=_storage_uri)
