"""
Automated verification suite for Phase 2 fixes.

Chạy từ thư mục backend/:
    .\venv\Scripts\python.exe -m unittest -v tests.test_phase2_audit
"""

from __future__ import annotations

from datetime import date, datetime, timezone
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, patch
import uuid

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from starlette.requests import Request

from app.api.v1.endpoints.ai_client import (
    ChatHistoryItem,
    ChatRequest,
    _query_variant_candidates,
    ai_stylist_chat,
)
from app.api.v1.endpoints.auth import forgot_password, register
from app.api.v1.endpoints.orders import admin_update_order_status, vnpay_callback
from app.api.v1.endpoints.products import get_products
from app.api.v1.endpoints.site import _resolve_best_sellers_cta_link
from app.api.v1.endpoints.wishlists import (
    add_to_wishlist,
    get_wishlist_ids,
    get_wishlist_products,
)
from app.core.config import settings
from app.models.ai import ProductVariantEmbedding, ProductVariantTag, StyleTag
from app.models.order import Order, OrderItem
from app.models.product import Category, Product, ProductImage, ProductVariant
from app.models.site import EmailQuotaCounter
from app.models.user import User, Wishlist
from app.schemas.order import OrderStatusUpdate, VnpayCallbackRequest
from app.schemas.user import ForgotPasswordRequest, UserRegister
from app.services.email import EmailRateLimitError, MAX_NEWSLETTER_EMAILS_PER_DAY, SYSTEM_QUOTA_KEY
from app.services.ai_sync_service import sync_embeddings_for_product
from app.services.media_helpers import get_primary_image_url


def _dummy_request(path: str = "/api/v1/auth/register") -> Request:
    scope = {
        "type": "http",
        "method": "POST",
        "path": path,
        "headers": [],
        "client": ("127.0.0.1", 50001),
    }
    return Request(scope)


