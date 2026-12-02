from typing import Literal, Optional
import cloudinary
import cloudinary.uploader
from fastapi.concurrency import run_in_threadpool
from app.core.config import settings

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
)


async def upload_media_to_cloudinary(
    file_content: bytes,
    folder_name: str = "fashion_store/products",
    resource_type: Literal["image", "video", "raw", "auto"] = "auto",
    public_id: Optional[str] = None,
) -> Optional[str]:
    """Upload ảnh, video hoặc file nhị phân (.glb) lên Cloudinary và trả về secure_url."""
    try:
        kwargs: dict = {
            "folder": folder_name,
            "resource_type": resource_type,
        }
        if public_id:
            kwargs["public_id"] = public_id
        result = await run_in_threadpool(
            cloudinary.uploader.upload,
            file_content,
            **kwargs,
        )
        return result.get("secure_url")
    except Exception as exc:
        print(f"[Cloudinary Error] ({resource_type}): {exc}")
        return None


async def upload_image_to_cloudinary(
    file_content: bytes,
    folder_name: str = "fashion_store/products",
) -> Optional[str]:
    return await upload_media_to_cloudinary(
        file_content,
        folder_name=folder_name,
        resource_type="image",
    )
