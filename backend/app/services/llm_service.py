from __future__ import annotations

import json
import logging
import re
from typing import Any, Literal, Optional

import httpx
from pydantic import BaseModel, Field

from app.core.config import settings

logger = logging.getLogger(__name__)

CANONICAL_STYLE_TAGS: list[str] = [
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

# Các cặp mùa / bối cảnh xung khắc ngữ nghĩa khi tìm kiếm thay thế
CONFLICTING_TAG_PAIRS: list[tuple[str, str]] = OPPOSING_PAIRS + [
    ("Mùa hè", "Mùa đông"),
    ("Mùa hè", "Ấm áp"),
    ("Mùa đông", "Mát mẻ"),
    ("Du lịch / Đi biển", "Mùa đông"),
    ("Du lịch / Đi biển", "Ấm áp"),
    ("Ở nhà", "Dự tiệc"),
    ("Ở nhà", "Đi làm / Công sở"),
]


def get_conflicting_tags(tags: list[str]) -> list[str]:
    """Trả về danh sách các tag đối lập/xung khắc với nhóm tag khách đang yêu cầu."""
    requested = {t.strip() for t in tags if t and t.strip()}
    conflicts: list[str] = []
    for a, b in CONFLICTING_TAG_PAIRS:
        if a in requested and b not in requested and b not in conflicts:
            conflicts.append(b)
        if b in requested and a not in requested and a not in conflicts:
            conflicts.append(a)
    return conflicts

TAG_KEYWORDS: dict[str, tuple[str, ...]] = {
    "Đơn giản": ("đơn giản", "cơ bản", "basic", "dễ mặc", "nhẹ nhàng"),
    "Quý phái": ("quý phái", "sang trọng", "sang chảnh", "kiêu sa"),
    "Mát mẻ": ("mát mẻ", "thoáng mát", "mát", "thoáng khí", "nhẹ mát"),
    "Ấm áp": ("ấm áp", "giữ ấm", "trời lạnh", "rét", "lạnh", "thu đông"),
    "Thanh lịch": ("thanh lịch", "nhã nhặn", "lịch sự", "chỉnh chu", "trang nhã"),
    "Năng động": ("năng động", "thể thao", "trẻ trung", "thoải mái vận động", "cá tính"),
    "Dễ thương": ("dễ thương", "đáng yêu", "cute", "ngọt ngào", "nhí nhảnh"),
    "Trưởng thành": ("trưởng thành", "chững chạc", "đứng đắn"),
    "Trong sáng": ("trong sáng", "kín đáo", "tinh khôi", "thuần khiết", "hiền"),
    "Gợi cảm": ("gợi cảm", "quyến rũ", "sexy", "hở"),
    "Tối giản": ("tối giản", "minimalist", "minimal", "muji"),
    "Streetwear": ("streetwear", "đường phố", "bụi bặm", "oversize"),
    "Vintage": ("vintage", "cổ điển", "retro"),
    "Hàn Quốc": ("hàn quốc", "korean", "ulzzang"),
    "Preppy / Học đường": ("preppy", "học đường", "sinh viên"),
    "Y2K": ("y2k",),
    "Đi làm / Công sở": ("đi làm", "công sở", "văn phòng", "office"),
    "Đi học": ("đi học", "lên giảng đường", "đi thêm"),
    "Đi chơi / Dạo phố": ("đi chơi", "dạo phố", "cà phê", "cuối tuần", "hẹn hò"),
    "Dự tiệc": ("dự tiệc", "đi tiệc", "dạ tiệc", "tiệc cưới", "đám cưới", "party", "sinh nhật"),
    "Ở nhà": ("ở nhà", "mặc nhà", "ngủ"),
    "Mùa hè": ("mùa hè", "nắng nóng", "ngày hè"),
    "Mùa đông": ("mùa đông", "đà lạt", "trời rét", "mùa lạnh"),
    "Du lịch / Đi biển": ("du lịch", "đi biển", "nghỉ dưỡng", "biển", "phượt"),
}

MATERIAL_KEYWORDS: tuple[str, ...] = (
    "len", "cotton", "linen", "lụa", "kaki", "nỉ", "jean", "denim",
    "polyester", "thô", "lông", "canvas", "poplin", "vải gió", "vải thun", "chất thun",
)

COLOR_KEYWORDS: tuple[str, ...] = (
    "trắng ngà", "xanh nhạt", "xanh navy", "xanh rêu", "hồng pastel", "nâu nhạt",
    "trắng", "đen", "be", "kem", "xám", "nâu", "hồng", "đỏ", "vàng", "xanh", "tím", "cam",
)

# Thứ tự từ cụm dài đến từ đơn để nhận diện đúng loại trang phục khách tìm
# Các kiểu đặc thù đứng trước loại tổng quát ("áo", "quần", "đầm", "giày", "túi") để không nhận nhầm
ITEM_TYPE_RULES: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("áo sơ mi", ("áo sơ mi", "sơ mi", "so mi", "sơmi")),
    ("áo dài", ("áo dài",)),
    ("áo vest", ("áo vest", "bộ vest", "vest")),
    ("áo blazer", ("áo blazer", "blazer")),
    ("áo phao", ("áo phao",)),
    ("áo croptop", ("áo croptop", "croptop", "crop top")),
    ("áo hai dây", ("áo hai dây", "áo 2 dây")),
    ("áo ba lỗ", ("áo ba lỗ", "ba lỗ", "tank top")),
    ("áo trễ vai", ("áo trễ vai", "trễ vai")),
    ("áo khoác", ("áo khoác", "khoác", "hoodie", "jacket", "cardigan")),
    ("áo polo", ("áo polo", "polo")),
    ("áo len", ("áo len", "sweater")),
    ("áo thun", ("áo thun", "áo phông", "t-shirt", "tshirt", "áo cộc tay")),
    ("quần short", ("quần short", "quần đùi", "quần sọt", "quần sooc", "short")),
    ("quần jean", ("quần jean", "quần jeans", "quần bò", "jeans")),
    ("quần kaki", ("quần kaki", "quần chinos", "chinos")),
    ("quần ống rộng", ("quần ống rộng", "quần suông", "ống rộng", "ống suông")),
    ("quần jogger", ("quần jogger", "jogger")),
    ("quần yếm", ("quần yếm", "yếm")),
    ("quần legging", ("quần legging", "legging")),
    ("quần tây", ("quần tây", "quần âu")),
    ("váy dạ hội", ("váy dạ hội", "đầm dạ hội", "dạ hội", "váy cưới")),
    ("đầm body", ("đầm body", "váy body", "bodycon")),
    ("đầm maxi", ("đầm maxi", "váy maxi", "maxi")),
    ("chân váy", ("chân váy", "váy xếp ly", "váy midi")),
    ("đầm", ("đầm", "váy liền", "váy suông", "váy")),
    ("set đồ", ("set đồ", "nguyên bộ", "bộ đồ", "combo đồ", "set bộ")),
    ("túi tote", ("túi tote", "túi vải", "tote")),
    ("balo", ("balo", "ba lô")),
    ("túi đeo chéo", ("túi đeo chéo",)),
    ("túi", ("túi xách", "túi đeo", "túi")),
    ("giày cao gót", ("giày cao gót", "cao gót")),
    ("giày tây", ("giày tây", "giày da")),
    ("dép", ("dép", "sandal", "xăng đan")),
    ("giày", ("giày sneaker", "sneaker", "giày thể thao", "giày")),
    ("mũ", ("mũ lưỡi trai", "mũ bucket", "nón", "mũ")),
    ("áo", ("áo",)),
    ("quần", ("quần",)),
)

