# Luồng Đặt Hàng (Checkout Flow)

## 1. Mô tả hoạt động
1. Người dùng chọn địa chỉ đã lưu (`address_id`) hoặc nhập địa chỉ giao hàng mới, ghi chú và phương thức thanh toán (`COD` | `VNPAY`).
2. Backend khóa dòng `Cart` của user bằng `SELECT ... FOR UPDATE` ([orders.py](../../backend/app/api/v1/endpoints/orders.py)) rồi đọc `cart_items` tươi từ DB.
3. Với từng item, khóa dòng biến thể (`find_variant_for_update`), kiểm tra tồn kho, trừ tồn kho atomic, tính lại giá sale hiệu lực (`calculate_effective_unit_price`), tạo `orders` + `order_items` (snapshot `product_name`, `product_image`, `unit_price`, `subtotal`) và xóa `cart_items` trong cùng transaction.

## 2. State Machine Đơn Hàng (Mermaid)
```mermaid
stateDiagram-v2
    [*] --> PENDING: Tạo đơn COD / VNPAY (trừ kho atomic)
    PENDING --> CONFIRMED: Admin xác nhận / VNPAY PAID
    PENDING --> CANCELLED: Khách hủy / VNPAY fail / Admin hủy / TTL 30p (hoàn kho)
    CONFIRMED --> SHIPPING: Admin giao vận
    CONFIRMED --> CANCELLED: Admin hủy (hoàn kho)
    SHIPPING --> COMPLETED: Giao thành công (COD -> PAID)
    SHIPPING --> CANCELLED: Admin hủy (hoàn kho)
    COMPLETED --> [*]
    CANCELLED --> [*]
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/orders/` | User | Tạo đơn hàng atomic từ giỏ hàng, sinh `payment_url` nếu chọn `VNPAY` |
| `GET` | `/api/v1/orders/` | User | Lấy lịch sử đơn hàng của người dùng hiện tại |
| `GET` | `/api/v1/orders/{order_id}` | User / Admin | Xem chi tiết đơn hàng & trạng thái đánh giá |
| `POST` | `/api/v1/orders/{order_id}/cancel` | User | Khách hủy đơn đang `PENDING` & hoàn tồn kho |
| `PATCH` | `/api/v1/orders/admin/{order_id}/status` | Admin | Chuyển trạng thái tiến tới 1 chiều & hoàn kho nếu hủy |

## 4. Edge cases & Lỗi ngầm đã xử lý
- **Double-click / 2 request đồng thời:** Frontend chặn đồng bộ bằng `submittingRef`; Backend khóa `Cart` bằng `.with_for_update()` nên request thứ hai thấy giỏ trống và trả `400`.
- **Oversell khi nhiều người mua món cuối (`stock=1`):** `find_variant_for_update` khóa dòng `product_variants`, tuần tự hóa trừ kho — chỉ 1 người thành công, người còn lại nhận `400`.
- **Sản phẩm đã ẩn/xóa:** Kiểm tra `Product.status == "ACTIVE"` và `Product.deleted_at IS NULL` trước khi cho tạo đơn.
- **Chống chuyển trạng thái ngược:** `ALLOWED_ADMIN_STATUS_TRANSITIONS` chặn chuyển ngược từ `COMPLETED` hoặc khôi phục đơn `CANCELLED`.
