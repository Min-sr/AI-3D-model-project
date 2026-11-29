import cloudinary
import cloudinary.uploader
from app.core.config import settings

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET
)

async def upload_image_to_cloudinary(file_content: bytes, folder_name: str = "fashion_store/products"):
    try:
        result = cloudinary.uploader.upload(
            file_content,
            folder=folder_name,
            resource_type="auto"
        )
        return result.get("secure_url")
    except Exception as e:
        # print(f"Lỗi upload Cloudinary: {e}") fix được thì dùng này xóa cái dưới
        print(f"❌ LỖI CLOUDINARY: {e}") # In lỗi ra Terminal để xem
        return None