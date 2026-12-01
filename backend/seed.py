import asyncio
from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.models.product import Category # Thêm import Category
from app.core.security import get_password_hash
from app.services.ai_seed import seed_style_tags
from sqlalchemy import select, text

async def seed_data():
    async with AsyncSessionLocal() as db:
        # 1. TẠO ADMIN
        stmt = select(User).where(User.email == "admin@muji.com")
        result = await db.execute(stmt)
        admin = result.scalar_one_or_none()

        if not admin:
            print("Đang tạo tài khoản Admin mẫu...")
            new_admin = User(
                email="admin@muji.com",
                hashed_password=get_password_hash("admin123"), # Mật khẩu: admin123
                fullname="Quản Trị Viên",
                phone="0999999999",
                role="admin",
                is_active=True,
                is_verified=True
            )
            db.add(new_admin)
            print("Tạo Admin thành công! (admin@muji.com / admin123)")
        else:
            print("Tài khoản Admin đã tồn tại, bỏ qua.")

        # 2. NẠP DANH MỤC (CATEGORIES)
        print("Đang nạp danh mục...")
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
            # Kiểm tra xem danh mục đã tồn tại chưa (dựa vào id)
            stmt_cat = select(Category).where(Category.id == cat["id"])
            res_cat = await db.execute(stmt_cat)
            if not res_cat.scalar_one_or_none():
                new_cat = Category(
                    id=cat["id"],
                    name=cat["name"],
                    slug=cat["slug"],
                    parent_id=cat["parent_id"],
                    status="ACTIVE"
                )
                db.add(new_cat)
        
        await db.execute(text("SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));"))
        await db.commit()
        print("Nạp danh mục hoàn tất!")

        print("Đang nạp 26 style_tags (gồm 5 cặp đối lập)...")
        await seed_style_tags(db)
        print("Nạp style_tags hoàn tất!")

if __name__ == "__main__":
    print("Bắt đầu chạy seed data...")
    asyncio.run(seed_data())
    print("Hoàn tất toàn bộ!")