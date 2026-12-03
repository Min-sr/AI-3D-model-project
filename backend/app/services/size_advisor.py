from __future__ import annotations

from typing import Any, Literal, Optional

STANDARD_SIZE_ORDER = {
    "XXS": 0,
    "XS": 1,
    "S": 2,
    "M": 3,
    "L": 4,
    "XL": 5,
    "XXL": 6,
    "2XL": 6,
    "3XL": 7,
    "XXXL": 7,
    "F": 50,
    "FREESIZE": 50,
    "FREE SIZE": 50,
}

ProductType = Literal["TOP", "BOTTOM", "SET"]
FitPref = Literal["Vừa vặn", "Thoải mái", "Rất rộng"]


def normalize_fit_pref(raw: Optional[str]) -> FitPref:
    if not raw:
        return "Vừa vặn"
    norm = raw.strip().lower()
    if norm in ("thoải mái", "thoai mai", "thoai_mai", "relaxed", "comfort"):
        return "Thoải mái"
    if norm in ("rất rộng", "rat rong", "rat_rong", "oversize", "loose"):
        return "Rất rộng"
    return "Vừa vặn"


def get_fit_delta(fit_pref: FitPref, product_type: Literal["TOP", "BOTTOM"]) -> float:
    if fit_pref == "Thoải mái":
        return 2.0
    if fit_pref == "Rất rộng":
        return 6.0 if product_type == "TOP" else 5.0
    return -1.0


def calculate_bmi(height_cm: Optional[float], weight_kg: Optional[float]) -> Optional[float]:
    """Tính chỉ số BMI = Cân nặng (kg) / (Chiều cao (m))^2, làm tròn 1 chữ số thập phân."""
    if height_cm is None or weight_kg is None or height_cm <= 0 or weight_kg <= 0:
        return None
    height_m = height_cm / 100.0
    return round(weight_kg / (height_m * height_m), 1)


def _size_rank(size_label: str, fallback_idx: int = 0) -> int:
    key = str(size_label or "").strip().upper()
    if key in STANDARD_SIZE_ORDER:
        return STANDARD_SIZE_ORDER[key]
    return 100 + fallback_idx


def _row_mid(row: dict[str, Any], min_key: str, max_key: str) -> Optional[float]:
    vmin = row.get(min_key)
    vmax = row.get(max_key)
    if vmin is None and vmax is None:
        return None
    low = float(vmin if vmin is not None else vmax)
    high = float(vmax if vmax is not None else vmin)
    return (low + high) / 2.0


