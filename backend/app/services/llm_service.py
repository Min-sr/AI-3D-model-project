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
    "Dự tiệc": ("dự tiệc", "tiệc cưới", "đám cưới", "party", "sinh nhật"),
    "Ở nhà": ("ở nhà", "mặc nhà", "ngủ"),
    "Mùa hè": ("mùa hè", "nắng nóng", "ngày hè"),
    "Mùa đông": ("mùa đông", "đà lạt", "trời rét", "mùa lạnh"),
    "Du lịch / Đi biển": ("du lịch", "đi biển", "nghỉ dưỡng", "biển", "phượt"),
}

MATERIAL_KEYWORDS: tuple[str, ...] = (
    "len", "cotton", "linen", "lụa", "kaki", "nỉ", "jean", "denim",
    "polyester", "thô", "lông", "thun", "vải gió",
)

COLOR_KEYWORDS: tuple[str, ...] = (
    "xanh navy", "xanh rêu", "hồng pastel", "trắng", "đen", "be",
    "xám", "nâu", "hồng", "đỏ", "vàng", "xanh",
)


class ParsedIntent(BaseModel):
    intent: Literal["search_product", "size_advice", "outfit_advice", "general_chat"] = "search_product"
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
    if re.search(r"\b(?:đồ\s+nữ|áo\s+nữ|quần\s+nữ|nữ\s+giới|cho\s+nữ|chân\s+váy|váy)\b", lower_text):
        return "female"
    if re.search(r"\b(?:đồ\s+nam|áo\s+nam|quần\s+nam|nam\s+giới|cho\s+nam)\b", lower_text):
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


def _rule_based_parse(message: str, allowed_tags: set[str]) -> ParsedIntent:
    """Bộ phân tích tiếng Việt rule-based dự phòng khi Ollama chưa bật."""
    lower = message.lower().strip()
    height_cm, weight_kg = _extract_measurements(lower)
    chest_cm, waist_cm, hip_cm = _extract_three_rounds(lower)
    gender = _extract_gender(lower)
    only_new = _extract_only_new(lower)
    fit_pref = _extract_fit_pref(lower)
    max_price = _extract_max_price(lower)

    neg_cues = ("không", "tránh", "đừng", "ghét", "dị ứng", "khỏi", "chứ không")

    exclude_material: Optional[str] = None
    material: Optional[str] = None
    for mat in MATERIAL_KEYWORDS:
        if not re.search(rf"\b{re.escape(mat)}\b", lower):
            continue
        is_negated = any(
            re.search(rf"(?:{cue})[^,.?!;]*\b{re.escape(mat)}\b", lower)
            for cue in neg_cues
        )
        if is_negated and not exclude_material:
            exclude_material = mat
        elif not is_negated and not material:
            material = mat

    color: Optional[str] = None
    for col in COLOR_KEYWORDS:
        if re.search(rf"\b{re.escape(col)}\b", lower):
            is_negated = any(
                re.search(rf"(?:{cue})[^,.?!;]*\b{re.escape(col)}\b", lower)
                for cue in neg_cues
            )
            if not is_negated:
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
            is_negated = any(
                re.search(rf"(?:{cue})[^,.?!;]*\b{re.escape(kw)}\b", lower)
                for cue in neg_cues
            )
            if is_negated:
                neg_tags.append(tag_name)
            else:
                pos_tags.append(tag_name)
            break

    clean_tags, clean_exclude = _sanitize_tags(pos_tags, neg_tags, allowed_tags)

    need_outfit = any(kw in lower for kw in ("phối đồ", "mix đồ", "set đồ", "bộ đồ", "mặc với"))
    is_greeting = (
        not clean_tags
        and not height_cm
        and not weight_kg
        and not chest_cm
        and not waist_cm
        and not hip_cm
        and not material
        and not exclude_material
        and not color
        and not gender
        and not only_new
        and any(kw in lower for kw in ("xin chào", "chào", "hello", "hi ", "cảm ơn", "đổi size", "giao hàng", "làm gì"))
    )

    if is_greeting:
        intent: Literal["search_product", "size_advice", "outfit_advice", "general_chat"] = "general_chat"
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


