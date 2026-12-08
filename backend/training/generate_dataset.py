"""
Sinh bộ dữ liệu chuẩn hóa tiếng Việt (600+ mẫu ChatML JSONL) đa nhiệm (NLU + Stylist Reply)
để fine-tune Qwen2.5-0.5B-Instruct (LoRA) cho MUJI Fashion Store:
  1. Task NLU Parser: Trích xuất đủ 18 trường JSON khớp runtime (`llm_service.py`),
     gồm 24 style_tags, 5 cặp đối lập, item_type, gender, only_new, fit_pref, 3 vòng,
     multi-turn đổi ý, và các intent phản hồi cảm xúc (feedback_dislike, feedback_like, price_objection).
  2. Task Stylist Reply: Sinh câu trả lời tự nhiên bám sát dữ liệu thật từ DB,
     biết xử lý khéo khi khách chê xấu/khen đẹp, chê đắt, hoặc khi không tìm thấy sản phẩm
     thì báo chưa có và gợi ý mẫu cùng style / cùng bối cảnh.

Chạy: python generate_dataset.py
"""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any

SYSTEM_PROMPT = (
    "Bạn là bộ phân tích yêu cầu thời trang cho cửa hàng MUJI. "
    "Hãy trích xuất câu nói hiện tại của khách hàng thành JSON thuần theo schema: "
    '{"intent": "search_product|size_advice|outfit_advice|general_chat|feedback_dislike|feedback_like|price_objection", '
    '"item_type": null, "tags": [], "exclude_tags": [], "exclude_material": null, '
    '"material": null, "color": null, "gender": null, "only_new": false, '
    '"fit_pref": null, "height_cm": null, "weight_kg": null, '
    '"chest_cm": null, "waist_cm": null, "hip_cm": null, '
    '"max_price": null, "need_outfit": false, "search_query": ""}. '
    "gender chỉ nhận 'male', 'female' hoặc null; fit_pref chỉ nhận 'Vừa vặn', 'Thoải mái', 'Rất rộng' hoặc null. "
    "Nếu khách đổi ý định (ví dụ chuyển từ đi biển sang đi làm), CHỈ trích xuất theo ý định mới ở câu hiện tại và KHÔNG giữ tag cũ. "
    "Nếu khách chê sản phẩm vừa tư vấn (xấu quá, cái này mà đẹp gì, sến quá...), dùng intent 'feedback_dislike'; "
    "nếu khen/chốt dùng 'feedback_like'; nếu chê đắt/đòi rẻ hơn dùng 'price_objection'. "
    "Chỉ sử dụng tag hợp lệ trong danh mục chuẩn và chỉ trả về JSON."
)

REPLY_SYSTEM_PROMPT = (
    "Bạn là nhân viên tư vấn thời trang thân thiện của MUJI Việt Nam. "
    "Hãy viết câu trả lời tự nhiên bằng tiếng Việt (2-4 câu, KHÔNG xuất JSON), "
    "CHỈ nhắc đến các sản phẩm, màu sắc, size, giá, chất liệu có trong JSON dữ liệu thật bên dưới. "
    "Nếu intent là 'feedback_dislike' hoặc dislike_acknowledged=true, hãy khéo léo ghi nhận góp ý của khách (không đôi co) rồi giới thiệu hướng gợi ý mới. "
    "Nếu match_level là 'relaxed_attributes' hoặc 'similar_style', phải nói rõ món/tiêu chí trong missing_criteria hiện bên mình chưa có rồi mới gợi ý các sản phẩm cùng style/bối cảnh trong danh sách."
)

CANONICAL_TAGS: list[str] = [
    "Đơn giản", "Quý phái", "Mát mẻ", "Ấm áp", "Thanh lịch",
    "Năng động", "Dễ thương", "Trưởng thành", "Trong sáng", "Gợi cảm",
    "Tối giản", "Streetwear", "Vintage", "Hàn Quốc", "Preppy / Học đường", "Y2K",
    "Đi làm / Công sở", "Đi học", "Đi chơi / Dạo phố", "Dự tiệc",
    "Ở nhà", "Mùa hè", "Mùa đông", "Du lịch / Đi biển",
]

OPPOSING_PAIRS: list[tuple[str, str]] = [
    ("Đơn giản", "Quý phái"),
    ("Mát mẻ", "Ấm áp"),
    ("Thanh lịch", "Năng động"),
    ("Dễ thương", "Trưởng thành"),
    ("Trong sáng", "Gợi cảm"),
]

VALID_INTENTS = {
    "search_product",
    "size_advice",
    "outfit_advice",
    "general_chat",
    "feedback_dislike",
    "feedback_like",
    "price_objection",
}


