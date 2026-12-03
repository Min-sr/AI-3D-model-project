# Luồng Tư Vấn & Tính Size (Size Calculation Flow)

## 1. Thông tin đầu vào & Validate
- Endpoint `POST /api/v1/ai/size-advice` nhận: `product_id`, `height_cm` (100–230), `weight_kg` (25–200), `chest_cm` (50–180), `waist_cm` (40–180), `hip_cm` (50–180), `fit_pref` (`Vừa vặn` | `Thoải mái` | `Rất rộng`), `product_type` (`TOP` | `BOTTOM` | `SET`), `gender` (`male` | `female` | `unisex`), `selected_size`.
- **Chặn thiếu số đo (`size_advisor.py`):** Tuyệt đối không gán ngầm `165cm` hay `55kg`.
  - Nếu thiếu `height_cm` hoặc `weight_kg` **nhưng có số đo vòng trực tiếp** phù hợp loại SP (`chest_cm` cho TOP, `waist_cm`/`hip_cm` cho BOTTOM, đủ cả 2 cho SET) → tính trực tiếp từ số đo vòng (`bmi = None`) kèm cảnh báo.
  - Nếu thiếu cả H+W lẫn số đo vòng phù hợp → `/ai/size-advice` trả lỗi `400`; `/ai/chat` hỏi lại khách bổ sung số đo.

## 2. Bảng size & Phân nhánh Nam/Nữ
1. Ưu tiên `product_ai_metadata.size_chart` của sản phẩm.
2. Nếu sản phẩm chưa có bảng riêng hoặc tư vấn chung → dùng `size_chart_default_male` / `size_chart_default_female` / `size_chart_default` (suy từ `gender` truyền lên hoặc danh mục cha `Nam`/`Nữ`).

## 3. Thuật toán & Đối chiếu tồn kho
- **Áo (`TOP`):** Dùng `B_chuan = B_thuc` (nếu có) hoặc ước lượng nội suy từ `height_cm`, `weight_kg` và bù BMI > 24, cộng `delta` theo `fit_pref` (`-1` / `+2` / `+6cm`).
- **Quần/Váy (`BOTTOM`):** Tính theo `waist_cm`, `hip_cm` (bù BMI > 24 nếu phải ước lượng), chọn theo quy tắc **Điểm nghẽn** `max(idx_eo, idx_hong)`.
- **Set (`SET`):** Chạy độc lập Module Áo + Module Quần, lấy size lớn hơn và cảnh báo nếu lệch ≥ 2 bậc (`needs_direct_try = True`).
- **Freesize:** Đối chiếu trực tiếp từng ngưỡng trên dòng duy nhất.
- **Đối chiếu tồn kho thực (`_reconcile_available_sizes`):** Kiểm tra size lý tưởng có tồn tại trong các biến thể `ACTIVE` của sản phẩm hay không; nếu thiếu sẽ chọn size gần nhất hiện có và gán trạng thái `Chật` / `Rộng` chính xác.
