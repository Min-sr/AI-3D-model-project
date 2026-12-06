import asyncio
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.orm import selectinload

from app.api.v1.endpoints.site import DEFAULT_SETTINGS
from app.core.database import AsyncSessionLocal, init_db
from app.core.security import get_password_hash
from app.models.ai import ProductAiMetadata, ProductVariantTag, StyleTag
from app.models.order import Order, OrderItem, Review
from app.models.product import (
    Category,
    Collection,
    CollectionProduct,
    Product,
    ProductImage,
    ProductVariant,
)
from app.models.site import AdminNotification, CmsPage, NewsletterSubscriber, SiteSetting
from app.models.user import Address, User
from app.services.ai_seed import seed_style_tags
from app.services.pricing import calculate_effective_unit_price
from app.services.size_advisor import validate_size_chart_rows

WOMEN_TOP_CHART: list[dict[str, Any]] = [
    {"size": "S", "height_min": 150, "height_max": 160, "weight_min": 42, "weight_max": 50, "chest_min": 78, "chest_max": 86, "waist_min": 62, "waist_max": 69, "hip_min": 85, "hip_max": 91, "note": "Vừa gọn nữ 42-50kg"},
    {"size": "M", "height_min": 156, "height_max": 166, "weight_min": 49, "weight_max": 57, "chest_min": 84, "chest_max": 91, "waist_min": 68, "waist_max": 75, "hip_min": 90, "hip_max": 96, "note": "Chuẩn phổ thông nữ"},
    {"size": "L", "height_min": 162, "height_max": 172, "weight_min": 56, "weight_max": 66, "chest_min": 90, "chest_max": 98, "waist_min": 74, "waist_max": 82, "hip_min": 95, "hip_max": 103, "note": "Thoải mái cho dáng vừa-tròn"},
]

WOMEN_BOTTOM_CHART: list[dict[str, Any]] = [
    {"size": "S", "height_min": 150, "height_max": 160, "weight_min": 42, "weight_max": 50, "waist_min": 62, "waist_max": 68, "hip_min": 85, "hip_max": 91, "note": "Eo 62-68cm"},
    {"size": "M", "height_min": 156, "height_max": 166, "weight_min": 49, "weight_max": 57, "waist_min": 68, "waist_max": 74, "hip_min": 90, "hip_max": 96, "note": "Eo 68-74cm"},
    {"size": "L", "height_min": 162, "height_max": 172, "weight_min": 56, "weight_max": 66, "waist_min": 74, "waist_max": 81, "hip_min": 95, "hip_max": 102, "note": "Eo 74-81cm"},
]

MEN_TOP_CHART: list[dict[str, Any]] = [
    {"size": "M", "height_min": 162, "height_max": 172, "weight_min": 54, "weight_max": 64, "chest_min": 88, "chest_max": 95, "waist_min": 72, "waist_max": 79, "hip_min": 90, "hip_max": 96, "note": "Dáng gọn nam 54-64kg"},
    {"size": "L", "height_min": 168, "height_max": 178, "weight_min": 63, "weight_max": 74, "chest_min": 94, "chest_max": 102, "waist_min": 78, "waist_max": 86, "hip_min": 95, "hip_max": 102, "note": "Chuẩn phổ thông nam"},
    {"size": "XL", "height_min": 174, "height_max": 185, "weight_min": 73, "weight_max": 86, "chest_min": 100, "chest_max": 110, "waist_min": 85, "waist_max": 94, "hip_min": 100, "hip_max": 109, "note": "Rộng thoải mái 73-86kg"},
]

MEN_BOTTOM_CHART: list[dict[str, Any]] = [
    {"size": "M", "height_min": 162, "height_max": 172, "weight_min": 54, "weight_max": 64, "waist_min": 74, "waist_max": 80, "hip_min": 90, "hip_max": 96, "note": "Quần nam eo 74-80cm"},
    {"size": "L", "height_min": 168, "height_max": 178, "weight_min": 63, "weight_max": 74, "waist_min": 80, "waist_max": 86, "hip_min": 95, "hip_max": 101, "note": "Quần nam eo 80-86cm"},
    {"size": "XL", "height_min": 174, "height_max": 185, "weight_min": 73, "weight_max": 86, "waist_min": 86, "waist_max": 94, "hip_min": 100, "hip_max": 108, "note": "Quần nam eo 86-94cm"},
]

FREESIZE_CHART: list[dict[str, Any]] = [
    {"size": "FreeSize", "note": "Phù hợp sử dụng hằng ngày, form tiêu chuẩn"},
]

BAG_FREESIZE_CHART: list[dict[str, Any]] = [
    {"size": "FreeSize", "note": "Kích thước 38x34x12cm, đựng vừa laptop 14 inch"},
]


def _make_3d_config(slot: str) -> dict[str, Any]:
    return {
        "target": slot,
        slot: {
            "position": {"x": 0, "y": 0, "z": 0},
            "scale": {"x": 1, "y": 1, "z": 1},
            "rotation": {"x": 0, "y": 0, "z": 0},
        },
    }


def _make_pose(gender: str) -> dict[str, Any]:
    return {
        "preset": "a-pose",
        "gender": gender,
        "shoulder_angle": 50,
        "elbow_angle": 10,
        "hip_angle": 0,
    }