IntentType = Literal[
    "search_product",
    "size_advice",
    "outfit_advice",
    "general_chat",
    "feedback_dislike",
    "feedback_like",
    "price_objection",
]


class ParsedIntent(BaseModel):
    intent: IntentType = "search_product"
    item_type: Optional[str] = None
    tags: list[str] = Field(default_factory=list)
    exclude_tags: list[str] = Field(default_factory=list)
    exclude_material: Optional[str] = None
    material: Optional[str] = None
    color: Optional[str] = None
    gender: Optional[Literal["male", "female"]] = None
    only_new: bool = False
    fit_pref: Optional[Literal["Vừa vặn", "Thoải mái", "Rất rộng"]] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    chest_cm: Optional[float] = None
    waist_cm: Optional[float] = None
    hip_cm: Optional[float] = None
    max_price: Optional[float] = None
    need_outfit: bool = False
    search_query: str = ""
    parser_source: Literal["ollama", "rule_fallback"] = "rule_fallback"


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start != -1 and end != -1 and end >= start:
        return cleaned[start : end + 1]
    return cleaned


def _sanitize_tags(
    tags: list[str],
    exclude_tags: list[str],
    allowed_tags: set[str],
) -> tuple[list[str], list[str]]:
    clean_exclude: list[str] = [t for t in dict.fromkeys(exclude_tags) if t in allowed_tags]
    exclude_set = set(clean_exclude)

    clean_tags: list[str] = []
    for t in dict.fromkeys(tags):
        if t in allowed_tags and t not in exclude_set:
            clean_tags.append(t)

    # Đảm bảo không giữ đồng thời 2 cực trong cùng 1 cặp đối lập
    tag_set = set(clean_tags)
    for left, right in OPPOSING_PAIRS:
        if left in tag_set and right in tag_set:
            clean_tags = [t for t in clean_tags if t != right]
            tag_set.discard(right)

    return clean_tags, clean_exclude


def _extract_measurements(lower_text: str) -> tuple[Optional[float], Optional[float]]:
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None

    m_meter = re.search(r"\b1\s*m\s*(\d{1,2})\b", lower_text)
    if m_meter:
        tail = m_meter.group(1)
        cm = 100 + (int(tail) * 10 if len(tail) == 1 else int(tail))
        if 130 <= cm <= 210:
            height_cm = float(cm)
    else:
        m_cm = re.search(r"\b(1[3-9]\d|20\d)\s*cm\b", lower_text)
        if m_cm:
            height_cm = float(m_cm.group(1))

    m_kg = re.search(r"\b(\d{2,3}(?:\.\d+)?)\s*(?:kg|cân|kí)\b", lower_text)
    if m_kg:
        kg = float(m_kg.group(1))
        if 30 <= kg <= 150:
            weight_kg = kg

    return height_cm, weight_kg


def _extract_max_price(lower_text: str) -> Optional[float]:
    # 1. Khoảng giá kiểu "tầm 200-300k", "200k-300k", "từ 200 đến 400k" -> lấy cận trên
    m_range_k = re.search(
        r"(?:từ\s*)?\d{1,4}\s*(?:k|nghìn|ngàn)?\s*(?:-|–|đến|tới)\s*(\d{2,4})\s*(?:k|nghìn|ngàn)\b",
        lower_text,
    )
    if m_range_k:
        return float(m_range_k.group(1)) * 1_000

    m_range_tr = re.search(
        r"(?:từ\s*)?\d+(?:[.,]\d+)?\s*(?:triệu|tr)?\s*(?:-|–|đến|tới)\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)\b",
        lower_text,
    )
    if m_range_tr:
        return float(m_range_tr.group(1).replace(",", ".")) * 1_000_000

    # 2. Giá kèm từ khóa hoặc đơn vị rõ ràng: "< 500k", "dưới 500k", "giá 300k", "300k", "500.000đ"
    prefix = r"(?:dưới|tối đa|không quá|tầm|khoảng|giá|ngân sách|<=|<|nhỏ hơn|ít hơn)?"
    m_tr = re.search(rf"{prefix}\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|tr)\b", lower_text)
    if m_tr:
        return float(m_tr.group(1).replace(",", ".")) * 1_000_000

    m_k = re.search(rf"{prefix}\s*(\d{{2,4}})\s*(?:k|nghìn|ngàn)\b", lower_text)
    if m_k:
        return float(m_k.group(1)) * 1_000

    m_vnd = re.search(rf"{prefix}\s*(\d{{1,3}}(?:[.,]\d{{3}})+)\s*(?:đ|vnd|đồng)?\b", lower_text)
    if m_vnd:
        return float(m_vnd.group(1).replace(".", "").replace(",", ""))

    return None


def _extract_three_rounds(
    lower_text: str,
) -> tuple[Optional[float], Optional[float], Optional[float]]:
    chest_cm: Optional[float] = None
    waist_cm: Optional[float] = None
    hip_cm: Optional[float] = None

    m_chest = re.search(r"(?:vòng\s*1|v1|vòng\s*ngực|ngực)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:cm)?\b", lower_text)
    if m_chest:
        val = float(m_chest.group(1))
        if 50 <= val <= 180:
            chest_cm = val

    m_waist = re.search(r"(?:vòng\s*2|v2|vòng\s*eo|eo)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:cm)?\b", lower_text)
    if m_waist:
        val = float(m_waist.group(1))
        if 40 <= val <= 180:
            waist_cm = val

    m_hip = re.search(r"(?:vòng\s*3|v3|vòng\s*mông|vòng\s*hông|mông)\s*[:=]?\s*(\d{2,3}(?:\.\d+)?)\s*(?:cm)?\b", lower_text)
    if m_hip:
        val = float(m_hip.group(1))
        if 50 <= val <= 180:
            hip_cm = val

    return chest_cm, waist_cm, hip_cm


def _extract_gender(lower_text: str) -> Optional[Literal["male", "female"]]:
    if re.search(
        r"\b(?:đồ\s+nữ|áo\s+nữ|quần\s+nữ|nữ\s+giới|cho\s+(?:bạn\s+)?nữ|của\s+nữ|chân\s+váy|váy\s+liền|váy\s+suông|đầm|váy)\b",
        lower_text,
    ):
        if not re.search(r"\bnam\b", lower_text):
            return "female"
    if re.search(r"\b(?:đồ\s+nam|áo\s+nam|quần\s+nam|nam\s+giới|cho\s+(?:bạn\s+)?nam|của\s+nam)\b", lower_text):
        return "male"
    if re.search(r"\bnữ\b", lower_text) and not re.search(r"\bnam\b", lower_text):
        return "female"
    if re.search(r"\bnam\b", lower_text) and not re.search(r"\bnữ\b", lower_text):
        return "male"
    return None


