"""
Automated verification suite for Phase 1 fixes (and Phase 2 baseline checks).

Chạy từ thư mục backend/:
    .\venv\Scripts\python.exe -m unittest -v tests.test_phase1_audit
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
import io
import unittest
from unittest.mock import AsyncMock, patch
import uuid

from fastapi import BackgroundTasks, HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from starlette.datastructures import Headers
from starlette.requests import Request

from app.core.config import Settings, settings
from app.models.ai import ProductAiMetadata, ProductVariantEmbedding, ProductVariantTag, StyleTag
from app.models.order import Order, OrderItem, OrderReturn
from app.models.product import Cart, CartItem, Category, Product, ProductImage, ProductVariant
from app.models.user import User
from app.schemas.order import OrderCreate, OrderReturnScheduleUpdate, OrderStatusUpdate, VnpayCallbackRequest
from app.schemas.product import ProductCreate, ProductVariantCreate
from app.services.llm_service import _extract_max_price
from app.services.pricing import calculate_effective_unit_price
from app.services.returns import schedule_pickup
from app.api.v1.endpoints.admin_analytics import get_admin_dashboard, get_admin_reports
from app.api.v1.endpoints.ai_client import (
    ChatHistoryItem,
    ChatRequest,
    _query_variant_candidates,
    ai_stylist_chat,
)
from app.api.v1.endpoints.orders import admin_update_order_status, create_order, vnpay_callback
from app.api.v1.endpoints.products import (
    _is_valid_glb_magic,
    _is_valid_video_magic,
    _validate_safe_media_url,
    create_product,
    update_product,
    upload_image,
)


def _dummy_request() -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": "/api/v1/orders/",
        "headers": [],
        "client": ("127.0.0.1", 50000),
    }
    return Request(scope)


class Phase1AuditTests(unittest.IsolatedAsyncioTestCase):
    """Kiểm tra toàn bộ Phase 1 trên transaction rollback an toàn (không để lại rác DB)."""

    async def asyncSetUp(self) -> None:
        self.test_engine = create_async_engine(settings.DATABASE_URL, echo=False, future=True)
        self.conn = await self.test_engine.connect()
        self.outer_tx = await self.conn.begin()
        self.db = AsyncSession(
            bind=self.conn,
            expire_on_commit=False,
            join_transaction_mode="create_savepoint",
        )
        self.suffix = uuid.uuid4().hex[:8]

    async def asyncTearDown(self) -> None:
        await self.db.close()
        await self.outer_tx.rollback()
        await self.conn.close()
        await self.test_engine.dispose()

    async def _create_user(self, *, role: str = "customer") -> User:
        user = User(
            email=f"test_{role}_{self.suffix}_{uuid.uuid4().hex[:4]}@example.com",
            hashed_password="hashed_dummy_pw",
            fullname=f"Test {role}",
            role=role,
            is_verified=True,
            is_active=True,
        )
        self.db.add(user)
        await self.db.flush()
        return user

    async def _create_category(self, *, name: str = "Áo Thun Nam", status: str = "ACTIVE") -> Category:
        cat = Category(
            name=name,
            slug=f"cat-{self.suffix}-{uuid.uuid4().hex[:4]}",
            status=status,
        )
        self.db.add(cat)
        await self.db.flush()
        return cat

    # ==========================================================
    # NHÓM A: Giá bán, variant.price = NULL, AI Sale & DISTINCT ON
    # ==========================================================
    async def test_a1_a2_effective_sale_price_and_checkout(self) -> None:
        now = datetime.now(timezone.utc)
        sale_product = Product(
            name="Áo Cotton Sale",
            slug=f"ao-sale-{self.suffix}",
            price=400_000,
            is_sale=True,
            discount_percent=25,
            sale_from=now - timedelta(days=1),
            sale_to=now + timedelta(days=1),
            status="ACTIVE",
        )
        expired_product = Product(
            name="Áo Hết Hạn Sale",
            slug=f"ao-expired-{self.suffix}",
            price=400_000,
            is_sale=True,
            discount_percent=50,
            sale_from=now - timedelta(days=5),
            sale_to=now - timedelta(days=1),
            status="ACTIVE",
        )
        self.assertEqual(calculate_effective_unit_price(sale_product, now=now), 300_000.0)
        self.assertEqual(calculate_effective_unit_price(expired_product, now=now), 400_000.0)

        # Kiểm tra checkout lấy giá sale từ Product (cột product_variants.price đã bị loại bỏ)
        user = await self._create_user(role="customer")
        cat = await self._create_category()
        sale_product.category_id = cat.id
        self.db.add(sale_product)
        await self.db.flush()

        variant = ProductVariant(
            product_id=sale_product.id,
            color="Trắng",
            size="M",
            sku=f"SKU-A2-{self.suffix}",
            stock=10,
            status="ACTIVE",
        )
        self.db.add(variant)
        cart = Cart(user_id=user.id)
        self.db.add(cart)
        await self.db.flush()

        self.db.add(
            CartItem(
                cart_id=cart.id,
                product_id=sale_product.id,
                size="M",
                color="Trắng",
                quantity=2,
            )
        )
        await self.db.commit()

        payload = OrderCreate(
            receiver_name="Nguyen Van A",
            phone="0901234567",
            shipping_address="123 Nguyen Hue, Q1, HCM",
            payment_method="COD",
        )
        res = await create_order(payload, _dummy_request(), user, self.db)
        self.assertEqual(len(res.order.items), 1)
        self.assertEqual(float(res.order.items[0].unit_price), 300_000.0)
        self.assertEqual(float(res.order.total_amount), 600_000.0)

    async def test_a3_variant_price_column_removed_and_legacy_payload_ignored(self) -> None:
        self.assertFalse(hasattr(ProductVariant, "price"))
        admin = await self._create_user(role="admin")
        cat = await self._create_category()
        bg = BackgroundTasks()

        with patch("app.api.v1.endpoints.products.schedule_product_embedding_sync"):
            created = await create_product(
                ProductCreate(
                    category_id=cat.id,
                    name="Áo Không Variant Price",
                    slug=f"no-var-price-{self.suffix}",
                    price=250_000,
                    image_urls=["https://example.com/a.jpg"],
                    variants=[
                        ProductVariantCreate.model_validate(
                            {
                                "color": "Đen",
                                "size": "L",
                                "sku": f"SKU-A3-{self.suffix}",
                                "price": 777_000,
                                "stock": 5,
                            }
                        )
                    ],
                ),
                bg,
                self.db,
                admin,
            )
            vars_after_create = (
                await self.db.execute(select(ProductVariant).where(ProductVariant.product_id == created.id))
            ).scalars().all()
            self.assertEqual(len(vars_after_create), 1)
            self.assertNotIn("price", vars_after_create[0].__dict__)

            await update_product(
                created.id,
                ProductCreate(
                    category_id=cat.id,
                    name="Áo Không Variant Price Updated",
                    slug=created.slug,
                    price=260_000,
                    image_urls=["https://example.com/a.jpg"],
                    variants=[
                        ProductVariantCreate.model_validate(
                            {
                                "color": "Đen",
                                "size": "L",
                                "sku": f"SKU-A3-{self.suffix}",
                                "price": 888_000,
                                "stock": 8,
                            }
                        )
                    ],
                ),
                bg,
                self.db,
                admin,
            )
            vars_after_update = (
                await self.db.execute(select(ProductVariant).where(ProductVariant.product_id == created.id))
            ).scalars().all()
            self.assertNotIn("price", vars_after_update[0].__dict__)

    async def test_a4_price_parser_sale_filter_and_distinct_on(self) -> None:
        self.assertEqual(_extract_max_price("áo dưới 300k"), 300_000.0)
        self.assertEqual(_extract_max_price("< 500k"), 500_000.0)
        self.assertEqual(_extract_max_price("tầm 200-300k"), 300_000.0)
        self.assertEqual(_extract_max_price("500.000đ"), 500_000.0)

        now = datetime.now(timezone.utc)
        cat = await self._create_category()
        dummy_vec = [0.01] * 1024
        dummy_vec[0] = 0.99

        # SP1: giá gốc 400k, sale 30% -> 280k, có 3 biến thể cùng khớp (test DISTINCT ON + sale filter)
        p_sale = Product(
            category_id=cat.id,
            name="Áo Oxford Sale 30",
            slug=f"oxford-sale-{self.suffix}",
            price=400_000,
            is_sale=True,
            discount_percent=30,
            sale_from=now - timedelta(days=1),
            sale_to=now + timedelta(days=2),
            status="ACTIVE",
        )
        # SP2: giá gốc 400k, hết hạn sale -> 400k (phải bị loại khi max_price=300k)
        p_expired = Product(
            category_id=cat.id,
            name="Áo Oxford Hết Sale",
            slug=f"oxford-exp-{self.suffix}",
            price=400_000,
            is_sale=True,
            discount_percent=50,
            sale_from=now - timedelta(days=5),
            sale_to=now - timedelta(days=1),
            status="ACTIVE",
        )
        # SP3: giá thường 250k
        p_normal = Product(
            category_id=cat.id,
            name="Áo Linen Thường 250k",
            slug=f"linen-250-{self.suffix}",
            price=250_000,
            status="ACTIVE",
        )
        self.db.add_all([p_sale, p_expired, p_normal])
        await self.db.flush()

        for idx, sz in enumerate(["S", "M", "L"]):
            v = ProductVariant(
                product_id=p_sale.id,
                color="Trắng",
                size=sz,
                sku=f"OXF-{idx}-{self.suffix}",
                stock=5,
                status="ACTIVE",
            )
            self.db.add(v)
            await self.db.flush()
            self.db.add(ProductVariantEmbedding(variant_id=v.id, source_text="ao oxford", embedding=dummy_vec))

        v_exp = ProductVariant(
            product_id=p_expired.id,
            color="Đen",
            size="M",
            sku=f"EXP-{self.suffix}",
            stock=5,
            status="ACTIVE",
        )
        v_norm = ProductVariant(
            product_id=p_normal.id,
            color="Be",
            size="M",
            sku=f"LIN-{self.suffix}",
            stock=5,
            status="ACTIVE",
        )
        self.db.add_all([v_exp, v_norm])
        await self.db.flush()
        self.db.add_all(
            [
                ProductVariantEmbedding(variant_id=v_exp.id, source_text="ao het sale", embedding=dummy_vec),
                ProductVariantEmbedding(variant_id=v_norm.id, source_text="ao linen", embedding=dummy_vec),
            ]
        )
        await self.db.flush()

        # Chỉ giữ embeddings thuộc test này bằng req_color=None + exclude những product khác không thuộc test?
        # Lưu ý DB thật có thể đã có dữ liệu nên lọc theo max_price + kiểm tra các ID test hoặc DISTINCT
        results = await _query_variant_candidates(
            self.db,
            query_vec=dummy_vec,
            fetch_limit=20,
            only_in_stock=True,
            exclude_material=None,
            material=None,
            color=None,
            tag_ids=None,
            exclude_tag_ids=None,
            max_price=300_000.0,
            preferred_size="M",
            deduplicate_products=True,
        )
        by_pid = {r.product_id: r for r in results}
        # Không trùng product_id nào trong kết quả
        self.assertEqual(len(by_pid), len(results))
        if p_sale.id in by_pid:
            self.assertEqual(by_pid[p_sale.id].price, 280_000.0)
            self.assertEqual(by_pid[p_sale.id].size, "M")
        self.assertNotIn(p_expired.id, by_pid)

    async def test_a5_ai_chat_history_and_topic_switch(self) -> None:
        seen_queries: list[str] = []

        async def fake_embed(text_q: str) -> list[float]:
            seen_queries.append(text_q)
            return [0.01] * 1024

        with (
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", side_effect=fake_embed),
            patch("app.api.v1.endpoints.ai_client._query_variant_candidates", new=AsyncMock(return_value=[])),
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
        ):
            # Lượt 2: đổi chủ đề từ "áo thun nam" -> "quần jean nữ thì sao"
            r2 = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(
                    message="quần jean nữ thì sao",
                    history=[
                        ChatHistoryItem(role="user", content="áo thun nam"),
                        ChatHistoryItem(role="assistant", content="Mình gợi ý Áo Thun Nam."),
                    ],
                ),
                self.db,
            )
            self.assertIn("quần jean nữ", seen_queries[-1].lower())
            self.assertNotIn("áo thun", seen_queries[-1].lower())
            self.assertIsNotNone(r2.reply)

            # Lượt 3: tinh chỉnh ngắn có số tiền ("dưới 300k") -> dùng history giữ ngữ cảnh quần jean nữ
            await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(
                    message="dưới 300k",
                    history=[
                        ChatHistoryItem(role="user", content="quần jean nữ thì sao"),
                        ChatHistoryItem(role="assistant", content="Đây là các mẫu quần jean nữ."),
                    ],
                ),
                self.db,
            )
            self.assertIn("quần jean nữ", seen_queries[-1].lower())
            self.assertIn("300k", seen_queries[-1].lower())

    # ==========================================================
    # NHÓM B: Doanh thu Dashboard & Reports
    # ==========================================================
    async def test_b1_b2_b3_b4_dashboard_and_reports(self) -> None:
        admin = await self._create_user(role="admin")
        customer = await self._create_user(role="customer")
        cat = await self._create_category()
        prod = Product(category_id=cat.id, name="Áo Test Doanh Thu", slug=f"rev-{self.suffix}", price=500_000, status="ACTIVE")
        self.db.add(prod)
        await self.db.flush()

        before_dash = await get_admin_dashboard(admin, self.db, days=30)

        def _make_order(status: str, payment_status: str, total: float) -> Order:
            o = Order(
                order_code=f"ORD-{uuid.uuid4().hex[:6].upper()}",
                user_id=customer.id,
                receiver_name="Test",
                phone="0900000000",
                shipping_address="HCM",
                total_amount=total,
                payment_method="VNPAY",
                payment_status=payment_status,
                status=status,
            )
            self.db.add(o)
            return o

        # B1: 3 đơn không được phép cộng vào doanh thu
        _make_order("CANCELLED", "PAID", 100_000)
        _make_order("PENDING", "UNPAID", 200_000)
        _make_order("CANCELLED", "FAILED", 300_000)

        # B2: 1 đơn PAID 500k nhưng đã REFUNDED 200k -> net phải là +300k
        o_refund = _make_order("COMPLETED", "PAID", 500_000)
        await self.db.flush()
        self.db.add(
            OrderItem(
                order_id=o_refund.id,
                product_id=prod.id,
                product_name=prod.name,
                size="M",
                color="Trắng",
                unit_price=500_000,
                quantity=1,
                subtotal=500_000,
            )
        )
        self.db.add(
            OrderReturn(
                order_id=o_refund.id,
                user_id=customer.id,
                return_status="REFUNDED",
                reason="Đổi size",
                refund_amount=200_000,
            )
        )
        await self.db.commit()

        after_dash = await get_admin_dashboard(admin, self.db, days=30)
        # Chỉ đếm đơn hợp lệ (loại CANCELLED & UNPAID/FAILED): chỉ có o_refund được tính
        self.assertEqual(after_dash.total_orders - before_dash.total_orders, 1)
        self.assertEqual(after_dash.total_revenue - before_dash.total_revenue, 300_000.0)

        # B3: top_products trong Reports tính net revenue 300k & CANCELLED = 0đ trong revenue_by_status
        reports = await get_admin_reports(admin, self.db, days=30)
        prod_report = next((p for p in reports.top_products if p.product_id == prod.id), None)
        self.assertIsNotNone(prod_report)
        self.assertEqual(prod_report.revenue, 300_000.0)
        cancelled_row = next((r for r in reports.revenue_by_status if r.status == "CANCELLED"), None)
        self.assertIsNotNone(cancelled_row)
        self.assertEqual(cancelled_row.total_amount, 0.0)

        # B4: Kiểm tra time-series không bị cắt còn 7 cột
        dash_1 = await get_admin_dashboard(admin, self.db, days=1)
        dash_7 = await get_admin_dashboard(admin, self.db, days=7)
        dash_30 = await get_admin_dashboard(admin, self.db, days=30)
        dash_90 = await get_admin_dashboard(admin, self.db, days=90)
        dash_365 = await get_admin_dashboard(admin, self.db, days=365)

        vn_now_hour = datetime.now(timezone(timedelta(hours=7))).hour
        self.assertEqual(len(dash_1.revenue_series), vn_now_hour + 1)
        self.assertEqual(len(dash_7.revenue_series), 7)
        self.assertEqual(len(dash_30.revenue_series), 30)
        self.assertEqual(len(dash_90.revenue_series), 90)
        self.assertGreaterEqual(len(dash_365.revenue_series), 365)

    # ==========================================================
    # NHÓM C: Đơn hàng COMPLETED & Lịch lấy hàng quá khứ
    # ==========================================================
    async def test_c1_block_transition_from_completed(self) -> None:
        admin = await self._create_user(role="admin")
        customer = await self._create_user(role="customer")
        order = Order(
            order_code=f"ORD-C1-{self.suffix}",
            user_id=customer.id,
            receiver_name="Test C1",
            phone="0900000000",
            shipping_address="HCM",
            total_amount=100_000,
            payment_method="COD",
            payment_status="PAID",
            status="COMPLETED",
        )
        self.db.add(order)
        await self.db.commit()

        for next_st in ("PENDING", "SHIPPING", "CANCELLED"):
            with self.subTest(target_status=next_st):
                with self.assertRaises(HTTPException) as ctx:
                    await admin_update_order_status(
                        order.id,
                        OrderStatusUpdate(status=next_st),
                        admin,
                        self.db,
                    )
                self.assertEqual(ctx.exception.status_code, 400)

    async def test_c1_block_backward_transitions(self) -> None:
        admin = await self._create_user(role="admin")
        customer = await self._create_user(role="customer")
        order = Order(
            order_code=f"ORD-1WAY-{self.suffix}",
            user_id=customer.id,
            receiver_name="Test 1Way",
            phone="0900000001",
            shipping_address="HCM",
            total_amount=200_000,
            payment_method="COD",
            payment_status="UNPAID",
            status="PENDING",
        )
        self.db.add(order)
        await self.db.commit()

        # Tiến 1 chiều: PENDING -> CONFIRMED hợp lệ
        updated = await admin_update_order_status(
            order.id,
            OrderStatusUpdate(status="CONFIRMED"),
            admin,
            self.db,
        )
        self.assertEqual(updated.status, "CONFIRMED")

        # Không thể quay ngược CONFIRMED -> PENDING
        with self.assertRaises(HTTPException) as ctx_conf:
            await admin_update_order_status(
                order.id,
                OrderStatusUpdate(status="PENDING"),
                admin,
                self.db,
            )
        self.assertEqual(ctx_conf.exception.status_code, 400)

        # Tiến 1 chiều: CONFIRMED -> SHIPPING hợp lệ
        updated = await admin_update_order_status(
            order.id,
            OrderStatusUpdate(status="SHIPPING"),
            admin,
            self.db,
        )
        self.assertEqual(updated.status, "SHIPPING")

        # Không thể quay ngược SHIPPING -> CONFIRMED hoặc PENDING
        for back_st in ("PENDING", "CONFIRMED"):
            with self.subTest(back_status=back_st):
                with self.assertRaises(HTTPException) as ctx_ship:
                    await admin_update_order_status(
                        order.id,
                        OrderStatusUpdate(status=back_st),
                        admin,
                        self.db,
                    )
                self.assertEqual(ctx_ship.exception.status_code, 400)

    async def test_c2_block_past_pickup_date_and_slot(self) -> None:
        customer = await self._create_user(role="customer")
        order = Order(
            order_code=f"ORD-C2-{self.suffix}",
            user_id=customer.id,
            receiver_name="Test C2",
            phone="0900000000",
            shipping_address="HCM",
            total_amount=100_000,
            payment_method="COD",
            payment_status="PAID",
            status="COMPLETED",
        )
        self.db.add(order)
        await self.db.flush()

        # Cố định "hiện tại" là 20:00 giờ VN (13:00 UTC) ngày hôm nay
        vn_tz = timezone(timedelta(hours=7))
        fixed_now_utc = datetime(2026, 12, 3, 13, 0, tzinfo=timezone.utc)
        approved_utc = fixed_now_utc - timedelta(days=2)
        deadline_utc = approved_utc + timedelta(hours=168)

        ret = OrderReturn(
            order_id=order.id,
            user_id=customer.id,
            return_status="APPROVED",
            reason="Lỗi chỉ",
            approved_at=approved_utc,
            pickup_deadline_at=deadline_utc,
        )
        self.db.add(ret)
        await self.db.commit()

        def _payload(d: date, slot: str) -> OrderReturnScheduleUpdate:
            return OrderReturnScheduleUpdate(
                pickup_address="123 Le Loi, Q1",
                pickup_date=d,
                pickup_time_slot=slot,
                bank_name="VCB",
                bank_account_number="123456789",
                bank_account_holder="NGUYEN VAN A",
            )

        with patch("app.services.returns.datetime") as mock_dt:
            mock_dt.now.return_value = fixed_now_utc
            mock_dt.combine = datetime.combine

            # 1. Ngày hôm qua (dù sau approved_at 2 ngày trước) -> BỊ CHẶN
            with self.assertRaises(HTTPException) as c_yesterday:
                await schedule_pickup(self.db, ret, customer.id, _payload(date(2026, 12, 2), "09:00 - 11:00"))
            self.assertEqual(c_yesterday.exception.status_code, 400)

            # 2. Hôm nay nhưng khung giờ 09:00 - 11:00 đã qua (vì đang 20:00) -> BỊ CHẶN
            with self.assertRaises(HTTPException) as c_past_slot:
                await schedule_pickup(self.db, ret, customer.id, _payload(date(2026, 12, 3), "09:00 - 11:00"))
            self.assertEqual(c_past_slot.exception.status_code, 400)

            # 3. Ngày mai trong hạn 168h -> HỢP LỆ
            updated = await schedule_pickup(self.db, ret, customer.id, _payload(date(2026, 12, 4), "09:00 - 11:00"))
            self.assertEqual(updated.return_status, "PICKUP_SCHEDULED")

    # ==========================================================
    # NHÓM D: Category inactive, Magic bytes upload, SKU trùng & swap
    # ==========================================================
    async def test_d1_inactive_category_product_create(self) -> None:
        admin = await self._create_user(role="admin")
        inactive_cat = await self._create_category(name="Phụ Kiện Ẩn", status="INACTIVE")
        with patch("app.api.v1.endpoints.products.schedule_product_embedding_sync"):
            created = await create_product(
                ProductCreate(
                    category_id=inactive_cat.id,
                    name="Túi Vải Danh Mục Ẩn",
                    slug=f"tui-an-{self.suffix}",
                    price=150_000,
                    image_urls=["https://example.com/bag.jpg"],
                    variants=[
                        ProductVariantCreate(
                            color="Be",
                            size="None",
                            sku=f"BAG-AN-{self.suffix}",
                            stock=3,
                        )
                    ],
                ),
                BackgroundTasks(),
                self.db,
                admin,
            )
            self.assertEqual(created.category_id, inactive_cat.id)

    async def test_d4_upload_image_magic_bytes(self) -> None:
        admin = await self._create_user(role="admin")

        def _upload(filename: str, content_type: str, data: bytes) -> UploadFile:
            return UploadFile(
                file=io.BytesIO(data),
                filename=filename,
                headers=Headers({"content-type": content_type}),
            )

        with patch(
            "app.api.v1.endpoints.products.upload_media_to_cloudinary",
            new=AsyncMock(return_value="https://res.cloudinary.com/demo/ok.png"),
        ):
            res = await upload_image(
                _upload("ok.png", "image/png", b"\x89PNG\r\n\x1a\n" + b"\x00" * 16),
                admin,
            )
            self.assertEqual(res["image_url"], "https://res.cloudinary.com/demo/ok.png")

            # SVG giả đuôi .png & MIME image/png -> PHẢI BỊ CHẶN
            with self.assertRaises(HTTPException) as exc_fake:
                await upload_image(
                    _upload("evil.png", "image/png", b"<svg onload='alert(1)'></svg>"),
                    admin,
                )
            self.assertEqual(exc_fake.exception.status_code, 400)

            # SVG thật -> PHẢI BỊ CHẶN
            with self.assertRaises(HTTPException) as exc_svg:
                await upload_image(
                    _upload("evil.svg", "image/svg+xml", b"<svg></svg>"),
                    admin,
                )
            self.assertEqual(exc_svg.exception.status_code, 400)

    async def test_d5_d6_duplicate_sku_and_swap_sku_preserves_ids_and_tags(self) -> None:
        admin = await self._create_user(role="admin")
        cat = await self._create_category()
        bg = BackgroundTasks()

        with patch("app.api.v1.endpoints.products.schedule_product_embedding_sync"):
            # D5: Trùng SKU trong 1 SP
            with self.assertRaises(HTTPException) as exc_dup_in:
                await create_product(
                    ProductCreate(
                        category_id=cat.id,
                        name="SP Trùng SKU",
                        slug=f"dup-in-{self.suffix}",
                        price=100_000,
                        image_urls=["https://example.com/1.jpg"],
                        variants=[
                            ProductVariantCreate(color="Trắng", size="S", sku=f"SAME-{self.suffix}", stock=1),
                            ProductVariantCreate(color="Trắng", size="M", sku=f"SAME-{self.suffix}", stock=1),
                        ],
                    ),
                    bg,
                    self.db,
                    admin,
                )
            self.assertEqual(exc_dup_in.exception.status_code, 400)

            # D6: Tạo SP có 2 biến thể SKU A & B, gắn AI tag rồi hoán đổi thành B & A
            prod = await create_product(
                ProductCreate(
                    category_id=cat.id,
                    name="SP Swap SKU",
                    slug=f"swap-sku-{self.suffix}",
                    price=200_000,
                    image_urls=["https://example.com/1.jpg"],
                    variants=[
                        ProductVariantCreate(color="Trắng", size="S", sku=f"SKU-A-{self.suffix}", stock=5),
                        ProductVariantCreate(color="Đen", size="M", sku=f"SKU-B-{self.suffix}", stock=5),
                    ],
                ),
                bg,
                self.db,
                admin,
            )
            vars_before = sorted(prod.variants, key=lambda v: v.color)
            id_by_color_before = {v.color: v.id for v in vars_before}

            tag = StyleTag(
                name=f"Tag Test {self.suffix}",
                slug=f"tag-test-{self.suffix}",
                tag_group="Phong cách",
            )
            self.db.add(tag)
            await self.db.flush()
            self.db.add(ProductVariantTag(variant_id=id_by_color_before["Trắng"], tag_id=tag.id))
            await self.db.commit()

            # Hoán đổi SKU A <-> B và đổi tên sản phẩm
            updated = await update_product(
                prod.id,
                ProductCreate(
                    category_id=cat.id,
                    name="SP Swap SKU Updated",
                    slug=prod.slug,
                    price=200_000,
                    image_urls=["https://example.com/1.jpg"],
                    variants=[
                        ProductVariantCreate(color="Trắng", size="S", sku=f"SKU-B-{self.suffix}", stock=6),
                        ProductVariantCreate(color="Đen", size="M", sku=f"SKU-A-{self.suffix}", stock=7),
                    ],
                ),
                bg,
                self.db,
                admin,
            )
            id_by_color_after = {v.color: v.id for v in updated.variants}
            self.assertEqual(id_by_color_after, id_by_color_before)

            kept_tag = (
                await self.db.execute(
                    select(ProductVariantTag).where(
                        ProductVariantTag.variant_id == id_by_color_after["Trắng"],
                        ProductVariantTag.tag_id == tag.id,
                    )
                )
            ).scalar_one_or_none()
            self.assertIsNotNone(kept_tag)

    # ==========================================================
    # NHÓM F: Mock Thanh toán (Baseline trước Phase 2)
    # ==========================================================
    async def test_f_vnpay_mock_baseline(self) -> None:
        user = await self._create_user(role="customer")
        cat = await self._create_category()
        prod = Product(category_id=cat.id, name="Áo VNPAY", slug=f"vnp-{self.suffix}", price=300_000, status="ACTIVE")
        self.db.add(prod)
        await self.db.flush()

        v = ProductVariant(product_id=prod.id, color="Đen", size="M", sku=f"VNP-{self.suffix}", stock=10, status="ACTIVE")
        self.db.add(v)
        await self.db.flush()

        async def _new_vnpay_order() -> Order:
            v.stock -= 2
            o = Order(
                order_code=f"ORD-VNP-{uuid.uuid4().hex[:5].upper()}",
                user_id=user.id,
                receiver_name="Khach VNPAY",
                phone="0901112223",
                shipping_address="HCM",
                total_amount=600_000,
                payment_method="VNPAY",
                payment_status="UNPAID",
                status="PENDING",
                vnpay_txn_ref=f"TXN{uuid.uuid4().hex[:8].upper()}",
            )
            self.db.add(o)
            await self.db.flush()
            self.db.add(
                OrderItem(
                    order_id=o.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    size="M",
                    color="Đen",
                    unit_price=300_000,
                    quantity=2,
                    subtotal=600_000,
                )
            )
            await self.db.commit()
            return o

        # Case 1: Mock Thành công -> Phase 2: payment_status == PAID và status == CONFIRMED
        o_ok = await _new_vnpay_order()
        res_ok = await vnpay_callback(
            VnpayCallbackRequest(order_id=o_ok.id, txn_ref=o_ok.vnpay_txn_ref, success=True),
            user,
            self.db,
        )
        self.assertEqual(res_ok.payment_status, "PAID")
        self.assertEqual(res_ok.status, "CONFIRMED")

        # Case 2: Mock Thất bại -> payment_status == FAILED, status == CANCELLED, stock hoàn lại 10
        o_fail = await _new_vnpay_order()
        self.assertEqual(v.stock, 6)
        res_fail = await vnpay_callback(
            VnpayCallbackRequest(order_id=o_fail.id, txn_ref=o_fail.vnpay_txn_ref, success=False),
            user,
            self.db,
        )
        await self.db.refresh(v)
        self.assertEqual(res_fail.payment_status, "FAILED")
        self.assertEqual(res_fail.status, "CANCELLED")
        self.assertEqual(v.stock, 8)

    # ==========================================================
    # NHÓM G: Config Security (Production Hardening)
    # ==========================================================
    def test_g_production_config_validation(self) -> None:
        with self.assertRaises(ValidationError):
            Settings(ENVIRONMENT="production", SECRET_KEY="", _env_file=None)

        # Production phải chặn VNPAY_ALLOW_MOCK=True
        with self.assertRaises(ValidationError):
            Settings(
                ENVIRONMENT="production",
                SECRET_KEY="a" * 40,
                POSTGRES_PASSWORD="StrongDbPassword123!",
                VNPAY_ALLOW_MOCK=True,
                _env_file=None,
            )

        # Production phải chặn mật khẩu DB mặc định 'postgres'
        with self.assertRaises(ValidationError):
            Settings(
                ENVIRONMENT="production",
                SECRET_KEY="a" * 40,
                POSTGRES_PASSWORD="postgres",
                VNPAY_ALLOW_MOCK=False,
                _env_file=None,
            )

        prod_valid = Settings(
            ENVIRONMENT="production",
            SECRET_KEY="a" * 40,
            POSTGRES_PASSWORD="StrongDbPassword123!",
            VNPAY_ALLOW_MOCK=False,
            _env_file=None,
        )
        self.assertFalse(prod_valid.VNPAY_ALLOW_MOCK)

        # Kiểm tra magic bytes .glb / video và chặn URL nguy hiểm (javascript:)
        self.assertTrue(_is_valid_glb_magic(b"glTF\x02\x00\x00\x00\x10\x00\x00\x00"))
        self.assertFalse(_is_valid_glb_magic(b"<script>alert(1)</script>"))
        self.assertTrue(_is_valid_video_magic(b"\x00\x00\x00\x18ftypmp42"))
        self.assertFalse(_is_valid_video_magic(b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00"))
        _validate_safe_media_url("https://res.cloudinary.com/demo/a.png")
        _validate_safe_media_url("/models/ao-mau.glb")
        with self.assertRaises(HTTPException):
            _validate_safe_media_url("javascript:alert(1)")


if __name__ == "__main__":
    unittest.main(verbosity=2)
