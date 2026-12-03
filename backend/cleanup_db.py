import argparse
import asyncio
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.orm import selectinload

from app.core.database import AsyncSessionLocal
from app.models.ai import ProductAiMetadata, ProductVariantTag, StyleTag
from app.models.order import OrderItem
from app.models.product import Category, Product
from app.models.site import CmsPage
from app.services.size_advisor import validate_size_chart_rows

DELETE_TEST_PRODUCT_IDS: tuple[int, ...] = (6, 7, 8, 9, 20)
HIDE_TEST_PRODUCT_IDS: tuple[int, ...] = (1, 18)
DELETE_TEST_CATEGORY_ID = 11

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

BAG_FREESIZE_CHART: list[dict[str, Any]] = [
    {"size": "FreeSize", "note": "Kích thước 38x34x12cm, đựng vừa laptop 14 inch"},
]

SEEDED_PRODUCT_METADATA: dict[str, dict[str, Any]] = {
    "ao-so-mi-cotton-oxford-dang-suong": {
        "ai_context": (
            "Áo sơ mi nữ 100% cotton hữu cơ dệt Oxford thoáng khí, phom suông tối giản, "
            "thấm hút mồ hôi tốt, dễ phối cùng quần âu hoặc chân váy đi làm công sở, đi học và dạo phố."
        ),
        "tag_ids": [1, 3, 5, 11, 17, 19, 22],
        "size_chart": WOMEN_TOP_CHART,
    },
    "ao-khoac-ni-co-mu-giu-am": {
        "ai_context": (
            "Áo khoác hoodie nỉ cotton nữ dày dặn giữ ấm tốt, bề mặt mềm mịn ít xù lông, "
            "phù hợp mặc đi học, đi chơi dạo phố và du lịch thời tiết se lạnh mùa đông."
        ),
        "tag_ids": [1, 4, 6, 11, 18, 19, 23],
        "size_chart": WOMEN_TOP_CHART,
    },
    "quan-ong-rong-vai-linen-tu-nhien": {
        "ai_context": (
            "Quần ống rộng nữ vải linen tự nhiên mát nhẹ, cạp lưng thoải mái giúp che khuyết điểm chân, "
            "thoáng khí lý tưởng cho mùa hè, đi làm, dạo phố hoặc du lịch biển."
        ),
        "tag_ids": [1, 3, 5, 11, 17, 22, 24],
        "size_chart": WOMEN_BOTTOM_CHART,
    },
    "chan-vay-midi-xep-ly-thanh-lich": {
        "ai_context": (
            "Chân váy midi xếp ly nữ dài qua gối thanh lịch, chất vải đứng phom ít nhăn, "
            "tôn dáng nhẹ nhàng khi đi làm công sở, dự tiệc nhẹ hoặc dạo phố cuối tuần."
        ),
        "tag_ids": [2, 5, 8, 11, 17, 19, 20],
        "size_chart": WOMEN_BOTTOM_CHART[:2],
    },
    "ao-thun-co-tron-vai-day-co-ban": {
        "ai_context": (
            "Áo thun nam cổ tròn cotton chải kỹ dày dặn thấm hút tốt, cổ bo chắc chắn không bai dão, "
            "phom tối giản dễ mặc ở nhà, đi học, đi chơi năng động và mùa hè."
        ),
        "tag_ids": [1, 3, 6, 11, 18, 19, 21, 22],
        "size_chart": MEN_TOP_CHART,
    },
    "ao-len-co-tron-det-kim-mem-mai": {
        "ai_context": (
            "Áo len nam dệt kim pha lông cừu mềm mại, không gây ngứa hay châm chích da, "
            "giữ nhiệt tốt cho mùa đông, phong cách trưởng thành thanh lịch mặc đi làm hoặc layer ngoài sơ mi."
        ),
        "tag_ids": [1, 4, 5, 8, 11, 17, 23],
        "size_chart": MEN_TOP_CHART[:2],
    },
    "quan-kaki-chinos-co-gian-nhe": {
        "ai_context": (
            "Quần kaki chinos nam cotton pha spandex co giãn nhẹ, ống đứng gọn gàng lịch sự, "
            "thoải mái khi vận động cả ngày, hợp mặc đi làm công sở, đi học hoặc gặp đối tác."
        ),
        "tag_ids": [1, 5, 8, 11, 17, 18, 19],
        "size_chart": MEN_BOTTOM_CHART,
    },
    "tui-tote-vai-canvas-huu-co": {
        "ai_context": (
            "Túi tote vải canvas cotton hữu cơ dày dặn bền chắc, đựng vừa laptop 14 inch và sách vở, "
            "phụ kiện tối giản tiện dụng hằng ngày cho đi học, đi làm và dạo phố."
        ),
        "tag_ids": [1, 6, 11, 18, 19],
        "size_chart": BAG_FREESIZE_CHART,
    },
}