def _extract_fit_pref(lower_text: str) -> Optional[Literal["Vừa vặn", "Thoải mái", "Rất rộng"]]:
    if any(kw in lower_text for kw in ("rất rộng", "oversize", "over size", "rộng thụng", "form rộng", "phom rộng")):
        return "Rất rộng"
    if any(kw in lower_text for kw in ("thoải mái", "hơi rộng", "relaxed", "rộng nhẹ")):
        return "Thoải mái"
    if any(kw in lower_text for kw in ("vừa vặn", "ôm vừa", "mặc vừa", "chuẩn dáng", "slim")):
        return "Vừa vặn"
    return None


def _extract_only_new(lower_text: str) -> bool:
    return any(
        kw in lower_text
        for kw in ("hàng mới", "mới về", "mẫu mới", "sản phẩm mới", "vừa thêm", "mới ra", "new arrival")
    )


DISLIKE_CUES: tuple[str, ...] = (
    "xấu quá", "xấu thế", "xấu òm", "xấu vãi", "xấu điên", "xấu",
    "cái này mà đẹp gì", "đẹp gì", "chả đẹp", "không đẹp", "ko đẹp", "k đẹp",
    "nhìn kỳ", "kỳ quá", "sến quá", "sến", "già quá", "quê quá", "nhà quê",
    "nhàm chán", "tệ quá", "dở quá", "chán quá", "không hợp gu", "ko hợp gu", "ko hợp",
    "không thích mẫu này", "không thích cái này", "ko thích mẫu này", "ko thích cái này",
    "không thích lắm", "ko thích lắm", "đổi mẫu khác", "mẫu khác đi", "cái khác đi",
)

LIKE_CUES: tuple[str, ...] = (
    "đẹp quá", "đẹp lắm", "đẹp ghê", "xinh quá", "xinh lắm", "xinh ghê",
    "ưng quá", "ưng ghê", "ưng ý", "tuyệt vời", "ổn áp", "quá đẹp", "rất đẹp",
    "hợp gu", "thích mẫu này", "thích cái này", "chốt mẫu này", "chốt đơn",
    "ok đó", "okela", "xuất sắc",
)

PRICE_OBJECTION_CUES: tuple[str, ...] = (
    "đắt quá", "mắc quá", "hơi đắt", "hơi mắc", "hơi chát", "chát quá",
    "giá cao", "cao quá", "vượt ngân sách", "rẻ hơn", "thấp hơn",
    "giá mềm hơn", "ít tiền hơn", "rẻ chút", "rẻ nữa", "mềm hơn",
)

CARE_OR_INFO_CUES: tuple[str, ...] = (
    "giặt máy", "có nhăn không", "bị nhăn", "bảo quản", "có nóng không",
    "có co không", "bạn là ai", "bạn tên gì", "mấy giờ mở", "mở cửa",
)

OUT_OF_DOMAIN_CUES: tuple[str, ...] = (
    "laptop", "điện thoại", "iphone", "macbook", "máy tính", "tai nghe",
    "xe máy", "ô tô", "tủ lạnh", "tivi", "trà sữa", "cơm tấm", "bánh mì",
    "đồng hồ thông minh", "mỹ phẩm", "nước hoa", "mũ bảo hiểm",
)

_NEG_CUES: tuple[str, ...] = (
    "không", "chứ không", "tránh", "đừng", "ghét", "dị ứng", "khỏi", "ko", "k", "hok",
)


def _is_cue_negated(lower_text: str, keyword: str) -> bool:
    for cue in _NEG_CUES:
        if re.search(rf"\b{re.escape(cue)}\b[^,.?!;]*\b{re.escape(keyword)}\b", lower_text):
            return True
    return False


def _extract_item_type(lower_text: str) -> Optional[str]:
    for canonical, aliases in ITEM_TYPE_RULES:
        for alias in aliases:
            if re.search(rf"\b{re.escape(alias)}\b", lower_text):
                if _is_cue_negated(lower_text, alias):
                    continue
                return canonical
    return None


def _rule_based_parse(message: str, allowed_tags: set[str]) -> ParsedIntent:
    """Bộ phân tích tiếng Việt rule-based dự phòng khi Ollama chưa bật."""
    lower = message.lower().strip()
    height_cm, weight_kg = _extract_measurements(lower)
    chest_cm, waist_cm, hip_cm = _extract_three_rounds(lower)
    gender = _extract_gender(lower)
    only_new = _extract_only_new(lower)
    fit_pref = _extract_fit_pref(lower)
    max_price = _extract_max_price(lower)
    item_type = _extract_item_type(lower)

    exclude_material: Optional[str] = None
    material: Optional[str] = None
    for mat in MATERIAL_KEYWORDS:
        if not re.search(rf"\b{re.escape(mat)}\b", lower):
            continue
        is_negated = _is_cue_negated(lower, mat)
        if is_negated and not exclude_material:
            exclude_material = mat
        elif not is_negated and not material:
            material = "thun" if mat in ("vải thun", "chất thun") else mat

    color: Optional[str] = None
    for col in COLOR_KEYWORDS:
        if re.search(rf"\b{re.escape(col)}\b", lower):
            if not _is_cue_negated(lower, col):
                color = col
                break

    pos_tags: list[str] = []
    neg_tags: list[str] = []
    for tag_name, keywords in TAG_KEYWORDS.items():
        if tag_name not in allowed_tags:
            continue
        for kw in keywords:
            if not re.search(rf"\b{re.escape(kw)}\b", lower):
                continue
            if _is_cue_negated(lower, kw):
                neg_tags.append(tag_name)
            else:
                pos_tags.append(tag_name)
            break

    # Hỗ trợ các StyleTag mới do Admin tự thêm trong DB (không nằm trong 24 tag mặc định)
    for extra_tag in allowed_tags:
        if extra_tag in TAG_KEYWORDS:
            continue
        aliases = [part.strip().lower() for part in extra_tag.split("/") if part.strip()]
        for kw in aliases:
            if len(kw) < 2 or not re.search(rf"\b{re.escape(kw)}\b", lower):
                continue
            if _is_cue_negated(lower, kw):
                neg_tags.append(extra_tag)
            else:
                pos_tags.append(extra_tag)
            break

    clean_tags, clean_exclude = _sanitize_tags(pos_tags, neg_tags, allowed_tags)

    need_outfit = any(kw in lower for kw in ("phối đồ", "mix đồ", "set đồ", "bộ đồ", "mặc với"))
    has_explicit_search_criteria = bool(
        clean_tags
        or item_type
        or material
        or exclude_material
        or color
        or gender
        or only_new
        or max_price
    )

    is_dislike = any(re.search(rf"\b{re.escape(cue)}\b", lower) for cue in DISLIKE_CUES)
    is_like = any(re.search(rf"\b{re.escape(cue)}\b", lower) for cue in LIKE_CUES)
    is_price_obj = any(cue in lower for cue in PRICE_OBJECTION_CUES)
    is_care_question = any(cue in lower for cue in CARE_OR_INFO_CUES)
    is_out_of_domain = any(re.search(rf"\b{re.escape(cue)}\b", lower) for cue in OUT_OF_DOMAIN_CUES)
    is_greeting = any(
        kw in lower
        for kw in ("xin chào", "chào", "hello", "hi ", "cảm ơn", "cam on", "thank", "đổi size", "giao hàng", "làm gì")
    )

    if is_dislike and not has_explicit_search_criteria:
        intent: IntentType = "feedback_dislike"
    elif is_price_obj and not item_type and not clean_tags and not material and not color:
        intent = "price_objection"
    elif is_like and not has_explicit_search_criteria and height_cm is None and weight_kg is None:
        intent = "feedback_like"
    elif is_out_of_domain and not item_type and not clean_tags:
        intent = "general_chat"
    elif is_care_question and height_cm is None and weight_kg is None and not max_price:
        intent = "general_chat"
    elif not has_explicit_search_criteria and height_cm is None and weight_kg is None and chest_cm is None and waist_cm is None and hip_cm is None and is_greeting:
        intent = "general_chat"
    elif (
        height_cm is not None
        or weight_kg is not None
        or chest_cm is not None
        or waist_cm is not None
        or hip_cm is not None
        or "chọn size" in lower
        or "tư vấn size" in lower
        or "mặc size" in lower
    ):
        intent = "size_advice"
    elif need_outfit:
        intent = "outfit_advice"
    else:
        intent = "search_product"

    return ParsedIntent(
        intent=intent,
        item_type=item_type,
        tags=clean_tags,
        exclude_tags=clean_exclude,
        exclude_material=exclude_material,
        material=material,
        color=color,
        gender=gender,
        only_new=only_new,
        fit_pref=fit_pref,
        height_cm=height_cm,
        weight_kg=weight_kg,
        chest_cm=chest_cm,
        waist_cm=waist_cm,
        hip_cm=hip_cm,
        max_price=max_price,
        need_outfit=need_outfit,
        search_query=message.strip(),
        parser_source="rule_fallback",
    )


