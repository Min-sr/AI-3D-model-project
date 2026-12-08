from __future__ import annotations

import os
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

from starlette.requests import Request

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.api.v1.endpoints.ai_client import (
    ChatHistoryItem,
    ChatRequest,
    ProductSearchResult,
    _query_variant_candidates,
    ai_stylist_chat,
)
from app.services.llm_service import (
    CANONICAL_STYLE_TAGS,
    ParsedIntent,
    _build_grounded_reply,
    _is_reply_grounded,
    _ollama_base_url,
    _rule_based_parse,
    generate_stylist_reply,
    get_conflicting_tags,
    parse_user_query,
)


def _dummy_request() -> Request:
    return Request(
        {
            "type": "http",
            "method": "POST",
            "path": "/api/v1/ai/chat",
            "headers": [],
            "client": ("127.0.0.1", 50099),
        }
    )


def _fake_db_session(tag_names: list[str] | None = None, product_rows: list[tuple[int, str]] | None = None):
    names = tag_names or CANONICAL_STYLE_TAGS
    tags = [SimpleNamespace(id=i + 1, name=n) for i, n in enumerate(names)]
    prod_rows = product_rows or []

    async def _execute(stmt, *args, **kwargs):
        sql_str = str(stmt)
        res = MagicMock()
        if "FROM style_tags" in sql_str or "style_tags" in sql_str.lower():
            res.scalars.return_value.all.return_value = tags
        elif "FROM cms_pages" in sql_str:
            res.scalars.return_value.all.return_value = []
        elif "FROM categories" in sql_str:
            res.scalars.return_value.all.return_value = []
        elif "FROM products" in sql_str:
            res.all.return_value = prod_rows
            res.scalar_one_or_none.return_value = None
        else:
            res.scalars.return_value.all.return_value = []
            res.scalar_one_or_none.return_value = None
            res.all.return_value = []
        return res

    db = MagicMock()
    db.execute = AsyncMock(side_effect=_execute)
    return db


def _sample_product(pid: int = 1, name: str = "Áo Sơ Mi Cotton Oxford Dáng Suông", color: str = "Trắng", price: float = 590_000.0) -> ProductSearchResult:
    return ProductSearchResult(
        variant_id=pid * 10,
        product_id=pid,
        name=name,
        slug=f"sp-{pid}",
        color=color,
        size="M",
        price=price,
        stock=10,
        material="100% Cotton hữu cơ",
        description="Áo sơ mi thoáng khí tối giản",
        image_url=None,
        tags=["Đi làm / Công sở", "Thanh lịch"],
        ai_context="Phù hợp đi làm công sở",
        distance=0.12,
    )