def _make_nlu_record(user_text: str, output: dict[str, Any]) -> dict[str, Any]:
    intent = output.get("intent", "search_product")
    if intent not in VALID_INTENTS:
        raise ValueError(f"Intent không hợp lệ: {intent}")

    normalized = {
        "intent": intent,
        "item_type": output.get("item_type"),
        "tags": output.get("tags", []),
        "exclude_tags": output.get("exclude_tags", []),
        "exclude_material": output.get("exclude_material"),
        "material": output.get("material"),
        "color": output.get("color"),
        "gender": output.get("gender"),
        "only_new": bool(output.get("only_new", False)),
        "fit_pref": output.get("fit_pref"),
        "height_cm": output.get("height_cm"),
        "weight_kg": output.get("weight_kg"),
        "chest_cm": output.get("chest_cm"),
        "waist_cm": output.get("waist_cm"),
        "hip_cm": output.get("hip_cm"),
        "max_price": output.get("max_price"),
        "need_outfit": bool(output.get("need_outfit", False)),
        "search_query": output.get("search_query", user_text),
    }

    tag_set = set(normalized["tags"])
    for tag in normalized["tags"] + normalized["exclude_tags"]:
        if tag not in CANONICAL_TAGS:
            raise ValueError(f"Tag không hợp lệ: {tag}")
    for left, right in OPPOSING_PAIRS:
        if left in tag_set and right in tag_set:
            raise ValueError(f"Xung đột cặp đối lập trong tags: {left} & {right}")

    return {
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_text},
            {"role": "assistant", "content": json.dumps(normalized, ensure_ascii=False)},
        ]
    }


def _make_reply_record(
    customer_msg: str,
    context_obj: dict[str, Any],
    reply_text: str,
) -> dict[str, Any]:
    user_payload = (
        f"Câu hỏi khách hàng: {customer_msg}\n"
        f"Dữ liệu thật từ kho: {json.dumps(context_obj, ensure_ascii=False)}"
    )
    return {
        "messages": [
            {"role": "system", "content": REPLY_SYSTEM_PROMPT},
            {"role": "user", "content": user_payload},
            {"role": "assistant", "content": reply_text.strip()},
        ]
    }