def _order_chart_rows(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    valid = [r for r in rows if str(r.get("size") or "").strip()]
    return sorted(
        valid,
        key=lambda r: (_size_rank(str(r.get("size") or ""), valid.index(r)), valid.index(r)),
    )


def detect_product_type(
    category_name: Optional[str] = None,
    product_name: Optional[str] = None,
    rows: Optional[list[dict[str, Any]]] = None,
    explicit_type: Optional[str] = None,
) -> ProductType:
    if explicit_type:
        up = explicit_type.strip().upper()
        if up in ("TOP", "BOTTOM", "SET"):
            return up  # type: ignore[return-value]

    text = f"{category_name or ''} {product_name or ''}".lower()
    if any(kw in text for kw in ("nguyên bộ", "đồ bộ", "set ", " bộ", "bộ đồ", "combo", "pijama", "pyjama")):
        return "SET"
    if any(
        kw in text
        for kw in (
            "quần",
            "quan ",
            "váy",
            "chân váy",
            "jean",
            "kaki",
            "chino",
            "short",
            "legging",
            "culottes",
            "skirt",
            "pants",
            "trousers",
        )
    ):
        return "BOTTOM"
    if any(
        kw in text
        for kw in ("áo", "ao ", "shirt", "polo", "tee", "hoodie", "jacket", "coat", "blazer", "sweater", "cardigan")
    ):
        return "TOP"

    if rows:
        has_chest = any(r.get("chest_min") is not None or r.get("chest_max") is not None for r in rows)
        has_bottom = any(
            r.get("waist_min") is not None
            or r.get("waist_max") is not None
            or r.get("hip_min") is not None
            or r.get("hip_max") is not None
            for r in rows
        )
        if has_bottom and not has_chest:
            return "BOTTOM"

    return "TOP"


def _is_freesize_label(size_label: str) -> bool:
    return str(size_label or "").strip().upper() in ("F", "FREESIZE", "FREE SIZE")


def _same_range(a_min: Any, a_max: Any, b_min: Any, b_max: Any) -> bool:
    if a_min is None or a_max is None or b_min is None or b_max is None:
        return False
    return abs(float(a_min) - float(b_min)) < 1e-6 and abs(float(a_max) - float(b_max)) < 1e-6


def validate_size_chart_rows(rows: list[dict[str, Any]]) -> list[str]:
    """Chốt chặn 2 (Admin Validation): kiểm tra max > min và không trùng/lệch chỉ số giữa 2 size khác nhau."""
    errors: list[str] = []
    ordered = _order_chart_rows(rows)
    if not ordered:
        return errors

    seen_sizes: set[str] = set()
    metric_specs = (
        ("height_min", "height_max", "Chiều cao", "cm"),
        ("weight_min", "weight_max", "Cân nặng", "kg"),
        ("chest_min", "chest_max", "Vòng ngực", "cm"),
        ("waist_min", "waist_max", "Vòng eo", "cm"),
        ("hip_min", "hip_max", "Vòng mông", "cm"),
    )

    for row in ordered:
        sz = str(row.get("size") or "").strip()
        sz_key = sz.upper()
        if sz_key in seen_sizes:
            errors.append(f"Size {sz} bị trùng lặp trong bảng size.")
        seen_sizes.add(sz_key)

        for kmin, kmax, label, unit in metric_specs:
            vmin = row.get(kmin)
            vmax = row.get(kmax)
            if vmin is not None and vmax is not None and float(vmax) <= float(vmin):
                errors.append(
                    f"Size {sz}: {label} tối đa ({float(vmax):g}{unit}) phải lớn hơn tối thiểu ({float(vmin):g}{unit})."
                )

    standard_rows = [r for r in ordered if not _is_freesize_label(str(r.get("size") or ""))]
    strict_metrics = (
        ("weight_min", "weight_max", "Cân nặng"),
        ("chest_min", "chest_max", "Vòng ngực"),
        ("waist_min", "waist_max", "Vòng eo"),
        ("hip_min", "hip_max", "Vòng mông"),
    )
    for i in range(len(standard_rows) - 1):
        prev_row = standard_rows[i]
        curr_row = standard_rows[i + 1]
        prev_sz = str(prev_row.get("size") or "").strip()
        curr_sz = str(curr_row.get("size") or "").strip()

        for kmin, kmax, label in strict_metrics:
            prev_mid = _row_mid(prev_row, kmin, kmax)
            curr_mid = _row_mid(curr_row, kmin, kmax)
            if prev_mid is not None and curr_mid is not None:
                if _same_range(prev_row.get(kmin), prev_row.get(kmax), curr_row.get(kmin), curr_row.get(kmax)):
                    errors.append(
                        f"Không được nhập trùng {label.lower()} giữa size {prev_sz} và size {curr_sz}."
                    )
                elif curr_mid <= prev_mid:
                    errors.append(
                        f"Bảng size không hợp lệ: {label} trung bình của size {curr_sz} ({curr_mid:g}) "
                        f"phải lớn hơn size {prev_sz} ({prev_mid:g})."
                    )

        h_prev_mid = _row_mid(prev_row, "height_min", "height_max")
        h_curr_mid = _row_mid(curr_row, "height_min", "height_max")
        if h_prev_mid is not None and h_curr_mid is not None:
            if _same_range(
                prev_row.get("height_min"),
                prev_row.get("height_max"),
                curr_row.get("height_min"),
                curr_row.get("height_max"),
            ):
                errors.append(
                    f"Không được nhập trùng chiều cao giữa size {prev_sz} và size {curr_sz}."
                )
            elif h_curr_mid < h_prev_mid:
                errors.append(
                    f"Bảng size không hợp lệ: Chiều cao trung bình của size {curr_sz} ({h_curr_mid:g}cm) "
                    f"không được nhỏ hơn size {prev_sz} ({h_prev_mid:g}cm)."
                )

    if len(ordered) >= 2:
        w_min_mid = _row_mid(ordered[0], "weight_min", "weight_max")
        w_max_mid = _row_mid(ordered[-1], "weight_min", "weight_max")
        if w_min_mid is not None and w_max_mid is not None and (w_max_mid - w_min_mid) <= 0:
            errors.append(
                f"Bảng size không hợp lệ: Trung bình cân nặng size lớn nhất ({ordered[-1]['size']}) "
                f"phải lớn hơn size nhỏ nhất ({ordered[0]['size']}) để tránh chia cho 0."
            )
    return errors


def _fmt_num(v: Optional[float]) -> str:
    if v is None:
        return ""
    return f"{v:g}"


def _nearest_size_index(
    target_val: float,
    ordered_rows: list[dict[str, Any]],
    min_key: str,
    max_key: str,
    fit_pref: FitPref,
) -> tuple[int, float]:
    """Tìm size có khoảng cách D_i = round(|target - mid|, 2) nhỏ nhất cùng tie-breaker theo Gu mặc."""
    best_idx = 0
    best_dist = float("inf")

    for idx, row in enumerate(ordered_rows):
        mid = _row_mid(row, min_key, max_key)
        if mid is None:
            continue
        dist = round(abs(target_val - mid), 2)
        if dist < best_dist:
            best_dist = dist
            best_idx = idx
        elif dist == best_dist:
            if fit_pref == "Vừa vặn" and idx < best_idx:
                best_idx = idx
            elif fit_pref in ("Thoải mái", "Rất rộng") and idx > best_idx:
                best_idx = idx

    return best_idx, best_dist


def _check_height_warning(
    height_cm: Optional[float],
    row: dict[str, Any],
    kind: Literal["TOP", "BOTTOM"],
) -> Optional[str]:
    if height_cm is None:
        return None
    h_min = row.get("height_min")
    h_max = row.get("height_max")
    if h_min is not None and height_cm < float(h_min):
        return (
            "Áo có thể dài qua mông."
            if kind == "TOP"
            else "Quần/váy có thể hơi dài so với chiều cao."
        )
    if h_max is not None and height_cm > float(h_max):
        return (
            "Áo có thể hơi ngắn."
            if kind == "TOP"
            else "Quần/váy có thể hơi ngắn so với chiều cao."
        )
    return None


def _freesize_logic(
    row: dict[str, Any],
    *,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    chest_cm: Optional[float],
    waist_cm: Optional[float],
    hip_cm: Optional[float],
    product_type: ProductType,
    bmi: Optional[float],
) -> dict[str, Any]:
    size_label = str(row["size"]).strip()
    warnings: list[str] = []
    fit_level: Literal["fit", "tight", "loose"] = "fit"
    fit_status = "Vừa vặn"

    checks: list[tuple[str, str, Optional[float], str, str]] = [
        ("Chiều cao", "cm", height_cm, "height_min", "height_max"),
        ("Cân nặng", "kg", weight_kg, "weight_min", "weight_max"),
    ]
    if product_type in ("TOP", "SET"):
        checks.append(("Vòng ngực", "cm", chest_cm, "chest_min", "chest_max"))
    if product_type in ("BOTTOM", "SET"):
        checks.append(("Vòng eo", "cm", waist_cm, "waist_min", "waist_max"))
        checks.append(("Vòng mông", "cm", hip_cm, "hip_min", "hip_max"))

    for label, unit, val, kmin, kmax in checks:
        if val is None:
            continue
        vmin = row.get(kmin)
        vmax = row.get(kmax)
        if vmax is not None and val > float(vmax):
            warnings.append(f"{label} ({_fmt_num(val)}{unit}) vượt ngưỡng tối đa của {size_label} ({_fmt_num(float(vmax))}{unit}), có thể bị chật.")
            fit_level = "tight"
            fit_status = "Chật"
        elif vmin is not None and val < float(vmin):
            warnings.append(f"{label} ({_fmt_num(val)}{unit}) nhỏ hơn chuẩn tối thiểu của {size_label} ({_fmt_num(float(vmin))}{unit}), mặc sẽ rộng.")
            if fit_level != "tight":
                fit_level = "loose"
                fit_status = "Rộng"

    warning_text = " ".join(warnings) if warnings else None
    reason = (
        warning_text
        or f"Sản phẩm chỉ có 1 size ({size_label}) phù hợp trong ngưỡng thông số của bạn."
    )
    return {
        "recommended_size": size_label,
        "note": (row.get("note") or "").strip() or None,
        "fit_reason": reason,
        "fit_status": fit_status,
        "fit_level": fit_level,
        "message": reason,
        "warning": warning_text,
        "warning_level": "danger" if fit_level == "tight" else ("warning" if warning_text else "none"),
        "bmi": bmi,
        "bmi_category": _bmi_category(bmi),
        "is_maxed": False,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "chest_cm": chest_cm,
        "waist_cm": waist_cm,
        "hip_cm": hip_cm,
        "product_type": product_type,
        "fit_pref": "Vừa vặn",
        "size_fits": {
            size_label: {
                "size": size_label,
                "fit_level": fit_level,
                "fit_status": fit_status,
                "message": reason,
            }
        },
    }


def _bmi_category(bmi: Optional[float]) -> Optional[str]:
    if bmi is None:
        return None
    if bmi < 18.5:
        return "underweight"
    if bmi <= 24.0:
        return "normal"
    return "overweight"


def _evaluate_size_fits_single(
    ordered_rows: list[dict[str, Any]],
    *,
    recommended_idx: int,
    recommended_size: str,
    b_chuan: Optional[float] = None,
    e_chuan: Optional[float] = None,
    p_chuan: Optional[float] = None,
    fit_pref: FitPref,
    height_warning: Optional[str] = None,
    is_maxed: bool = False,
    max_tight_warning: Optional[str] = None,
    min_loose_warning: Optional[str] = None,
) -> dict[str, dict[str, str]]:
    fits: dict[str, dict[str, str]] = {}
    for idx, row in enumerate(ordered_rows):
        label = str(row["size"]).strip()
        if idx == recommended_idx:
            if max_tight_warning:
                fits[label] = {
                    "size": label,
                    "fit_level": "tight",
                    "fit_status": "Chật",
                    "message": max_tight_warning,
                }
            elif min_loose_warning:
                fits[label] = {
                    "size": label,
                    "fit_level": "loose",
                    "fit_status": "Rộng",
                    "message": min_loose_warning,
                }
            else:
                base_status = (
                    "Vừa vặn"
                    if fit_pref == "Vừa vặn"
                    else ("Thoải mái" if fit_pref == "Thoải mái" else "Rộng thoải mái")
                )
                msg = f"Size {label} phù hợp nhất với gu mặc {fit_pref}."
                if height_warning:
                    msg = f"{msg} Lưu ý: {height_warning}"
                fits[label] = {
                    "size": label,
                    "fit_level": "fit",
                    "fit_status": base_status,
                    "message": msg,
                }
            continue

        if idx < recommended_idx:
            tight_part: Optional[str] = None
            if b_chuan is not None and row.get("chest_max") is not None and b_chuan > float(row["chest_max"]):
                tight_part = "ngực"
            elif e_chuan is not None and row.get("waist_max") is not None and e_chuan > float(row["waist_max"]):
                tight_part = "eo"
            elif p_chuan is not None and row.get("hip_max") is not None and p_chuan > float(row["hip_max"]):
                tight_part = "mông"

            fits[label] = {
                "size": label,
                "fit_level": "tight",
                "fit_status": f"Chật ở {tight_part}" if tight_part else "Chật",
                "message": (
                    f"Size {label} nhỏ hơn size gợi ý ({recommended_size}), "
                    f"có thể bị chật{f' ở {tight_part}' if tight_part else ''}."
                ),
            }
        else:
            loose_part: Optional[str] = None
            if b_chuan is not None and row.get("chest_min") is not None and b_chuan < float(row["chest_min"]):
                loose_part = "ngực"
            elif e_chuan is not None and row.get("waist_min") is not None and e_chuan < float(row["waist_min"]):
                loose_part = "eo"
            elif p_chuan is not None and row.get("hip_min") is not None and p_chuan < float(row["hip_min"]):
                loose_part = "mông"

            fits[label] = {
                "size": label,
                "fit_level": "loose",
                "fit_status": f"Rộng ở {loose_part}" if loose_part else "Rộng",
                "message": (
                    f"Size {label} lớn hơn size gợi ý ({recommended_size}), "
                    f"phom sẽ rộng{f' ở {loose_part}' if loose_part else ''}."
                ),
            }
    return fits


def _recommend_top(
    ordered_rows: list[dict[str, Any]],
    *,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    b_thuc: Optional[float],
    fit_pref: FitPref,
) -> dict[str, Any]:
    bmi = calculate_bmi(height_cm, weight_kg)
    delta = get_fit_delta(fit_pref, "TOP")

    size_min = ordered_rows[0]
    size_max = ordered_rows[-1]

    w_min_mid = _row_mid(size_min, "weight_min", "weight_max")
    w_max_mid = _row_mid(size_max, "weight_min", "weight_max")
    b_min_mid = _row_mid(size_min, "chest_min", "chest_max")
    b_max_mid = _row_mid(size_max, "chest_min", "chest_max")
    h_min_mid = _row_mid(size_min, "height_min", "height_max")
    if h_min_mid is None:
        h_min_mid = 155.0

    warnings: list[str] = []
    warning_level: Literal["none", "warning", "danger"] = "none"

    if b_thuc is not None:
        b_chuan = round(float(b_thuc), 1)
        b_tho = b_chuan
        if height_cm is None or weight_kg is None:
            warnings.append("Thiếu chiều cao/cân nặng, kết quả dựa trên số đo vòng ngực.")
            warning_level = "warning"
    else:
        assert height_cm is not None and weight_kg is not None
        if (
            w_min_mid is not None
            and w_max_mid is not None
            and b_min_mid is not None
            and b_max_mid is not None
        ):
            denom = w_max_mid - w_min_mid
            if abs(denom) < 1e-6:
                k = 0.0
                warnings.append("Bảng size có khoảng cân nặng trùng nhau (k = 0).")
                warning_level = "warning"
            else:
                k = (b_max_mid - b_min_mid) / denom
            b_tho = round(b_min_mid + k * (weight_kg - w_min_mid) - 0.05 * (height_cm - h_min_mid), 1)
        else:
            # Fallback nếu chart không có đủ chest/weight min-max
            b_tho = round(84.0 + (weight_kg - 55.0) * 0.65 - 0.05 * (height_cm - 155.0), 1)

        if bmi is not None and bmi > 24.0:
            b_chuan = round(b_tho + (bmi - 24.0) * 0.5, 1)
        else:
            b_chuan = b_tho

    b_muc_tieu = round(b_chuan + delta, 1)

    has_chest_chart = any(_row_mid(r, "chest_min", "chest_max") is not None for r in ordered_rows)
    if has_chest_chart:
        best_idx, _ = _nearest_size_index(b_muc_tieu, ordered_rows, "chest_min", "chest_max", fit_pref)
    elif weight_kg is not None:
        best_idx, _ = _nearest_size_index(weight_kg, ordered_rows, "weight_min", "weight_max", fit_pref)
    else:
        best_idx = len(ordered_rows) // 2

    chosen_row = ordered_rows[best_idx]
    recommended_size = str(chosen_row["size"]).strip()
    is_maxed = best_idx == len(ordered_rows) - 1

    max_tight_warning: Optional[str] = None
    min_loose_warning: Optional[str] = None
    b_max_limit = size_max.get("chest_max")
    b_min_limit = size_min.get("chest_min")
    if b_max_limit is not None and b_chuan > float(b_max_limit):
        best_idx = len(ordered_rows) - 1
        chosen_row = ordered_rows[best_idx]
        recommended_size = str(chosen_row["size"]).strip()
        is_maxed = True
        max_tight_warning = "Số đo vượt quá size lớn nhất, có thể bị chật."
        warnings.append(max_tight_warning)
        warning_level = "danger"
    elif b_min_limit is not None and b_chuan < float(b_min_limit):
        best_idx = 0
        chosen_row = ordered_rows[best_idx]
        recommended_size = str(chosen_row["size"]).strip()
        is_maxed = best_idx == len(ordered_rows) - 1
        min_loose_warning = "Số đo nhỏ hơn chuẩn tối thiểu, mặc sẽ rộng."
        warnings.append(min_loose_warning)
        if warning_level == "none":
            warning_level = "warning"

    if fit_pref == "Rất rộng" and is_maxed and not max_tight_warning:
        warnings.append("Đây là size lớn nhất, form sẽ vừa thoải mái chứ không quá rộng.")
        if warning_level == "none":
            warning_level = "warning"

    height_warning = _check_height_warning(height_cm, chosen_row, "TOP")
    if height_warning:
        warnings.append(height_warning)
        if warning_level == "none":
            warning_level = "warning"

    size_fits = _evaluate_size_fits_single(
        ordered_rows,
        recommended_idx=best_idx,
        recommended_size=recommended_size,
        b_chuan=b_chuan,
        fit_pref=fit_pref,
        height_warning=height_warning,
        is_maxed=is_maxed,
        max_tight_warning=max_tight_warning,
        min_loose_warning=min_loose_warning,
    )

    active_fit = size_fits[recommended_size]
    reason = f"Vòng ngực chuẩn {b_chuan:g}cm (mục tiêu {b_muc_tieu:g}cm, gu mặc {fit_pref}) → gợi ý size {recommended_size}."
    if warnings:
        reason = f"{reason} {' '.join(warnings)}"

    return {
        "recommended_size": recommended_size,
        "recommended_idx": best_idx,
        "note": (chosen_row.get("note") or "").strip() or None,
        "fit_reason": reason,
        "fit_status": active_fit["fit_status"],
        "fit_level": active_fit["fit_level"],
        "message": reason,
        "warning": " ".join(warnings) if warnings else None,
        "warning_level": warning_level,
        "bmi": bmi,
        "bmi_category": _bmi_category(bmi),
        "is_maxed": is_maxed,
        "b_tho": b_tho,
        "b_chuan": b_chuan,
        "b_muc_tieu": b_muc_tieu,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "chest_cm": b_thuc,
        "fit_pref": fit_pref,
        "product_type": "TOP",
        "size_fits": size_fits,
    }


def _recommend_bottom(
    ordered_rows: list[dict[str, Any]],
    *,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    e_thuc: Optional[float],
    p_thuc: Optional[float],
    fit_pref: FitPref,
) -> dict[str, Any]:
    bmi = calculate_bmi(height_cm, weight_kg)
    delta = get_fit_delta(fit_pref, "BOTTOM")

    size_min = ordered_rows[0]
    size_max = ordered_rows[-1]

    w_min_mid = _row_mid(size_min, "weight_min", "weight_max")
    w_max_mid = _row_mid(size_max, "weight_min", "weight_max")
    e_min_mid = _row_mid(size_min, "waist_min", "waist_max")
    e_max_mid = _row_mid(size_max, "waist_min", "waist_max")
    p_min_mid = _row_mid(size_min, "hip_min", "hip_max")
    p_max_mid = _row_mid(size_max, "hip_min", "hip_max")
    h_min_mid = _row_mid(size_min, "height_min", "height_max")
    if h_min_mid is None:
        h_min_mid = 155.0

    warnings: list[str] = []
    warning_level: Literal["none", "warning", "danger"] = "none"
    has_hw = height_cm is not None and weight_kg is not None

    if not has_hw and (e_thuc is not None or p_thuc is not None):
        warnings.append("Thiếu chiều cao/cân nặng, kết quả dựa trên số đo vòng eo/mông.")
        warning_level = "warning"

    k_e = 0.0
    k_p = 0.0
    if has_hw and w_min_mid is not None and w_max_mid is not None:
        denom = w_max_mid - w_min_mid
        if abs(denom) < 1e-6:
            warnings.append("Bảng size có khoảng cân nặng trùng nhau (k = 0).")
            warning_level = "warning"
        else:
            if e_min_mid is not None and e_max_mid is not None:
                k_e = (e_max_mid - e_min_mid) / denom
            if p_min_mid is not None and p_max_mid is not None:
                k_p = (p_max_mid - p_min_mid) / denom

    # Ước lượng E_chuẩn (chỉ ước lượng khi đủ chiều cao + cân nặng)
    e_tho: Optional[float] = None
    e_chuan: Optional[float] = None
    if e_thuc is not None:
        e_chuan = round(float(e_thuc), 1)
        e_tho = e_chuan
    elif has_hw:
        assert height_cm is not None and weight_kg is not None
        if e_min_mid is not None and w_min_mid is not None:
            e_tho = round(e_min_mid + k_e * (weight_kg - w_min_mid) - 0.06 * (height_cm - h_min_mid), 1)
        else:
            e_tho = round(66.0 + (weight_kg - 52.0) * 0.65 - 0.06 * (height_cm - 155.0), 1)
        e_chuan = round(e_tho + (bmi - 24.0) * 0.7, 1) if (bmi is not None and bmi > 24.0) else e_tho

    p_tho: Optional[float] = None
    p_chuan: Optional[float] = None
    if p_thuc is not None:
        p_chuan = round(float(p_thuc), 1)
        p_tho = p_chuan
    elif has_hw:
        assert height_cm is not None and weight_kg is not None
        if p_min_mid is not None and w_min_mid is not None:
            p_tho = round(p_min_mid + k_p * (weight_kg - w_min_mid) - 0.03 * (height_cm - h_min_mid), 1)
        else:
            p_tho = round(88.0 + (weight_kg - 52.0) * 0.6 - 0.03 * (height_cm - 155.0), 1)
        p_chuan = round(p_tho + (bmi - 24.0) * 0.5, 1) if (bmi is not None and bmi > 24.0) else p_tho

    e_muc_tieu = round(e_chuan + delta, 1) if e_chuan is not None else None
    p_muc_tieu = round(p_chuan + delta, 1) if p_chuan is not None else None

    has_waist = any(_row_mid(r, "waist_min", "waist_max") is not None for r in ordered_rows)
    has_hip = any(_row_mid(r, "hip_min", "hip_max") is not None for r in ordered_rows)

    idx_eo: Optional[int] = None
    idx_hong: Optional[int] = None
    if e_muc_tieu is not None:
        if has_waist:
            idx_eo, _ = _nearest_size_index(e_muc_tieu, ordered_rows, "waist_min", "waist_max", fit_pref)
        elif weight_kg is not None:
            idx_eo, _ = _nearest_size_index(weight_kg, ordered_rows, "weight_min", "weight_max", fit_pref)

    if p_muc_tieu is not None:
        if has_hip:
            idx_hong, _ = _nearest_size_index(p_muc_tieu, ordered_rows, "hip_min", "hip_max", fit_pref)
        elif idx_eo is not None:
            idx_hong = idx_eo

    if idx_eo is None and idx_hong is not None:
        idx_eo = idx_hong
    if idx_hong is None and idx_eo is not None:
        idx_hong = idx_eo
    if idx_eo is None:
        idx_eo = 0
        idx_hong = 0
    assert idx_hong is not None

    size_eo = str(ordered_rows[idx_eo]["size"]).strip()
    size_hong = str(ordered_rows[idx_hong]["size"]).strip()

    best_idx = max(idx_eo, idx_hong)
    chosen_row = ordered_rows[best_idx]
    recommended_size = str(chosen_row["size"]).strip()
    is_maxed = best_idx == len(ordered_rows) - 1

    max_tight_warning: Optional[str] = None
    min_loose_warning: Optional[str] = None
    e_max_lim = size_max.get("waist_max")
    p_max_lim = size_max.get("hip_max")
    e_min_lim = size_min.get("waist_min")
    p_min_lim = size_min.get("hip_min")

    over_max = (
        e_chuan is not None and e_max_lim is not None and e_chuan > float(e_max_lim)
    ) or (
        p_chuan is not None and p_max_lim is not None and p_chuan > float(p_max_lim)
    )
    under_min = (
        (e_chuan is None or (e_min_lim is not None and e_chuan < float(e_min_lim)))
        and (p_chuan is None or (p_min_lim is not None and p_chuan < float(p_min_lim)))
        and (e_chuan is not None or p_chuan is not None)
    )

    if over_max:
        best_idx = len(ordered_rows) - 1
        chosen_row = ordered_rows[best_idx]
        recommended_size = str(chosen_row["size"]).strip()
        is_maxed = True
        max_tight_warning = "Số đo vượt quá size lớn nhất, có thể bị chật."
        warnings.append(max_tight_warning)
        warning_level = "danger"
    elif under_min:
        best_idx = 0
        chosen_row = ordered_rows[best_idx]
        recommended_size = str(chosen_row["size"]).strip()
        is_maxed = best_idx == len(ordered_rows) - 1
        min_loose_warning = "Số đo nhỏ hơn chuẩn tối thiểu, mặc sẽ rộng."
        warnings.append(min_loose_warning)
        if warning_level == "none":
            warning_level = "warning"

    if fit_pref == "Rất rộng" and is_maxed and not max_tight_warning:
        warnings.append("Đây là size lớn nhất, form sẽ vừa thoải mái chứ không quá rộng.")
        if warning_level == "none":
            warning_level = "warning"

    if abs(idx_eo - idx_hong) > 2:
        warnings.append("Sự chênh lệch giữa eo và hông lớn, nên thử trực tiếp.")
        if warning_level == "none":
            warning_level = "warning"

    height_warning = _check_height_warning(height_cm, chosen_row, "BOTTOM")
    if height_warning:
        warnings.append(height_warning)
        if warning_level == "none":
            warning_level = "warning"

    size_fits = _evaluate_size_fits_single(
        ordered_rows,
        recommended_idx=best_idx,
        recommended_size=recommended_size,
        e_chuan=e_chuan,
        p_chuan=p_chuan,
        fit_pref=fit_pref,
        height_warning=height_warning,
        is_maxed=is_maxed,
        max_tight_warning=max_tight_warning,
        min_loose_warning=min_loose_warning,
    )

    active_fit = size_fits[recommended_size]
    reason_parts: list[str] = []
    if e_chuan is not None:
        reason_parts.append(f"Eo chuẩn {e_chuan:g}cm (size {size_eo})")
    if p_chuan is not None:
        reason_parts.append(f"Hông chuẩn {p_chuan:g}cm (size {size_hong})")
    reason = f"{' & '.join(reason_parts)}, chốt theo điểm nghẽn → size {recommended_size}."
    if warnings:
        reason = f"{reason} {' '.join(warnings)}"

    return {
        "recommended_size": recommended_size,
        "recommended_idx": best_idx,
        "size_eo": size_eo,
        "size_hong": size_hong,
        "note": (chosen_row.get("note") or "").strip() or None,
        "fit_reason": reason,
        "fit_status": active_fit["fit_status"],
        "fit_level": active_fit["fit_level"],
        "message": reason,
        "warning": " ".join(warnings) if warnings else None,
        "warning_level": warning_level,
        "bmi": bmi,
        "bmi_category": _bmi_category(bmi),
        "is_maxed": is_maxed,
        "e_tho": e_tho,
        "e_chuan": e_chuan,
        "e_muc_tieu": e_muc_tieu,
        "p_tho": p_tho,
        "p_chuan": p_chuan,
        "p_muc_tieu": p_muc_tieu,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "waist_cm": e_thuc,
        "hip_cm": p_thuc,
        "fit_pref": fit_pref,
        "product_type": "BOTTOM",
        "size_fits": size_fits,
    }


def recommend_set_size(
    chart_ao: list[dict[str, Any]],
    chart_quan: Optional[list[dict[str, Any]]],
    *,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    b_thuc: Optional[float] = None,
    e_thuc: Optional[float] = None,
    p_thuc: Optional[float] = None,
    fit_pref: FitPref = "Vừa vặn",
) -> Optional[dict[str, Any]]:
    """Module Set (Bộ): chạy độc lập Module Áo & Module Quần rồi gộp theo quy tắc Điểm nghẽn."""
    ordered_ao = _order_chart_rows(chart_ao)
    ordered_quan = _order_chart_rows(chart_quan if chart_quan else chart_ao)
    if not ordered_ao or not ordered_quan:
        return None

    bmi = calculate_bmi(height_cm, weight_kg)
    admin_chart_warnings: list[str] = []

    has_chest_ao = any(_row_mid(r, "chest_min", "chest_max") is not None for r in ordered_ao)
    has_bottom_quan = any(
        _row_mid(r, "waist_min", "waist_max") is not None or _row_mid(r, "hip_min", "hip_max") is not None
        for r in ordered_quan
    )
    if not has_chest_ao:
        admin_chart_warnings.append("Bảng size Set đang thiếu số đo Vòng ngực cho phần Áo, Admin vui lòng bổ sung.")
    if not has_bottom_quan:
        admin_chart_warnings.append("Bảng size Set đang thiếu số đo Vòng eo/Vòng mông cho phần Quần, Admin vui lòng bổ sung.")

    res_ao = (
        _freesize_logic(
            ordered_ao[0],
            height_cm=height_cm,
            weight_kg=weight_kg,
            chest_cm=b_thuc,
            waist_cm=None,
            hip_cm=None,
            product_type="TOP",
            bmi=bmi,
        )
        if len(ordered_ao) == 1
        else _recommend_top(ordered_ao, height_cm=height_cm, weight_kg=weight_kg, b_thuc=b_thuc, fit_pref=fit_pref)
    )
    res_quan = (
        _freesize_logic(
            ordered_quan[0],
            height_cm=height_cm,
            weight_kg=weight_kg,
            chest_cm=None,
            waist_cm=e_thuc,
            hip_cm=p_thuc,
            product_type="BOTTOM",
            bmi=bmi,
        )
        if len(ordered_quan) == 1
        else _recommend_bottom(
            ordered_quan,
            height_cm=height_cm,
            weight_kg=weight_kg,
            e_thuc=e_thuc,
            p_thuc=p_thuc,
            fit_pref=fit_pref,
        )
    )

    size_ao = res_ao["recommended_size"]
    size_quan = res_quan["recommended_size"]
    rank_ao = _size_rank(size_ao, res_ao.get("recommended_idx", 0))
    rank_quan = _size_rank(size_quan, res_quan.get("recommended_idx", 0))

    rank_order_keys = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "3XL"]
    if size_ao.upper() in rank_order_keys and size_quan.upper() in rank_order_keys:
        idx_a = rank_order_keys.index(size_ao.upper() if size_ao.upper() != "2XL" else "XXL")
        idx_q = rank_order_keys.index(size_quan.upper() if size_quan.upper() != "2XL" else "XXL")
        diff_steps = abs(idx_a - idx_q)
    else:
        diff_steps = abs(rank_ao - rank_quan)

    warnings: list[str] = [*admin_chart_warnings]
    warning_level: Literal["none", "warning", "danger"] = "none"
    needs_direct_try = False

    if rank_ao >= rank_quan:
        size_final = size_ao
    else:
        size_final = size_quan

    if size_ao == size_quan:
        row_ao = ordered_ao[min(res_ao.get("recommended_idx", 0), len(ordered_ao) - 1)]
        row_quan = ordered_quan[min(res_quan.get("recommended_idx", 0), len(ordered_quan) - 1)]
        hw_ao = _check_height_warning(height_cm, row_ao, "TOP")
        hw_quan = _check_height_warning(height_cm, row_quan, "BOTTOM")
        if hw_ao and hw_quan:
            warnings.append("Set có thể không vừa chiều cao (Áo và Quần đều lệch chuẩn chiều cao).")
            warning_level = "warning"
        elif hw_ao:
            warnings.append(hw_ao)
            warning_level = "warning"
        elif hw_quan:
            warnings.append(hw_quan)
            warning_level = "warning"
    elif diff_steps == 1:
        if size_final == size_quan:
            warnings.append(f"Áo size {size_final} sẽ hơi rộng một chút, nhưng Quần size {size_final} sẽ vừa vặn.")
        else:
            warnings.append(f"Áo size {size_final} sẽ vừa vặn, phần Quần size {size_final} sẽ hơi rộng nhẹ.")
        warning_level = "warning"
    else:
        needs_direct_try = True
        warnings.append(
            "Số đo của bạn có sự chênh lệch lớn giữa phần trên và phần dưới cơ thể. "
            "Set này có thể không vừa vặn hoàn hảo. Bạn nên thử trực tiếp hoặc liên hệ shop để được tư vấn."
        )
        warning_level = "danger"

    if res_ao.get("is_maxed") or res_quan.get("is_maxed"):
        warnings.append("Một trong hai phần đã đạt size lớn nhất.")
        if warning_level == "none":
            warning_level = "warning"

    if res_ao.get("warning_level") == "danger" or res_quan.get("warning_level") == "danger":
        warning_level = "danger"

    base_rows = ordered_quan if rank_quan >= rank_ao else ordered_ao
    final_idx = next(
        (i for i, r in enumerate(base_rows) if str(r["size"]).strip().upper() == size_final.upper()),
        0,
    )
    size_fits = _evaluate_size_fits_single(
        base_rows,
        recommended_idx=final_idx,
        recommended_size=size_final,
        b_chuan=res_ao.get("b_chuan"),
        e_chuan=res_quan.get("e_chuan"),
        p_chuan=res_quan.get("p_chuan"),
        fit_pref=fit_pref,
        is_maxed=bool(res_ao.get("is_maxed") or res_quan.get("is_maxed")),
        max_tight_warning=(
            "Số đo vượt quá size lớn nhất, có thể bị chật."
            if (res_ao.get("warning_level") == "danger" or res_quan.get("warning_level") == "danger")
            and not needs_direct_try
            else None
        ),
    )

    reason = f"Phân tích Set — Áo: {size_ao}, Quần: {size_quan} → Chốt Set size {size_final}."
    if warnings:
        reason = f"{reason} {' '.join(warnings)}"

    active_fit = size_fits.get(size_final, {"fit_level": "fit", "fit_status": "Vừa vặn", "message": reason})

    return {
        "recommended_size": size_final,
        "size_ao": size_ao,
        "size_quan": size_quan,
        "note": res_quan.get("note") or res_ao.get("note"),
        "fit_reason": reason,
        "fit_status": "Cần thử trực tiếp" if needs_direct_try else active_fit["fit_status"],
        "fit_level": active_fit["fit_level"],
        "message": reason,
        "warning": " ".join(warnings) if warnings else None,
        "warning_level": warning_level,
        "needs_direct_try": needs_direct_try,
        "bmi": bmi,
        "bmi_category": _bmi_category(bmi),
        "b_chuan": res_ao.get("b_chuan"),
        "e_chuan": res_quan.get("e_chuan"),
        "p_chuan": res_quan.get("p_chuan"),
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "chest_cm": b_thuc,
        "waist_cm": e_thuc,
        "hip_cm": p_thuc,
        "fit_pref": fit_pref,
        "product_type": "SET",
        "size_fits": size_fits,
    }


