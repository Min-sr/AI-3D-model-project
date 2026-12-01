from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1.router import api_router
from app.core.config import settings
from app.core.database import init_db


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Khởi tạo DB & tạo bảng khi ứng dụng khởi động
    try:
        await init_db()
        print(">> Database tables and extensions checked/initialized successfully.")
    except Exception as e:
        print(f">> [Notice] Database init deferred (DB might not be running yet): {e}")
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Backend API cho Fashion Store với hỗ trợ 3D Three.js, PostgreSQL pgvector & AI RAG",
    version="1.0.0",
    lifespan=lifespan
)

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


@app.get("/", tags=["Health Check"])
async def root():
    return {
        "status": "online",
        "project": settings.PROJECT_NAME,
        "docs_url": "/docs",
        "version": "1.0.0"
    }


@app.get("/health", tags=["Health Check"])
async def health_check():
    return {"status": "healthy"}