SAMPLE_PRODUCTS: list[dict[str, Any]] = [
    {
        "category_slug": "nu-ao",
        "name": "Áo Sơ Mi Cotton Oxford Dáng Suông",
        "slug": "ao-so-mi-cotton-oxford-dang-suong",
        "material": "100% Cotton hữu cơ",
        "price": 590000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo sơ mi vải Cotton Oxford thoáng khí, phom suông tối giản dễ phối khi đi làm hoặc dạo phố.",
        "image_url": "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("female"),
        "ai_context": "Áo sơ mi nữ 100% cotton hữu cơ dệt Oxford thoáng khí, phom suông tối giản, thấm hút mồ hôi tốt, dễ phối cùng quần âu hoặc chân váy đi làm công sở, đi học và dạo phố.",
        "tag_ids": [1, 3, 5, 11, 17, 19, 22],
        "size_chart": WOMEN_TOP_CHART,
        "variants": [
            {"color": "Trắng", "size": "S", "sku": "SEED-NU-AO-1-S", "stock": 18},
            {"color": "Trắng", "size": "M", "sku": "SEED-NU-AO-1-M", "stock": 25},
            {"color": "Xanh nhạt", "size": "L", "sku": "SEED-NU-AO-1-L", "stock": 12},
        ],
    },
    {
        "category_slug": "nu-ao",
        "name": "Áo Khoác Nỉ Có Mũ Giữ Ấm",
        "slug": "ao-khoac-ni-co-mu-giu-am",
        "material": "Nỉ Cotton dày dặn",
        "price": 890000,
        "is_new": True,
        "is_sale": True,
        "discount_percent": 15,
        "description": "Áo khoác chất liệu nỉ cotton ấm áp, mềm mịn không gây kích ứng da cho ngày se lạnh.",
        "image_url": "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("female"),
        "ai_context": "Áo khoác hoodie nỉ cotton nữ dày dặn giữ ấm tốt, bề mặt mềm mịn ít xù lông, phù hợp mặc đi học, đi chơi dạo phố và du lịch thời tiết se lạnh mùa đông.",
        "tag_ids": [1, 4, 6, 11, 18, 19, 23],
        "size_chart": WOMEN_TOP_CHART,
        "variants": [
            {"color": "Be", "size": "S", "sku": "SEED-NU-AO-2-S", "stock": 14},
            {"color": "Be", "size": "M", "sku": "SEED-NU-AO-2-M", "stock": 20},
            {"color": "Xám", "size": "L", "sku": "SEED-NU-AO-2-L", "stock": 10},
        ],
    },
    {
        "category_slug": "nu-ao",
        "name": "Áo Polo Cotton Dệt Kim Mát Nhẹ",
        "slug": "ao-polo-cotton-det-kim-mat-nhe",
        "material": "100% Cotton Pique",
        "price": 490000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo polo nữ cổ bẻ tối giản, vải mắt chim thoáng mát phù hợp đi làm và dạo phố.",
        "image_url": "https://images.unsplash.com/photo-1586790170083-2f9ceadc732d?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("female"),
        "ai_context": "Áo polo nữ cotton thoáng mát, lịch sự tối giản, hợp mặc đi làm, đi học và mùa hè.",
        "tag_ids": [1, 3, 5, 11, 17, 18, 22],
        "size_chart": WOMEN_TOP_CHART,
        "variants": [
            {"color": "Trắng", "size": "S", "sku": "SEED-NU-AO-3-S", "stock": 15},
            {"color": "Trắng", "size": "M", "sku": "SEED-NU-AO-3-M", "stock": 20},
            {"color": "Be", "size": "L", "sku": "SEED-NU-AO-3-L", "stock": 12},
        ],
    },
    {
        "category_slug": "nu-quan",
        "name": "Quần Ống Rộng Vải Linen Tự Nhiên",
        "slug": "quan-ong-rong-vai-linen-tu-nhien",
        "material": "Linen tự nhiên",
        "price": 750000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Quần ống suông rộng rãi, thấm hút mồ hôi tốt, phù hợp mặc hằng ngày và du lịch mùa hè.",
        "image_url": "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=900&q=80",
        "glb_url": "/models/quan-mau.glb",
        "glb_config": _make_3d_config("quan"),
        "avatar_pose": _make_pose("female"),
        "ai_context": "Quần ống rộng nữ vải linen tự nhiên mát nhẹ, cạp lưng thoải mái giúp che khuyết điểm chân, thoáng khí lý tưởng cho mùa hè, đi làm, dạo phố hoặc du lịch biển.",
        "tag_ids": [1, 3, 5, 11, 17, 22, 24],
        "size_chart": WOMEN_BOTTOM_CHART,
        "variants": [
            {"color": "Be", "size": "S", "sku": "SEED-NU-QN-1-S", "stock": 16},
            {"color": "Be", "size": "M", "sku": "SEED-NU-QN-1-M", "stock": 22},
            {"color": "Đen", "size": "L", "sku": "SEED-NU-QN-1-L", "stock": 15},
        ],
    },
    {
        "category_slug": "nu-quan",
        "name": "Quần Jeans Suông Cotton Hữu Cơ",
        "slug": "quan-jeans-suong-cotton-huu-co",
        "material": "Denim Cotton 100%",
        "price": 850000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 15,
        "description": "Quần jeans nữ ống suông cạp vừa tôn dáng, chất denim mềm ít phai màu.",
        "image_url": "https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=900&q=80",
        "glb_url": "/models/quan-mau.glb",
        "glb_config": _make_3d_config("quan"),
        "avatar_pose": _make_pose("female"),
        "ai_context": "Quần jeans nữ dáng suông năng động, dễ phối áo thun hoặc sơ mi đi học, đi chơi.",
        "tag_ids": [1, 6, 11, 12, 18, 19],
        "size_chart": WOMEN_BOTTOM_CHART,
        "variants": [
            {"color": "Xanh nhạt", "size": "S", "sku": "SEED-NU-QN-2-S", "stock": 14},
            {"color": "Xanh nhạt", "size": "M", "sku": "SEED-NU-QN-2-M", "stock": 18},
            {"color": "Đen", "size": "L", "sku": "SEED-NU-QN-2-L", "stock": 10},
        ],
    },
    {
        "category_slug": "nu-vay",
        "name": "Chân Váy Midi Xếp Ly Thanh Lịch",
        "slug": "chan-vay-midi-xep-ly-thanh-lich",
        "material": "Polyester pha Cotton",
        "price": 820000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 20,
        "description": "Chân váy dài qua gối xếp ly nhẹ nhàng, giữ phom tốt khi di chuyển hoặc ngồi văn phòng.",
        "image_url": "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Chân váy midi xếp ly nữ dài qua gối thanh lịch, chất vải đứng phom ít nhăn, tôn dáng nhẹ nhàng khi đi làm công sở, dự tiệc nhẹ hoặc dạo phố cuối tuần.",
        "tag_ids": [2, 5, 8, 11, 17, 19, 20],
        "size_chart": WOMEN_BOTTOM_CHART[:2],
        "variants": [
            {"color": "Đen", "size": "S", "sku": "SEED-NU-VY-1-S", "stock": 12},
            {"color": "Nâu", "size": "M", "sku": "SEED-NU-VY-1-M", "stock": 15},
        ],
    },
    {
        "category_slug": "nu-vay",
        "name": "Đầm Suông Vải Linen Pha Cotton",
        "slug": "dam-suong-vai-linen-pha-cotton",
        "material": "Linen pha Cotton",
        "price": 920000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Đầm dài dáng suông nhẹ nhàng, thoáng mát cho mùa hè và du lịch cuối tuần.",
        "image_url": "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Váy đầm nữ linen mát mẻ, phong cách tối giản thanh lịch đi chơi, du lịch biển hoặc dự tiệc nhẹ.",
        "tag_ids": [2, 3, 5, 11, 19, 20, 22, 24],
        "size_chart": WOMEN_TOP_CHART,
        "variants": [
            {"color": "Kem", "size": "S", "sku": "SEED-NU-VY-2-S", "stock": 12},
            {"color": "Kem", "size": "M", "sku": "SEED-NU-VY-2-M", "stock": 16},
        ],
    },
    {
        "category_slug": "nu-set-do",
        "name": "Set Áo Sơ Mi & Quần Suông Linen Nữ",
        "slug": "set-ao-so-mi-quan-suong-linen-nu",
        "material": "Linen tự nhiên",
        "price": 1250000,
        "is_new": True,
        "is_sale": True,
        "discount_percent": 10,
        "description": "Bộ phối đồng bộ áo sơ mi tay lỡ và quần ống rộng chất linen thoáng khí.",
        "image_url": "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Nguyên bộ đồ nữ linen mát mẻ đồng bộ, phong cách tối giản Hàn Quốc hợp đi làm và du lịch.",
        "tag_ids": [1, 3, 5, 11, 14, 17, 22, 24],
        "size_chart": WOMEN_TOP_CHART,
        "variants": [
            {"color": "Be", "size": "S", "sku": "SEED-NU-SET-1-S", "stock": 10},
            {"color": "Be", "size": "M", "sku": "SEED-NU-SET-1-M", "stock": 14},
            {"color": "Nâu nhạt", "size": "L", "sku": "SEED-NU-SET-1-L", "stock": 8},
        ],
    },
    {
        "category_slug": "nam-ao",
        "name": "Áo Thun Cổ Tròn Vải Dày Cơ Bản",
        "slug": "ao-thun-co-tron-vai-day-co-ban",
        "material": "100% Cotton chải kỹ",
        "price": 350000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo thun nam cơ bản cổ bo chắc chắn, không bai dão, mặc thoải mái trong mọi hoạt động.",
        "image_url": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("male"),
        "ai_context": "Áo thun nam cơ bản cổ tròn cotton chải kỹ dày dặn thấm hút tốt, cổ bo chắc chắn không bai dão, phom tối giản dễ mặc ở nhà, đi học, đi chơi năng động và mùa hè.",
        "tag_ids": [1, 3, 6, 11, 18, 19, 21, 22],
        "size_chart": MEN_TOP_CHART,
        "variants": [
            {"color": "Trắng", "size": "M", "sku": "SEED-NAM-AO-1-M", "stock": 30},
            {"color": "Đen", "size": "L", "sku": "SEED-NAM-AO-1-L", "stock": 28},
            {"color": "Xanh navy", "size": "XL", "sku": "SEED-NAM-AO-1-XL", "stock": 16},
        ],
    },
    {
        "category_slug": "nam-ao",
        "name": "Áo Len Cổ Tròn Dệt Kim Mềm Mại",
        "slug": "ao-len-co-tron-det-kim-mem-mai",
        "material": "Len lông cừu pha",
        "price": 980000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 10,
        "description": "Áo len dệt kim giữ nhiệt tốt cho mùa đông, kiểu dáng tối giản dễ mặc lớp trong áo khoác.",
        "image_url": "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("male"),
        "ai_context": "Áo len nam dệt kim pha lông cừu mềm mại, không gây ngứa hay châm chích da, giữ nhiệt tốt cho mùa đông, phong cách trưởng thành thanh lịch mặc đi làm hoặc layer ngoài sơ mi.",
        "tag_ids": [1, 4, 5, 8, 11, 17, 23],
        "size_chart": MEN_TOP_CHART[:2],
        "variants": [
            {"color": "Nâu", "size": "M", "sku": "SEED-NAM-AO-2-M", "stock": 14},
            {"color": "Xám", "size": "L", "sku": "SEED-NAM-AO-2-L", "stock": 12},
        ],
    },
    {
        "category_slug": "nam-ao",
        "name": "Áo Sơ Mi Nam Tay Dài Vải Poplin",
        "slug": "ao-so-mi-nam-tay-dai-vai-poplin",
        "material": "Cotton Poplin ít nhăn",
        "price": 650000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo sơ mi nam form regular đứng dáng, chất vải Poplin mịn dễ ủi cho dân văn phòng.",
        "image_url": "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=900&q=80",
        "glb_url": "/models/ao-mau.glb",
        "glb_config": _make_3d_config("ao"),
        "avatar_pose": _make_pose("male"),
        "ai_context": "Áo sơ mi nam công sở thanh lịch, đứng phom ít nhăn, phù hợp đi làm, dự tiệc và gặp đối tác.",
        "tag_ids": [1, 3, 5, 8, 11, 17, 20],
        "size_chart": MEN_TOP_CHART,
        "variants": [
            {"color": "Trắng", "size": "M", "sku": "SEED-NAM-AO-3-M", "stock": 20},
            {"color": "Trắng", "size": "L", "sku": "SEED-NAM-AO-3-L", "stock": 22},
            {"color": "Xanh nhạt", "size": "XL", "sku": "SEED-NAM-AO-3-XL", "stock": 15},
        ],
    },
    {
        "category_slug": "nam-quan",
        "name": "Quần Kaki Chinos Co Giãn Nhẹ",
        "slug": "quan-kaki-chinos-co-gian-nhe",
        "material": "Kaki Cotton Spandex",
        "price": 690000,
        "is_new": False,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Quần kaki nam dáng gọn gàng, co giãn nhẹ, thích hợp đi làm công sở và gặp gỡ đối tác.",
        "image_url": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=900&q=80",
        "glb_url": "/models/quan-mau.glb",
        "glb_config": _make_3d_config("quan"),
        "avatar_pose": _make_pose("male"),
        "ai_context": "Quần kaki chinos nam cotton pha spandex co giãn nhẹ, ống đứng gọn gàng lịch sự, thoải mái khi vận động cả ngày, hợp mặc đi làm công sở, đi học hoặc gặp đối tác.",
        "tag_ids": [1, 5, 8, 11, 17, 18, 19],
        "size_chart": MEN_BOTTOM_CHART,
        "variants": [
            {"color": "Be", "size": "M", "sku": "SEED-NAM-QN-1-M", "stock": 20},
            {"color": "Xanh navy", "size": "L", "sku": "SEED-NAM-QN-1-L", "stock": 18},
            {"color": "Đen", "size": "XL", "sku": "SEED-NAM-QN-1-XL", "stock": 10},
        ],
    },
    {
        "category_slug": "nam-quan",
        "name": "Quần Short Kaki Nam Dáng Đứng",
        "slug": "quan-short-kaki-nam-dang-dung",
        "material": "100% Cotton Kaki",
        "price": 450000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 20,
        "description": "Quần short nam độ dài trên gối gọn gàng, túi sâu tiện lợi cho mùa hè và du lịch.",
        "image_url": "https://images.unsplash.com/photo-1591195853828-11db59a44f6b?w=900&q=80",
        "glb_url": "/models/quan-mau.glb",
        "glb_config": _make_3d_config("quan"),
        "avatar_pose": _make_pose("male"),
        "ai_context": "Quần short kaki nam mát mẻ mùa hè, năng động phù hợp đi chơi, dạo phố, ở nhà và du lịch biển.",
        "tag_ids": [1, 3, 6, 11, 19, 21, 22, 24],
        "size_chart": MEN_BOTTOM_CHART,
        "variants": [
            {"color": "Be", "size": "M", "sku": "SEED-NAM-QN-2-M", "stock": 18},
            {"color": "Xanh rêu", "size": "L", "sku": "SEED-NAM-QN-2-L", "stock": 16},
            {"color": "Đen", "size": "XL", "sku": "SEED-NAM-QN-2-XL", "stock": 12},
        ],
    },
    {
        "category_slug": "nam-set-do",
        "name": "Set Bộ Nỉ Hoodie & Quần Jogger Nam",
        "slug": "set-bo-ni-hoodie-quan-jogger-nam",
        "material": "Nỉ Cotton French Terry",
        "price": 1350000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Bộ thể thao nỉ nam giữ ấm tốt, co giãn thoải mái cho mùa thu đông và vận động.",
        "image_url": "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Nguyên bộ đồ nỉ nam ấm áp mùa đông, phong cách streetwear năng động đi học, đi chơi và ở nhà.",
        "tag_ids": [1, 4, 6, 12, 18, 19, 21, 23],
        "size_chart": MEN_TOP_CHART,
        "variants": [
            {"color": "Xám", "size": "M", "sku": "SEED-NAM-SET-1-M", "stock": 12},
            {"color": "Đen", "size": "L", "sku": "SEED-NAM-SET-1-L", "stock": 15},
            {"color": "Đen", "size": "XL", "sku": "SEED-NAM-SET-1-XL", "stock": 10},
        ],
    },
    {
        "category_slug": "phu-kien",
        "name": "Túi Tote Vải Canvas Hữu Cơ",
        "slug": "tui-tote-vai-canvas-huu-co",
        "material": "Canvas Cotton dày",
        "price": 290000,
        "is_new": True,
        "is_sale": True,
        "discount_percent": 25,
        "description": "Túi tote vải mộc tối giản đựng vừa laptop 14 inch, bền bỉ cho đi học và đi làm mỗi ngày.",
        "image_url": "https://images.unsplash.com/photo-1544816155-12df9643f363?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Túi tote vải canvas cotton hữu cơ dày dặn bền chắc, đựng vừa laptop 14 inch và sách vở, phụ kiện tối giản tiện dụng hằng ngày cho đi học, đi làm và dạo phố.",
        "tag_ids": [1, 6, 11, 18, 19],
        "size_chart": BAG_FREESIZE_CHART,
        "variants": [
            {"color": "Trắng ngà", "size": "FreeSize", "sku": "SEED-PK-1-FS", "stock": 35},
            {"color": "Đen", "size": "FreeSize", "sku": "SEED-PK-2-FS", "stock": 25},
        ],
    },
    {
        "category_slug": "phu-kien-giay",
        "name": "Giày Sneaker Vải Canvas Đế Cao Su",
        "slug": "giay-sneaker-vai-canvas-de-cao-su",
        "material": "Canvas hữu cơ & Đế cao su",
        "price": 790000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Giày sneaker tối giản chống trượt tốt, lót đệm êm chân đi bộ cả ngày.",
        "image_url": "https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=900&q=80",
        "glb_url": None,
        "glb_config": None,
        "avatar_pose": None,
        "ai_context": "Giày sneaker canvas tối giản unisex, dễ phối mọi trang phục đi học, đi làm và dạo phố.",
        "tag_ids": [1, 6, 11, 15, 18, 19],
        "size_chart": FREESIZE_CHART,
        "variants": [
            {"color": "Trắng ngà", "size": "39", "sku": "SEED-GIAY-1-39", "stock": 14},
            {"color": "Trắng ngà", "size": "40", "sku": "SEED-GIAY-1-40", "stock": 18},
            {"color": "Đen", "size": "41", "sku": "SEED-GIAY-1-41", "stock": 15},
        ],
    },
]