def _reconcile_available_sizes(
    result: dict[str, Any],
    available_sizes: Optional[list[str]],
) -> dict[str, Any]:
    """Đối chiếu size lý tưởng với các size thực tế còn tồn tại trên sản phẩm."""
    clean_avail: list[str] = []
    seen_upper: set[str] = set()
    for raw in available_sizes or []:
        s = str(raw or "").strip()
        if not s or s.upper() == "NONE" or s.upper() in seen_upper:
            continue
        seen_upper.add(s.upper())
        clean_avail.append(s)
    clean_avail.sort(key=lambda s: (_size_rank(s), s))

    ideal_size = str(result["recommended_size"])
    result["ideal_size"] = ideal_size
    result["available_sizes"] = clean_avail
    result["recommended_size_exists"] = True

    if not clean_avail:
        return result

    avail_by_upper = {s.upper(): s for s in clean_avail}
    matched_avail = avail_by_upper.get(ideal_size.upper())
    if (
        not matched_avail
        and result.get("product_type") == "SET"
        and result.get("size_ao")
        and result.get("size_ao") == result.get("size_quan")
    ):
        matched_avail = avail_by_upper.get(str(result["size_ao"]).upper())

    if matched_avail:
        result["ideal_size"] = matched_avail
        result["recommended_size"] = matched_avail
        result["recommended_size_exists"] = True
        return result

    if result.get("product_type") == "SET" and result.get("size_ao"):
        r_ao = _size_rank(str(result["size_ao"]))
        r_quan = _size_rank(str(result.get("size_quan") or result["size_ao"]))
        ideal_rank = round((r_ao + r_quan) / 2.0)
    else:
        ideal_rank = _size_rank(ideal_size)

    closest_avail = min(
        clean_avail,
        key=lambda s: (abs(_size_rank(s) - ideal_rank), 0 if _size_rank(s) >= ideal_rank else 1, _size_rank(s)),
    )

    size_fits: dict[str, dict[str, str]] = result.get("size_fits") or {}
    chart_eval = next((v for k, v in size_fits.items() if k.upper() == closest_avail.upper()), None)
    closest_upper = closest_avail.upper()
    closest_rank = _size_rank(closest_avail)

    if closest_upper in ("F", "FREESIZE", "FREE SIZE"):
        fallback_level = chart_eval["fit_level"] if chart_eval else "fit"
        fallback_status = chart_eval["fit_status"] if chart_eval else "Vừa vặn"
        fit_desc = "form Freesize có thể mặc vừa hoặc hơi rộng nhẹ tùy dáng người"
    elif closest_rank < ideal_rank:
        diff = ideal_rank - closest_rank
        fallback_level = "tight"
        fallback_status = "Chật"
        fit_desc = (
            "sẽ bị chật khá nhiều, dễ cộm và khó cử động"
            if diff >= 2
            else "sẽ hơi ôm chật so với số đo chuẩn của bạn"
        )
    elif closest_rank > ideal_rank:
        diff = closest_rank - ideal_rank
        fallback_level = "loose"
        fallback_status = "Rộng"
        fit_desc = (
            "sẽ bị rộng khá nhiều (rộng thụng) so với vóc dáng của bạn"
            if diff >= 2
            else "mặc sẽ hơi rộng thoải mái hơn so với số đo chuẩn"
        )
    else:
        fallback_level = chart_eval["fit_level"] if chart_eval else "fit"
        fallback_status = chart_eval["fit_status"] if chart_eval else "Vừa vặn"
        fit_desc = "vẫn khá vừa vặn với số đo của bạn"

    avail_list_str = ", ".join(clean_avail)
    missing_notice = (
        f"Size phù hợp nhất với bạn là {ideal_size}, nhưng sản phẩm hiện không tồn tại size này "
        f"(chỉ có size: {avail_list_str}). Nếu bạn chọn size {closest_avail} thì {fit_desc}."
    )

    result["recommended_size"] = closest_avail
    result["recommended_size_exists"] = False
    result["fit_status"] = fallback_status
    result["fit_level"] = fallback_level
    result["fit_reason"] = missing_notice
    result["message"] = missing_notice

    existing_warn = (result.get("warning") or "").strip()
    result["warning"] = f"{missing_notice} {existing_warn}".strip() if existing_warn else missing_notice
    result["warning_level"] = (
        "danger"
        if (fallback_level == "tight" or result.get("warning_level") == "danger")
        else "warning"
    )

    existing_key = next((k for k in size_fits if k.upper() == closest_avail.upper()), closest_avail)
    size_fits[existing_key] = {
        "size": existing_key,
        "fit_level": fallback_level,
        "fit_status": fallback_status,
        "message": missing_notice,
    }
    result["size_fits"] = size_fits
    return result