def _ollama_base_url() -> str:
    """Chuẩn hóa URL Ollama, đổi localhost -> 127.0.0.1 để tránh delay IPv6 ::1 trên Windows."""
    raw = (settings.OLLAMA_BASE_URL or "http://127.0.0.1:11434").strip().rstrip("/")
    return re.sub(r"^(https?://)localhost(?=(?::\d+)?(?:$|/))", r"\g<1>127.0.0.1", raw, flags=re.IGNORECASE)


async def check_ollama_status() -> dict[str, Any]:
    """Kiểm tra nhanh trạng thái Ollama Server local và model đang cấu hình."""
    base_url = _ollama_base_url()
    target_model = settings.OLLAMA_MODEL
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(connect=1.0, read=2.0, write=1.0, pool=1.0)) as client:
            res = await client.get(f"{base_url}/api/tags")
            res.raise_for_status()
            data = res.json()
        models = [m.get("name", "") for m in data.get("models", []) if m.get("name")]
        model_ready = any(
            m == target_model or m.startswith(f"{target_model}:")
            for m in models
        )
        return {
            "ollama_online": True,
            "ollama_url": base_url,
            "configured_model": target_model,
            "model_ready": model_ready,
            "available_models": models,
        }
    except Exception:
        return {
            "ollama_online": False,
            "ollama_url": base_url,
            "configured_model": target_model,
            "model_ready": False,
            "available_models": [],
        }


def _coerce_float(val: Any, default: Optional[float]) -> Optional[float]:
    if val is None or isinstance(val, bool):
        return default
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        m = re.search(r"-?\d+(?:[.,]\d+)?", val)
        if m:
            try:
                return float(m.group(0).replace(",", "."))
            except ValueError:
                return default
    return default


def _coerce_str_list(val: Any) -> list[str]:
    if not isinstance(val, list):
        return []
    out: list[str] = []
    for item in val:
        if isinstance(item, str) and item.strip():
            out.append(item.strip())
    return out


def _coerce_intent(
    val: Any,
    default: IntentType,
) -> IntentType:
    allowed = {
        "search_product",
        "size_advice",
        "outfit_advice",
        "general_chat",
        "feedback_dislike",
        "feedback_like",
        "price_objection",
    }
    if isinstance(val, str) and val.strip() in allowed:
        return val.strip()  # type: ignore[return-value]
    return default


def _ollama_timeout(read_seconds: float | None = None) -> httpx.Timeout:
    read_val = settings.OLLAMA_TIMEOUT_SECONDS if read_seconds is None else read_seconds
    return httpx.Timeout(connect=1.0, read=read_val, write=2.0, pool=2.0)


def _resolve_keep_alive() -> int | str:
    raw = str(settings.OLLAMA_KEEP_ALIVE or "-1").strip()
    if re.fullmatch(r"-?\d+", raw):
        return int(raw)
    return raw