DEFAULT_CMS_PAGES: list[dict[str, str]] = [
    {
        "slug": "returns",
        "title": "Chính sách hoàn hàng & hoàn tiền",
        "content": (
            "MUJI hỗ trợ hoàn hàng và hoàn tiền cho các đơn hàng đã Hoàn thành. "
            "Sau khi Admin duyệt yêu cầu, khách hàng có 168 giờ (7 ngày) để hẹn lịch shipper đến lấy hàng. "
            "Tiền sẽ được hoàn về tài khoản ngân hàng sau khi kho xác nhận đã nhận lại hàng."
        ),
    },
    {
        "slug": "support",
        "title": "Hỗ trợ thanh toán & giao hàng",
        "content": (
            "Cửa hàng hỗ trợ thanh toán COD khi nhận hàng và thanh toán trực tuyến qua cổng VNPAY. "
            "Đơn hàng được xác nhận và giao trong vòng 2-5 ngày làm việc toàn quốc."
        ),
    },
    {
        "slug": "warranty",
        "title": "Chính sách bảo hành & đổi size",
        "content": (
            "Sản phẩm lỗi sản xuất hoặc không vừa size trong thời gian quy định được hỗ trợ đổi trả "
            "qua mục Đơn hàng -> Hoàn hàng / Trả tiền."
        ),
    },
    {
        "slug": "about",
        "title": "Về MUJI Style VN",
        "content": (
            "MUJI Style VN hướng tới thời trang tối giản, chất liệu tự nhiên thân thiện với làn da "
            "cùng trải nghiệm AI Stylist thông minh và phòng thử đồ ảo 3D."
        ),
    },
]