def build_nlu_samples() -> list[dict[str, Any]]:
    samples: list[tuple[str, dict[str, Any]]] = []

    # 1. Mẫu bối cảnh + phong cách đa dạng (24 tags)
    contexts = [
        ("đi làm văn phòng", "Đi làm / Công sở", "Thanh lịch", "áo sơ mi", "áo sơ mi quần tây công sở"),
        ("đi làm công sở hằng ngày", "Đi làm / Công sở", "Tối giản", None, "đồ đi làm tối giản"),
        ("đi học đại học", "Đi học", "Preppy / Học đường", None, "đồ đi học trẻ trung"),
        ("đi học thêm cuối tuần", "Đi học", "Năng động", "áo thun", "đồ đi học năng động"),
        ("đi chơi dạo phố với bạn", "Đi chơi / Dạo phố", "Hàn Quốc", None, "đồ dạo phố phong cách Hàn Quốc"),
        ("đi cà phê chụp ảnh cuối tuần", "Đi chơi / Dạo phố", "Vintage", None, "đồ đi chơi vintage"),
        ("đi dự tiệc cưới tối nay", "Dự tiệc", "Quý phái", "đầm", "trang phục dự tiệc sang trọng"),
        ("đi tiệc sinh nhật sang trọng", "Dự tiệc", "Trưởng thành", None, "đồ dự tiệc trưởng thành"),
        ("mặc ở nhà cho thoải mái", "Ở nhà", "Đơn giản", None, "đồ mặc nhà thoáng mát"),
        ("ngủ và sinh hoạt ở nhà", "Ở nhà", "Mát mẻ", None, "bộ mặc nhà cotton mát mẻ"),
        ("đi biển mùa hè", "Du lịch / Đi biển", "Mát mẻ", None, "đồ đi biển thoáng mát"),
        ("đi du lịch Đà Nẵng", "Du lịch / Đi biển", "Năng động", "quần short", "đồ du lịch năng động"),
        ("mặc mùa hè nóng bức", "Mùa hè", "Mát mẻ", "áo polo", "quần áo mùa hè thoáng khí"),
        ("mặc mùa đông trời rét", "Mùa đông", "Ấm áp", "áo khoác", "quần áo mùa đông giữ ấm"),
        ("đi Đà Lạt trời se lạnh", "Mùa đông", "Hàn Quốc", "áo khoác", "áo khoác giữ ấm phong cách Hàn Quốc"),
    ]

    styles = [
        ("tối giản kiểu MUJI", "Tối giản"),
        ("streetwear cá tính", "Streetwear"),
        ("vintage cổ điển", "Vintage"),
        ("Hàn Quốc nhẹ nhàng", "Hàn Quốc"),
        ("preppy học đường", "Preppy / Học đường"),
        ("Y2K trẻ trung", "Y2K"),
        ("dễ thương ngọt ngào", "Dễ thương"),
        ("trong sáng tinh khôi", "Trong sáng"),
        ("trưởng thành chững chạc", "Trưởng thành"),
        ("thanh lịch nhã nhặn", "Thanh lịch"),
        ("quý phái sang chảnh", "Quý phái"),
        ("gợi cảm quyến rũ", "Gợi cảm"),
        ("đơn giản dễ mặc", "Đơn giản"),
        ("năng động thể thao", "Năng động"),
    ]

    for ctx_phrase, ctx_tag, default_style, item_type, query in contexts:
        samples.append((f"Tìm đồ mặc {ctx_phrase}", {"tags": [ctx_tag], "search_query": query}))
        samples.append((f"Có mẫu nào hợp {ctx_phrase} không shop?", {"tags": [ctx_tag, default_style], "item_type": item_type, "search_query": query}))
        samples.append((f"Mình cần gợi ý trang phục {ctx_phrase}", {"tags": [ctx_tag], "search_query": query}))
        samples.append((f"Tư vấn bộ {default_style.lower()} để {ctx_phrase}", {"tags": [ctx_tag, default_style], "need_outfit": True, "intent": "outfit_advice", "search_query": query}))

    for style_phrase, style_tag in styles:
        samples.append((f"Tư vấn cho mình đồ phong cách {style_phrase}", {"tags": [style_tag], "search_query": f"trang phục {style_phrase}"}))
        samples.append((f"Shop có áo quần nào style {style_phrase} không?", {"tags": [style_tag], "search_query": f"quần áo {style_phrase}"}))
        samples.append((f"Mình thích mặc kiểu {style_phrase}", {"tags": [style_tag], "search_query": f"đồ {style_phrase}"}))

    # 2. Mẫu trích xuất đúng item_type, giới tính, hàng mới về & form dáng (tránh hỏi 1 đằng trả lời 1 nẻo)
    item_samples: list[tuple[str, dict[str, Any]]] = [
        ("Tìm áo sơ mi nam trắng đi làm", {"item_type": "áo sơ mi", "gender": "male", "color": "trắng", "tags": ["Đi làm / Công sở"], "search_query": "áo sơ mi nam trắng công sở"}),
        ("Cho mình xem các mẫu áo thun nam cổ tròn", {"item_type": "áo thun", "gender": "male", "search_query": "áo thun nam cổ tròn"}),
        ("Shop có áo polo cotton nữ mặc mùa hè không?", {"item_type": "áo polo", "gender": "female", "material": "cotton", "tags": ["Mùa hè", "Mát mẻ"], "search_query": "áo polo cotton nữ mùa hè"}),
        ("Tìm áo khoác nỉ mặc trời lạnh", {"item_type": "áo khoác", "material": "nỉ", "tags": ["Ấm áp", "Mùa đông"], "search_query": "áo khoác nỉ giữ ấm"}),
        ("Có áo len nam giữ nhiệt mùa đông không?", {"item_type": "áo len", "material": "len", "gender": "male", "tags": ["Mùa đông", "Ấm áp"], "search_query": "áo len nam mùa đông"}),
        ("Tìm quần jean nữ ống suông đi chơi", {"item_type": "quần jean", "material": "jean", "gender": "female", "tags": ["Đi chơi / Dạo phố"], "search_query": "quần jean nữ ống suông"}),
        ("Có quần bò nam nào mặc thoải mái không?", {"item_type": "quần jean", "material": "jean", "gender": "male", "fit_pref": "Thoải mái", "search_query": "quần jean nam thoải mái"}),
        ("Tìm quần kaki nam đi làm công sở", {"item_type": "quần kaki", "material": "kaki", "gender": "male", "tags": ["Đi làm / Công sở"], "search_query": "quần kaki nam công sở"}),
        ("Cho mình xem quần short kaki nam đi biển", {"item_type": "quần short", "material": "kaki", "gender": "male", "tags": ["Du lịch / Đi biển", "Mát mẻ"], "search_query": "quần short kaki nam đi biển"}),
        ("Tìm quần ống rộng vải linen nữ", {"item_type": "quần ống rộng", "material": "linen", "gender": "female", "search_query": "quần ống rộng nữ linen"}),
        ("Có chân váy midi xếp ly đi làm không?", {"item_type": "chân váy", "gender": "female", "tags": ["Đi làm / Công sở", "Thanh lịch"], "search_query": "chân váy midi xếp ly công sở"}),
        ("Tìm đầm suông mặc đi du lịch mùa hè", {"item_type": "đầm", "gender": "female", "tags": ["Du lịch / Đi biển", "Mùa hè", "Mát mẻ"], "search_query": "đầm suông đi du lịch mùa hè"}),
        ("Có túi tote vải canvas đựng laptop đi học không?", {"item_type": "túi tote", "material": "canvas", "tags": ["Đi học", "Tối giản"], "search_query": "túi tote vải canvas đi học"}),
        ("Shop có bán giày sneaker tối giản không?", {"item_type": "giày", "tags": ["Tối giản", "Năng động"], "search_query": "giày sneaker tối giản"}),
        ("Tìm áo nam hàng mới về form rộng thoải mái", {"item_type": "áo", "gender": "male", "only_new": True, "fit_pref": "Rất rộng", "search_query": "áo nam hàng mới về form rộng"}),
        ("Xem các mẫu mới về cho nữ mặc đi làm", {"gender": "female", "only_new": True, "tags": ["Đi làm / Công sở"], "search_query": "đồ nữ hàng mới về đi làm"}),
        ("Có set đồ bộ nỉ nam mặc mùa đông không?", {"item_type": "set đồ", "material": "nỉ", "gender": "male", "tags": ["Mùa đông", "Ấm áp"], "need_outfit": True, "search_query": "set bộ nỉ nam mùa đông"}),
    ]
    samples.extend(item_samples)

    # 3. Mẫu phủ định chất liệu & phủ định cặp đối lập (kể cả viết tắt ko/k)
    negative_cases = [
        ("Trời lạnh mà tôi không mặc được đồ len, có gì ấm không?", {"tags": ["Mùa đông", "Ấm áp"], "exclude_tags": ["Mát mẻ"], "exclude_material": "len", "search_query": "áo khoác nỉ cotton giữ ấm mùa đông"}),
        ("Trời lạnh mà tui ko mặc len được, có áo khoác gì ấm ko?", {"item_type": "áo khoác", "tags": ["Mùa đông", "Ấm áp"], "exclude_material": "len", "search_query": "áo khoác không len giữ ấm"}),
        ("Mình bị dị ứng vải len, cần tìm áo khoác ấm áp", {"item_type": "áo khoác", "tags": ["Ấm áp"], "exclude_tags": ["Mát mẻ"], "exclude_material": "len", "search_query": "áo khoác giữ ấm không len"}),
        ("Không mặc vải tổng hợp polyester, có áo mùa hè cotton không?", {"item_type": "áo", "tags": ["Mùa hè", "Mát mẻ"], "exclude_tags": ["Ấm áp"], "exclude_material": "polyester", "material": "cotton", "search_query": "áo cotton mùa hè mát mẻ"}),
        ("Mình ghét vải thô cứng, tìm đồ mặc nhà mềm mại", {"tags": ["Ở nhà", "Đơn giản"], "exclude_material": "thô", "material": "cotton", "search_query": "đồ mặc nhà cotton mềm"}),
        ("Không thích mặc jean cứng, có quần nào đi làm thoải mái không?", {"item_type": "quần", "tags": ["Đi làm / Công sở", "Thanh lịch"], "exclude_material": "jean", "fit_pref": "Thoải mái", "search_query": "quần tây kaki công sở thoải mái"}),
        ("Tìm đồ đi chơi dễ thương nhưng đừng quá gợi cảm", {"tags": ["Đi chơi / Dạo phố", "Dễ thương", "Trong sáng"], "exclude_tags": ["Gợi cảm", "Trưởng thành"], "search_query": "váy áo dễ thương trong sáng đi chơi"}),
        ("Áo đi tiệc nhưng kín đáo, trong sáng chứ không muốn hở hang gợi cảm", {"item_type": "áo", "tags": ["Dự tiệc", "Trong sáng"], "exclude_tags": ["Gợi cảm"], "search_query": "áo dự tiệc kín đáo trong sáng"}),
        ("Muốn mặc kiểu trưởng thành đi làm, tránh phong cách nhí nhảnh dễ thương", {"tags": ["Đi làm / Công sở", "Trưởng thành", "Thanh lịch"], "exclude_tags": ["Dễ thương"], "search_query": "đồ công sở trưởng thành thanh lịch"}),
        ("Mình thích đồ năng động trẻ trung chứ không thích cứng nhắc thanh lịch quá", {"tags": ["Năng động"], "exclude_tags": ["Thanh lịch"], "search_query": "trang phục năng động trẻ trung"}),
        ("Tìm đồ đơn giản tối giản, không cần cầu kỳ quý phái", {"tags": ["Đơn giản", "Tối giản"], "exclude_tags": ["Quý phái"], "search_query": "trang phục đơn giản tối giản"}),
        ("Áo khoác mặc mùa thu mát mẻ, đừng dày cộm ấm áp quá", {"item_type": "áo khoác", "tags": ["Mát mẻ"], "exclude_tags": ["Ấm áp"], "search_query": "áo khoác mỏng thoáng mát"}),
        ("Đi học kiểu Preppy trong sáng, không mặc đồ Y2K hở eo", {"tags": ["Đi học", "Preppy / Học đường", "Trong sáng"], "exclude_tags": ["Y2K", "Gợi cảm"], "search_query": "đồ đi học preppy kín đáo"}),
    ]
    for q, spec in negative_cases:
        samples.append((q, spec))
        samples.append((q.replace("?", " ạ?"), spec))

    # 4. Mẫu tư vấn Size theo chiều cao / cân nặng / 3 vòng / fit_pref
    heights_weights = [
        (152, 43), (155, 46), (158, 49), (160, 52), (162, 54),
        (165, 56), (167, 60), (168, 58), (170, 63), (172, 66),
        (175, 70), (176, 74), (178, 76), (180, 80), (183, 84),
    ]
    size_templates = [
        "Mình cao {h}cm nặng {w}kg thì mặc size gì?",
        "Cao {h_dot} nặng {w} cân chọn size nào vừa ạ?",
        "Tư vấn size cho người cao {h} cm, {w} kg với",
        "Mình {h}cm {w}kg mặc áo sơ mi size gì đẹp?",
        "Với chiều cao {h_dot} và cân nặng {w}kg có vừa size M không?",
    ]
    for h, w in heights_weights:
        h_dot = f"1m{h - 100}"
        tpl = random.Random(h * 100 + w).choice(size_templates)
        text = tpl.format(h=h, h_dot=h_dot, w=w)
        samples.append((
            text,
            {
                "intent": "size_advice",
                "item_type": "áo sơ mi" if "sơ mi" in text else None,
                "height_cm": h,
                "weight_kg": w,
                "search_query": f"tư vấn size {h}cm {w}kg",
            },
        ))

    combo_size_queries = [
        ("Mình cao 1m65 nặng 55kg, muốn tìm áo sơ mi trắng đi làm size vừa", {"intent": "size_advice", "item_type": "áo sơ mi", "tags": ["Đi làm / Công sở", "Thanh lịch"], "color": "trắng", "fit_pref": "Vừa vặn", "height_cm": 165, "weight_kg": 55, "search_query": "áo sơ mi trắng công sở"}),
        ("Cao 1m72 68kg có mẫu quần kaki nam tối giản nào mặc đi học không?", {"intent": "size_advice", "item_type": "quần kaki", "gender": "male", "tags": ["Đi học", "Tối giản"], "height_cm": 172, "weight_kg": 68, "search_query": "quần kaki nam tối giản đi học"}),
        ("158cm 47kg mặc váy Hàn Quốc dễ thương đi chơi chọn size gì shop?", {"intent": "size_advice", "item_type": "đầm", "gender": "female", "tags": ["Hàn Quốc", "Dễ thương", "Đi chơi / Dạo phố"], "height_cm": 158, "weight_kg": 47, "search_query": "váy Hàn Quốc dễ thương đi chơi"}),
        ("Mình 1m76 74kg cần bộ đồ nam năng động mặc thoải mái không len", {"intent": "size_advice", "item_type": "set đồ", "gender": "male", "fit_pref": "Thoải mái", "tags": ["Năng động"], "exclude_material": "len", "height_cm": 176, "weight_kg": 74, "search_query": "bộ đồ nam năng động"}),
        ("Nữ vòng 1 86cm vòng 2 66cm vòng 3 92cm mặc đầm suông size nào vừa?", {"intent": "size_advice", "item_type": "đầm", "gender": "female", "chest_cm": 86, "waist_cm": 66, "hip_cm": 92, "fit_pref": "Vừa vặn", "search_query": "tư vấn size đầm nữ"}),
        ("Nam cao 1m70 65kg thích form rộng oversize mặc áo thun size gì?", {"intent": "size_advice", "item_type": "áo thun", "gender": "male", "fit_pref": "Rất rộng", "height_cm": 170, "weight_kg": 65, "search_query": "áo thun nam oversize"}),
    ]
    samples.extend(combo_size_queries)

    # 5. Mẫu màu sắc + chất liệu + ngân sách (kể cả từ lóng "xị")
    colors = ["trắng", "đen", "be", "kem", "xanh navy", "xanh rêu", "xám", "nâu"]
    materials = ["cotton", "linen", "lụa", "kaki", "denim", "nỉ", "canvas"]
    budgets = [
        ("dưới 300k", 300000),
        ("tầm 3 xị", 300000),
        ("tầm dưới 400 nghìn", 400000),
        ("khoảng 500k đổ lại", 500000),
        ("không quá 700.000đ", 700000),
        ("dưới 1 triệu", 1000000),
    ]
    for color in colors:
        samples.append((
            f"Có áo màu {color} phong cách tối giản để đi làm không?",
            {"item_type": "áo", "tags": ["Tối giản", "Đi làm / Công sở"], "color": color, "search_query": f"áo màu {color} tối giản đi làm"},
        ))
    for mat in materials:
        samples.append((
            f"Shop có sản phẩm chất liệu {mat} mặc mùa hè mát mẻ không?",
            {"tags": ["Mùa hè", "Mát mẻ"], "material": mat, "search_query": f"đồ chất liệu {mat} mùa hè"},
        ))
    for b_text, b_val in budgets:
        samples.append((
            f"Gợi ý đồ đi chơi năng động giá {b_text}",
            {"tags": ["Đi chơi / Dạo phố", "Năng động"], "max_price": b_val, "search_query": "đồ đi chơi năng động"},
        ))
        samples.append((
            f"Có áo sơ mi công sở thanh lịch {b_text} không?",
            {"item_type": "áo sơ mi", "tags": ["Đi làm / Công sở", "Thanh lịch"], "max_price": b_val, "search_query": "áo sơ mi công sở thanh lịch"},
        ))

    # 6. Mẫu phối đồ (Outfit Advice)
    outfit_prompts = [
        ("Phối giúp mình một set đồ đi làm thanh lịch kiểu MUJI", ["Đi làm / Công sở", "Thanh lịch", "Tối giản"], None, None),
        ("Tư vấn cách phối đồ đi chơi cuối tuần phong cách Streetwear năng động", ["Đi chơi / Dạo phố", "Streetwear", "Năng động"], None, None),
        ("Mình sắp đi du lịch biển, gợi ý phối 1 bộ mát mẻ dễ thương", ["Du lịch / Đi biển", "Mát mẻ", "Dễ thương"], None, None),
        ("Gợi ý set đồ mùa đông ấm áp phong cách Hàn Quốc nhưng không mặc len", ["Mùa đông", "Ấm áp", "Hàn Quốc"], "len", None),
        ("Mix đồ dự tiệc sang trọng quý phái màu đen giúp mình với", ["Dự tiệc", "Quý phái"], None, "đen"),
        ("Phối đồ đi học style Preppy gọn gàng trong sáng", ["Đi học", "Preppy / Học đường", "Trong sáng"], None, None),
        ("Gợi ý combo đi cà phê phong cách Vintage nhẹ nhàng", ["Đi chơi / Dạo phố", "Vintage", "Đơn giản"], None, None),
    ]
    for prompt_text, tags, ex_mat, col in outfit_prompts:
        samples.append((
            prompt_text,
            {
                "intent": "outfit_advice",
                "tags": tags,
                "exclude_material": ex_mat,
                "color": col,
                "need_outfit": True,
                "search_query": prompt_text,
            },
        ))

    # 7. PHẢN HỒI CHÊ / KHEN / CHÊ ĐẮT (Kịch bản người dùng yêu cầu!)
    dislike_texts = [
        "Xấu quá",
        "Cái này mà đẹp gì",
        "Nhìn kỳ quá, không thích mẫu này",
        "Sến quá shop ơi, có kiểu khác không?",
        "Mẫu này nhìn hơi già quá",
        "Chán quá, nhìn bình thường quá",
        "Không hợp gu mình lắm",
        "Đổi mẫu khác đi, cái này xấu thế",
        "Mấy mẫu trên nhìn chán òm",
        "Ko thích cái này lắm",
    ]
    for txt in dislike_texts:
        samples.append((txt, {"intent": "feedback_dislike", "search_query": txt}))

    like_texts = [
        "Đẹp quá shop ơi",
        "Mẫu này xinh quá",
        "Ưng ghê á",
        "Ổn áp đó, hợp gu mình",
        "Tuyệt vời, mình thích mẫu này",
        "Ok chốt mẫu này nhé",
        "Đẹp lắm bạn",
    ]
    for txt in like_texts:
        samples.append((txt, {"intent": "feedback_like", "search_query": txt}))

    price_obj_texts = [
        "Đắt quá bạn ơi",
        "Giá hơi cao quá",
        "Mắc quá, có cái nào rẻ hơn không?",
        "Hơi chát, tìm mẫu giá mềm hơn đi",
        "Vượt ngân sách rồi, có mẫu rẻ chút không?",
        "Rẻ hơn",
    ]
    for txt in price_obj_texts:
        samples.append((txt, {"intent": "price_objection", "search_query": txt}))

    # 8. Hội thoại chung & câu hỏi bảo quản chất liệu (general_chat)
    general_chats = [
        "Xin chào shop",
        "Chào bạn, mình cần tư vấn chút",
        "Hello AI Stylist",
        "Cảm ơn bạn nhiều nhé",
        "Shop có hỗ trợ đổi size nếu mặc không vừa không?",
        "Thời gian giao hàng tầm mấy ngày vậy?",
        "Bạn có thể làm gì giúp mình?",
        "Áo linen giặt máy có bị nhăn không?",
        "Vải cotton hữu cơ mặc mùa hè có nóng không?",
        "Shop mở cửa mấy giờ vậy?",
    ]
    for text in general_chats:
        samples.append((text, {"intent": "general_chat", "search_query": text}))

    # 9. Multi-turn hội thoại (đổi ý định hoặc chê sau khi đã tư vấn)
    multiturn_cases = [
        (
            "Ngữ cảnh hội thoại gần đây (nếu khách đổi ý định ở câu mới thì bỏ hoàn toàn tiêu chí cũ):\n"
            "Khách: Tìm đồ đi biển mùa hè\n"
            "Trợ lý: Kho MUJI hiện có Đầm Suông Vải Linen Pha Cotton.\n\n"
            "Câu hiện tại của khách: Thôi không đi biển nữa, tìm áo sơ mi đi làm công sở",
            {
                "intent": "search_product",
                "item_type": "áo sơ mi",
                "tags": ["Đi làm / Công sở"],
                "search_query": "áo sơ mi đi làm công sở",
            },
        ),
        (
            "Ngữ cảnh hội thoại gần đây (nếu khách đổi ý định ở câu mới thì bỏ hoàn toàn tiêu chí cũ):\n"
            "Khách: Tìm áo thun nam đi chơi\n"
            "Trợ lý: Kho MUJI hiện có Áo Thun Cổ Tròn Vải Dày Cơ Bản.\n\n"
            "Câu hiện tại của khách: Cái này mà đẹp gì",
            {
                "intent": "feedback_dislike",
                "search_query": "Cái này mà đẹp gì",
            },
        ),
        (
            "Ngữ cảnh hội thoại gần đây (nếu khách đổi ý định ở câu mới thì bỏ hoàn toàn tiêu chí cũ):\n"
            "Khách: Tìm chân váy đi làm\n"
            "Trợ lý: Kho MUJI hiện có Chân Váy Midi Xếp Ly Thanh Lịch (656.000đ).\n\n"
            "Câu hiện tại của khách: Đắt quá có mẫu nào rẻ hơn không?",
            {
                "intent": "price_objection",
                "search_query": "Đắt quá có mẫu nào rẻ hơn không?",
            },
        ),
        (
            "Ngữ cảnh hội thoại gần đây (nếu khách đổi ý định ở câu mới thì bỏ hoàn toàn tiêu chí cũ):\n"
            "Khách: Tìm quần jean nữ\n"
            "Trợ lý: Kho MUJI hiện có Quần Jeans Suông Cotton Hữu Cơ.\n\n"
            "Câu hiện tại của khách: Đẹp quá mình ưng mẫu này",
            {
                "intent": "feedback_like",
                "search_query": "Đẹp quá mình ưng mẫu này",
            },
        ),
    ]
    samples.extend(multiturn_cases)

    # Nhân rộng biến thể tự nhiên không trùng lặp
    prefixes = ["", "Shop ơi ", "Bạn ơi ", "Cho mình hỏi ", "Tư vấn giúp mình "]
    suffixes = ["", " ạ", " giúp mình với", " nhé", " được không?"]
    augmented: list[tuple[str, dict[str, Any]]] = []
    seen_texts: set[str] = set()

    for idx, (text, spec) in enumerate(samples):
        clean_t = text.strip()
        if clean_t.lower() not in seen_texts:
            seen_texts.add(clean_t.lower())
            augmented.append((clean_t, spec))

        intent_val = spec.get("intent", "search_product")
        if (
            len(augmented) < 520
            and not clean_t.startswith("Ngữ cảnh hội thoại")
            and intent_val in ("search_product", "outfit_advice")
        ):
            p = prefixes[(idx + 1) % len(prefixes)]
            s = suffixes[(idx + 2) % len(suffixes)]
            alt = f"{p}{clean_t[0].lower() + clean_t[1:] if p else clean_t}".rstrip("?.!") + s
            if alt.lower() not in seen_texts:
                seen_texts.add(alt.lower())
                augmented.append((alt, spec))

    return [_make_nlu_record(text, spec) for text, spec in augmented]


