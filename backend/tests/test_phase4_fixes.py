from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
import sys
import unittest
from urllib.parse import urlencode
import uuid
from unittest.mock import patch

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import HTTPException
import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from starlette.requests import Request

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.api.deps import get_current_user, get_db
from app.api.v1.endpoints.ai_client import ChatRequest, SizeAdviceRequest, ai_stylist_chat, size_advice_endpoint
from app.api.v1.endpoints.orders import admin_update_order_status, cancel_my_order, create_order, vnpay_callback
from app.api.v1.endpoints.products import delete_product, get_product_detail
from app.api.v1.endpoints.returns import (
    admin_approve_return,
    admin_mark_picked_up,
    admin_mark_received,
    admin_refund_return,
    request_order_return,
    update_return_schedule,
)
from app.api.v1.endpoints.reviews import get_my_reviewable_items
from app.api.v1.endpoints.users import change_password
from app.core.config import settings
from app.core.database import engine, init_db
from app.core.security import create_access_token
from app.main import app
from app.models.order import Order, OrderItem, OrderReturn, ProductDestroyedLog
from app.models.product import Cart, CartItem, Category, Product, ProductVariant
from app.models.site import CmsPage
from app.models.user import User
from app.schemas.order import (
    OrderCreate,
    OrderReturnCreate,
    OrderReturnRefundRequest,
    OrderReturnScheduleUpdate,
    OrderStatusUpdate,
    VnpayCallbackRequest,
)
from app.schemas.user import ChangePasswordRequest
from app.services.order_ttl import expire_abandoned_vnpay_orders, run_vnpay_ttl_job


def _make_request(path: str = "/api/v1/ai/chat") -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": path,
            "headers": [],
            "client": ("127.0.0.1", 50002),
        }
    )


class _Creds:
    def __init__(self, token: str) -> None:
        self.credentials = token