async def _ensure_user(
    db,
    *,
    email: str,
    password: str,
    fullname: str,
    phone: str,
    role: str,
    gender: str | None = None,
    dob: date | None = None,
) -> User:
    existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if existing:
        return existing
    user = User(
        email=email,
        hashed_password=get_password_hash(password),
        fullname=fullname,
        phone=phone,
        role=role,
        is_active=True,
        is_verified=True,
        gender=gender,
        dob=dob,
    )
    db.add(user)
    await db.flush()
    print(f"[USER] Tạo tài khoản {role}: {email} / {password}")
    return user


async def _ensure_categories(db) -> dict[str, Category]:
    base_categories = [
        {"id": 1, "name": "Nữ", "slug": "nu", "parent_id": None},
        {"id": 2, "name": "Nam", "slug": "nam", "parent_id": None},
        {"id": 3, "name": "Phụ Kiện", "slug": "phu-kien", "parent_id": None},
        {"id": 4, "name": "Áo", "slug": "nu-ao", "parent_id": 1},
        {"id": 5, "name": "Quần", "slug": "nu-quan", "parent_id": 1},
        {"id": 6, "name": "Váy", "slug": "nu-vay", "parent_id": 1},
        {"id": 7, "name": "Set Đồ", "slug": "nu-set-do", "parent_id": 1},
        {"id": 8, "name": "Áo", "slug": "nam-ao", "parent_id": 2},
        {"id": 9, "name": "Quần", "slug": "nam-quan", "parent_id": 2},
        {"id": 10, "name": "Set Đồ", "slug": "nam-set-do", "parent_id": 2},
    ]
    for cat in base_categories:
        exists = (await db.execute(select(Category).where(Category.id == cat["id"]))).scalar_one_or_none()
        if not exists:
            db.add(
                Category(
                    id=cat["id"],
                    name=cat["name"],
                    slug=cat["slug"],
                    parent_id=cat["parent_id"],
                    status="ACTIVE",
                )
            )
    await db.flush()
    await db.execute(text("SELECT setval('categories_id_seq', COALESCE((SELECT MAX(id) FROM categories), 1));"))

    shoe_cat = (await db.execute(select(Category).where(Category.slug == "phu-kien-giay"))).scalar_one_or_none()
    if not shoe_cat:
        db.add(Category(name="Giày", slug="phu-kien-giay", parent_id=3, status="ACTIVE"))
        await db.flush()

    all_cats = (await db.execute(select(Category))).scalars().all()
    return {c.slug: c for c in all_cats}


