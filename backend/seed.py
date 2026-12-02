import asyncio
from sqlalchemy import select, text

from app.core.database import AsyncSessionLocal, init_db
from app.core.security import get_password_hash
from app.models.product import (
    Category,
    Collection,
    CollectionProduct,
    Product,
    ProductImage,
    ProductVariant,
)
from app.models.user import User
from app.services.ai_seed import seed_style_tags

SAMPLE_PRODUCTS: list[dict] = [
    {
        "category_id": 4,  # Nữ - Áo
        "name": "Áo Sơ Mi Cotton Oxford Dáng Suông",
        "slug": "ao-so-mi-cotton-oxford-dang-suong",
        "material": "100% Cotton hữu cơ",
        "price": 590000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo sơ mi vải Cotton Oxford thoáng khí, phom suông tối giản dễ phối khi đi làm hoặc dạo phố.",
        "image_url": "https://images.unsplash.com/photo-1598033129183-c4f50c736f10?w=900&q=80",
        "variants": [
            {"color": "Trắng", "size": "S", "sku": "SEED-NU-AO-1-S", "stock": 18},
            {"color": "Trắng", "size": "M", "sku": "SEED-NU-AO-1-M", "stock": 25},
            {"color": "Xanh nhạt", "size": "L", "sku": "SEED-NU-AO-1-L", "stock": 12},
        ],
    },
    {
        "category_id": 4,  # Nữ - Áo
        "name": "Áo Khoác Nỉ Có Mũ Giữ Ấm",
        "slug": "ao-khoac-ni-co-mu-giu-am",
        "material": "Nỉ Cotton dày dặn",
        "price": 890000,
        "is_new": True,
        "is_sale": True,
        "discount_percent": 15,
        "description": "Áo khoác chất liệu nỉ cotton ấm áp, mềm mịn không gây kích ứng da cho ngày se lạnh.",
        "image_url": "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=80",
        "variants": [
            {"color": "Be", "size": "S", "sku": "SEED-NU-AO-2-S", "stock": 14},
            {"color": "Be", "size": "M", "sku": "SEED-NU-AO-2-M", "stock": 20},
            {"color": "Xám", "size": "L", "sku": "SEED-NU-AO-2-L", "stock": 10},
        ],
    },
    {
        "category_id": 5,  # Nữ - Quần
        "name": "Quần Ống Rộng Vải Linen Tự Nhiên",
        "slug": "quan-ong-rong-vai-linen-tu-nhien",
        "material": "Linen tự nhiên",
        "price": 750000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Quần ống suông rộng rãi, thấm hút mồ hôi tốt, phù hợp mặc hằng ngày và du lịch mùa hè.",
        "image_url": "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=900&q=80",
        "variants": [
            {"color": "Be", "size": "S", "sku": "SEED-NU-QN-1-S", "stock": 16},
            {"color": "Be", "size": "M", "sku": "SEED-NU-QN-1-M", "stock": 22},
            {"color": "Đen", "size": "L", "sku": "SEED-NU-QN-1-L", "stock": 15},
        ],
    },
    {
        "category_id": 6,  # Nữ - Váy
        "name": "Chân Váy Midi Xếp Ly Thanh Lịch",
        "slug": "chan-vay-midi-xep-ly-thanh-lich",
        "material": "Polyester pha Cotton",
        "price": 820000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 20,
        "description": "Chân váy dài qua gối xếp ly nhẹ nhàng, giữ phom tốt khi di chuyển hoặc ngồi văn phòng.",
        "image_url": "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=900&q=80",
        "variants": [
            {"color": "Đen", "size": "S", "sku": "SEED-NU-VY-1-S", "stock": 12},
            {"color": "Nâu", "size": "M", "sku": "SEED-NU-VY-1-M", "stock": 15},
        ],
    },
    {
        "category_id": 8,  # Nam - Áo
        "name": "Áo Thun Cổ Tròn Vải Dày Cơ Bản",
        "slug": "ao-thun-co-tron-vai-day-co-ban",
        "material": "100% Cotton chải kỹ",
        "price": 350000,
        "is_new": True,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Áo thun nam cơ bản cổ bo chắc chắn, không bai dão, mặc thoải mái trong mọi hoạt động.",
        "image_url": "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=80",
        "variants": [
            {"color": "Trắng", "size": "M", "sku": "SEED-NAM-AO-1-M", "stock": 30},
            {"color": "Đen", "size": "L", "sku": "SEED-NAM-AO-1-L", "stock": 28},
            {"color": "Xanh navy", "size": "XL", "sku": "SEED-NAM-AO-1-XL", "stock": 16},
        ],
    },
    {
        "category_id": 8,  # Nam - Áo
        "name": "Áo Len Cổ Tròn Dệt Kim Mềm Mại",
        "slug": "ao-len-co-tron-det-kim-mem-mai",
        "material": "Len lông cừu pha",
        "price": 980000,
        "is_new": False,
        "is_sale": True,
        "discount_percent": 10,
        "description": "Áo len dệt kim giữ nhiệt tốt cho mùa đông, kiểu dáng tối giản dễ mặc lớp trong áo khoác.",
        "image_url": "https://images.unsplash.com/photo-1620799140408-edc6dcb6d633?w=900&q=80",
        "variants": [
            {"color": "Nâu", "size": "M", "sku": "SEED-NAM-AO-2-M", "stock": 14},
            {"color": "Xám", "size": "L", "sku": "SEED-NAM-AO-2-L", "stock": 12},
        ],
    },
    {
        "category_id": 9,  # Nam - Quần
        "name": "Quần Kaki Chinos Co Giãn Nhẹ",
        "slug": "quan-kaki-chinos-co-gian-nhe",
        "material": "Kaki Cotton Spandex",
        "price": 690000,
        "is_new": False,
        "is_sale": False,
        "discount_percent": 0,
        "description": "Quần kaki nam dáng gọn gàng, co giãn nhẹ, thích hợp đi làm công sở và gặp gỡ đối tác.",
        "image_url": "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=900&q=80",
        "variants": [
            {"color": "Be", "size": "M", "sku": "SEED-NAM-QN-1-M", "stock": 20},
            {"color": "Xanh navy", "size": "L", "sku": "SEED-NAM-QN-1-L", "stock": 18},
            {"color": "Đen", "size": "XL", "sku": "SEED-NAM-QN-1-XL", "stock": 10},
        ],
    },
    {
        "category_id": 3,  # Phụ Kiện
        "name": "Túi Tote Vải Canvas Hữu Cơ",
        "slug": "tui-tote-vai-canvas-huu-co",
        "material": "Canvas Cotton dày",
        "price": 290000,
        "is_new": True,
        "is_sale": True,
        "discount_percent": 25,
        "description": "Túi tote vải mộc tối giản đựng vừa laptop 14 inch, bền bỉ cho đi học và đi làm mỗi ngày.",
        "image_url": "https://images.unsplash.com/photo-1544816155-12df9643f363?w=900&q=80",
        "variants": [
            {"color": "Trắng ngà", "size": "FreeSize", "sku": "SEED-PK-1-FS", "stock": 35},
            {"color": "Đen", "size": "FreeSize", "sku": "SEED-PK-2-FS", "stock": 25},
        ],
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
) -> None:
    existing = (await db.execute(select(User).where(User.email == email))).scalar_one_or_none()
    if existing:
        print(f"Tài khoản {email} đã tồn tại, bỏ qua.")
        return
    db.add(
        User(
            email=email,
            hashed_password=get_password_hash(password),
            fullname=fullname,
            phone=phone,
            role=role,
            is_active=True,
            is_verified=True,
        )
    )
    print(f"Tạo tài khoản {role} thành công: {email} / {password}")


async def seed_data() -> None:
    await init_db()

    async with AsyncSessionLocal() as db:
        # 1. TÀI KHOẢN TEST (Admin & Customer)
        await _ensure_user(
            db,
            email="admin@muji.com",
            password="admin123",
            fullname="Quản Trị Viên",
            phone="0999999999",
            role="admin",
        )
        await _ensure_user(
            db,
            email="customer@muji.com",
            password="123456",
            fullname="Khách Hàng Mẫu",
            phone="0988888888",
            role="customer",
        )

        # 2. DANH MỤC (CATEGORIES)
        print("Đang kiểm tra & nạp danh mục...")
        categories_data = [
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

        for cat in categories_data:
            existing_cat = (
                await db.execute(select(Category).where(Category.id == cat["id"]))
            ).scalar_one_or_none()
            if not existing_cat:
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
        await db.execute(
            text("SELECT setval('categories_id_seq', COALESCE((SELECT MAX(id) FROM categories), 1));")
        )

        # 3. SẢN PHẨM MẪU ĐỦ DANH MỤC (chỉ thêm nếu chưa có slug)
        created_products = 0
        for item in SAMPLE_PRODUCTS:
            existing_prod = (
                await db.execute(select(Product).where(Product.slug == item["slug"]))
            ).scalar_one_or_none()
            if existing_prod:
                continue

            prod = Product(
                category_id=item["category_id"],
                name=item["name"],
                slug=item["slug"],
                material=item["material"],
                price=item["price"],
                is_new=item["is_new"],
                is_sale=item["is_sale"],
                discount_percent=item["discount_percent"],
                description=item["description"],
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
            for v in item["variants"]:
                sku_exists = (
                    await db.execute(select(ProductVariant).where(ProductVariant.sku == v["sku"]))
                ).scalar_one_or_none()
                if not sku_exists:
                    db.add(
                        ProductVariant(
                            product_id=prod.id,
                            color=v["color"],
                            size=v["size"],
                            sku=v["sku"],
                            stock=v["stock"],
                            status="ACTIVE",
                        )
                    )
            created_products += 1

        await db.commit()
        print(f"Đã thêm mới {created_products} sản phẩm mẫu (tổng bộ mẫu: {len(SAMPLE_PRODUCTS)}).")

        # 4. BỘ SƯU TẬP MẪU (COLLECTIONS)
        sample_col = (
            await db.execute(select(Collection).where(Collection.slug == "thu-dong-toi-gian"))
        ).scalar_one_or_none()
        if not sample_col:
            sample_col = Collection(
                eyebrow="Bộ sưu tập",
                title="Thu Đông Tối Giản 2026",
                slug="thu-dong-toi-gian",
                description="Các thiết kế chất liệu tự nhiên, ấm áp và dễ phối cho mùa Thu Đông.",
                status="ACTIVE",
                sort_order=1,
            )
            db.add(sample_col)
            await db.flush()
            active_prods = (
                await db.execute(
                    select(Product).where(Product.status == "ACTIVE").order_by(Product.id.desc()).limit(6)
                )
            ).scalars().all()
            for idx, p in enumerate(active_prods, start=1):
                db.add(
                    CollectionProduct(
                        collection_id=sample_col.id,
                        product_id=p.id,
                        sort_order=idx,
                    )
                )
            await db.commit()
            print("Đã tạo Bộ sưu tập mẫu: Thu Đông Tối Giản 2026 (/collections/thu-dong-toi-gian).")

        print("Đang nạp style_tags mặc định...")
        await seed_style_tags(db)
        print("Hoàn tất seed dữ liệu!")


if __name__ == "__main__":
    print("Bắt đầu chạy seed data...")
    asyncio.run(seed_data())
