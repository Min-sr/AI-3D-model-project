# Luồng Tư Vấn & Tính Size (Size Calculation Flow)

## 1. Mô tả hoạt động
- Endpoint `POST /api/v1/ai/size-advice` nhận: `product_id`, `height_cm` (100–230), `weight_kg` (25–200), `chest_cm` (50–180), `waist_cm` (40–180), `hip_cm` (50–180), `fit_pref` (`Vừa vặn` | `Thoải mái` | `Rất rộng`), `product_type` (`TOP` | `BOTTOM` | `SET`), `gender` (`male` | `female` | `unisex`), `selected_size`.
- Hệ thống tự động chọn bảng size riêng của sản phẩm (`product_ai_metadata.size_chart`), fallback về bảng chuẩn theo giới tính (`size_chart_default_male` / `size_chart_default_female` / `size_chart_default`).

## 2. Sơ đồ luồng tính Size (Mermaid)
```mermaid
flowchart TD
    A[Nhận input: H, W, 3 vòng, fit_pref, product_id, gender] --> B{Có đủ H+W hoặc số đo vòng phù hợp?}
    B -- Thiếu cả 2 --> C[HTTP 400 / AI chat hỏi bổ sung số đo]
    B -- Chỉ có số đo vòng --> D[Tính từ vòng thực tế + cảnh báo bmi=None]
    B -- Có H+W --> E[Tính BMI & nội suy + bù BMI > 24]
    D & E --> F{Loại sản phẩm?}
    F -- TOP --> G[So khớp B_chuan + delta fit_pref -1/+2/+6cm]
    F -- BOTTOM --> H[Điểm nghẽn max idx_eo, idx_hong]
    F -- SET --> I[Chạy TOP + BOTTOM độc lập, lấy size lớn hơn]
    G & H & I --> J[_reconcile_available_sizes: đối chiếu biến thể ACTIVE]
    J --> K[Trả recommended_size, size_fits, warning]
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/ai/size-advice` | Public | Tính gợi ý size + độ vừa vặn cho từng size hiện có |
| `GET` | `/api/v1/products/{product_id}/size-chart` | Public | Lấy bảng size hiệu lực của sản phẩm |
| `POST` | `/api/v1/ai/chat` | Public | Tự gọi `_resolve_size_advice` khi khách nhập số đo trong chat |

- Backend: [size_advisor.py](../../backend/app/services/size_advisor.py), [ai_client.py](../../backend/app/api/v1/endpoints/ai_client.py)
- Frontend: [ProductSizeGuideModal.tsx](../../fe/src/features/products/components/ProductSizeGuideModal.tsx), [SizeInputModal.tsx](../../fe/src/features/virtual-try-on/components/SizeInputModal.tsx), [TryOnPage.tsx](../../fe/src/features/virtual-try-on/pages/TryOnPage.tsx)

## 4. Edge cases & Quy tắc xử lý
- **Không gán ngầm số đo mặc định:** Tuyệt đối không tự điền `165cm` hay `55kg` khi khách bỏ trống; thiếu H+W và thiếu số đo vòng → trả `400`.
- **Phân biệt bảng size Nam vs Nữ:** Cùng chiều cao/cân nặng (ví dụ 164cm/55kg), `gender="male"` trả về `S` trong khi `gender="female"` trả về `M`.
- **Freesize & chống chia cho 0:** Kiểm tra `W_max > W_min` khi Admin lưu bảng size; Freesize đối chiếu trực tiếp ngưỡng trên dòng duy nhất.
- **Lệch phom Bộ (SET):** Nếu size áo và size quần lệch ≥ 2 bậc, gán `needs_direct_try = True` và cảnh báo rõ cho khách.
- **Đối chiếu tồn kho thực:** Nếu size lý tưởng không tồn tại ở sản phẩm, chọn size gần nhất còn `ACTIVE` và gán trạng thái `Chật` / `Rộng` chính xác.