async def _ensure_products_and_ai_metadata(
    db,
    cat_by_slug: dict[str, Category],
    valid_tag_ids: set[int],
) -> dict[str, Product]:
    created_products = 0
    for item in SAMPLE_PRODUCTS:
        cat = cat_by_slug.get(item["category_slug"])
        if not cat:
            raise ValueError(f"Không tìm thấy danh mục slug='{item['category_slug']}'")

        chart_errors = validate_size_chart_rows(item["size_chart"])
        if chart_errors:
            raise ValueError(f"Size chart không hợp lệ cho '{item['slug']}': {chart_errors}")

        prod = (
            await db.execute(
                select(Product)
                .where(Product.slug == item["slug"])
                .options(selectinload(Product.variants))
            )
        ).scalar_one_or_none()

        if prod is None:
            prod = Product(
                category_id=cat.id,
                name=item["name"],
                slug=item["slug"],
                material=item["material"],
                price=item["price"],
                is_new=item["is_new"],
                is_sale=item["is_sale"],
                discount_percent=item["discount_percent"],
                description=item["description"],
                glb_url=item.get("glb_url"),
                glb_config=item.get("glb_config"),
                avatar_pose=item.get("avatar_pose"),
                status="ACTIVE",
            )
            db.add(prod)
            await db.flush()

            db.add(
                ProductImage(
                    product_id=prod.id,
                    image_url=item["image_url"],
                    is_primary=True,
                    sort_order=0,
                )
            )
            created_products += 1
            existing_variants: dict[str, ProductVariant] = {}
        else:
            if prod.glb_url is None and item.get("glb_url"):
                prod.glb_url = item["glb_url"]
                prod.glb_config = item.get("glb_config")
                prod.avatar_pose = item.get("avatar_pose")
            existing_variants = {v.sku: v for v in prod.variants}
        for v in item["variants"]:
            if v["sku"] not in existing_variants:
                variant = (
                    await db.execute(select(ProductVariant).where(ProductVariant.sku == v["sku"]))
                ).scalar_one_or_none()
                if variant is None:
                    variant = ProductVariant(
                        product_id=prod.id,
                        color=v["color"],
                        size=v["size"],
                        sku=v["sku"],
                        stock=v["stock"],
                        status="ACTIVE",
                    )
                    db.add(variant)
                    await db.flush()
                existing_variants[v["sku"]] = variant

        meta = (
            await db.execute(select(ProductAiMetadata).where(ProductAiMetadata.product_id == prod.id))
        ).scalar_one_or_none()
        if meta is None:
            db.add(
                ProductAiMetadata(
                    product_id=prod.id,
                    ai_context=item["ai_context"],
                    size_chart=item["size_chart"],
                )
            )

        target_tags = [tid for tid in item["tag_ids"] if tid in valid_tag_ids]
        for variant in existing_variants.values():
            cur_tag_ids = set(
                (
                    await db.execute(
                        select(ProductVariantTag.tag_id).where(ProductVariantTag.variant_id == variant.id)
                    )
                )
                .scalars()
                .all()
            )
            if not cur_tag_ids:
                for tid in target_tags:
                    db.add(ProductVariantTag(variant_id=variant.id, tag_id=tid))

    await db.flush()
    print(f"[PRODUCT] Đã thêm mới {created_products} sản phẩm mẫu (tổng cấu hình: {len(SAMPLE_PRODUCTS)} SP).")
    all_prods = (
        await db.execute(select(Product).options(selectinload(Product.images), selectinload(Product.variants)))
    ).scalars().all()
    return {p.slug: p for p in all_prods}