async def check_ollama_status() -> dict[str, Any]:
    """Kiểm tra nhanh trạng thái Ollama Server local và model đang cấu hình."""
    base_url = settings.OLLAMA_BASE_URL.rstrip("/")
    target_model = settings.OLLAMA_MODEL
    try:
        async with httpx.AsyncClient(timeout=2.5) as client:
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
    default: Literal["search_product", "size_advice", "outfit_advice", "general_chat"],
) -> Literal["search_product", "size_advice", "outfit_advice", "general_chat"]:
    allowed = {"search_product", "size_advice", "outfit_advice", "general_chat"}
    if isinstance(val, str) and val.strip() in allowed:
        return val.strip()  # type: ignore[return-value]
    return default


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
        '{"intent": "search_product|size_advice|outfit_advice|general_chat", '
        '"tags": [], "exclude_tags": [], "exclude_material": null, '
        '"material": null, "color": null, "gender": null, "only_new": false, '
        '"fit_pref": null, "height_cm": null, "weight_kg": null, '
        '"chest_cm": null, "waist_cm": null, "hip_cm": null, '
        '"max_price": null, "need_outfit": false, "search_query": ""}. '
        "gender chỉ nhận 'male', 'female' hoặc null; fit_pref chỉ nhận 'Vừa vặn', 'Thoải mái', 'Rất rộng' hoặc null. "
        "Nếu khách đổi ý định (ví dụ chuyển từ đi biển sang đi làm), CHỈ trích xuất theo ý định mới ở câu hiện tại và KHÔNG giữ tag cũ. "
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

    base_url = settings.OLLAMA_BASE_URL.rstrip("/")
    raw_content = ""
    try:
        async with httpx.AsyncClient(timeout=settings.OLLAMA_TIMEOUT_SECONDS) as client:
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
                    "options": {"temperature": 0.1},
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

        # Bổ sung chiều cao/cân nặng/ngân sách bằng regex nếu model nhỏ bỏ sót con số
        fallback = _rule_based_parse(message, allowed_set)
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

        return ParsedIntent(
            intent=_coerce_intent(parsed_raw.get("intent"), fallback.intent),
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
        return _rule_based_parse(message, allowed_set)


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


def _truncate_clean(text: str, max_len: int) -> str:
    cleaned = " ".join((text or "").split()).strip()
    if len(cleaned) <= max_len:
        return cleaned
    cut = cleaned[:max_len].rsplit(" ", 1)[0].rstrip(".,;: ")
    return f"{cut}..."


def _build_grounded_reply(
    message: str,
    parsed: ParsedIntent,
    products: list[dict[str, Any]],
    size_advice: dict[str, Any] | None = None,
    policy_context: Optional[str] = None,
) -> str:
    """Tạo câu trả lời tiếng Việt mạch lạc, bám sát hoàn toàn sản phẩm, mô tả, chính sách & size thật từ DB."""
    if policy_context and not products and not size_advice:
        return policy_context

    if parsed.intent == "general_chat" and not products and not size_advice:
        lower = message.lower()
        if any(kw in lower for kw in ("cảm ơn", "cam on", "thank")):
            return (
                "Rất vui được hỗ trợ bạn! Nếu cần tìm thêm trang phục, phối đồ hay xem size "
                "cho sản phẩm nào khác của MUJI, cứ nhắn mình nhé."
            )
        return (
            "Xin chào! Mình là Trợ lý Thời trang AI của MUJI. Bạn có thể hỏi mình tìm đồ theo "
            "bối cảnh (ví dụ: đi làm, đi biển, trời lạnh không mặc len), nhờ tư vấn size theo "
            "chiều cao/cân nặng (ví dụ: cao 1m65 nặng 55kg), hoặc nhờ gợi ý phối đồ tối giản nhé."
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
    if parsed.only_new:
        criteria.append("hàng mới về")
    if parsed.gender == "male":
        criteria.append("đồ Nam")
    elif parsed.gender == "female":
        criteria.append("đồ Nữ")
    if parsed.tags:
        criteria.append(", ".join(parsed.tags[:3]))
    if parsed.material:
        criteria.append(f"chất liệu {parsed.material}")
    if parsed.color:
        criteria.append(f"màu {parsed.color}")
    if parsed.max_price:
        price_str = f"{int(parsed.max_price):,}đ".replace(",", ".")
        criteria.append(f"giá dưới {price_str}")
    criteria_phrase = f" với tiêu chí {' · '.join(criteria)}" if criteria else ""

    if products:
        top_names = ", ".join(
            f"{p['name']} ({p['color']} - size {p['size']}, "
            + f"{int(p['price']):,}".replace(",", ".")
            + "đ)"
            for p in products[:3]
        )
        if parsed.need_outfit and len(products) >= 2:
            parts.append(
                f"Gợi ý phối đồ sẵn hàng từ kho MUJI{criteria_phrase}: {top_names}."
            )
        else:
            parts.append(
                f"Kho MUJI hiện có các lựa chọn còn hàng phù hợp{criteria_phrase}: {top_names}."
            )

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
            parts.append(f"Thông tin chi tiết về **{top_p['name']}**: {' — '.join(detail_bits)}.")

        parts.append("Bạn bấm vào thẻ sản phẩm bên dưới để xem thêm nhé!")
    else:
        parts.append(
            f"Hiện kho chưa còn biến thể nào{criteria_phrase} khớp hoàn toàn với yêu cầu này. "
            "Bạn thử nới rộng màu sắc, chất liệu hoặc mức giá để mình gợi ý thêm nhé!"
        )

    return " ".join(parts)


async def generate_stylist_reply(
    message: str,
    parsed: ParsedIntent,
    products: list[dict[str, Any]],
    size_advice: dict[str, Any] | None = None,
    history: list[dict[str, str]] | None = None,
    policy_context: Optional[str] = None,
) -> tuple[str, Literal["ollama", "template_fallback"]]:
    """Sinh câu trả lời tư vấn bám sát dữ liệu thật từ DB (không tự bịa sản phẩm)."""
    grounded_reply = _build_grounded_reply(
        message, parsed, products, size_advice, policy_context=policy_context
    )

    # Model NLU 0.5B (muji-stylist) được fine-tune cho JSON nên mặc định dùng câu chuẩn DB;
    # chỉ gọi Ollama viết văn khi có cấu hình riêng OLLAMA_CHAT_MODEL (vd: qwen2.5:3b).
    chat_model = settings.OLLAMA_CHAT_MODEL.strip()
    if not chat_model:
        return grounded_reply, "template_fallback"

    base_url = settings.OLLAMA_BASE_URL.rstrip("/")
    grounded_context = {
        "products": [
            {
                "name": p["name"],
                "color": p["color"],
                "size": p["size"],
                "price_vnd": p["price"],
                "stock": p["stock"],
                "material": p.get("material"),
                "description": (p.get("description") or "")[:500],
                "tags": p.get("tags", []),
                "ai_context": p.get("ai_context") or "",
            }
            for p in products[:4]
        ],
        "size_advice": size_advice,
        "policy_context": policy_context,
        "constraints": {
            "exclude_material": parsed.exclude_material,
            "tags": parsed.tags,
            "exclude_tags": parsed.exclude_tags,
        },
    }
    sys_msg = (
        "Bạn là nhân viên tư vấn thời trang thân thiện của MUJI Việt Nam. "
        "Hãy viết câu trả lời tự nhiên bằng tiếng Việt (2-4 câu, KHÔNG xuất JSON), "
        "CHỈ nhắc đến các sản phẩm, màu sắc, size, giá, chất liệu và mô tả (tài liệu tư vấn cho user) "
        "có trong JSON dữ liệu thật bên dưới. Nếu khách đổi ý ở lượt mới, chỉ tư vấn theo nhu cầu mới. Tuyệt đối không bịa thêm thông tin ngoài danh sách."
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
        async with httpx.AsyncClient(timeout=settings.OLLAMA_TIMEOUT_SECONDS) as client:
            res = await client.post(
                f"{base_url}/api/chat",
                json={
                    "model": chat_model,
                    "messages": chat_messages,
                    "stream": False,
                    "options": {"temperature": 0.3},
                },
            )
            res.raise_for_status()
            reply = (res.json().get("message", {}).get("content") or "").strip()
            if (
                reply
                and not reply.startswith("{")
                and not reply.startswith("[")
                and '"intent"' not in reply
                and "<|im_" not in reply
            ):
                return reply, "ollama"
    except Exception as exc:
        logger.debug("Ollama reply fallback: %s", exc)

    return grounded_reply, "template_fallback"
