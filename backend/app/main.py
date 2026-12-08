import asyncio
from contextlib import asynccontextmanager
import logging
import os
from pathlib import Path
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import init_db
from app.core.rate_limit import limiter
from app.services.embedding_service import preload_embedding_model_async
from app.services.order_ttl import run_vnpay_ttl_job

logger = logging.getLogger(__name__)
is_production = settings.ENVIRONMENT == "production"


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Khởi tạo DB & tạo bảng khi ứng dụng khởi động
    try:
        await init_db()
        print(">> Database tables and extensions checked/initialized successfully.")
    except Exception as e:
        print(f">> [Notice] Database init deferred (DB might not be running yet): {e}")

    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(
        run_vnpay_ttl_job,
        "interval",
        minutes=max(1, int(settings.VNPAY_TTL_CHECK_MINUTES)),
        id="vnpay_ttl_cleanup",
    )
    scheduler.start()

    preload_task = None
    if os.getenv("SKIP_EMBEDDING_PRELOAD", "").strip() != "1":
        preload_task = asyncio.create_task(preload_embedding_model_async())

    try:
        yield
    finally:
        if preload_task and not preload_task.done():
            preload_task.cancel()
        scheduler.shutdown(wait=False)


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API cho Fashion Store với hỗ trợ 3D Three.js, PostgreSQL pgvector & AI RAG",
    version="1.0.0",
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
    openapi_url=None if is_production else "/openapi.json",
    lifespan=lifespan,
)

# Rate Limiting (slowapi)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(SlowAPIMiddleware)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    detail = (
        "Đã xảy ra lỗi hệ thống, vui lòng thử lại sau."
        if is_production
        else f"Lỗi hệ thống: {exc}"
    )
    return JSONResponse(status_code=500, content={"detail": detail})


# CORS Middleware cho phép kết nối từ Frontend (Vite/React, etc.)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS or [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount API routes cho cả /api/v1 và /api để tương thích hoàn toàn với Frontend
app.include_router(api_router, prefix=settings.API_V1_STR)
app.include_router(api_router, prefix="/api")

# Thư mục lưu tệp 3D (.glb > 10MB vượt giới hạn Cloudinary Free hoặc khi Cloudinary gián đoạn)
UPLOADS_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


@app.get("/", tags=["Health Check"])
async def root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "docs_url": None if is_production else "/docs",
        "version": "1.0.0",
    }


@app.get("/health", tags=["Health Check"])
async def health_check():
    return {"status": "healthy"}