def _recommend_from_single_metric(
    ordered_rows: list[dict[str, Any]],
    *,
    height_cm: Optional[float],
    weight_kg: Optional[float],
    fit_pref: FitPref,
    product_type: ProductType,
) -> dict[str, Any]:
    """Dự phòng an toàn khi người dùng chỉ nhập 1 trong 2 chỉ số (chiều cao hoặc cân nặng)."""
    if height_cm is not None:
        has_metric = any(_row_mid(r, "height_min", "height_max") is not None for r in ordered_rows)
        if has_metric:
            best_idx, _ = _nearest_size_index(float(height_cm), ordered_rows, "height_min", "height_max", fit_pref)
        else:
            best_idx = len(ordered_rows) // 2
        warn_msg = (
            f"Bạn mới nhập chiều cao ({float(height_cm):g}cm, thiếu cân nặng) nên gợi ý chỉ mang tính tham khảo; "
            "vui lòng bổ sung cân nặng (kg) để tư vấn chính xác hơn."
        )
    else:
        assert weight_kg is not None
        has_metric = any(_row_mid(r, "weight_min", "weight_max") is not None for r in ordered_rows)
        if has_metric:
            best_idx, _ = _nearest_size_index(float(weight_kg), ordered_rows, "weight_min", "weight_max", fit_pref)
        else:
            best_idx = len(ordered_rows) // 2
        warn_msg = (
            f"Bạn mới nhập cân nặng ({float(weight_kg):g}kg, thiếu chiều cao) nên gợi ý chỉ mang tính tham khảo; "
            "vui lòng bổ sung chiều cao (cm) để tư vấn chính xác hơn."
        )

    chosen_row = ordered_rows[best_idx]
    recommended_size = str(chosen_row["size"]).strip()
    size_fits = _evaluate_size_fits_single(
        ordered_rows,
        recommended_idx=best_idx,
        recommended_size=recommended_size,
        fit_pref=fit_pref,
    )
    active_fit = size_fits[recommended_size]
    reason = f"Tham khảo theo {'chiều cao' if height_cm is not None else 'cân nặng'} → size {recommended_size}. {warn_msg}"
    return {
        "recommended_size": recommended_size,
        "recommended_idx": best_idx,
        "note": (chosen_row.get("note") or "").strip() or None,
        "fit_reason": reason,
        "fit_status": active_fit["fit_status"],
        "fit_level": active_fit["fit_level"],
        "message": reason,
        "warning": warn_msg,
        "warning_level": "warning",
        "bmi": None,
        "bmi_category": None,
        "is_maxed": best_idx == len(ordered_rows) - 1,
        "height_cm": height_cm,
        "weight_kg": weight_kg,
        "fit_pref": fit_pref,
        "product_type": product_type,
        "size_fits": size_fits,
    }