async def run_cleanup(dry_run: bool) -> None:
    for slug, cfg in SEEDED_PRODUCT_METADATA.items():
        chart_errors = validate_size_chart_rows(cfg["size_chart"])
        if chart_errors:
            raise ValueError(f"Size chart không hợp lệ cho '{slug}': {chart_errors}")

    async with AsyncSessionLocal() as db:
        valid_tag_ids = set(
            (await db.execute(select(StyleTag.id))).scalars().all()
        )

        # 1. Xóa hẳn sản phẩm test không có đơn hàng
        to_delete = (
            await db.execute(
                select(Product)
                .where(Product.id.in_(DELETE_TEST_PRODUCT_IDS))
                .order_by(Product.id.asc())
            )
        ).scalars().all()

        deleted_ids: list[int] = []
        for prod in to_delete:
            order_cnt = (
                await db.execute(
                    select(func.count(OrderItem.id)).where(OrderItem.product_id == prod.id)
                )
            ).scalar_one()
            if order_cnt > 0:
                print(
                    f"[SKIP DELETE] SP ID {prod.id} ({prod.name}) đang có {order_cnt} dòng order_items -> chuyển HIDDEN thay vì xóa."
                )
                prod.status = "HIDDEN"
                continue
            print(f"[DELETE] SP ID {prod.id}: {prod.name} (price={float(prod.price):g}, order_items=0)")
            deleted_ids.append(prod.id)

        if deleted_ids:
            await db.execute(delete(Product).where(Product.id.in_(deleted_ids)))

        # 2. Chuyển HIDDEN các sản phẩm test đã dính lịch sử đơn hàng
        to_hide = (
            await db.execute(
                select(Product)
                .where(Product.id.in_(HIDE_TEST_PRODUCT_IDS))
                .order_by(Product.id.asc())
            )
        ).scalars().all()
        for prod in to_hide:
            if prod.status != "HIDDEN":
                print(f"[HIDE] SP ID {prod.id}: {prod.name} ({prod.status} -> HIDDEN)")
                prod.status = "HIDDEN"
            else:
                print(f"[OK HIDDEN] SP ID {prod.id}: {prod.name} đã ở trạng thái HIDDEN")

        # 3. Xóa danh mục test thừa nếu không còn sản phẩm nào tham chiếu
        test_cat = (
            await db.execute(
                select(Category).where(Category.id == DELETE_TEST_CATEGORY_ID)
            )
        ).scalar_one_or_none()
        if test_cat and (test_cat.slug or "").startswith("test-cat-"):
            cat_prod_cnt = (
                await db.execute(
                    select(func.count(Product.id)).where(Product.category_id == test_cat.id)
                )
            ).scalar_one()
            if cat_prod_cnt == 0:
                print(f"[DELETE CATEGORY] ID {test_cat.id}: {test_cat.name} ({test_cat.slug})")
                await db.delete(test_cat)

        # 4. Nạp AI context + size_chart + style_tags cho 8 SP chính thức
        seeded_products = (
            await db.execute(
                select(Product)
                .where(Product.slug.in_(list(SEEDED_PRODUCT_METADATA.keys())))
                .options(selectinload(Product.variants))
                .order_by(Product.id.asc())
            )
        ).scalars().all()

        for prod in seeded_products:
            cfg = SEEDED_PRODUCT_METADATA[prod.slug]
            target_tags = [tid for tid in cfg["tag_ids"] if tid in valid_tag_ids]

            meta = (
                await db.execute(
                    select(ProductAiMetadata).where(ProductAiMetadata.product_id == prod.id)
                )
            ).scalar_one_or_none()
            if meta is None:
                db.add(
                    ProductAiMetadata(
                        product_id=prod.id,
                        ai_context=cfg["ai_context"],
                        size_chart=cfg["size_chart"],
                    )
                )
            else:
                meta.ai_context = cfg["ai_context"]
                meta.size_chart = cfg["size_chart"]

            variant_ids = [v.id for v in prod.variants]
            if variant_ids:
                await db.execute(
                    delete(ProductVariantTag).where(
                        ProductVariantTag.variant_id.in_(variant_ids)
                    )
                )
                for vid in variant_ids:
                    for tid in target_tags:
                        db.add(ProductVariantTag(variant_id=vid, tag_id=tid))

            print(
                f"[UPSERT AI] SP ID {prod.id} ({prod.name}): {len(variant_ids)} biến thể × {len(target_tags)} tags, "
                f"{len(cfg['size_chart'])} dòng size_chart"
            )

        # 5. Đảm bảo các trang chính sách CMS mặc định tồn tại để AI & Storefront sử dụng
        default_cms_pages = [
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
        ]
        for page_data in default_cms_pages:
            existing_page = (
                await db.execute(select(CmsPage).where(CmsPage.slug == page_data["slug"]))
            ).scalar_one_or_none()
            if existing_page is None:
                db.add(
                    CmsPage(
                        slug=page_data["slug"],
                        title=page_data["title"],
                        content=page_data["content"],
                        status="PUBLISHED",
                    )
                )
                print(f"[SEED CMS] /{page_data['slug']}: {page_data['title']}")

        if dry_run:
            await db.rollback()
            print("DRY-RUN hoàn tất: Đã rollback, DB chưa bị thay đổi.")
        else:
            await db.commit()
            print("COMMIT thành công! Hãy chạy `python seed_embeddings.py` để đồng bộ lại vector.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Dọn dẹp sản phẩm test và nạp AI metadata cho 8 sản phẩm chính thức."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Chỉ kiểm tra và in ra các thay đổi dự kiến rồi rollback.",
    )
    args = parser.parse_args()
    asyncio.run(run_cleanup(dry_run=args.dry_run))


if __name__ == "__main__":
    main()
