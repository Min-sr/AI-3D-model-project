from slowapi import Limiter
from slowapi.util import get_remote_address

# Limiter dùng chung cho các endpoint công khai nhạy cảm (auth, newsletter, AI chat)
limiter = Limiter(key_func=get_remote_address)