async def _ensure_collections(db, prod_by_slug: dict[str, Product]) -> None:
    collections_cfg = [
        {
            "eyebrow": "Bộ sưu tập",
            "title": "Thu Đông Tối Giản 2026",
            "slug": "thu-dong-toi-gian",
            "description": "Các thiết kế chất liệu tự nhiên, ấm áp và dễ phối cho mùa Thu Đông.",
            "sort_order": 1,
            "product_slugs": [
                "ao-khoac-ni-co-mu-giu-am",
                "ao-len-co-tron-det-kim-mem-mai",
                "set-bo-ni-hoodie-quan-jogger-nam",
                "quan-kaki-chinos-co-gian-nhe",
                "chan-vay-midi-xep-ly-thanh-lich",
                "tui-tote-vai-canvas-huu-co",
            ],
        },
        {
            "eyebrow": "Linen & Cotton",
            "title": "Tối Giản Mát Nhẹ Mỗi Ngày",
            "slug": "linen-tu-nhien-2026",
            "description": "Bộ sưu tập chất liệu Linen và Cotton hữu cơ thoáng khí cho thời tiết nắng ấm.",
            "sort_order": 2,
            "product_slugs": [
                "ao-so-mi-cotton-oxford-dang-suong",
                "quan-ong-rong-vai-linen-tu-nhien",
                "set-ao-so-mi-quan-suong-linen-nu",
                "dam-suong-vai-linen-pha-cotton",
                "ao-so-mi-nam-tay-dai-vai-poplin",
                "giay-sneaker-vai-canvas-de-cao-su",
            ],
        },
    ]

    for col_data in collections_cfg:
        col = (await db.execute(select(Collection).where(Collection.slug == col_data["slug"]))).scalar_one_or_none()
        if col is not None:
            continue
        col = Collection(
            eyebrow=col_data["eyebrow"],
            title=col_data["title"],
            slug=col_data["slug"],
            description=col_data["description"],
            status="ACTIVE",
            sort_order=col_data["sort_order"],
        )
        db.add(col)
        await db.flush()
        for idx, p_slug in enumerate(col_data["product_slugs"], start=1):
            prod = prod_by_slug.get(p_slug)
            if prod:
                db.add(CollectionProduct(collection_id=col.id, product_id=prod.id, sort_order=idx))
        print(f"[COLLECTION] Tạo bộ sưu tập: {col.title}")


