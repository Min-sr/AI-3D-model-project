from pydantic import model_validator
from pydantic_settings import BaseSettings
from typing import List, Literal

class Settings(BaseSettings):
    PROJECT_NAME: str = "Fashion Store API"
    ENVIRONMENT: Literal["development", "production"] = "development"
    API_V1_STR: str = "/api/v1"
    SECRET_KEY: str = "supersecretjwtkey_please_change_in_production_min_32_chars"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # DB
    POSTGRES_SERVER: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "fashion_store"
    DATABASE_URL: str = ""

    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
    ]

    # Mail
    MAIL_USERNAME: str = ""
    MAIL_PASSWORD: str = ""
    MAIL_FROM: str = "noreply@example.com"
    MAIL_PORT: int = 587
    MAIL_SERVER: str = "smtp.gmail.com"

    # Rate limit backend (tùy chọn, để trống sẽ dùng memory:// mặc định của slowapi)
    REDIS_URL: str = ""

    FRONTEND_URL: str = "http://localhost:5173"

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    # VNPAY (tùy chọn — đặt VNPAY_ALLOW_MOCK=False khi chạy cổng thanh toán thật)
    VNPAY_ALLOW_MOCK: bool = True
    VNPAY_TMN_CODE: str = ""
    VNPAY_HASH_SECRET: str = ""
    VNPAY_URL: str = "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
    VNPAY_RETURN_URL: str = ""
    VNPAY_EXPIRE_MINUTES: int = 30
    VNPAY_TTL_CHECK_MINUTES: int = 10

    # AI Stylist / Embedding & Ollama Local LLM (Giai đoạn 4-5)
    EMBEDDING_MODEL: str = "BAAI/bge-m3"
    EMBEDDING_MODEL_PATH: str = ""  # Đường dẫn thư mục model local (tùy chọn, ưu tiên hơn EMBEDDING_MODEL nếu đặt)
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "muji-stylist"
    OLLAMA_CHAT_MODEL: str = ""  # Để trống để dùng template chuẩn DB, tránh model 0.5B NLU tự bịa câu
    OLLAMA_TIMEOUT_SECONDS: float = 20.0

    @model_validator(mode="after")
    def assemble_db_url(self) -> "Settings":
        if not self.DATABASE_URL:
            self.DATABASE_URL = (
                f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}"
                f"@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
            )
        if self.ENVIRONMENT == "production":
            if (
                self.SECRET_KEY == "supersecretjwtkey_please_change_in_production_min_32_chars"
                or self.SECRET_KEY.startswith("CHANGE_ME")
                or len(self.SECRET_KEY) < 32
            ):
                raise ValueError(
                    "Production yêu cầu SECRET_KEY ngẫu nhiên tối thiểu 32 ký tự trong biến môi trường."
                )
            if self.VNPAY_ALLOW_MOCK:
                raise ValueError(
                    "Production bắt buộc tắt chế độ giả lập thanh toán (VNPAY_ALLOW_MOCK=False)."
                )
            if self.POSTGRES_PASSWORD == "postgres" or "postgres:postgres@" in self.DATABASE_URL:
                raise ValueError(
                    "Production không được sử dụng mật khẩu PostgreSQL mặc định ('postgres')."
                )
        return self

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()