def recommend_size_from_rows(
    rows: list[dict[str, Any]],
    height_cm: Optional[float],
    weight_kg: Optional[float],
    chest_cm: Optional[float] = None,
    waist_cm: Optional[float] = None,
    hip_cm: Optional[float] = None,
    selected_size: Optional[str] = None,
    fit_pref: Optional[str] = None,
    product_type: Optional[str] = None,
    category_name: Optional[str] = None,
    product_name: Optional[str] = None,
    chart_quan: Optional[list[dict[str, Any]]] = None,
    available_sizes: Optional[list[str]] = None,
) -> Optional[dict[str, Any]]:
    """
    Tính Size theo quy chuẩn toán học mới cho Áo (TOP), Quần/Váy (BOTTOM), và Đồ bộ (SET).
    """
    ordered_rows = _order_chart_rows(rows)
    if not ordered_rows or (
        height_cm is None
        and weight_kg is None
        and chest_cm is None
        and waist_cm is None
        and hip_cm is None
    ):
        return None

    resolved_pref = normalize_fit_pref(fit_pref)
    resolved_type = detect_product_type(
        category_name=category_name,
        product_name=product_name,
        rows=ordered_rows,
        explicit_type=product_type,
    )
    has_direct_body_measure = (
        (resolved_type == "TOP" and chest_cm is not None)
        or (resolved_type == "BOTTOM" and (waist_cm is not None or hip_cm is not None))
        or (resolved_type == "SET" and chest_cm is not None and (waist_cm is not None or hip_cm is not None))
    )

    if len(ordered_rows) == 1 and not (resolved_type == "SET" and chart_quan):
        bmi_free = calculate_bmi(height_cm, weight_kg)
        result = _freesize_logic(
            ordered_rows[0],
            height_cm=height_cm,
            weight_kg=weight_kg,
            chest_cm=chest_cm,
            waist_cm=waist_cm,
            hip_cm=hip_cm,
            product_type=resolved_type,
            bmi=bmi_free,
        )
        if height_cm is None or weight_kg is None:
            missing_lbl = (
                "chiều cao (cm) và cân nặng (kg)"
                if height_cm is None and weight_kg is None
                else ("chiều cao (cm)" if height_cm is None else "cân nặng (kg)")
            )
            extra_warn = f"Thiếu {missing_lbl} để đối chiếu đầy đủ."
            result["warning"] = f"{result['warning']} {extra_warn}".strip() if result.get("warning") else extra_warn
            if result.get("warning_level") == "none":
                result["warning_level"] = "warning"
    elif (height_cm is None or weight_kg is None) and not has_direct_body_measure:
        return None
    else:
        if resolved_type == "SET":
            result = recommend_set_size(
                ordered_rows,
                chart_quan,
                height_cm=height_cm,
                weight_kg=weight_kg,
                b_thuc=chest_cm,
                e_thuc=waist_cm,
                p_thuc=hip_cm,
                fit_pref=resolved_pref,
            )
        elif resolved_type == "BOTTOM":
            result = _recommend_bottom(
                ordered_rows,
                height_cm=height_cm,
                weight_kg=weight_kg,
                e_thuc=waist_cm,
                p_thuc=hip_cm,
                fit_pref=resolved_pref,
            )
        else:
            result = _recommend_top(
                ordered_rows,
                height_cm=height_cm,
                weight_kg=weight_kg,
                b_thuc=chest_cm,
                fit_pref=resolved_pref,
            )

    if not result:
        return None

    result = _reconcile_available_sizes(result, available_sizes)

    size_fits: dict[str, dict[str, str]] = result.get("size_fits") or {}
    recommended_size = result["recommended_size"]
    rec_rank = _size_rank(recommended_size)

    if selected_size and selected_size.strip():
        sel_clean = selected_size.strip()
        matched_key = next((k for k in size_fits if k.upper() == sel_clean.upper()), None)
        if not matched_key:
            sel_rank = _size_rank(sel_clean)
            if sel_rank < rec_rank:
                size_fits[sel_clean] = {
                    "size": sel_clean,
                    "fit_level": "tight",
                    "fit_status": "Chật",
                    "message": f"Size {sel_clean} nhỏ hơn size gợi ý ({recommended_size}), có thể bị chật.",
                }
            elif sel_rank > rec_rank:
                size_fits[sel_clean] = {
                    "size": sel_clean,
                    "fit_level": "loose",
                    "fit_status": "Rộng",
                    "message": f"Size {sel_clean} lớn hơn size gợi ý ({recommended_size}), mặc sẽ rộng.",
                }
            else:
                size_fits[sel_clean] = size_fits.get(
                    recommended_size,
                    {"size": sel_clean, "fit_level": "fit", "fit_status": "Vừa vặn", "message": result["fit_reason"]},
                )
            matched_key = sel_clean

        sel_eval = size_fits[matched_key]
        result["fit_status"] = sel_eval["fit_status"]
        result["fit_level"] = sel_eval["fit_level"]
        if matched_key != recommended_size:
            result["message"] = sel_eval["message"]

    return result