class Phase4FixesAndConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        await engine.dispose()
        await init_db()
        await engine.dispose()
        self.engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)
        self.SessionLocal = async_sessionmaker(self.engine, class_=AsyncSession, expire_on_commit=False)
        self.suffix = uuid.uuid4().hex[:8]
        self.created_user_ids: list[int] = []
        self.created_product_ids: list[int] = []
        self.created_category_ids: list[int] = []
        self.created_page_ids: list[int] = []

    async def asyncTearDown(self) -> None:
        async with self.SessionLocal() as db:
            for pid in self.created_product_ids:
                logs = (
                    await db.execute(select(ProductDestroyedLog).where(ProductDestroyedLog.product_id == pid))
                ).scalars().all()
                for lg in logs:
                    await db.delete(lg)
            for uid in self.created_user_ids:
                from app.models.user import Address

                addrs = (await db.execute(select(Address).where(Address.user_id == uid))).scalars().all()
                for ad in addrs:
                    await db.delete(ad)
                u = (await db.execute(select(User).where(User.id == uid))).scalar_one_or_none()
                if u:
                    await db.delete(u)
            for pid in self.created_product_ids:
                p = (await db.execute(select(Product).where(Product.id == pid))).scalar_one_or_none()
                if p:
                    await db.delete(p)
            for cid in self.created_category_ids:
                c = (await db.execute(select(Category).where(Category.id == cid))).scalar_one_or_none()
                if c:
                    await db.delete(c)
            for pg_id in self.created_page_ids:
                pg = (await db.execute(select(CmsPage).where(CmsPage.id == pg_id))).scalar_one_or_none()
                if pg:
                    await db.delete(pg)
            await db.commit()
        await self.engine.dispose()

    async def _seed_user(self, role: str = "customer") -> User:
        from app.core.security import get_password_hash

        async with self.SessionLocal() as db:
            u = User(
                email=f"p4_{role}_{self.suffix}_{uuid.uuid4().hex[:4]}@example.com",
                hashed_password=get_password_hash("123456"),
                fullname=f"P4 {role}",
                role=role,
                is_active=True,
                is_verified=True,
                token_version=0,
            )
            db.add(u)
            await db.commit()
            await db.refresh(u)
            self.created_user_ids.append(u.id)
            return u

    async def _seed_product(self, stock: int = 1, price: float = 300_000.0) -> tuple[Product, ProductVariant]:
        async with self.SessionLocal() as db:
            cat = Category(name=f"P4 Cat {self.suffix}", slug=f"p4-cat-{self.suffix}-{uuid.uuid4().hex[:4]}", status="ACTIVE")
            db.add(cat)
            await db.flush()
            self.created_category_ids.append(cat.id)

            prod = Product(
                category_id=cat.id,
                name=f"Áo P4 {self.suffix}",
                slug=f"ao-p4-{self.suffix}-{uuid.uuid4().hex[:4]}",
                price=price,
                status="ACTIVE",
            )
            db.add(prod)
            await db.flush()
            self.created_product_ids.append(prod.id)

            var = ProductVariant(
                product_id=prod.id,
                color="Trắng",
                size="M",
                sku=f"SKU-P4-{self.suffix}-{uuid.uuid4().hex[:4]}",
                stock=stock,
                status="ACTIVE",
            )
            db.add(var)
            await db.commit()
            await db.refresh(prod)
            await db.refresh(var)
            return prod, var

    # ----------------------------------------------------------
    # Lỗi 1 & 18: Concurrency - 2 request cùng tạo đơn (double-click & oversell stock=1)
    # ----------------------------------------------------------
    async def test_01_concurrency_double_click_create_order_and_stock_1_oversell(self) -> None:
        user1 = await self._seed_user("customer")
        user2 = await self._seed_user("customer")
        prod, var = await self._seed_product(stock=1)

        # Case A: Cùng 1 user double-click 2 request create_order song song -> chỉ 1 đơn được tạo
        async with self.SessionLocal() as db:
            cart1 = Cart(user_id=user1.id)
            db.add(cart1)
            await db.flush()
            db.add(CartItem(cart_id=cart1.id, product_id=prod.id, size="M", color="Trắng", quantity=1))
            await db.commit()

        async def _place_for(uid: int) -> str:
            async with self.SessionLocal() as db:
                u = (await db.execute(select(User).where(User.id == uid))).scalar_one()
                try:
                    await create_order(
                        OrderCreate(
                            receiver_name="Test",
                            phone="0901234567",
                            shipping_address="HCM",
                            payment_method="COD",
                        ),
                        _make_request(),
                        u,
                        db,
                    )
                    return "OK"
                except HTTPException as exc:
                    return f"ERR:{exc.status_code}"

        res_double = await asyncio.gather(_place_for(user1.id), _place_for(user1.id))
        self.assertEqual(sorted(res_double), ["ERR:400", "OK"])

        async with self.SessionLocal() as db:
            v_after = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            self.assertEqual(v_after.stock, 0)
            v_after.stock = 1
            cart2 = Cart(user_id=user2.id)
            db.add(cart2)
            await db.flush()
            db.add(CartItem(cart_id=cart2.id, product_id=prod.id, size="M", color="Trắng", quantity=1))
            cart1_reload = (await db.execute(select(Cart).where(Cart.user_id == user1.id))).scalar_one()
            db.add(CartItem(cart_id=cart1_reload.id, product_id=prod.id, size="M", color="Trắng", quantity=1))
            await db.commit()

        # Case B: 2 user khác nhau tranh nhau món cuối cùng (stock=1) -> chỉ 1 người mua được
        res_race = await asyncio.gather(_place_for(user1.id), _place_for(user2.id))
        self.assertEqual(sorted(res_race), ["ERR:400", "OK"])
        async with self.SessionLocal() as db:
            v_final = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            self.assertEqual(v_final.stock, 0)

    # ----------------------------------------------------------
    # Lỗi 2 & 3: Concurrent cancel/vnpay_callback & concurrent refund/mark_received
    # ----------------------------------------------------------
    async def test_02_03_concurrent_restore_and_double_refund_blocked(self) -> None:
        admin = await self._seed_user("admin")
        customer = await self._seed_user("customer")
        prod, var = await self._seed_product(stock=10)

        async with self.SessionLocal() as db:
            o = Order(
                order_code=f"ORD-CONC-{self.suffix}",
                user_id=customer.id,
                receiver_name="KH",
                phone="0901112222",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="VNPAY",
                payment_status="UNPAID",
                status="PENDING",
                vnpay_txn_ref=f"VNP-{self.suffix}",
                stock_restored=False,
            )
            db.add(o)
            await db.flush()
            db.add(
                OrderItem(
                    order_id=o.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Trắng",
                    unit_price=300_000,
                    quantity=2,
                    subtotal=600_000,
                )
            )
            var_row = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            var_row.stock -= 2
            await db.commit()
            order_id = o.id

        async def _call_fail_vnpay() -> str:
            async with self.SessionLocal() as db:
                u = (await db.execute(select(User).where(User.id == customer.id))).scalar_one()
                await vnpay_callback(
                    VnpayCallbackRequest(order_id=order_id, txn_ref=f"VNP-{self.suffix}", success=False),
                    u,
                    db,
                )
                return "OK"

        async def _call_cancel() -> str:
            async with self.SessionLocal() as db:
                u = (await db.execute(select(User).where(User.id == customer.id))).scalar_one()
                try:
                    await cancel_my_order(order_id, u, db)
                    return "OK"
                except HTTPException as exc:
                    return f"ERR:{exc.status_code}"

        await asyncio.gather(_call_fail_vnpay(), _call_cancel())
        async with self.SessionLocal() as db:
            v_after = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            self.assertEqual(v_after.stock, 10)  # Hoàn kho đúng 1 lần (+2), tuyệt đối không thành 12

        # Concurrent refund_return trên 1 OrderReturn ở trạng thái RECEIVED -> 1 thành công, 1 bị chặn 400
        async with self.SessionLocal() as db:
            o2 = Order(
                order_code=f"ORD-REF-{self.suffix}",
                user_id=customer.id,
                receiver_name="KH",
                phone="0901112222",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="COD",
                payment_status="PAID",
                status="COMPLETED",
            )
            db.add(o2)
            await db.flush()
            ret = OrderReturn(
                order_id=o2.id,
                user_id=customer.id,
                return_status="RECEIVED",
                reason="Lỗi đường may",
                stock_restored=True,
            )
            db.add(ret)
            await db.commit()
            ret_id = ret.id

        async def _do_refund() -> str:
            async with self.SessionLocal() as db:
                adm = (await db.execute(select(User).where(User.id == admin.id))).scalar_one()
                try:
                    await admin_refund_return(
                        ret_id,
                        OrderReturnRefundRequest(refund_amount=300_000, refund_note="Hoàn tiền"),
                        adm,
                        db,
                    )
                    return "OK"
                except HTTPException as exc:
                    return f"ERR:{exc.status_code}"

        ref_res = await asyncio.gather(_do_refund(), _do_refund())
        self.assertEqual(sorted(ref_res), ["ERR:400", "OK"])

    # ----------------------------------------------------------
    # Lỗi 4 (Phụ lục A): Soft delete, 409 confirm, auto cancel+refund, destroyed_qty & review DELETED
    # ----------------------------------------------------------
    async def test_04_soft_delete_product_lifecycle_reviews_and_destroyed_log(self) -> None:
        admin = await self._seed_user("admin")
        customer = await self._seed_user("customer")
        prod, var = await self._seed_product(stock=10)

        async with self.SessionLocal() as db:
            # 1 đơn PENDING đã PAID (TH A), 1 đơn SHIPPING (TH B/C) tiếp tục giao rồi hoàn hàng sau khi xóa SP
            o_pending = Order(
                order_code=f"ORD-PEND-{self.suffix}",
                user_id=customer.id,
                receiver_name="KH",
                phone="0900000001",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="VNPAY",
                payment_status="PAID",
                status="PENDING",
                stock_restored=False,
            )
            o_ship = Order(
                order_code=f"ORD-SHIP-{self.suffix}",
                user_id=customer.id,
                receiver_name="KH",
                phone="0900000001",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="COD",
                payment_status="UNPAID",
                status="SHIPPING",
                stock_restored=False,
            )
            db.add_all([o_pending, o_ship])
            await db.flush()
            db.add_all([
                OrderItem(
                    order_id=o_pending.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Trắng",
                    unit_price=300_000,
                    quantity=2,
                    subtotal=600_000,
                ),
                OrderItem(
                    order_id=o_ship.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Trắng",
                    unit_price=300_000,
                    quantity=1,
                    subtotal=300_000,
                ),
            ])
            v_row = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            v_row.stock = 7
            await db.commit()

            # Gọi xóa chưa confirm -> phải trả 409 (liệt kê cả PENDING & SHIPPING)
            resp_409 = await delete_product(prod.id, confirm=False, db=db, _=admin)
            self.assertIsNotNone(resp_409)
            self.assertEqual(resp_409.status_code, 409)

            # Gọi xóa có confirm=True -> soft delete + hủy đơn PENDING + giữ nguyên đơn SHIPPING
            await delete_product(prod.id, confirm=True, db=db, _=admin)

            p_after = (await db.execute(select(Product).where(Product.id == prod.id))).scalar_one()
            self.assertIsNotNone(p_after.deleted_at)
            self.assertEqual(p_after.status, "ACTIVE")  # Không đụng status khi soft delete

            # GET /products/{id} -> 404
            with self.assertRaises(HTTPException) as ctx:
                await get_product_detail(prod.id, db=db)
            self.assertEqual(ctx.exception.status_code, 404)

            # Đơn PENDING -> CANCELLED + cancel_reason + stock restored (+2 -> 9) + OrderReturn REFUNDED
            op_after = (await db.execute(select(Order).where(Order.id == o_pending.id))).scalar_one()
            self.assertEqual(op_after.status, "CANCELLED")
            self.assertEqual(op_after.cancel_reason, "Sản phẩm không còn tồn tại")
            v_after = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            self.assertEqual(v_after.stock, 9)
            auto_ret = (
                await db.execute(select(OrderReturn).where(OrderReturn.order_id == o_pending.id))
            ).scalar_one_or_none()
            self.assertIsNotNone(auto_ret)
            self.assertEqual(auto_ret.return_status, "REFUNDED")
            self.assertEqual(float(auto_ret.refund_amount), 300_000.0)

            # Đơn SHIPPING vẫn giữ trạng thái SHIPPING và được giao thành công -> COMPLETED
            os_after = (await db.execute(select(Order).where(Order.id == o_ship.id))).scalar_one()
            self.assertEqual(os_after.status, "SHIPPING")
            await admin_update_order_status(o_ship.id, OrderStatusUpdate(status="COMPLETED"), admin, db)

            # GET /reviews/me vẫn giữ SP đã xóa với product_status='DELETED'
            rev_items = await get_my_reviewable_items(customer, db)
            deleted_rev = next((r for r in rev_items if r.order_id == o_ship.id and r.product_id == prod.id), None)
            self.assertIsNotNone(deleted_rev)
            self.assertEqual(deleted_rev.product_status, "DELETED")

            # Hoàn hàng đầy đủ qua endpoint cho đơn vừa hoàn thành sau khi xóa SP -> destroyed_qty & log, KHÔNG cộng stock
            ret_res = await request_order_return(
                o_ship.id,
                OrderReturnCreate(reason="Khách hoàn hàng SP đã xóa sau khi nhận"),
                customer,
                db,
            )
            await admin_approve_return(ret_res.id, admin, db)
            tomorrow = (datetime.now(timezone(timedelta(hours=7))) + timedelta(days=1)).date()
            await update_return_schedule(
                ret_res.id,
                OrderReturnScheduleUpdate(
                    pickup_address="123 Lê Lợi, Q1, TP.HCM",
                    pickup_date=tomorrow,
                    pickup_time_slot="09:00 - 12:00",
                    bank_name="VCB",
                    bank_account_number="0123456789",
                    bank_account_holder="NGUYEN VAN A",
                ),
                customer,
                db,
            )
            await admin_mark_picked_up(ret_res.id, admin, db)
            await admin_mark_received(ret_res.id, admin, db)

            await db.refresh(v_after)
            await db.refresh(p_after)
            self.assertEqual(v_after.stock, 9)  # Không tăng lên 10
            self.assertEqual(p_after.destroyed_qty, 1)
            dlog = (
                await db.execute(select(ProductDestroyedLog).where(ProductDestroyedLog.product_id == prod.id))
            ).scalar_one_or_none()
            self.assertIsNotNone(dlog)
            self.assertEqual(dlog.reason, "HOAN_HANG_SP_DA_XOA")

    # ----------------------------------------------------------
    # Lỗi 5, 7, 8, 9, 10
    # ----------------------------------------------------------
    async def test_05_07_08_09_10_validation_ttl_jwt_policy_and_gender_size(self) -> None:
        # Lỗi 5: /ai/size-advice chặn khi thiếu cân nặng và không có số đo vòng
        async with self.SessionLocal() as db:
            with self.assertRaises(HTTPException) as exc_hw:
                await size_advice_endpoint(SizeAdviceRequest(height_cm=178, weight_kg=None), db=db)
            self.assertEqual(exc_hw.exception.status_code, 400)

            # Thiếu cân nặng nhưng CÓ vòng ngực -> tính theo vòng ngực, bmi=None
            ok_chest = await size_advice_endpoint(
                SizeAdviceRequest(height_cm=178, weight_kg=None, chest_cm=96, product_type="TOP"),
                db=db,
            )
            assert ok_chest is not None
            self.assertIsNone(ok_chest.bmi)
            self.assertIn("số đo vòng", ok_chest.warning or "")

            # Lỗi 10: Phân biệt size Nam vs Nữ với cùng số đo 164cm / 55kg
            male_res = await size_advice_endpoint(
                SizeAdviceRequest(height_cm=164, weight_kg=55, gender="male"), db=db
            )
            female_res = await size_advice_endpoint(
                SizeAdviceRequest(height_cm=164, weight_kg=55, gender="female"), db=db
            )
            assert male_res is not None and female_res is not None
            self.assertEqual(male_res.recommended_size, "S")
            self.assertEqual(female_res.recommended_size, "M")

        # Lỗi 7: TTL tự hủy đơn VNPAY PENDING + UNPAID > 30 phút & hoàn kho
        customer = await self._seed_user("customer")
        prod, var = await self._seed_product(stock=4)
        async with self.SessionLocal() as db:
            old_order = Order(
                order_code=f"ORD-TTL-{self.suffix}",
                user_id=customer.id,
                receiver_name="TTL",
                phone="0901234567",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="VNPAY",
                payment_status="UNPAID",
                status="PENDING",
                created_at=datetime.now(timezone.utc) - timedelta(minutes=45),
                stock_restored=False,
            )
            db.add(old_order)
            await db.flush()
            db.add(
                OrderItem(
                    order_id=old_order.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Trắng",
                    unit_price=300_000,
                    quantity=1,
                    subtotal=300_000,
                )
            )
            v_row = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            v_row.stock = 3
            await db.commit()

            expired_cnt = await expire_abandoned_vnpay_orders(db, ttl_minutes=30)
            self.assertGreaterEqual(expired_cnt, 1)
            await db.refresh(old_order)
            await db.refresh(v_row)
            self.assertEqual(old_order.status, "CANCELLED")
            self.assertEqual(old_order.payment_status, "FAILED")
            self.assertEqual(v_row.stock, 4)

        # Lỗi 8: Đổi mật khẩu tăng token_version -> token cũ bị 401 ngay lập tức
        old_token = create_access_token(subject=customer.id, token_version=0)
        async with self.SessionLocal() as db:
            u_db = (await db.execute(select(User).where(User.id == customer.id))).scalar_one()
            res_pwd = await change_password(
                ChangePasswordRequest(current_password="123456", new_password="newpass123"),
                u_db,
                db,
            )
            self.assertEqual(u_db.token_version, 1)
            with self.assertRaises(HTTPException) as exc_401:
                await get_current_user(_Creds(old_token), db)
            self.assertEqual(exc_401.exception.status_code, 401)
            authed = await get_current_user(_Creds(res_pwd.access_token), db)
            self.assertEqual(authed.id, customer.id)

        # Lỗi 9: AI đọc cms_pages trả lời chính sách đổi trả 168 giờ
        async with self.SessionLocal() as db:
            page = (
                await db.execute(select(CmsPage).where(CmsPage.slug == "returns"))
            ).scalar_one_or_none()
            if page is None:
                page = CmsPage(
                    slug="returns",
                    title="Chính sách hoàn hàng",
                    content="Hỗ trợ hoàn hàng trong 168 giờ sau khi Admin duyệt.",
                    status="PUBLISHED",
                )
                db.add(page)
                await db.commit()
                self.created_page_ids.append(page.id)

            with patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"):
                chat_res = await ai_stylist_chat(
                    _make_request(),
                    ChatRequest(message="shop cho trả hàng mấy ngày?", limit=4),
                    db,
                )
            self.assertIn("168", chat_res.reply)

    # ----------------------------------------------------------
    # Test HTTP E2E + Concurrency qua FastAPI + VNPAY HMAC + Returns Coverage
    # ----------------------------------------------------------
    async def test_06_http_concurrency_orders_vnpay_and_returns_coverage(self) -> None:
        from app.models.user import Address

        admin = await self._seed_user("admin")
        user_a = await self._seed_user("customer")
        user_b = await self._seed_user("customer")
        prod_race, var_race = await self._seed_product(stock=1)
        prod_ok, _var_ok = await self._seed_product(stock=5)

        async with self.SessionLocal() as db:
            addr_a = Address(
                user_id=user_a.id,
                receiver_name="User A",
                phone="0901234561",
                province="TP.HCM",
                district="Quận 1",
                ward="Bến Nghé",
                detail_address="12 Nguyễn Huệ",
                is_default=True,
            )
            db.add(addr_a)
            cart_a = Cart(user_id=user_a.id)
            cart_b = Cart(user_id=user_b.id)
            db.add_all([cart_a, cart_b])
            await db.flush()
            db.add_all([
                CartItem(cart_id=cart_a.id, product_id=prod_race.id, size="M", color="Trắng", quantity=1),
                CartItem(cart_id=cart_b.id, product_id=prod_race.id, size="M", color="Trắng", quantity=1),
            ])
            await db.commit()
            addr_a_id = addr_a.id

        tok_admin = create_access_token(subject=admin.id, token_version=0)
        tok_a = create_access_token(subject=user_a.id, token_version=0)
        tok_b = create_access_token(subject=user_b.id, token_version=0)

        async def _override_get_db():
            async with self.SessionLocal() as s:
                yield s

        app.dependency_overrides[get_db] = _override_get_db
        try:
            async with httpx.AsyncClient(
                transport=httpx.ASGITransport(app=app),
                base_url="http://test",
            ) as client:
                # 1. Concurrency HTTP thật: 2 user đồng thời POST /api/v1/orders/ tranh stock=1
                r1_task = client.post(
                    "/api/v1/orders/",
                    headers={"Authorization": f"Bearer {tok_a}"},
                    json={"address_id": addr_a_id, "payment_method": "VNPAY"},
                )
                r2_task = client.post(
                    "/api/v1/orders/",
                    headers={"Authorization": f"Bearer {tok_b}"},
                    json={
                        "receiver_name": "User B",
                        "phone": "0901234562",
                        "shipping_address": "Hà Nội",
                        "payment_method": "VNPAY",
                    },
                )
                resp1, resp2 = await asyncio.gather(r1_task, r2_task)
                self.assertEqual(sorted([resp1.status_code, resp2.status_code]), [201, 400])

                win_resp = resp1 if resp1.status_code == 201 else resp2
                win_tok = tok_a if resp1.status_code == 201 else tok_b
                win_order = win_resp.json()["order"]
                self.assertIn("payment_url", win_resp.json())

                async with self.SessionLocal() as db:
                    v_check = (
                        await db.execute(select(ProductVariant).where(ProductVariant.id == var_race.id))
                    ).scalar_one()
                    self.assertEqual(v_check.stock, 0)

                # 2. Liệt kê & xem chi tiết đơn (list_my_orders, get_order_detail, admin_list_orders)
                list_r = await client.get("/api/v1/orders/", headers={"Authorization": f"Bearer {win_tok}"})
                self.assertEqual(list_r.status_code, 200)
                det_r = await client.get(
                    f"/api/v1/orders/{win_order['id']}", headers={"Authorization": f"Bearer {win_tok}"}
                )
                self.assertEqual(det_r.status_code, 200)
                adm_list = await client.get(
                    f"/api/v1/orders/admin/all?status=ALL&keyword={win_order['order_code']}",
                    headers={"Authorization": f"Bearer {tok_admin}"},
                )
                self.assertEqual(adm_list.status_code, 200)
                self.assertGreaterEqual(len(adm_list.json()), 1)

                # 3. Xác thực VNPAY HMAC-SHA512 thật (sai chữ ký -> 400, sai tiền -> 400, đúng -> 200 CONFIRMED)
                secret = "TEST_VNPAY_SECRET_123456"
                with (
                    patch("app.api.v1.endpoints.orders.settings.VNPAY_HASH_SECRET", secret),
                    patch("app.api.v1.endpoints.orders.settings.VNPAY_ALLOW_MOCK", False),
                ):
                    bad_sig = await client.post(
                        "/api/v1/orders/vnpay-callback",
                        headers={"Authorization": f"Bearer {win_tok}"},
                        json={
                            "order_id": win_order["id"],
                            "txn_ref": win_order["vnpay_txn_ref"],
                            "success": True,
                            "vnp_params": {
                                "vnp_TxnRef": win_order["vnpay_txn_ref"],
                                "vnp_Amount": str(int(float(win_order["total_amount"]) * 100)),
                                "vnp_ResponseCode": "00",
                                "vnp_SecureHash": "tampered",
                            },
                        },
                    )
                    self.assertEqual(bad_sig.status_code, 400)

                    raw_wrong_amt = {
                        "vnp_TxnRef": win_order["vnpay_txn_ref"],
                        "vnp_Amount": "100",
                        "vnp_ResponseCode": "00",
                    }
                    wrong_hash = hmac.new(
                        secret.encode("utf-8"),
                        urlencode(sorted(raw_wrong_amt.items())).encode("utf-8"),
                        hashlib.sha512,
                    ).hexdigest()
                    bad_amt = await client.post(
                        "/api/v1/orders/vnpay-callback",
                        headers={"Authorization": f"Bearer {win_tok}"},
                        json={
                            "order_id": win_order["id"],
                            "txn_ref": win_order["vnpay_txn_ref"],
                            "success": True,
                            "vnp_params": {**raw_wrong_amt, "vnp_SecureHash": wrong_hash},
                        },
                    )
                    self.assertEqual(bad_amt.status_code, 400)

                    raw_valid = {
                        "vnp_TxnRef": win_order["vnpay_txn_ref"],
                        "vnp_Amount": str(int(float(win_order["total_amount"]) * 100)),
                        "vnp_ResponseCode": "00",
                    }
                    valid_hash = hmac.new(
                        secret.encode("utf-8"),
                        urlencode(sorted(raw_valid.items())).encode("utf-8"),
                        hashlib.sha512,
                    ).hexdigest()
                    ok_vnp = await client.post(
                        "/api/v1/orders/vnpay-callback",
                        headers={"Authorization": f"Bearer {win_tok}"},
                        json={
                            "order_id": win_order["id"],
                            "txn_ref": win_order["vnpay_txn_ref"],
                            "success": True,
                            "vnp_params": {**raw_valid, "vnp_SecureHash": valid_hash},
                        },
                    )
                    self.assertEqual(ok_vnp.status_code, 200)
                    self.assertEqual(ok_vnp.json()["payment_status"], "PAID")
                    self.assertEqual(ok_vnp.json()["status"], "CONFIRMED")

                # 4. Đưa đơn lên COMPLETED -> Test đầy đủ API Hoàn hàng (list, detail, reject, cancel)
                comp_r = await client.patch(
                    f"/api/v1/orders/admin/{win_order['id']}/status",
                    headers={"Authorization": f"Bearer {tok_admin}"},
                    json={"status": "COMPLETED"},
                )
                self.assertEqual(comp_r.status_code, 200)

                ret_req = await client.post(
                    f"/api/v1/orders/{win_order['id']}/returns",
                    headers={"Authorization": f"Bearer {win_tok}"},
                    json={"reason": "Không hợp màu sắc khi nhận"},
                )
                self.assertEqual(ret_req.status_code, 201)
                ret_id = ret_req.json()["id"]

                get_ret = await client.get(
                    f"/api/v1/orders/{win_order['id']}/returns",
                    headers={"Authorization": f"Bearer {win_tok}"},
                )
                self.assertEqual(get_ret.status_code, 200)

                adm_rets = await client.get(
                    "/api/v1/admin/returns?status=REQUESTED",
                    headers={"Authorization": f"Bearer {tok_admin}"},
                )
                self.assertEqual(adm_rets.status_code, 200)
                self.assertTrue(any(r["id"] == ret_id for r in adm_rets.json()))

                rej_r = await client.patch(
                    f"/api/v1/admin/returns/{ret_id}/reject",
                    headers={"Authorization": f"Bearer {tok_admin}"},
                    json={"reject_reason": "Sản phẩm không có lỗi"},
                )
                self.assertEqual(rej_r.status_code, 200)
                self.assertEqual(rej_r.json()["return_status"], "REJECTED")

                # Tạo thêm 1 đơn hoàn thành để test nhánh khách tự hủy yêu cầu hoàn hàng (cancel_order_return)
                async with self.SessionLocal() as db:
                    c_ok = (await db.execute(select(Cart).where(Cart.user_id == user_a.id))).scalar_one()
                    db.add(CartItem(cart_id=c_ok.id, product_id=prod_ok.id, size="M", color="Trắng", quantity=1))
                    await db.commit()

                ord2_r = await client.post(
                    "/api/v1/orders/",
                    headers={"Authorization": f"Bearer {tok_a}"},
                    json={"address_id": addr_a_id, "payment_method": "COD"},
                )
                self.assertEqual(ord2_r.status_code, 201)
                ord2_id = ord2_r.json()["order"]["id"]
                await client.patch(
                    f"/api/v1/orders/admin/{ord2_id}/status",
                    headers={"Authorization": f"Bearer {tok_admin}"},
                    json={"status": "COMPLETED"},
                )
                ret2_r = await client.post(
                    f"/api/v1/orders/{ord2_id}/returns",
                    headers={"Authorization": f"Bearer {tok_a}"},
                    json={"reason": "Đổi ý không cần hoàn nữa"},
                )
                self.assertEqual(ret2_r.status_code, 201)
                cancel_ret_r = await client.post(
                    f"/api/v1/returns/{ret2_r.json()['id']}/cancel",
                    headers={"Authorization": f"Bearer {tok_a}"},
                )
                self.assertEqual(cancel_ret_r.status_code, 200)
                self.assertEqual(cancel_ret_r.json()["return_status"], "CANCELLED_BY_USER")
        finally:
            app.dependency_overrides.pop(get_db, None)

    # ----------------------------------------------------------
    # Lỗi 7: APScheduler cron job chạy thật (interval trigger gọi run_vnpay_ttl_job)
    # ----------------------------------------------------------
    async def test_07_real_apscheduler_cron_job(self) -> None:
        customer = await self._seed_user("customer")
        prod, var = await self._seed_product(stock=5)
        async with self.SessionLocal() as db:
            old_order = Order(
                order_code=f"ORD-CRON-{self.suffix}",
                user_id=customer.id,
                receiver_name="Cron",
                phone="0909998888",
                shipping_address="HCM",
                total_amount=300_000,
                payment_method="VNPAY",
                payment_status="UNPAID",
                status="PENDING",
                created_at=datetime.now(timezone.utc) - timedelta(seconds=90),
                stock_restored=False,
            )
            db.add(old_order)
            await db.flush()
            db.add(
                OrderItem(
                    order_id=old_order.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Trắng",
                    unit_price=300_000,
                    quantity=2,
                    subtotal=600_000,
                )
            )
            v_row = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            v_row.stock = 3
            await db.commit()
            order_id = old_order.id

        scheduler = AsyncIOScheduler(timezone="UTC")
        with (
            patch("app.services.order_ttl.AsyncSessionLocal", self.SessionLocal),
            patch("app.services.order_ttl.settings.VNPAY_EXPIRE_MINUTES", 1),
        ):
            scheduler.add_job(run_vnpay_ttl_job, "interval", seconds=1, id="test_vnpay_ttl_cron")
            scheduler.start()
            try:
                await asyncio.sleep(1.6)
            finally:
                scheduler.shutdown(wait=False)

        async with self.SessionLocal() as db:
            o_after = (await db.execute(select(Order).where(Order.id == order_id))).scalar_one()
            v_after = (await db.execute(select(ProductVariant).where(ProductVariant.id == var.id))).scalar_one()
            self.assertEqual(o_after.status, "CANCELLED")
            self.assertEqual(o_after.payment_status, "FAILED")
            self.assertTrue(o_after.stock_restored)
            self.assertIn("1 phút", o_after.cancel_reason or "")
            self.assertEqual(v_after.stock, 5)


if __name__ == "__main__":
    unittest.main(verbosity=2)