async def _ensure_cms_and_settings(db) -> None:
    for page in DEFAULT_CMS_PAGES:
        exists = (await db.execute(select(CmsPage).where(CmsPage.slug == page["slug"]))).scalar_one_or_none()
        if not exists:
            db.add(
                CmsPage(
                    slug=page["slug"],
                    title=page["title"],
                    content=page["content"],
                    status="PUBLISHED",
                )
            )
            print(f"[CMS] Tạo trang /{page['slug']}")

    for key, val in DEFAULT_SETTINGS.items():
        exists = (await db.execute(select(SiteSetting).where(SiteSetting.key == key))).scalar_one_or_none()
        if not exists:
            db.add(SiteSetting(key=key, value=val))


async def _ensure_addresses_orders_reviews(
    db,
    customer_1: User,
    customer_2: User,
    prod_by_slug: dict[str, Product],
) -> None:
    addr1 = (await db.execute(select(Address).where(Address.user_id == customer_1.id))).scalar_one_or_none()
    if not addr1:
        db.add(
            Address(
                user_id=customer_1.id,
                receiver_name=customer_1.fullname,
                phone=customer_1.phone or "0988888888",
                province="TP. Hồ Chí Minh",
                district="Quận 7",
                ward="Phường Tân Phong",
                detail_address="19 Nguyễn Hữu Thọ",
                is_default=True,
            )
        )

    addr2 = (await db.execute(select(Address).where(Address.user_id == customer_2.id))).scalar_one_or_none()
    if not addr2:
        db.add(
            Address(
                user_id=customer_2.id,
                receiver_name=customer_2.fullname,
                phone=customer_2.phone or "0977777777",
                province="TP. Hồ Chí Minh",
                district="Quận 1",
                ward="Phường Bến Nghé",
                detail_address="45 Lê Lợi",
                is_default=True,
            )
        )

    now = datetime.now(timezone.utc)
    orders_cfg = [
        {
            "order_code": "ORD-SEED-20260001",
            "user": customer_1,
            "address": "19 Nguyễn Hữu Thọ, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh",
            "payment_method": "VNPAY",
            "payment_status": "PAID",
            "status": "COMPLETED",
            "days_ago": 5,
            "items": [
                ("ao-so-mi-cotton-oxford-dang-suong", "Trắng", "M", 1, 5, "Vải cotton mềm mịn, thoáng mát, form suông mặc đi làm rất gọn."),
                ("quan-ong-rong-vai-linen-tu-nhien", "Be", "M", 1, 5, "Quần linen mát nhẹ, ống suông che khuyết điểm tốt."),
            ],
        },
        {
            "order_code": "ORD-SEED-20260002",
            "user": customer_2,
            "address": "45 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh",
            "payment_method": "COD",
            "payment_status": "PAID",
            "status": "COMPLETED",
            "days_ago": 2,
            "items": [
                ("ao-thun-co-tron-vai-day-co-ban", "Trắng", "M", 2, 5, "Vải dày dặn, cổ bo chắc chắn không bị giãn sau khi giặt."),
                ("quan-kaki-chinos-co-gian-nhe", "Be", "M", 1, 4, "Form quần đứng đẹp, co giãn nhẹ ngồi làm việc rất thoải mái."),
            ],
        },
        {
            "order_code": "ORD-SEED-20260003",
            "user": customer_1,
            "address": "19 Nguyễn Hữu Thọ, Phường Tân Phong, Quận 7, TP. Hồ Chí Minh",
            "payment_method": "VNPAY",
            "payment_status": "PAID",
            "status": "SHIPPING",
            "days_ago": 0,
            "items": [
                ("tui-tote-vai-canvas-huu-co", "Trắng ngà", "FreeSize", 1, None, None),
            ],
        },
    ]

    for o_cfg in orders_cfg:
        exists = (await db.execute(select(Order).where(Order.order_code == o_cfg["order_code"]))).scalar_one_or_none()
        if exists:
            continue

        order_time = now - timedelta(days=o_cfg["days_ago"])
        built_items: list[tuple[OrderItem, int | None, str | None]] = []
        total_amount = 0.0

        for slug, color, size, qty, rating, comment in o_cfg["items"]:
            prod = prod_by_slug.get(slug)
            if not prod:
                continue
            unit_price = calculate_effective_unit_price(prod)
            subtotal = unit_price * qty
            total_amount += subtotal
            primary_img = next((img.image_url for img in prod.images if img.is_primary), None)
            if not primary_img and prod.images:
                primary_img = prod.images[0].image_url

            built_items.append(
                (
                    OrderItem(
                        product_id=prod.id,
                        product_name=prod.name,
                        product_image=primary_img,
                        size=size,
                        color=color,
                        unit_price=unit_price,
                        quantity=qty,
                        subtotal=subtotal,
                    ),
                    rating,
                    comment,
                )
            )

        if not built_items:
            continue

        order = Order(
            order_code=o_cfg["order_code"],
            user_id=o_cfg["user"].id,
            receiver_name=o_cfg["user"].fullname,
            phone=o_cfg["user"].phone or "0988888888",
            shipping_address=o_cfg["address"],
            note="Đơn hàng mẫu khởi tạo hệ thống",
            total_amount=total_amount,
            payment_method=o_cfg["payment_method"],
            payment_status=o_cfg["payment_status"],
            status=o_cfg["status"],
            paid_at=order_time if o_cfg["payment_status"] == "PAID" else None,
            created_at=order_time,
            updated_at=order_time,
        )
        db.add(order)
        await db.flush()

        for oi, rating, comment in built_items:
            oi.order_id = order.id
            db.add(oi)
            if rating is not None and o_cfg["status"] == "COMPLETED" and oi.product_id is not None:
                db.add(
                    Review(
                        user_id=o_cfg["user"].id,
                        product_id=oi.product_id,
                        order_id=order.id,
                        rating=rating,
                        comment=comment,
                    )
                )
        print(f"[ORDER] Tạo đơn mẫu {order.order_code} ({order.status}, {int(total_amount):,}đ)")

    for email in ("customer@muji.com", "minh.tran@muji.com"):
        sub = (await db.execute(select(NewsletterSubscriber).where(NewsletterSubscriber.email == email))).scalar_one_or_none()
        if not sub:
            db.add(NewsletterSubscriber(email=email))

    notif_exists = (await db.execute(select(AdminNotification).limit(1))).scalar_one_or_none()
    if not notif_exists:
        db.add(
            AdminNotification(
                event_type="ORDER_NEW",
                title="Đơn hàng mới #ORD-SEED-20260003",
                message="Khách hàng Mẫu đã thanh toán VNPAY đơn hàng Túi Tote Vải Canvas Hữu Cơ.",
                link="/admin/orders",
                is_read=False,
            )
        )