async def parse_user_query(
    message: str,
    available_tag_names: list[str] | None = None,
    history: list[dict[str, str]] | None = None,
) -> ParsedIntent:
    """Trích xuất tham số cấu trúc từ câu hỏi tiếng Việt qua Ollama Qwen2.5-0.5B (có fallback)."""
    allowed_list = available_tag_names or CANONICAL_STYLE_TAGS
    allowed_set = set(allowed_list)
    extra_tags = [t for t in allowed_list if t not in CANONICAL_STYLE_TAGS]

    system_prompt = (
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
    if extra_tags:
        system_prompt += f" Các tag bổ sung của cửa hàng: {', '.join(extra_tags)}."

    user_prompt = message
    if history:
        recent_lines = [
            f"{'Khách' if (m.get('role') == 'user') else 'Trợ lý'}: {str(m.get('content') or '').strip()[:180]}"
            for m in history[-4:]
            if str(m.get("content") or "").strip()
        ]
        if recent_lines:
            user_prompt = (
                "Ngữ cảnh hội thoại gần đây (nếu khách đổi ý định ở câu mới thì bỏ hoàn toàn tiêu chí cũ):\n"
                + "\n".join(recent_lines)
                + f"\n\nCâu hiện tại của khách: {message}"
            )

    base_url = _ollama_base_url()
    raw_content = ""
    fallback = _rule_based_parse(message, allowed_set)
    try:
        async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
            res = await client.post(
                f"{base_url}/api/chat",
                json={
                    "model": settings.OLLAMA_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    "format": "json",
                    "stream": False,
                    "keep_alive": _resolve_keep_alive(),
                    "options": {"temperature": 0.1, "num_predict": 180, "num_ctx": 2048},
                },
            )
            res.raise_for_status()
            raw_content = res.json().get("message", {}).get("content", "")

        parsed_raw = json.loads(_strip_json_fences(raw_content))
        if not isinstance(parsed_raw, dict):
            raise ValueError(f"JSON không phải object: {type(parsed_raw).__name__}")

        clean_tags, clean_exclude = _sanitize_tags(
            _coerce_str_list(parsed_raw.get("tags")),
            _coerce_str_list(parsed_raw.get("exclude_tags")),
            allowed_set,
        )
        # Nếu khách nêu rõ mùa/bối cảnh (vd: "đi tiệc", "mùa đông") mà 0.5B gán nhầm tag khác hoặc bỏ sót -> ưu tiên fallback.tags rõ ràng
        if fallback.tags and not set(fallback.tags).issubset(set(clean_tags)):
            explicit_contexts = {
                "Dự tiệc", "Mùa đông", "Mùa hè", "Du lịch / Đi biển",
                "Đi làm / Công sở", "Đi học", "Đi chơi / Dạo phố", "Ở nhà",
            }
            if any(t in explicit_contexts for t in fallback.tags):
                clean_tags = list(dict.fromkeys(fallback.tags + [t for t in clean_tags if t not in explicit_contexts]))
                clean_tags, clean_exclude = _sanitize_tags(clean_tags, clean_exclude, allowed_set)

        raw_item_type = parsed_raw.get("item_type")
        raw_ex_mat = parsed_raw.get("exclude_material")
        raw_mat = parsed_raw.get("material")
        raw_col = parsed_raw.get("color")
        raw_gender = parsed_raw.get("gender")
        raw_fit = parsed_raw.get("fit_pref")
        raw_query = parsed_raw.get("search_query")

        resolved_gender: Optional[Literal["male", "female"]] = fallback.gender
        if isinstance(raw_gender, str) and raw_gender.strip().lower() in ("male", "female"):
            resolved_gender = raw_gender.strip().lower()  # type: ignore[assignment]

        resolved_fit: Optional[Literal["Vừa vặn", "Thoải mái", "Rất rộng"]] = fallback.fit_pref
        if isinstance(raw_fit, str) and raw_fit.strip() in ("Vừa vặn", "Thoải mái", "Rất rộng"):
            resolved_fit = raw_fit.strip()  # type: ignore[assignment]

        resolved_intent = _coerce_intent(parsed_raw.get("intent"), fallback.intent)
        # Model cũ chưa train reaction intents: ưu tiên rule nếu khách vừa chê/khen/chê đắt rõ ràng
        if fallback.intent in ("feedback_dislike", "feedback_like", "price_objection") and resolved_intent in (
            "search_product",
            "general_chat",
        ):
            resolved_intent = fallback.intent

        resolved_item_type = (
            raw_item_type.strip().lower()
            if isinstance(raw_item_type, str) and raw_item_type.strip()
            else None
        ) or fallback.item_type

        return ParsedIntent(
            intent=resolved_intent,
            item_type=resolved_item_type,
            tags=clean_tags or fallback.tags,
            exclude_tags=clean_exclude or fallback.exclude_tags,
            exclude_material=(raw_ex_mat.strip() if isinstance(raw_ex_mat, str) and raw_ex_mat.strip() else None)
            or fallback.exclude_material,
            material=(raw_mat.strip() if isinstance(raw_mat, str) and raw_mat.strip() else None)
            or fallback.material,
            color=(raw_col.strip() if isinstance(raw_col, str) and raw_col.strip() else None)
            or fallback.color,
            gender=resolved_gender,
            only_new=bool(parsed_raw.get("only_new", False)) or fallback.only_new,
            fit_pref=resolved_fit,
            height_cm=_coerce_float(parsed_raw.get("height_cm"), fallback.height_cm),
            weight_kg=_coerce_float(parsed_raw.get("weight_kg"), fallback.weight_kg),
            chest_cm=_coerce_float(parsed_raw.get("chest_cm"), fallback.chest_cm),
            waist_cm=_coerce_float(parsed_raw.get("waist_cm"), fallback.waist_cm),
            hip_cm=_coerce_float(parsed_raw.get("hip_cm"), fallback.hip_cm),
            max_price=_coerce_float(parsed_raw.get("max_price"), fallback.max_price),
            need_outfit=bool(parsed_raw.get("need_outfit", fallback.need_outfit)),
            search_query=(raw_query.strip() if isinstance(raw_query, str) and raw_query.strip() else message.strip()),
            parser_source="ollama",
        )
    except Exception as exc:
        logger.warning(
            "Ollama parse fallback triggered (%s) | raw=%r",
            exc,
            raw_content[:200],
        )
        return fallback


def detect_policy_topic(
    message: str,
) -> Optional[Literal["return_policy", "warranty", "payment", "contact"]]:
    """Phát hiện câu hỏi chính sách cửa hàng để truy xuất bảng cms_pages & site_settings."""
    lower = " ".join((message or "").lower().split())
    if any(
        kw in lower
        for kw in (
            "đổi trả",
            "doi tra",
            "trả hàng",
            "tra hang",
            "hoàn hàng",
            "hoan hang",
            "hoàn tiền",
            "hoan tien",
            "168h",
            "168 giờ",
            "mấy ngày",
            "bao nhiêu ngày",
        )
    ):
        return "return_policy"
    if any(kw in lower for kw in ("bảo hành", "bao hanh", "đổi size", "doi size")):
        return "warranty"
    if any(
        kw in lower
        for kw in (
            "thanh toán",
            "thanh toan",
            "vnpay",
            "cod",
            "chuyển khoản",
            "phí ship",
            "giao hàng mất",
            "vận chuyển",
        )
    ):
        return "payment"
    if any(
        kw in lower
        for kw in (
            "liên hệ",
            "lien he",
            "hotline",
            "số điện thoại",
            "địa chỉ shop",
            "địa chỉ cửa hàng",
            "cửa hàng ở đâu",
        )
    ):
        return "contact"
    return None


def _pick_variant(seed_text: str, options: tuple[str, ...]) -> str:
    idx = sum(ord(ch) for ch in (seed_text or "")) % len(options)
    return options[idx]


def _truncate_clean(text: str, max_len: int) -> str:
    cleaned = " ".join((text or "").split()).strip()
    if len(cleaned) <= max_len:
        return cleaned
    cut = cleaned[:max_len].rsplit(" ", 1)[0].rstrip(".,;: ")
    return f"{cut}..."


def _format_product_list_summary(products: list[dict[str, Any]], limit: int = 3) -> str:
    return ", ".join(
        f"**{p['name']}** ({p['color']} - size {p['size']}, "
        + f"{int(p['price']):,}".replace(",", ".")
        + "đ)"
        for p in products[:limit]
    )


def _build_general_chat_reply(message: str) -> str:
    lower = message.lower()
    if any(re.search(rf"\b{re.escape(cue)}\b", lower) for cue in OUT_OF_DOMAIN_CUES):
        return (
            "MUJI Fashion Store chuyên về **trang phục & phụ kiện thời trang hằng ngày** "
            "(áo, quần, váy, set đồ, túi vải, giày...) nên hiện bên mình không kinh doanh mặt hàng bạn vừa nhắc. "
            "Nếu bạn muốn tìm trang phục theo phong cách tối giản hoặc cần tư vấn chọn size, cứ nhắn mình nhé!"
        )
    if any(kw in lower for kw in ("cảm ơn", "cam on", "thank")):
        return (
            "Rất vui được hỗ trợ bạn! Nếu cần tìm thêm trang phục, phối đồ hay xem size "
            "cho sản phẩm nào khác của MUJI, cứ nhắn mình nhé."
        )
    if any(kw in lower for kw in ("giặt máy", "có nhăn", "bị nhăn", "bảo quản", "có co không")):
        return (
            "Với đồ chất liệu tự nhiên như **Cotton / Linen** của MUJI, bạn nên giặt chế độ nhẹ ở nước mát (< 30°C), "
            "tránh vắt xoắn mạnh và phơi nơi thoáng mát để giữ form vải bền đẹp và hạn chế nhăn nhé. "
            "Nếu bạn đang quan tâm mẫu cụ thể nào, cứ nhắn tên sản phẩm để mình tư vấn kỹ hơn!"
        )
    if any(kw in lower for kw in ("có nóng không", "thoáng không")):
        return (
            "Các dòng **Cotton hữu cơ, Poplin và Linen** tại MUJI có độ thoáng khí cao và thấm hút mồ hôi tốt, "
            "rất hợp mặc thời tiết nóng ẩm. Bạn muốn mình tìm thử mẫu nào theo bối cảnh mặc (đi làm, đi chơi hay đi biển) không?"
        )
    return (
        "Xin chào! Mình là Trợ lý Thời trang AI của MUJI. Bạn có thể hỏi mình tìm đồ theo "
        "loại sản phẩm & bối cảnh (ví dụ: *áo sơ mi đi làm*, *trời lạnh không mặc len*), nhờ tư vấn size theo "
        "chiều cao/cân nặng (ví dụ: *cao 1m65 nặng 55kg*), hoặc nhờ gợi ý phối đồ tối giản nhé."
    )


def _build_grounded_reply(
    message: str,
    parsed: ParsedIntent,
    products: list[dict[str, Any]],
    size_advice: dict[str, Any] | None = None,
    policy_context: Optional[str] = None,
    *,
    match_level: Literal["exact", "relaxed_attributes", "similar_style", "none"] = "exact",
    missing_criteria: list[str] | None = None,
    dislike_acknowledged: bool = False,
    tags_matched: bool = True,
) -> str:
    """Tạo câu trả lời tiếng Việt tự nhiên, linh hoạt và bám sát 100% sản phẩm, chính sách & size thật từ DB."""
    if policy_context and not products and not size_advice:
        return policy_context

    if parsed.intent == "general_chat" and not products and not size_advice:
        return _build_general_chat_reply(message)

    if parsed.intent == "feedback_like" and not size_advice:
        if products:
            return (
                f"Rất vui vì bạn ưng **{products[0]['name']}**! "
                "Nếu bạn muốn mình kiểm tra size mặc vừa đẹp nhất, chỉ cần nhắn **chiều cao & cân nặng** "
                "(hoặc bấm vào thẻ sản phẩm bên dưới để xem bảng size và thử đồ 3D nhé)."
            )
        return _pick_variant(
            message,
            (
                "Rất vui vì bạn thích gợi ý này! Nếu cần chọn size theo chiều cao/cân nặng hoặc phối thêm món đồ đi kèm, cứ nhắn mình nhé.",
                "Nghe bạn ưng là mình vui rồi! Bạn cần mình tính size chuẩn theo chiều cao/cân nặng hay gợi ý thêm đồ phối cùng không?",
            ),
        )

    if parsed.intent == "feedback_dislike" and not products:
        return _pick_variant(
            message,
            (
                "Cảm ơn bạn đã góp ý thẳng thắn! Gu thẩm mỹ mỗi người mỗi khác, "
                "bạn chia sẻ thêm giúp mình thích phong cách nào (ví dụ: **tối giản, Hàn Quốc, streetwear, trẻ trung...**), "
                "màu sắc hoặc dịp mặc (đi làm, đi chơi, dự tiệc) để mình chọn lại mẫu đúng ý bạn hơn nhé.",
                "Mình ghi nhận góp ý của bạn ạ! Để gợi ý sát gu hơn, bạn thích kiểu dáng hay tông màu nào (trẻ trung, nhã nhặn, tối giản...) và mặc vào dịp nào để mình lọc lại cho chuẩn nhé?",
            ),
        )

    parts: list[str] = []

    if size_advice and size_advice.get("recommended_size"):
        note = f" ({size_advice['note']})" if size_advice.get("note") else ""
        parts.append(
            f"Với số đo của bạn, size phù hợp nhất là **{size_advice['recommended_size']}**{note}."
        )
        if size_advice.get("warning"):
            parts.append(str(size_advice["warning"]))
    elif parsed.intent == "size_advice" and not size_advice:
        parts.append(
            "Để tư vấn size chính xác nhất, bạn vui lòng cho mình biết đủ **chiều cao (cm) + cân nặng (kg)** "
            "(hoặc cung cấp **số đo vòng ngực/eo/mông**) nhé."
        )

    if policy_context:
        parts.append(policy_context)

    exclusions: list[str] = []
    if parsed.exclude_material:
        exclusions.append(f"chất liệu {parsed.exclude_material}")
    if parsed.exclude_tags:
        exclusions.append(f"phong cách {', '.join(parsed.exclude_tags[:2])}")
    if exclusions:
        parts.append(f"Mình đã loại bỏ các mẫu {', '.join(exclusions)} theo yêu cầu của bạn.")

    criteria: list[str] = []
    if parsed.item_type and match_level != "similar_style":
        criteria.append(parsed.item_type)
    if parsed.only_new and match_level == "exact":
        criteria.append("hàng mới về")
    if parsed.gender == "male":
        criteria.append("đồ Nam")
    elif parsed.gender == "female":
        criteria.append("đồ Nữ")
    if parsed.tags and match_level != "similar_style" and tags_matched:
        criteria.append(", ".join(parsed.tags[:3]))
    if parsed.material and match_level == "exact":
        criteria.append(f"chất liệu {parsed.material}")
    if parsed.color and match_level == "exact":
        criteria.append(f"màu {parsed.color}")
    if parsed.max_price and match_level != "similar_style":
        price_str = f"{int(parsed.max_price):,}đ".replace(",", ".")
        criteria.append(f"giá dưới {price_str}")
    criteria_phrase = f" ({' · '.join(criteria)})" if criteria else ""

    missing_list = [m for m in (missing_criteria or []) if m]
    missing_str = ", ".join(missing_list)

    if products:
        top_names = _format_product_list_summary(products, limit=3)

        if parsed.intent == "feedback_dislike" or dislike_acknowledged:
            intro = _pick_variant(
                message,
                (
                    f"Mình ghi nhận góp ý của bạn và đã đổi sang các lựa chọn khác{criteria_phrase} tinh tế hơn",
                    f"Cảm ơn bạn góp ý thẳng thắn — mình đã bỏ qua mẫu trước và chọn lại vài gợi ý khác{criteria_phrase} hợp mắt hơn",
                ),
            )
            parts.append(f"{intro}: {top_names}.")
        elif parsed.intent == "price_objection":
            parts.append(
                f"Để tối ưu ngân sách hơn cho bạn, MUJI đang có các lựa chọn giá mềm hơn{criteria_phrase}: {top_names}."
            )
        elif match_level == "relaxed_attributes":
            miss_label = missing_str or "màu sắc / chất liệu đúng hệt yêu cầu"
            if not tags_matched and parsed.item_type:
                parts.append(
                    f"Hiện tại mẫu **{parsed.item_type}** phù hợp **{miss_label}** bên mình chưa có sẵn trong kho. "
                    f"Cùng dòng **{parsed.item_type}**, bạn có thể tham khảo mẫu khác đang còn hàng tại cửa hàng: {top_names}."
                )
            else:
                parts.append(
                    f"Hiện tại mẫu đúng **{miss_label}** bên mình chưa có hoặc đang tạm hết hàng. "
                    f"Tuy nhiên cùng dòng sản phẩm & phong cách bạn đang tìm{criteria_phrase}, "
                    f"kho MUJI đang sẵn các lựa chọn thay thế rất dễ mặc: {top_names}."
                )
        elif match_level == "similar_style":
            miss_label = missing_str or (parsed.item_type or "sản phẩm đúng yêu cầu")
            if not tags_matched:
                parts.append(
                    f"Hiện tại **{miss_label}** bên mình chưa có mẫu nào đúng yêu cầu trong kho. "
                    f"Nếu bạn muốn xem thêm, bạn có thể tham khảo các mẫu khác hiện đang có sẵn tại cửa hàng: {top_names}."
                )
            else:
                style_hint = f" cùng style & bối cảnh {', '.join(parsed.tags[:2])}" if parsed.tags else " cùng style & bối cảnh tương đồng"
                parts.append(
                    f"Sản phẩm **{miss_label}** hiện bên mình chưa có sẵn trong kho. "
                    f"Dựa trên nhu cầu của bạn, mình gợi ý một vài lựa chọn khác{style_hint}{criteria_phrase} "
                    f"đang còn hàng để bạn tham khảo: {top_names}."
                )
        elif parsed.need_outfit and len(products) >= 2:
            parts.append(
                f"Gợi ý phối đồ sẵn hàng từ kho MUJI{criteria_phrase}: {top_names}."
            )
        else:
            intro = _pick_variant(
                message,
                (
                    f"Kho MUJI hiện có các lựa chọn còn hàng phù hợp{criteria_phrase}",
                    f"Với nhu cầu của bạn, mình gợi ý các mẫu đang sẵn hàng{criteria_phrase}",
                    f"Dưới đây là những lựa chọn còn hàng khớp nhất với bạn{criteria_phrase}",
                ),
            )
            parts.append(f"{intro}: {top_names}.")

        top_p = products[0]
        lower_msg = message.lower()
        asking_details = any(
            kw in lower_msg
            for kw in ("chất liệu", "mô tả", "vải", "làm từ", "chi tiết", "thông tin", "như thế nào", "mặc sao")
        )
        detail_bits: list[str] = []
        top_material = (top_p.get("material") or "").strip()
        top_desc = (top_p.get("description") or "").strip()
        top_ctx = (top_p.get("ai_context") or "").strip()

        if top_material:
            detail_bits.append(f"chất liệu **{top_material}**")
        if top_desc and top_desc.lower() != "đang cập nhật":
            detail_bits.append(_truncate_clean(top_desc, 260 if asking_details else 140))
        if top_ctx and (asking_details or not top_desc):
            detail_bits.append(f"Ghi chú tư vấn: {_truncate_clean(top_ctx, 160)}")

        if detail_bits:
            parts.append(f"Điểm nổi bật của **{top_p['name']}**: {' — '.join(detail_bits)}.")

        parts.append(
            _pick_variant(
                message,
                (
                    "Bạn bấm vào thẻ sản phẩm bên dưới để xem chi tiết hoặc chọn size nhé!",
                    "Bạn xem thêm ảnh và bảng size ở thẻ sản phẩm bên dưới nhé, cần phối thêm đồ cứ nhắn mình!",
                ),
            )
        )
    else:
        if parsed.intent == "price_objection":
            parts.append(
                "Hiện trong dòng sản phẩm này chưa có mẫu nào giá thấp hơn mức bạn vừa xem. "
                "Bạn muốn mình gợi ý sang dòng khác cùng bối cảnh nhưng giá tiết kiệm hơn không?"
            )
        else:
            miss_label = missing_str or " · ".join(criteria) or "yêu cầu trên"
            parts.append(
                f"Hiện tại **{miss_label}** bên mình chưa có mẫu nào còn hàng phù hợp. "
                "Bạn thử nới rộng màu sắc, chất liệu hoặc chia sẻ thêm dịp mặc để mình gợi ý sát hơn nhé!"
            )

    return " ".join(parts)


def _is_reply_grounded(
    reply: str,
    parsed: ParsedIntent,
    products: list[dict[str, Any]],
    *,
    match_level: Literal["exact", "relaxed_attributes", "similar_style", "none"] = "exact",
) -> bool:
    """Hậu kiểm câu trả lời LLM: chặn JSON lộ ra ngoài, câu vô nghĩa, bịa giá tiền và quên trạng thái kho/sản phẩm thật."""
    if (
        not reply
        or reply.startswith("{")
        or reply.startswith("[")
        or '"intent"' in reply
        or "<|im_" in reply
    ):
        return False

    lower_reply = reply.lower()
    if any(
        bad_cue in lower_reply
        for bad_cue in ("tối ưu hóa yêu cầu", "tối ưu hóa mẫu", "tối ưu hóa size", "tối ưu hóa màu", "(stt ")
    ) or re.search(r"\bsize\s+\d+(?:\s*[-–]\s*\d+)?\s*cm\b", lower_reply):
        return False

    product_names_lower = [
        (p.get("name") or "").strip().lower()
        for p in products
        if (p.get("name") or "").strip()
    ]
    garment_prefixes = (
        "áo ", "quần ", "đầm ", "váy ", "chân váy ",
        "túi ", "balo ", "giày ", "dép ", "set ", "bộ ",
    )
    for bold_span in re.findall(r"\*\*([^*]{4,80})\*\*", lower_reply):
        span = bold_span.strip()
        if any(span.startswith(gp) for gp in garment_prefixes):
            if not any(span in pname or pname in span for pname in product_names_lower):
                return False

    valid_prices = {int(round(float(p["price"]))) for p in products if p.get("price") is not None}
    for raw_vnd in re.findall(r"(\d{1,3}(?:[.,]\d{3})+)\s*(?:đ|vnd|đồng)", reply, flags=re.IGNORECASE):
        try:
            mentioned = int(raw_vnd.replace(".", "").replace(",", ""))
        except ValueError:
            continue
        if not valid_prices or all(abs(mentioned - vp) > 1000 for vp in valid_prices):
            return False

    for raw_k in re.findall(r"\b(\d{2,4})\s*k\b", reply, flags=re.IGNORECASE):
        mentioned_k = int(raw_k) * 1000
        if not valid_prices or all(abs(mentioned_k - vp) > 1000 for vp in valid_prices):
            return False

    if products:
        if parsed.intent in ("search_product", "outfit_advice", "price_objection", "feedback_dislike"):
            mentions_real_product = any(
                (p.get("name") or "").strip().lower() in lower_reply
                for p in products[:4]
                if (p.get("name") or "").strip()
            )
            if not mentions_real_product:
                return False

        has_unavailable_cue = any(
            cue in lower_reply
            for cue in ("chưa có", "không có", "tạm hết", "chưa sẵn", "hiện chưa")
        )
        if match_level in ("relaxed_attributes", "similar_style") and not has_unavailable_cue:
            return False
        if match_level == "exact" and parsed.intent == "search_product" and has_unavailable_cue:
            return False
    else:
        if re.search(r"\b\d+(?:\s*[-–]\s*\d+)?\s*cm\b", lower_reply) or re.search(
            r"(?:^|\n)\s*1\.\s+", reply
        ):
            return False
        if parsed.intent in ("search_product", "outfit_advice", "price_objection"):
            if any(bad in lower_reply for bad in ("dưới đây là một số sản phẩm", "đang còn hàng", "đang sẵn hàng")):
                return False
            has_unavailable_cue = any(
                cue in lower_reply
                for cue in ("chưa có", "không có", "chưa tìm thấy", "tạm hết", "hiện chưa")
            )
            if not has_unavailable_cue:
                return False

    return True


async def generate_stylist_reply(
    message: str,
    parsed: ParsedIntent,
    products: list[dict[str, Any]],
    size_advice: dict[str, Any] | None = None,
    history: list[dict[str, str]] | None = None,
    policy_context: Optional[str] = None,
    *,
    match_level: Literal["exact", "relaxed_attributes", "similar_style", "none"] = "exact",
    missing_criteria: list[str] | None = None,
    dislike_acknowledged: bool = False,
    tags_matched: bool = True,
) -> tuple[str, Literal["ollama", "template_fallback"]]:
    """Sinh câu trả lời tư vấn bám sát dữ liệu thật từ DB (không tự bịa sản phẩm)."""
    grounded_reply = _build_grounded_reply(
        message,
        parsed,
        products,
        size_advice,
        policy_context=policy_context,
        match_level=match_level,
        missing_criteria=missing_criteria,
        dislike_acknowledged=dislike_acknowledged,
        tags_matched=tags_matched,
    )

    chat_model = settings.OLLAMA_CHAT_MODEL.strip()
    if not chat_model:
        return grounded_reply, "template_fallback"

    # Khi không có sản phẩm thật lẫn tư vấn size nào (kho trống hoặc không có SP phù hợp)
    # hoặc khi phải bỏ tag/mùa/phong cách chính mới ra SP khác -> trả câu giải thích chuẩn, tránh LLM khen nhầm là khớp.
    if (not products and not size_advice) or not tags_matched:
        return grounded_reply, "template_fallback"

    base_url = _ollama_base_url()
    grounded_context = {
        "intent": parsed.intent,
        "match_level": match_level,
        "missing_criteria": missing_criteria or [],
        "dislike_acknowledged": dislike_acknowledged,
        "products": [
            {
                "name": p["name"],
                "color": p["color"],
                "size": p["size"],
                "price_vnd": p["price"],
                "stock": p["stock"],
                "material": p.get("material"),
                "description": (p.get("description") or "")[:400],
                "tags": p.get("tags", []),
                "ai_context": re.sub(
                    r"\[PHỐI ĐỒ TRONG SHOP\][^\n]*", "", p.get("ai_context") or "", flags=re.IGNORECASE
                ).strip()[:280],
            }
            for p in products[:4]
        ],
        "size_advice": size_advice,
        "policy_context": policy_context,
        "constraints": {
            "item_type": parsed.item_type,
            "exclude_material": parsed.exclude_material,
            "tags": parsed.tags,
            "exclude_tags": parsed.exclude_tags,
        },
    }
    if match_level in ("relaxed_attributes", "similar_style"):
        sys_msg = (
            "Bạn là nhân viên tư vấn thời trang thân thiện của MUJI Việt Nam. "
            "Hãy viết câu trả lời tự nhiên bằng tiếng Việt (2-4 câu, KHÔNG xuất JSON), "
            "CHỈ nhắc đến các sản phẩm, màu sắc, size, giá, chất liệu có trong JSON dữ liệu thật bên dưới. "
            "Phải nói rõ món/tiêu chí trong missing_criteria hiện bên mình chưa có rồi mới gợi ý các sản phẩm cùng style/bối cảnh trong danh sách."
        )
    elif parsed.intent == "feedback_dislike" or dislike_acknowledged:
        sys_msg = (
            "Bạn là nhân viên tư vấn thời trang thân thiện của MUJI Việt Nam. "
            "Hãy viết câu trả lời tự nhiên bằng tiếng Việt (2-4 câu, KHÔNG xuất JSON), "
            "CHỈ nhắc đến các sản phẩm, màu sắc, size, giá, chất liệu có trong JSON dữ liệu thật bên dưới. "
            "Hãy khéo léo ghi nhận góp ý của khách (không đôi co) rồi giới thiệu các lựa chọn mới trong danh sách."
        )
    else:
        sys_msg = (
            "Bạn là nhân viên tư vấn thời trang thân thiện của MUJI Việt Nam. "
            "Hãy viết câu trả lời tự nhiên bằng tiếng Việt (2-4 câu, KHÔNG xuất JSON) để giới thiệu các sản phẩm đang còn hàng, "
            "CHỈ nhắc đến đúng tên sản phẩm, màu sắc, size, giá, chất liệu có trong JSON dữ liệu thật bên dưới."
        )
    user_msg = (
        f"Câu hỏi khách hàng: {message}\n"
        f"Dữ liệu thật từ kho: {json.dumps(grounded_context, ensure_ascii=False)}"
    )
    chat_messages: list[dict[str, str]] = [{"role": "system", "content": sys_msg}]
    if history:
        for h in history[-4:]:
            role = "assistant" if h.get("role") == "assistant" else "user"
            content = str(h.get("content") or "").strip()[:300]
            if content:
                chat_messages.append({"role": role, "content": content})
    chat_messages.append({"role": "user", "content": user_msg})

    try:
        async with httpx.AsyncClient(timeout=_ollama_timeout()) as client:
            res = await client.post(
                f"{base_url}/api/chat",
                json={
                    "model": chat_model,
                    "messages": chat_messages,
                    "stream": False,
                    "keep_alive": _resolve_keep_alive(),
                    "options": {"temperature": 0.15, "num_predict": 160, "num_ctx": 2048},
                },
            )
            res.raise_for_status()
            reply = (res.json().get("message", {}).get("content") or "").strip()
            if _is_reply_grounded(reply, parsed, products, match_level=match_level):
                return reply, "ollama"
            logger.info("LLM reply rejected by anti-hallucination guardrail; using grounded fallback.")
    except Exception as exc:
        logger.debug("Ollama reply fallback: %s", exc)

    return grounded_reply, "template_fallback"
