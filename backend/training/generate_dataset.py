"""
Sinh bộ dữ liệu chuẩn hóa tiếng Việt (350+ mẫu ChatML JSONL) để fine-tune
Qwen2.5-0.5B-Instruct (LoRA) làm bộ phân tích ý định thời trang (NLU Parser)
khớp đúng 24 style_tags chuẩn hóa của hệ thống MUJI Fashion Store.

Chạy: python generate_dataset.py
"""

from __future__ import annotations

import json
import random
from pathlib import Path
from typing import Any

SYSTEM_PROMPT = (
    "Bạn là bộ phân tích yêu cầu thời trang cho cửa hàng MUJI. "
    "Hãy trích xuất câu nói của khách hàng thành JSON thuần theo schema: "
    '{"intent": "search_product|size_advice|outfit_advice|general_chat", '
    '"tags": [], "exclude_tags": [], "exclude_material": null, '
    '"material": null, "color": null, "height_cm": null, "weight_kg": null, '
    '"max_price": null, "need_outfit": false, "search_query": ""}. '
    "Chỉ sử dụng tag hợp lệ trong danh mục chuẩn và chỉ trả về JSON."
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


def _make_record(user_text: str, output: dict[str, Any]) -> dict[str, Any]:
    normalized = {
        "intent": output.get("intent", "search_product"),
        "tags": output.get("tags", []),
        "exclude_tags": output.get("exclude_tags", []),
        "exclude_material": output.get("exclude_material"),
        "material": output.get("material"),
        "color": output.get("color"),
        "height_cm": output.get("height_cm"),
        "weight_kg": output.get("weight_kg"),
        "max_price": output.get("max_price"),
        "need_outfit": bool(output.get("need_outfit", False)),
        "search_query": output.get("search_query", user_text),
    }

    # Kiểm tra chặt controlled vocabulary và 5 cặp đối lập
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


def build_samples() -> list[dict[str, Any]]:
    samples: list[tuple[str, dict[str, Any]]] = []

    # 1. Mẫu bối cảnh + phong cách đa dạng (24 tags)
    context_templates = [
        ("Tìm đồ mặc {ctx_phrase}", ["{tag}"], "{query}"),
        ("Có mẫu nào hợp {ctx_phrase} không shop?", ["{tag}"], "{query}"),
        ("Mình cần gợi ý trang phục để {ctx_phrase}", ["{tag}"], "{query}"),
        ("Cho mình xem vài bộ đồ phong cách {style_phrase} mặc {ctx_phrase}", ["{style}", "{tag}"], "{style_phrase} {query}"),
        ("Tư vấn giúp mình đồ {style_phrase} nhé", ["{style}"], "{style_phrase}"),
    ]

    contexts = [
        ("đi làm văn phòng", "Đi làm / Công sở", "Thanh lịch", "áo sơ mi quần tây công sở"),
        ("đi làm công sở hằng ngày", "Đi làm / Công sở", "Tối giản", "đồ đi làm tối giản"),
        ("đi học đại học", "Đi học", "Preppy / Học đường", "đồ đi học trẻ trung"),
        ("đi học thêm cuối tuần", "Đi học", "Năng động", "đồ đi học năng động"),
        ("đi chơi dạo phố với bạn", "Đi chơi / Dạo phố", "Hàn Quốc", "đồ dạo phố phong cách Hàn Quốc"),
        ("đi cà phê chụp ảnh cuối tuần", "Đi chơi / Dạo phố", "Vintage", "đồ đi chơi vintage"),
        ("đi dự tiệc cưới tối nay", "Dự tiệc", "Quý phái", "trang phục dự tiệc sang trọng"),
        ("đi tiệc sinh nhật sang trọng", "Dự tiệc", "Trưởng thành", "đồ dự tiệc trưởng thành"),
        ("mặc ở nhà cho thoải mái", "Ở nhà", "Đơn giản", "đồ mặc nhà thoáng mát"),
        ("ngủ và sinh hoạt ở nhà", "Ở nhà", "Mát mẻ", "bộ mặc nhà cotton mát mẻ"),
        ("đi biển mùa hè", "Du lịch / Đi biển", "Mát mẻ", "đồ đi biển thoáng mát"),
        ("đi du lịch Đà Nẵng", "Du lịch / Đi biển", "Năng động", "đồ du lịch năng động"),
        ("mặc mùa hè nóng bức", "Mùa hè", "Mát mẻ", "quần áo mùa hè thoáng khí"),
        ("mặc mùa đông trời rét", "Mùa đông", "Ấm áp", "quần áo mùa đông giữ ấm"),
        ("đi Đà Lạt trời se lạnh", "Mùa đông", "Hàn Quốc", "áo khoác giữ ấm phong cách Hàn Quốc"),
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

    for ctx_phrase, ctx_tag, default_style, query in contexts:
        samples.append((f"Tìm đồ mặc {ctx_phrase}", {"tags": [ctx_tag], "search_query": query}))
        samples.append((f"Có mẫu nào hợp {ctx_phrase} không shop?", {"tags": [ctx_tag, default_style], "search_query": query}))
        samples.append((f"Mình cần gợi ý trang phục {ctx_phrase}", {"tags": [ctx_tag], "search_query": query}))
        samples.append((f"Tư vấn bộ {default_style.lower()} để {ctx_phrase}", {"tags": [ctx_tag, default_style], "need_outfit": True, "intent": "outfit_advice", "search_query": query}))

    for style_phrase, style_tag in styles:
        samples.append((f"Tư vấn cho mình đồ phong cách {style_phrase}", {"tags": [style_tag], "search_query": f"trang phục {style_phrase}"}))
        samples.append((f"Shop có áo quần nào style {style_phrase} không?", {"tags": [style_tag], "search_query": f"quần áo {style_phrase}"}))
        samples.append((f"Mình thích mặc kiểu {style_phrase}", {"tags": [style_tag], "search_query": f"đồ {style_phrase}"}))

    # 2. Mẫu phủ định chất liệu & phủ định cặp đối lập
    negative_cases = [
        ("Trời lạnh mà tôi không mặc được đồ len, có gì ấm không?", {"tags": ["Mùa đông", "Ấm áp"], "exclude_tags": ["Mát mẻ"], "exclude_material": "len", "search_query": "áo khoác nỉ cotton giữ ấm mùa đông"}),
        ("Mình bị dị ứng vải len, cần tìm áo khoác ấm áp", {"tags": ["Ấm áp"], "exclude_tags": ["Mát mẻ"], "exclude_material": "len", "search_query": "áo giữ ấm không len"}),
        ("Trời lạnh nhưng đừng gợi ý đồ len hay lông xù nhé", {"tags": ["Ấm áp", "Mùa đông"], "exclude_material": "len", "search_query": "áo khoác gió nỉ bông giữ ấm"}),
        ("Không mặc vải tổng hợp polyester, có áo mùa hè cotton không?", {"tags": ["Mùa hè", "Mát mẻ"], "exclude_tags": ["Ấm áp"], "exclude_material": "polyester", "material": "cotton", "search_query": "áo cotton mùa hè mát mẻ"}),
        ("Mình ghét vải thô cứng, tìm đồ mặc nhà mềm mại", {"tags": ["Ở nhà", "Đơn giản"], "exclude_material": "thô", "material": "cotton", "search_query": "đồ mặc nhà cotton mềm"}),
        ("Không thích mặc jean cứng, có quần nào đi làm thoải mái không?", {"tags": ["Đi làm / Công sở", "Thanh lịch"], "exclude_material": "jean", "search_query": "quần tây kaki công sở thoải mái"}),
        ("Tìm đồ đi chơi dễ thương nhưng đừng quá gợi cảm", {"tags": ["Đi chơi / Dạo phố", "Dễ thương", "Trong sáng"], "exclude_tags": ["Gợi cảm", "Trưởng thành"], "search_query": "váy áo dễ thương trong sáng đi chơi"}),
        ("Áo đi tiệc nhưng kín đáo, trong sáng chứ không muốn hở hang gợi cảm", {"tags": ["Dự tiệc", "Trong sáng"], "exclude_tags": ["Gợi cảm"], "search_query": "đầm dự tiệc kín đáo trong sáng"}),
        ("Muốn mặc kiểu trưởng thành đi làm, tránh phong cách nhí nhảnh dễ thương", {"tags": ["Đi làm / Công sở", "Trưởng thành", "Thanh lịch"], "exclude_tags": ["Dễ thương"], "search_query": "đồ công sở trưởng thành thanh lịch"}),
        ("Mình thích đồ năng động trẻ trung chứ không thích cứng nhắc thanh lịch quá", {"tags": ["Năng động"], "exclude_tags": ["Thanh lịch"], "search_query": "trang phục năng động trẻ trung"}),
        ("Tìm đồ đơn giản tối giản, không cần cầu kỳ quý phái", {"tags": ["Đơn giản", "Tối giản"], "exclude_tags": ["Quý phái"], "search_query": "trang phục đơn giản tối giản"}),
        ("Áo khoác mặc mùa thu mát mẻ, đừng dày cộm ấm áp quá", {"tags": ["Mát mẻ"], "exclude_tags": ["Ấm áp"], "search_query": "áo khoác mỏng thoáng mát"}),
        ("Cần váy dự tiệc gợi cảm trưởng thành nhưng đừng quá sến", {"tags": ["Dự tiệc", "Gợi cảm", "Trưởng thành"], "exclude_tags": ["Trong sáng", "Dễ thương"], "search_query": "đầm dự tiệc trưởng thành quyến rũ"}),
        ("Đi học kiểu Preppy trong sáng, không mặc đồ Y2K hở eo", {"tags": ["Đi học", "Preppy / Học đường", "Trong sáng"], "exclude_tags": ["Y2K", "Gợi cảm"], "search_query": "đồ đi học preppy kín đáo"}),
    ]
    for q, spec in negative_cases:
        samples.append((q, spec))
        samples.append((q.replace("?", " ạ?"), spec))

    # 3. Mẫu tư vấn Size theo chiều cao / cân nặng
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
                "height_cm": h,
                "weight_kg": w,
                "search_query": f"tư vấn size {h}cm {w}kg",
            },
        ))

    # Kết hợp vừa hỏi size vừa hỏi sản phẩm
    combo_size_queries = [
        ("Mình cao 1m65 nặng 55kg, muốn tìm áo sơ mi trắng đi làm size vừa", {"intent": "size_advice", "tags": ["Đi làm / Công sở", "Thanh lịch"], "color": "trắng", "height_cm": 165, "weight_kg": 55, "search_query": "áo sơ mi trắng công sở"}),
        ("Cao 1m72 68kg có mẫu quần kaki tối giản nào mặc đi học không?", {"intent": "size_advice", "tags": ["Đi học", "Tối giản"], "height_cm": 172, "weight_kg": 68, "search_query": "quần kaki tối giản đi học"}),
        ("158cm 47kg mặc váy Hàn Quốc dễ thương đi chơi chọn size gì shop?", {"intent": "size_advice", "tags": ["Hàn Quốc", "Dễ thương", "Đi chơi / Dạo phố"], "height_cm": 158, "weight_kg": 47, "search_query": "váy Hàn Quốc dễ thương đi chơi"}),
        ("Mình 1m76 74kg cần bộ đồ thể thao năng động không len", {"intent": "size_advice", "tags": ["Năng động"], "exclude_material": "len", "height_cm": 176, "weight_kg": 74, "search_query": "đồ năng động"}),
        ("Nặng 50kg cao 1m60 tìm áo linen mát mẻ đi biển", {"intent": "size_advice", "tags": ["Du lịch / Đi biển", "Mát mẻ"], "material": "linen", "height_cm": 160, "weight_kg": 50, "search_query": "áo linen đi biển mát mẻ"}),
    ]
    samples.extend(combo_size_queries)

    # 4. Mẫu màu sắc + chất liệu + ngân sách
    colors = ["trắng", "đen", "be", "xanh navy", "xám", "nâu", "hồng pastel", "xanh rêu"]
    materials = ["cotton", "linen", "lụa", "kaki", "denim", "nỉ"]
    budgets = [
        ("dưới 300k", 300000),
        ("tầm dưới 400 nghìn", 400000),
        ("khoảng 500k đổ lại", 500000),
        ("không quá 700.000đ", 700000),
        ("dưới 1 triệu", 1000000),
    ]
    for color in colors:
        samples.append((
            f"Có áo màu {color} phong cách tối giản để đi làm không?",
            {"tags": ["Tối giản", "Đi làm / Công sở"], "color": color, "search_query": f"áo màu {color} tối giản đi làm"},
        ))
        samples.append((
            f"Tìm quần hoặc áo màu {color} mặc đi chơi hàng ngày",
            {"tags": ["Đi chơi / Dạo phố", "Đơn giản"], "color": color, "search_query": f"đồ màu {color} đi chơi đơn giản"},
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
            {"tags": ["Đi làm / Công sở", "Thanh lịch"], "max_price": b_val, "search_query": "áo sơ mi công sở thanh lịch"},
        ))

    # 5. Mẫu phối đồ (Outfit Advice)
    outfit_prompts = [
        ("Phối giúp mình một set đồ đi làm thanh lịch kiểu MUJI", ["Đi làm / Công sở", "Thanh lịch", "Tối giản"], None, None),
        ("Tư vấn cách phối đồ đi chơi cuối tuần phong cách Streetwear năng động", ["Đi chơi / Dạo phố", "Streetwear", "Năng động"], None, None),
        ("Mình sắp đi du lịch biển, gợi ý phối 1 bộ mát mẻ dễ thương", ["Du lịch / Đi biển", "Mát mẻ", "Dễ thương"], None, None),
        ("Gợi ý set đồ mùa đông ấm áp phong cách Hàn Quốc nhưng không mặc len", ["Mùa đông", "Ấm áp", "Hàn Quốc"], "len", None),
        ("Mix đồ dự tiệc sang trọng quý phái màu đen giúp mình với", ["Dự tiệc", "Quý phái"], None, "đen"),
        ("Phối đồ đi học style Preppy gọn gàng trong sáng", ["Đi học", "Preppy / Học đường", "Trong sáng"], None, None),
        ("Gợi ý combo đi cà phê phong cách Vintage nhẹ nhàng", ["Đi chơi / Dạo phố", "Vintage", "Đơn giản"], None, None),
        ("Muốn phối đồ Y2K cá tính đi dạo phố", ["Y2K", "Đi chơi / Dạo phố", "Năng động"], None, None),
        ("Gợi ý bộ đồ mặc nhà đơn giản thoáng mát mùa hè", ["Ở nhà", "Đơn giản", "Mùa hè", "Mát mẻ"], None, None),
        ("Tư vấn phối đồ công sở trưởng thành màu be hoặc trắng", ["Đi làm / Công sở", "Trưởng thành", "Thanh lịch"], None, "be"),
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
        samples.append((
            f"{prompt_text} nhé shop",
            {
                "intent": "outfit_advice",
                "tags": tags,
                "exclude_material": ex_mat,
                "color": col,
                "need_outfit": True,
                "search_query": prompt_text,
            },
        ))

    # 6. Hội thoại chào hỏi / chung (general_chat)
    general_chats = [
        "Xin chào shop",
        "Chào bạn, mình cần tư vấn chút",
        "Hello AI Stylist",
        "Cảm ơn bạn nhiều nhé",
        "Shop có hỗ trợ đổi size nếu mặc không vừa không?",
        "Thời gian giao hàng tầm mấy ngày vậy?",
        "Mình muốn hỏi chút về cách chọn đồ",
        "Bạn có thể làm gì giúp mình?",
    ]
    for text in general_chats:
        samples.append((text, {"intent": "general_chat", "search_query": text}))

    # Nhân rộng biến thể tự nhiên để đạt ~350+ mẫu đa dạng không trùng lặp
    prefixes = ["", "Shop ơi ", "Bạn ơi ", "Cho mình hỏi ", "Tư vấn giúp mình "]
    suffixes = ["", " ạ", " giúp mình với", " nhé", " được không?"]
    augmented: list[tuple[str, dict[str, Any]]] = []
    seen_texts: set[str] = set()

    for idx, (text, spec) in enumerate(samples):
        clean_t = text.strip()
        if clean_t.lower() not in seen_texts:
            seen_texts.add(clean_t.lower())
            augmented.append((clean_t, spec))

        # Sinh thêm biến thể tự nhiên cho các câu search/negative/outfit
        if len(augmented) < 380 and spec.get("intent", "search_product") != "general_chat":
            p = prefixes[(idx + 1) % len(prefixes)]
            s = suffixes[(idx + 2) % len(suffixes)]
            alt = f"{p}{clean_t[0].lower() + clean_t[1:] if p else clean_t}".rstrip("?.!") + s
            if alt.lower() not in seen_texts:
                seen_texts.add(alt.lower())
                augmented.append((alt, spec))

    return [_make_record(text, spec) for text, spec in augmented]


def main() -> None:
    out_path = Path(__file__).resolve().parent / "train_data.jsonl"
    records = build_samples()
    with out_path.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    print(f"Đã tạo thành công {len(records)} mẫu huấn luyện tại: {out_path}")


if __name__ == "__main__":
    main()