async def seed_data() -> None:
    await init_db()

    async with AsyncSessionLocal() as db:
        await _ensure_user(
            db,
            email="admin@muji.com",
            password="admin123",
            fullname="Quản Trị Viên",
            phone="0999999999",
            role="admin",
        )
        customer_1 = await _ensure_user(
            db,
            email="customer@muji.com",
            password="123456",
            fullname="Khách Hàng Mẫu",
            phone="0988888888",
            role="customer",
            gender="female",
            dob=date(2002, 5, 18),
        )
        customer_2 = await _ensure_user(
            db,
            email="minh.tran@muji.com",
            password="123456",
            fullname="Trần Hoàng Minh",
            phone="0977777777",
            role="customer",
            gender="male",
            dob=date(2000, 11, 10),
        )

        print("Đang nạp danh mục & style_tags...")
        cat_by_slug = await _ensure_categories(db)
        await seed_style_tags(db)
        valid_tag_ids = set((await db.execute(select(StyleTag.id))).scalars().all())

        print("Đang nạp sản phẩm mẫu, cấu hình 3D & AI metadata...")
        prod_by_slug = await _ensure_products_and_ai_metadata(db, cat_by_slug, valid_tag_ids)

        print("Đang nạp bộ sưu tập, CMS & cấu hình cửa hàng...")
        await _ensure_collections(db, prod_by_slug)
        await _ensure_cms_and_settings(db)

        print("Đang nạp địa chỉ, đơn hàng & đánh giá mẫu...")
        await _ensure_addresses_orders_reviews(db, customer_1, customer_2, prod_by_slug)

        await db.commit()
        print("Hoàn tất seed toàn bộ dữ liệu! Chạy tiếp `python seed_embeddings.py` để tạo vector RAG.")


if __name__ == "__main__":
    print("Bắt đầu chạy seed data đầy đủ...")
    asyncio.run(seed_data())
