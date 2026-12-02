from typing import Iterable, Optional


def get_primary_image_url(images: Optional[Iterable]) -> Optional[str]:
    """Lấy URL ảnh đại diện ưu tiên is_primary=True và sort_order nhỏ nhất."""
    if not images:
        return None
    img_list = [img for img in images if getattr(img, "image_url", None)]
    if not img_list:
        return None
    sorted_imgs = sorted(
        img_list,
        key=lambda img: (not bool(getattr(img, "is_primary", False)), int(getattr(img, "sort_order", 0) or 0)),
    )
    return sorted_imgs[0].image_url