class AiStylistBehaviorTests(unittest.IsolatedAsyncioTestCase):
    def test_rule_parser_reactions_and_item_types(self) -> None:
        allowed = set(CANONICAL_STYLE_TAGS)

        # 1. Phản hồi chê / khen / chê đắt
        for msg in ("xấu quá", "Cái này mà đẹp gì", "nhìn sến quá", "không hợp gu mình"):
            p = _rule_based_parse(msg, allowed)
            self.assertEqual(p.intent, "feedback_dislike", msg)

        for msg in ("Đẹp quá shop ơi", "ưng ghê", "ok chốt mẫu này"):
            p = _rule_based_parse(msg, allowed)
            self.assertEqual(p.intent, "feedback_like", msg)

        for msg in ("Đắt quá", "giá cao quá", "rẻ hơn đi"):
            p = _rule_based_parse(msg, allowed)
            self.assertEqual(p.intent, "price_objection", msg)

        # 2. "áo thun nam" không bị gán nhầm material="thun"
        p_tshirt = _rule_based_parse("Tìm áo thun nam", allowed)
        self.assertEqual(p_tshirt.intent, "search_product")
        self.assertEqual(p_tshirt.item_type, "áo thun")
        self.assertEqual(p_tshirt.gender, "male")
        self.assertIsNone(p_tshirt.material)

        # 3. "không thích mặc jean cứng, tìm quần đi làm" -> exclude_material="jean", item_type="quần"
        p_no_jean = _rule_based_parse("Không thích mặc jean cứng, có quần nào đi làm thoải mái không?", allowed)
        self.assertEqual(p_no_jean.exclude_material, "jean")
        self.assertEqual(p_no_jean.item_type, "quần")
        self.assertIn("Đi làm / Công sở", p_no_jean.tags)

        # 4. Túi tote & câu hỏi bảo quản vải
        p_tote = _rule_based_parse("Có túi tote vải canvas đi học không?", allowed)
        self.assertEqual(p_tote.item_type, "túi tote")
        self.assertEqual(p_tote.material, "canvas")
        self.assertIn("Đi học", p_tote.tags)

        p_care = _rule_based_parse("Áo linen giặt máy có bị nhăn không?", allowed)
        self.assertEqual(p_care.intent, "general_chat")

        # 5. Kiểu đặc thù không có sẵn không được rơi nhầm về "áo" / "đầm" chung chung
        p_aodai = _rule_based_parse("Shop có bán áo dài không?", allowed)
        self.assertEqual(p_aodai.item_type, "áo dài")

        p_vest = _rule_based_parse("Tìm áo vest nam đi làm", allowed)
        self.assertEqual(p_vest.item_type, "áo vest")
        self.assertEqual(p_vest.gender, "male")

        p_dahoi = _rule_based_parse("Có váy dạ hội dự tiệc không?", allowed)
        self.assertEqual(p_dahoi.item_type, "váy dạ hội")

        # 6. Mặt hàng ngoài lĩnh vực thời trang -> general_chat từ chối lịch sự
        p_laptop = _rule_based_parse("Shop có bán laptop không?", allowed)
        self.assertEqual(p_laptop.intent, "general_chat")
        reply_laptop = _build_grounded_reply("Shop có bán laptop không?", p_laptop, [])
        self.assertIn("không kinh doanh", reply_laptop.lower())

        # 7. Tag mới do Admin tạo động trong DB vẫn được nhận diện (kể cả khi tắt Ollama)
        dynamic_allowed = allowed | {"Đi phượt", "Bền vững"}
        p_dyn = _rule_based_parse("Tìm áo khoác đi phượt nhưng không cần bền vững", dynamic_allowed)
        self.assertEqual(p_dyn.item_type, "áo khoác")
        self.assertIn("Đi phượt", p_dyn.tags)
        self.assertIn("Bền vững", p_dyn.exclude_tags)

        # 8. "đi tiệc" nhận đúng "Dự tiệc"
        p_party = _rule_based_parse("Có đồ đi tiệc không?", allowed)
        self.assertIn("Dự tiệc", p_party.tags)

    def test_grounded_reply_handles_dislike_like_and_not_found_similar_style(self) -> None:
        # 1. Chê nhưng chưa có ngữ cảnh -> hỏi nhẹ nhàng gu mong muốn
        r_dislike_empty = _build_grounded_reply(
            "cái này mà đẹp gì",
            ParsedIntent(intent="feedback_dislike"),
            [],
        )
        self.assertIn("góp ý", r_dislike_empty.lower())
        self.assertIn("phong cách", r_dislike_empty.lower())

        # 2. Không có đúng màu đỏ -> báo chưa có màu đỏ + gợi ý cùng kiểu/style
        shirt = _sample_product().model_dump()
        r_relaxed = _build_grounded_reply(
            "tìm áo sơ mi màu đỏ đi làm",
            ParsedIntent(intent="search_product", item_type="áo sơ mi", color="đỏ", tags=["Đi làm / Công sở"]),
            [shirt],
            match_level="relaxed_attributes",
            missing_criteria=["màu đỏ"],
        )
        self.assertIn("màu đỏ", r_relaxed.lower())
        self.assertIn("chưa có", r_relaxed.lower())
        self.assertIn("Áo Sơ Mi Cotton Oxford Dáng Suông", r_relaxed)

        # 3. Không có sản phẩm loại đó -> báo chưa có + gợi ý cùng style/bối cảnh
        r_similar = _build_grounded_reply(
            "tìm áo dài đi tiệc",
            ParsedIntent(intent="search_product", item_type="áo dài", tags=["Dự tiệc"]),
            [shirt],
            match_level="similar_style",
            missing_criteria=["áo dài"],
        )
        self.assertIn("áo dài", r_similar.lower())
        self.assertIn("chưa có", r_similar.lower())
        self.assertIn("cùng style", r_similar.lower())

    async def test_parse_user_query_overrides_old_ollama_for_reaction_intents(self) -> None:
        fake_resp = MagicMock()
        fake_resp.raise_for_status = MagicMock()
        fake_resp.json.return_value = {
            "message": {
                "content": '{"intent": "search_product", "tags": [], "search_query": "cái này mà đẹp gì"}'
            }
        }
        mock_client = AsyncMock()
        mock_client.__aenter__.return_value = mock_client
        mock_client.__aexit__.return_value = False
        mock_client.post = AsyncMock(return_value=fake_resp)

        with patch("app.services.llm_service.httpx.AsyncClient", return_value=mock_client):
            parsed = await parse_user_query("Cái này mà đẹp gì")
        self.assertEqual(parsed.intent, "feedback_dislike")
        self.assertEqual(parsed.parser_source, "ollama")

    async def test_chat_dislike_without_and_with_history_and_3_tier_fallback(self) -> None:
        db = _fake_db_session(product_rows=[(1, "Áo Sơ Mi Cotton Oxford Dáng Suông"), (2, "Áo Polo Cotton Dệt Kim Mát Nhẹ")])
        embed_mock = AsyncMock(return_value=[0.01] * 1024)

        with (
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", embed_mock),
        ):
            # Case A: Chê ngay từ đầu khi chưa tìm gì -> KHÔNG chạy embedding search
            res_cold_dislike = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(message="xấu quá"),
                db,
            )
            self.assertEqual(res_cold_dislike.parsed.intent, "feedback_dislike")
            self.assertEqual(res_cold_dislike.suggested_products, [])
            embed_mock.assert_not_called()

            # Case B: Khen -> KHÔNG chạy embedding search
            res_like = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(message="đẹp quá shop ơi"),
                db,
            )
            self.assertEqual(res_like.parsed.intent, "feedback_like")
            embed_mock.assert_not_called()

        # Case C: Chê sau khi AI vừa gợi ý SP #1 -> loại SP #1, giữ ngữ cảnh tìm kiếm và trả SP #2
        captured_calls: list[dict] = []
        alt_product = _sample_product(pid=2, name="Áo Polo Cotton Dệt Kim Mát Nhẹ", color="Trắng", price=490_000.0)

        async def _fake_candidates(db_arg, **kwargs):
            captured_calls.append(kwargs)
            return [alt_product]

        with (
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", AsyncMock(return_value=[0.01] * 1024)),
            patch("app.api.v1.endpoints.ai_client._query_variant_candidates", side_effect=_fake_candidates),
        ):
            res_alt = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(
                    message="cái này mà đẹp gì",
                    history=[
                        ChatHistoryItem(role="user", content="tìm áo đi làm"),
                        ChatHistoryItem(role="assistant", content="Kho MUJI có Áo Sơ Mi Cotton Oxford Dáng Suông (Trắng - size M, 590.000đ)."),
                    ],
                ),
                db,
            )
            self.assertEqual(res_alt.parsed.intent, "feedback_dislike")
            self.assertEqual(captured_calls[-1].get("exclude_product_ids"), [1])
            self.assertEqual(captured_calls[-1].get("item_type"), "áo")
            self.assertEqual([p.product_id for p in res_alt.suggested_products], [2])

        # Case D: Tìm "áo sơ mi màu đỏ đi làm" -> Tầng 1 rỗng, Tầng 2 ra áo sơ mi trắng -> match_level="relaxed_attributes"
        tier_calls = 0

        async def _fake_tier_candidates(db_arg, **kwargs):
            nonlocal tier_calls
            tier_calls += 1
            if kwargs.get("color") == "đỏ":
                return []
            if kwargs.get("item_type") == "áo sơ mi":
                return [_sample_product(pid=1)]
            return []

        with (
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", AsyncMock(return_value=[0.01] * 1024)),
            patch("app.api.v1.endpoints.ai_client._query_variant_candidates", side_effect=_fake_tier_candidates),
        ):
            res_relaxed = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(message="tìm áo sơ mi màu đỏ đi làm"),
                db,
            )
            self.assertEqual(tier_calls, 2)
            self.assertEqual(res_relaxed.match_level, "relaxed_attributes")
            self.assertIn("màu đỏ", res_relaxed.reply.lower())
            self.assertIn("Áo Sơ Mi Cotton Oxford Dáng Suông", res_relaxed.reply)

    async def test_query_variant_candidates_builds_item_type_sql_filter(self) -> None:
        captured_sql: list[str] = []
        captured_params: list[dict] = []

        async def _exec(stmt, params=None):
            captured_sql.append(str(stmt))
            if isinstance(params, dict):
                captured_params.append(params)
            res = MagicMock()
            res.fetchall.return_value = []
            return res

        db = MagicMock()
        db.execute = AsyncMock(side_effect=_exec)

        await _query_variant_candidates(
            db,
            query_vec=[0.01] * 1024,
            fetch_limit=4,
            only_in_stock=True,
            exclude_material=None,
            material=None,
            color=None,
            tag_ids=None,
            exclude_tag_ids=None,
            max_price=None,
            deduplicate_products=True,
            item_type="áo sơ mi",
            exclude_product_ids=[99],
        )
        self.assertTrue(captured_sql)
        self.assertIn("LEFT JOIN categories c ON c.id = p.category_id", captured_sql[0])
        self.assertIn("p.id != ALL(:exclude_product_ids)", captured_sql[0])
        self.assertIn("name_match DESC", captured_sql[0])
        self.assertEqual(captured_params[0]["exclude_product_ids"], [99])
        self.assertEqual(captured_params[0]["item_term_0"], "%sơ mi%")

    def test_anti_hallucination_guardrail_for_llm_chat(self) -> None:
        shirt = _sample_product(pid=1, name="Áo Sơ Mi Cotton Oxford Dáng Suông", price=590_000.0).model_dump()
        intent_search = ParsedIntent(intent="search_product")

        # Hợp lệ: đúng tên SP thật và đúng giá thật
        self.assertTrue(
            _is_reply_grounded(
                "Bạn tham khảo Áo Sơ Mi Cotton Oxford Dáng Suông giá 590.000đ rất thoáng mát nhé!",
                intent_search,
                [shirt],
            )
        )
        # Bịa giá sai (199.000đ) -> bị chặn
        self.assertFalse(
            _is_reply_grounded(
                "Bạn tham khảo Áo Sơ Mi Cotton Oxford Dáng Suông chỉ 199.000đ nhé!",
                intent_search,
                [shirt],
            )
        )
        # Bịa thêm tên SP thứ 2 không có trong DB (dù có nhắc 1 SP thật) -> bị chặn
        self.assertFalse(
            _is_reply_grounded(
                "Có **Áo Sơ Mi Cotton Oxford Dáng Suông** và **Quần jeans cạp trễ ống rộng** (STT 16) nhé!",
                intent_search,
                [shirt],
            )
        )
        # Bịa tên SP không có trong danh sách -> bị chặn
        self.assertFalse(
            _is_reply_grounded(
                "Bên mình có Áo Vest Hàng Hiệu giá 590.000đ nhé!",
                intent_search,
                [shirt],
            )
        )
        # Khi kho trống (products=[]) mà LLM tự bịa giá hoặc bịa danh sách SP/kích thước -> bị chặn
        self.assertFalse(
            _is_reply_grounded("Mẫu này giá 350.000đ nhé!", intent_search, [])
        )
        self.assertFalse(
            _is_reply_grounded(
                "Dưới đây là một số sản phẩm giữ ấm:\n1. Năng động - Mát mẻ (áo sơ mi - 38-40cm)",
                intent_search,
                [],
                match_level="none",
            )
        )
        # Khi exact match mà LLM lại tự nói "chưa có sẵn" hoặc bịa "size 10cm" -> bị chặn
        self.assertFalse(
            _is_reply_grounded(
                "Hiện tại chưa có sẵn Áo Sơ Mi Cotton Oxford Dáng Suông (size 10cm).",
                intent_search,
                [shirt],
                match_level="exact",
            )
        )
        # Khi similar_style mà LLM quên nói chưa có món khách hỏi -> bị chặn để dùng câu giải thích chuẩn
        self.assertFalse(
            _is_reply_grounded(
                "Bên mình có Áo Sơ Mi Cotton Oxford Dáng Suông giá 590.000đ nhé!",
                intent_search,
                [shirt],
                match_level="similar_style",
            )
        )
        self.assertTrue(
            _is_reply_grounded(
                "Mẫu bạn hỏi hiện chưa có sẵn, bạn tham khảo Áo Sơ Mi Cotton Oxford Dáng Suông giá 590.000đ cùng style nhé!",
                intent_search,
                [shirt],
                match_level="similar_style",
            )
        )
        # localhost -> 127.0.0.1 để tránh delay IPv6 trên Windows
        with patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://localhost:11434/"):
            self.assertEqual(_ollama_base_url(), "http://127.0.0.1:11434")

    async def test_generate_stylist_reply_does_not_call_ollama_when_catalog_empty(self) -> None:
        mock_client = AsyncMock()
        with (
            patch("app.services.llm_service.settings.OLLAMA_CHAT_MODEL", "muji-stylist"),
            patch("app.services.llm_service.httpx.AsyncClient", return_value=mock_client),
        ):
            reply, src = await generate_stylist_reply(
                "Trời lạnh không mặc được đồ len, có gì ấm không?",
                ParsedIntent(intent="search_product", tags=["Ấm áp"], exclude_material="len"),
                [],
                match_level="none",
            )
        self.assertEqual(src, "template_fallback")
        self.assertIn("chưa có", reply.lower())
        mock_client.post.assert_not_called()

    async def test_winter_query_excludes_summer_tags_and_honest_when_tags_unmatched(self) -> None:
        # 1. Tag xung khắc tự động loại trừ đồ Mùa hè / Mát mẻ khi hỏi Mùa đông
        conflicts = get_conflicting_tags(["Mùa đông"])
        self.assertIn("Mùa hè", conflicts)
        self.assertIn("Mát mẻ", conflicts)

        # 2. Trong DB chỉ có đồ Mùa hè / Mát mẻ -> không bao giờ trả sản phẩm mùa hè cho câu hỏi mùa đông
        db = _fake_db_session()
        summer_id = CANONICAL_STYLE_TAGS.index("Mùa hè") + 1
        cool_id = CANONICAL_STYLE_TAGS.index("Mát mẻ") + 1
        winter_id = CANONICAL_STYLE_TAGS.index("Mùa đông") + 1

        async def _fake_candidates(db_arg, **kwargs):
            ex_tags = set(kwargs.get("exclude_tag_ids") or [])
            tag_ids = set(kwargs.get("tag_ids") or [])
            # Giả lập kho chỉ có 1 áo thun gắn tag Mùa hè & Mát mẻ
            product_tags = {summer_id, cool_id}
            if product_tags & ex_tags:
                return []
            if tag_ids and not (product_tags & tag_ids):
                return []
            return [_sample_product(pid=1, name="Áo thun nữ nhún eo")]

        with (
            patch("app.services.llm_service.settings.OLLAMA_BASE_URL", "http://127.0.0.1:1"),
            patch("app.api.v1.endpoints.ai_client.get_embedding_async", AsyncMock(return_value=[0.01] * 1024)),
            patch("app.api.v1.endpoints.ai_client._query_variant_candidates", side_effect=_fake_candidates),
        ):
            res_winter = await ai_stylist_chat(
                _dummy_request(),
                ChatRequest(message="tư vấn sản phẩm mùa đông"),
                db,
            )
            self.assertEqual(res_winter.suggested_products, [])
            self.assertEqual(res_winter.match_level, "none")
            self.assertIn("mùa đông", res_winter.reply.lower())
            self.assertIn("chưa có", res_winter.reply.lower())
            self.assertNotIn("Áo thun nữ nhún eo", res_winter.reply)

        # 3. Khi phải bỏ tag không xung khắc (vd: Dự tiệc không có, gợi ý mẫu khác) -> báo rõ chưa có + tham khảo mẫu khác
        mock_client = AsyncMock()
        with (
            patch("app.services.llm_service.settings.OLLAMA_CHAT_MODEL", "muji-stylist"),
            patch("app.services.llm_service.httpx.AsyncClient", return_value=mock_client),
        ):
            reply_other, src_other = await generate_stylist_reply(
                "Tìm đồ dự tiệc",
                ParsedIntent(intent="search_product", tags=["Dự tiệc"]),
                [_sample_product(pid=1, name="Áo thun nữ nhún eo").model_dump()],
                match_level="similar_style",
                missing_criteria=["Dự tiệc"],
                tags_matched=False,
            )
        self.assertEqual(src_other, "template_fallback")
        self.assertIn("chưa có", reply_other.lower())
        self.assertIn("tham khảo các mẫu khác", reply_other.lower())
        self.assertNotIn("cùng style & bối cảnh Dự tiệc", reply_other)
        mock_client.post.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
