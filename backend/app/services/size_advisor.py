from __future__ import annotations

from typing import Any, Optional


def _range_penalty(value: Optional[float], vmin: Optional[float], vmax: Optional[float], scale: float) -> tuple[bool, float]:
    """Trả về (nằm_trong_khoảng, độ_lệch_chuẩn_hóa) cho một chỉ số cơ thể."""
    if value is None or (vmin is None and vmax is None):
        return True, 0.0

    low = vmin if vmin is not None else vmax
    high = vmax if vmax is not None else vmin
    assert low is not None and high is not None

    mid = (low + high) / 2.0
    if low <= value <= high:
        half_span = max((high - low) / 2.0, 1.0)
        return True, abs(value - mid) / (half_span * 10.0)

    dist = (low - value) if value < low else (value - high)
    return False, 1.0 + (dist / scale)


def recommend_size_from_rows(
    rows: list[dict[str, Any]],
    height_cm: Optional[float],
    weight_kg: Optional[float],
) -> Optional[dict[str, Any]]:
    """Tính size phù hợp nhất từ bảng size (ưu tiên khớp cả chiều cao lẫn cân nặng)."""
    if not rows or (height_cm is None and weight_kg is None):
        return None

    best_row: Optional[dict[str, Any]] = None
    best_score = float("inf")
    best_exact = False

    for idx, row in enumerate(rows):
        size_label = str(row.get("size") or "").strip()
        if not size_label:
            continue

        h_ok, h_pen = _range_penalty(
            height_cm,
            row.get("height_min"),
            row.get("height_max"),
            scale=12.0,
        )
        w_ok, w_pen = _range_penalty(
            weight_kg,
            row.get("weight_min"),
            row.get("weight_max"),
            scale=10.0,
        )

        # Trọng số: nếu chiều cao lệch lên size lớn hơn thì ưu tiên rộng hơn chút thay vì bị chật
        exact = h_ok and w_ok
        score = h_pen + (w_pen * 1.15) + (idx * 0.001)
        if score < best_score:
            best_score = score
            best_row = row
            best_exact = exact

    if not best_row:
        return None

    parts: list[str] = []
    if height_cm is not None:
        parts.append(f"chiều cao {height_cm:g}cm")
    if weight_kg is not None:
        parts.append(f"cân nặng {weight_kg:g}kg")
    measure_text = " & ".join(parts)

    if best_exact:
        reason = f"Khớp trực tiếp thông số {measure_text} theo bảng size."
    else:
        reason = f"Gần nhất với số đo {measure_text}; bạn cân nhắc form vừa hoặc tăng/giảm 1 size tùy sở thích mặc."

    return {
        "recommended_size": str(best_row["size"]).strip(),
        "note": (best_row.get("note") or "").strip() or None,
        "fit_reason": reason,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
    }
