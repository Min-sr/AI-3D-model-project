import cloudinary
import cloudinary.uploader
from app.core.config import settings
from fastapi.concurrency import run_in_threadpool

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET
)

async def upload_image_to_cloudinary(file_content: bytes, folder_name: str = "fashion_store/products"):
    try:
        result = await run_in_threadpool(
            cloudinary.uploader.upload,
            file_content,
            folder=folder_name,
            resource_type="auto"
        )
        return result.get("secure_url")
    except Exception as e:
        print(f"❌ LỖI CLOUDINARY: {e}") 
        return None