def build_stylist_reply_samples() -> list[dict[str, Any]]:
    """Sinh các mẫu hội thoại giúp model tự viết câu trả lời bán hàng tự nhiên, bám sát dữ liệu thật."""
    reply_cases: list[tuple[str, dict[str, Any], str]] = [
        (
            "Cái này mà đẹp gì",
            {
                "intent": "feedback_dislike",
                "match_level": "exact",
                "missing_criteria": [],
                "dislike_acknowledged": True,
                "products": [
                    {"name": "Áo Sơ Mi Cotton Oxford Dáng Suông", "color": "Trắng", "size": "M", "price_vnd": 590000, "stock": 25, "material": "100% Cotton hữu cơ"}
                ],
            },
            "Mình cảm ơn bạn đã góp ý thẳng thắn! Đúng là gu thẩm mỹ mỗi người mỗi khác, mình đã bỏ qua mẫu vừa rồi và chọn lại **Áo Sơ Mi Cotton Oxford Dáng Suông** (Trắng - size M, 590.000đ) chất liệu 100% Cotton hữu cơ thanh lịch hơn để bạn tham khảo. Bạn bấm vào thẻ sản phẩm bên dưới để xem chi tiết nhé!",
        ),
        (
            "Xấu quá, sến quá",
            {
                "intent": "feedback_dislike",
                "match_level": "none",
                "missing_criteria": [],
                "dislike_acknowledged": True,
                "products": [],
            },
            "Mình ghi nhận góp ý của bạn ạ! Để mình chọn lại đúng gu hơn, bạn chia sẻ thêm giúp mình bạn thích phong cách nào (tối giản, Hàn Quốc, streetwear hay trẻ trung...) và dự định mặc vào dịp gì nhé?",
        ),
        (
            "Đẹp quá mình thích mẫu này",
            {
                "intent": "feedback_like",
                "match_level": "exact",
                "missing_criteria": [],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Đầm Suông Vải Linen Pha Cotton", "color": "Kem", "size": "M", "price_vnd": 920000, "stock": 16, "material": "Linen pha Cotton"}
                ],
            },
            "Rất vui vì bạn ưng **Đầm Suông Vải Linen Pha Cotton** (Kem - size M, 920.000đ)! Nếu bạn muốn mình kiểm tra size vừa vặn nhất, cứ nhắn chiều cao và cân nặng (hoặc bấm vào thẻ sản phẩm bên dưới để xem bảng size nhé).",
        ),
        (
            "Tìm áo sơ mi nữ màu đỏ đi làm",
            {
                "intent": "search_product",
                "match_level": "relaxed_attributes",
                "missing_criteria": ["màu đỏ"],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Áo Sơ Mi Cotton Oxford Dáng Suông", "color": "Trắng", "size": "M", "price_vnd": 590000, "stock": 25, "material": "100% Cotton hữu cơ"}
                ],
            },
            "Hiện tại mẫu áo sơ mi **màu đỏ** bên mình chưa có sẵn trong kho. Tuy nhiên cùng kiểu áo sơ mi đi làm công sở bạn đang tìm, MUJI đang sẵn **Áo Sơ Mi Cotton Oxford Dáng Suông** (Trắng - size M, 590.000đ) chất liệu 100% Cotton hữu cơ thoáng khí rất dễ phối đồ. Bạn xem thử thẻ sản phẩm bên dưới nhé!",
        ),
        (
            "Shop có váy dạ hội đính kim sa dự tiệc không?",
            {
                "intent": "search_product",
                "match_level": "similar_style",
                "missing_criteria": ["váy dạ hội đính kim sa"],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Chân Váy Midi Xếp Ly Thanh Lịch", "color": "Đen", "size": "S", "price_vnd": 656000, "stock": 12, "material": "Polyester pha Cotton"},
                    {"name": "Đầm Suông Vải Linen Pha Cotton", "color": "Kem", "size": "M", "price_vnd": 920000, "stock": 16, "material": "Linen pha Cotton"},
                ],
            },
            "Mẫu **váy dạ hội đính kim sa** hiện bên mình chưa có sẵn vì MUJI thiên về thiết kế tối giản. Tuy nhiên với bối cảnh dự tiệc bạn đang tìm, mình gợi ý **Chân Váy Midi Xếp Ly Thanh Lịch** (Đen - size S, 656.000đ) và **Đầm Suông Vải Linen Pha Cotton** (Kem - size M, 920.000đ) rất nhã nhặn và giữ phom đẹp.",
        ),
        (
            "Đắt quá có mẫu nào rẻ hơn không?",
            {
                "intent": "price_objection",
                "match_level": "exact",
                "missing_criteria": [],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Áo Polo Cotton Dệt Kim Mát Nhẹ", "color": "Trắng", "size": "M", "price_vnd": 490000, "stock": 20, "material": "100% Cotton Pique"},
                    {"name": "Áo Thun Cổ Tròn Vải Dày Cơ Bản", "color": "Trắng", "size": "M", "price_vnd": 350000, "stock": 30, "material": "100% Cotton chải kỹ"},
                ],
            },
            "Để tối ưu ngân sách hơn cho bạn, MUJI đang có các lựa chọn giá mềm hơn như **Áo Polo Cotton Dệt Kim Mát Nhẹ** (Trắng - size M, 490.000đ) và **Áo Thun Cổ Tròn Vải Dày Cơ Bản** (Trắng - size M, 350.000đ). Cả hai đều là chất liệu cotton thoáng mát và dễ mặc hằng ngày!",
        ),
        (
            "Mình cao 1m65 nặng 55kg tìm áo sơ mi đi làm",
            {
                "intent": "size_advice",
                "match_level": "exact",
                "missing_criteria": [],
                "dislike_acknowledged": False,
                "size_advice": {"recommended_size": "M", "note": "Chuẩn phổ thông nữ"},
                "products": [
                    {"name": "Áo Sơ Mi Cotton Oxford Dáng Suông", "color": "Trắng", "size": "M", "price_vnd": 590000, "stock": 25, "material": "100% Cotton hữu cơ"}
                ],
            },
            "Với chiều cao 1m65 nặng 55kg, size phù hợp nhất cho bạn là **M** (Chuẩn phổ thông nữ). Kho MUJI hiện còn **Áo Sơ Mi Cotton Oxford Dáng Suông** (Trắng - size M, 590.000đ) bằng 100% Cotton hữu cơ rất hợp đi làm công sở. Bạn bấm vào thẻ sản phẩm bên dưới để đặt hàng nhé!",
        ),
        (
            "Tìm áo khoác gió đi phượt cuối tuần",
            {
                "intent": "search_product",
                "match_level": "exact",
                "missing_criteria": [],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Áo Khoác Gió Chống Nắng Siêu Nhẹ", "color": "Xanh rêu", "size": "L", "price_vnd": 690000, "stock": 14, "material": "Polyester chống gió"}
                ],
            },
            "Kho MUJI hiện có **Áo Khoác Gió Chống Nắng Siêu Nhẹ** (Xanh rêu - size L, 690.000đ) bằng chất liệu Polyester chống gió rất phù hợp cho chuyến đi phượt cuối tuần của bạn. Bạn bấm vào thẻ sản phẩm bên dưới để xem chi tiết nhé!",
        ),
        (
            "Có quần âu nữ màu tím đi làm không?",
            {
                "intent": "search_product",
                "match_level": "relaxed_attributes",
                "missing_criteria": ["màu tím"],
                "dislike_acknowledged": False,
                "products": [
                    {"name": "Quần Âu Ống Đứng Tối Giản", "color": "Đen", "size": "M", "price_vnd": 720000, "stock": 18, "material": "Cotton pha Spandex"}
                ],
            },
            "Hiện tại mẫu quần âu **màu tím** bên mình chưa có sẵn trong kho. Tuy nhiên cùng kiểu quần âu đi làm bạn đang tìm, MUJI đang có **Quần Âu Ống Đứng Tối Giản** (Đen - size M, 720.000đ) rất dễ phối áo sơ mi. Bạn tham khảo ở thẻ sản phẩm bên dưới nhé!",
        ),
    ]

    records: list[dict[str, Any]] = []
    for customer_msg, ctx, reply in reply_cases:
        records.append(_make_reply_record(customer_msg, ctx, reply))
    return records


def build_samples() -> list[dict[str, Any]]:
    return build_nlu_samples() + build_stylist_reply_samples()


def main() -> None:
    out_path = Path(__file__).resolve().parent / "train_data.jsonl"
    records = build_samples()
    with out_path.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"Đã tạo thành công {len(records)} mẫu huấn luyện tại: {out_path}")


if __name__ == "__main__":
    main()