class Phase2AuditTests(unittest.IsolatedAsyncioTestCase):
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
            email=f"p2_{role}_{self.suffix}_{uuid.uuid4().hex[:4]}@example.com",
            hashed_password="hashed_dummy_pw",
            fullname=f"Phase2 {role}",
            role=role,
            is_verified=True,
            is_active=True,
        )
        self.db.add(user)
        await self.db.flush()
        return user

    # ==========================================================
    # MỤC 7: VNPAY Thành công -> CONFIRMED & Hủy CONFIRMED hoàn kho
    # ==========================================================
    async def test_07_vnpay_success_confirmed_and_cancel_restores_stock(self) -> None:
        admin = await self._create_user(role="admin")
        customer = await self._create_user(role="customer")
        cat = Category(name="Áo Nam P2", slug=f"ao-nam-p2-{self.suffix}", status="ACTIVE")
        self.db.add(cat)
        await self.db.flush()

        prod = Product(category_id=cat.id, name="Áo Oxford P2", slug=f"oxf-p2-{self.suffix}", price=350_000, status="ACTIVE")
        self.db.add(prod)
        await self.db.flush()

        variant = ProductVariant(
            product_id=prod.id,
            color="Trắng",
            size="M",
            sku=f"P2-OK-{self.suffix}",
            stock=7,
            status="ACTIVE",
        )
        self.db.add(variant)
        await self.db.flush()

        order = Order(
            order_code=f"ORD-P2-{self.suffix.upper()}",
            user_id=customer.id,
            receiver_name="Khach P2",
            phone="0909888777",
            shipping_address="HCM",
            total_amount=700_000,
            payment_method="VNPAY",
            payment_status="UNPAID",
            status="PENDING",
            vnpay_txn_ref=f"TXNP2{self.suffix.upper()}",
        )
        self.db.add(order)
        await self.db.flush()
        self.db.add(
            OrderItem(
                order_id=order.id,
                product_id=prod.id,
                product_name=prod.name,
                size="M",
                color="Trắng",
                unit_price=350_000,
                quantity=3,
                subtotal=1_050_000,
            )
        )
        await self.db.commit()

        paid_order = await vnpay_callback(
            VnpayCallbackRequest(order_id=order.id, txn_ref=order.vnpay_txn_ref, success=True),
            customer,
            self.db,
        )
        self.assertEqual(paid_order.payment_status, "PAID")
        self.assertEqual(paid_order.status, "CONFIRMED")

        # Admin hủy đơn CONFIRMED phải hoàn lại 3 sản phẩm vào kho (7 -> 10)
        cancelled = await admin_update_order_status(
            order.id,
            OrderStatusUpdate(status="CANCELLED"),
            admin,
            self.db,
        )
        await self.db.refresh(variant)
        self.assertEqual(cancelled.status, "CANCELLED")
        self.assertEqual(variant.stock, 10)

    # ==========================================================
    # MỤC 8a: Wishlist lọc bỏ sản phẩm INACTIVE
    # ==========================================================
    async def test_08a_wishlist_filters_inactive_products(self) -> None:
        user = await self._create_user(role="customer")
        cat = Category(name="Danh mục P2", slug=f"cat-wl-{self.suffix}", status="ACTIVE")
        self.db.add(cat)
        await self.db.flush()

        p_active = Product(category_id=cat.id, name="SP Hiển Thị", slug=f"wl-act-{self.suffix}", price=200_000, status="ACTIVE")
        p_hidden = Product(category_id=cat.id, name="SP Đã Ẩn", slug=f"wl-hid-{self.suffix}", price=200_000, status="INACTIVE")
        self.db.add_all([p_active, p_hidden])
        await self.db.flush()

        # Cố tình chèn wishlist cho SP đang ẩn (giả lập trường hợp SP bị ẩn sau khi user đã thích)
        self.db.add_all([
            Wishlist(user_id=user.id, product_id=p_active.id),
            Wishlist(user_id=user.id, product_id=p_hidden.id),
        ])
        await self.db.commit()

        ids = await get_wishlist_ids(user, self.db)
        products = await get_wishlist_products(user, self.db)
        self.assertIn(p_active.id, ids)
        self.assertNotIn(p_hidden.id, ids)
        self.assertEqual([p.id for p in products], [p_active.id])

        with self.assertRaises(HTTPException) as exc:
            await add_to_wishlist(p_hidden.id, user, self.db)
        self.assertEqual(exc.exception.status_code, 404)

    # ==========================================================
    # MỤC 8g: Ưu tiên ảnh is_primary rồi tới sort_order
    # ==========================================================
    def test_08g_get_primary_image_url_priority(self) -> None:
        imgs = [
            SimpleNamespace(image_url="https://img/sort0-nonprimary.jpg", is_primary=False, sort_order=0),
            SimpleNamespace(image_url="https://img/sort2-primary.jpg", is_primary=True, sort_order=2),
            SimpleNamespace(image_url="https://img/sort1-nonprimary.jpg", is_primary=False, sort_order=1),
        ]
        self.assertEqual(get_primary_image_url(imgs), "https://img/sort2-primary.jpg")

    # ==========================================================
    # MỤC 8.1a & 8.1b: Tách quota Newsletter khỏi Auth (DB) & không nuốt lỗi SMTP
    # ==========================================================
    async def test_08_1_a_b_email_quota_split_and_smtp_error_not_swallowed(self) -> None:
        today = datetime.now(timezone.utc).date()
        # Đặt kênh newsletter chạm ngưỡng 100/ngày trong PostgreSQL
        await self.db.execute(
            pg_insert(EmailQuotaCounter)
            .values(
                channel="newsletter",
                quota_date=today,
                recipient_key=SYSTEM_QUOTA_KEY,
                count=MAX_NEWSLETTER_EMAILS_PER_DAY,
                last_sent_at=datetime.now(timezone.utc),
            )
            .on_conflict_do_update(
                constraint="uq_email_quota_counter",
                set_={"count": MAX_NEWSLETTER_EMAILS_PER_DAY},
            )
        )
        await self.db.commit()

        new_email = f"fresh_{self.suffix}@example.com"
        reg_payload = UserRegister(
            email=new_email,
            password="Password123!",
            fullname="Nguyen Van Test",
            phone="0901234567",
            dob=date(2000, 1, 1),
            gender="male",
        )

        # 1. Newsletter đầy 100/ngày KHÔNG chặn Auth register khi SMTP gửi thành công
        with patch("app.services.email.FastMail.send_message", new=AsyncMock(return_value=None)):
            res = await register(_dummy_request(), reg_payload, self.db)
            self.assertIn("Đăng ký thành công", res["message"])

        created_user = (await self.db.execute(select(User).where(User.email == new_email))).scalar_one_or_none()
        self.assertIsNotNone(created_user)

        # 2. Nếu SMTP lỗi ở register -> KHÔNG nuốt lỗi, rollback user mới & báo HTTP 503
        fail_email = f"smtp_fail_{self.suffix}@example.com"
        fail_payload = UserRegister(
            email=fail_email,
            password="Password123!",
            fullname="SMTP Fail User",
            phone="0901234568",
            dob=date(2000, 1, 1),
            gender="female",
        )
        with patch("app.services.email.FastMail.send_message", new=AsyncMock(side_effect=RuntimeError("SMTP down"))):
            with self.assertRaises(HTTPException) as exc_reg:
                await register(_dummy_request(), fail_payload, self.db)
            self.assertEqual(exc_reg.exception.status_code, 503)

        failed_user = (await self.db.execute(select(User).where(User.email == fail_email))).scalar_one_or_none()
        self.assertIsNone(failed_user)

        # 3. Nếu SMTP lỗi ở forgot-password -> báo HTTP 503 (không nuốt lỗi & rollback token)
        active_user = await self._create_user(role="customer")
        active_user_id = active_user.id
        active_email = active_user.email
        await self.db.commit()
        with patch("app.services.email.FastMail.send_message", new=AsyncMock(side_effect=RuntimeError("SMTP down"))):
            with self.assertRaises(HTTPException) as exc_fp:
                await forgot_password(
                    _dummy_request("/api/v1/auth/forgot-password"),
                    ForgotPasswordRequest(email=active_email),
                    self.db,
                )
            self.assertEqual(exc_fp.exception.status_code, 503)

        refreshed = (await self.db.execute(select(User).where(User.id == active_user_id))).scalar_one()
        self.assertIsNone(refreshed.reset_password_token)

    # ==========================================================
    # MỤC 8.1c: AI tag_ids ưu tiên sản phẩm khớp nhiều tag nhất
    # ==========================================================
    async def test_08_1_c_ai_ranks_more_matched_tags_first(self) -> None:
        cat = Category(name="Công sở P2", slug=f"cs-p2-{self.suffix}", status="ACTIVE")
        self.db.add(cat)
        await self.db.flush()

        t1 = StyleTag(name=f"TagMột-{self.suffix}", slug=f"tm1-{self.suffix}", tag_group="Phong cách")
        t2 = StyleTag(name=f"TagHai-{self.suffix}", slug=f"tm2-{self.suffix}", tag_group="Bối cảnh")
        self.db.add_all([t1, t2])
        await self.db.flush()

        # Cho vector SP khớp 1 tag hơi gần hơn chút, SP khớp 2 tag xa hơn rất nhỏ ->
        # vẫn phải xếp SP khớp 2/2 tag lên đầu nhờ matched_tags DESC
        vec_closer = [0.0] * 1024
        vec_closer[0] = 1.0
        vec_slight_farther = [0.0] * 1024
        vec_slight_farther[0] = 0.99
        vec_slight_farther[1] = 0.14

        p_one = Product(category_id=cat.id, name="Khớp 1 Tag", slug=f"one-tag-{self.suffix}", price=200_000, status="ACTIVE")
        p_both = Product(category_id=cat.id, name="Khớp 2 Tag", slug=f"two-tag-{self.suffix}", price=200_000, status="ACTIVE")
        self.db.add_all([p_one, p_both])
        await self.db.flush()

        v_one = ProductVariant(product_id=p_one.id, color="Đen", size="M", sku=f"T1-{self.suffix}", stock=5, status="ACTIVE")
        v_both = ProductVariant(product_id=p_both.id, color="Đen", size="M", sku=f"T2-{self.suffix}", stock=5, status="ACTIVE")
        self.db.add_all([v_one, v_both])
        await self.db.flush()

        self.db.add_all([
            ProductVariantTag(variant_id=v_one.id, tag_id=t1.id),
            ProductVariantTag(variant_id=v_both.id, tag_id=t1.id),
            ProductVariantTag(variant_id=v_both.id, tag_id=t2.id),
            ProductVariantEmbedding(variant_id=v_one.id, source_text="khop 1 tag", embedding=vec_closer),
            ProductVariantEmbedding(variant_id=v_both.id, source_text="khop 2 tag", embedding=vec_slight_farther),
        ])
        await self.db.commit()

        res = await _query_variant_candidates(
            self.db,
            query_vec=vec_closer,
            fetch_limit=5,
            only_in_stock=True,
            exclude_material=None,
            material=None,
            color=None,
            tag_ids=[t1.id, t2.id],
            exclude_tag_ids=None,
            max_price=None,
            deduplicate_products=True,
        )
        self.assertEqual([r.product_id for r in res[:2]], [p_both.id, p_one.id])

    # ==========================================================
    # PHASE 2.5 (2.2): AI "rẻ hơn" (không kèm số) suy luận ngưỡng giá từ history
    # ==========================================================
    async def test_02_2_ai_cheaper_relative_price_uses_history(self) -> None:
        captured: dict = {}

        async def fake_embed(text_q: str) -> list[float]:
            captured["query"] = text_q
            return [0.01] * 1024

        async def fake_candidates(*args, **kwargs):
            captured["max_price"] = kwargs.get("max_price")
            return []

        with (
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", side_effect=fake_embed),
            patch("app.api.v1.endpoints.ai_client._query_variant_candidates", side_effect=fake_candidates),
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
        ):
            res = await ai_stylist_chat(
                _dummy_request("/api/v1/ai/chat"),
                ChatRequest(
                    message="rẻ hơn",
                    history=[
                        ChatHistoryItem(role="user", content="quần jean nữ"),
                        ChatHistoryItem(
                            role="assistant",
                            content="Kho MUJI hiện có Quần Jean Nữ (Đen - size M, 490.000đ).",
                        ),
                    ],
                ),
                self.db,
            )
            self.assertEqual(res.parsed.max_price, 489_000.0)
            self.assertEqual(captured.get("max_price"), 489_000.0)
            self.assertIn("quần jean nữ", captured.get("query", "").lower())

    async def test_best_sellers_filter_and_cta_link_upgrade(self) -> None:
        # 1) Nâng cấp link cũ chưa có filter cho khối best_sellers_30d
        self.assertEqual(
            _resolve_best_sellers_cta_link("/products", ""),
            "/products?filter=best_sellers",
        )
        self.assertEqual(
            _resolve_best_sellers_cta_link("/category/nu-ao", "nu-ao"),
            "/category/nu-ao?filter=best_sellers",
        )
        self.assertEqual(
            _resolve_best_sellers_cta_link("/collections/summer", ""),
            "/collections/summer",
        )

        # 2) GET /products?filter=best_sellers chỉ lấy sản phẩm bán chạy từ đơn COMPLETED 30 ngày gần nhất và xếp theo số lượng bán giảm dần
        user = await self._create_user(role="customer")
        cat = Category(name="Best Cat", slug=f"best-cat-{self.suffix}", status="ACTIVE")
        self.db.add(cat)
        await self.db.flush()

        p_top = Product(category_id=cat.id, name="SP Bán Chạy Nhất", slug=f"bs-top-{self.suffix}", price=250_000, status="ACTIVE")
        p_mid = Product(category_id=cat.id, name="SP Bán Nhì", slug=f"bs-mid-{self.suffix}", price=250_000, status="ACTIVE")
        p_unsold = Product(category_id=cat.id, name="SP Chưa Bán", slug=f"bs-zero-{self.suffix}", price=250_000, status="ACTIVE")
        self.db.add_all([p_top, p_mid, p_unsold])
        await self.db.flush()

        o_comp = Order(
            order_code=f"ORD-BS-{self.suffix}",
            user_id=user.id,
            receiver_name="Buyer BS",
            phone="0901112223",
            shipping_address="HCM",
            total_amount=2_000_000,
            payment_method="COD",
            payment_status="PAID",
            status="COMPLETED",
        )
        o_pend = Order(
            order_code=f"ORD-BSP-{self.suffix}",
            user_id=user.id,
            receiver_name="Buyer Pend",
            phone="0901112224",
            shipping_address="HCM",
            total_amount=1_000_000,
            payment_method="COD",
            payment_status="UNPAID",
            status="PENDING",
        )
        self.db.add_all([o_comp, o_pend])
        await self.db.flush()

        self.db.add_all([
            OrderItem(order_id=o_comp.id, product_id=p_mid.id, product_name=p_mid.name, size="M", color="Đen", unit_price=250_000, quantity=2, subtotal=500_000),
            OrderItem(order_id=o_comp.id, product_id=p_top.id, product_name=p_top.name, size="M", color="Trắng", unit_price=250_000, quantity=6, subtotal=1_500_000),
            # Đơn PENDING không được tính vào best_sellers
            OrderItem(order_id=o_pend.id, product_id=p_unsold.id, product_name=p_unsold.name, size="M", color="Xanh", unit_price=250_000, quantity=99, subtotal=24_750_000),
        ])
        await self.db.commit()

        best_list = await get_products(
            db=self.db,
            category_id=cat.id,
            is_sale=None,
            filter_type="best_sellers",
            keyword=None,
            skip=0,
            limit=50,
        )
        self.assertEqual([p.id for p in best_list], [p_top.id, p_mid.id])

    async def test_ai_sync_includes_parent_gender_and_chat_filters_gender_and_new(self) -> None:
        parent_men = Category(name="Nam", slug=f"nam-p2-{self.suffix}", status="ACTIVE")
        parent_women = Category(name="Nữ", slug=f"nu-p2-{self.suffix}", status="ACTIVE")
        self.db.add_all([parent_men, parent_women])
        await self.db.flush()

        cat_men_top = Category(name="Áo", slug=f"nam-ao-p2-{self.suffix}", parent_id=parent_men.id, status="ACTIVE")
        cat_women_top = Category(name="Áo", slug=f"nu-ao-p2-{self.suffix}", parent_id=parent_women.id, status="ACTIVE")
        self.db.add_all([cat_men_top, cat_women_top])
        await self.db.flush()

        p_men = Product(category_id=cat_men_top.id, name="Áo Sơ Mi Oxford", slug=f"men-ox-{self.suffix}", price=350_000, is_new=True, status="ACTIVE")
        p_women = Product(category_id=cat_women_top.id, name="Áo Kiểu Lụa", slug=f"wom-lk-{self.suffix}", price=350_000, is_new=False, status="ACTIVE")
        self.db.add_all([p_men, p_women])
        await self.db.flush()

        v_men = ProductVariant(product_id=p_men.id, color="Trắng", size="M", sku=f"MEN-{self.suffix}", stock=5, status="ACTIVE")
        v_women = ProductVariant(product_id=p_women.id, color="Trắng", size="M", sku=f"WOM-{self.suffix}", stock=5, status="ACTIVE")
        self.db.add_all([v_men, v_women])
        await self.db.commit()

        vec = [0.01] * 1024
        vec[0] = 0.99
        with patch("app.services.ai_sync_service.get_embedding_async", new=AsyncMock(return_value=vec)):
            synced = await sync_embeddings_for_product(self.db, p_men.id)
            self.assertEqual(synced, 1)

        emb = (
            await self.db.execute(
                select(ProductVariantEmbedding).where(ProductVariantEmbedding.variant_id == v_men.id)
            )
        ).scalar_one()
        self.assertIn("Danh mục: Nam - Áo.", emb.source_text)

        self.db.add(ProductVariantEmbedding(variant_id=v_women.id, source_text="ao kieu nu", embedding=vec))
        await self.db.commit()

        with (
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", new=AsyncMock(return_value=vec)),
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
        ):
            res = await ai_stylist_chat(
                _dummy_request("/api/v1/ai/chat"),
                ChatRequest(message="Tìm áo nam hàng mới về cao 1m70 nặng 65kg mặc thoải mái"),
                self.db,
            )
            self.assertEqual(res.parsed.gender, "male")
            self.assertTrue(res.parsed.only_new)
            self.assertEqual(res.parsed.fit_pref, "Thoải mái")
            assert res.size_advice is not None
            self.assertEqual(res.size_advice.fit_status, "Thoải mái")
            pids = [item.product_id for item in res.suggested_products]
            self.assertIn(p_men.id, pids)
            self.assertNotIn(p_women.id, pids)


if __name__ == "__main__":
    unittest.main(verbosity=2)
