# Luồng Hoàn Hàng / Trả Tiền 168 Giờ (Returns & Refunds Flow)

## 1. Mô tả hoạt động
- Áp dụng cho đơn hàng đã **Hoàn thành (`COMPLETED`)**.
- Sau khi Admin duyệt (`APPROVED`), hệ thống mở cửa sổ **168 giờ (7 ngày)** theo múi giờ Việt Nam (`UTC+7`) để khách hẹn lịch shipper lấy hàng và cung cấp tài khoản ngân hàng hoàn tiền.

## 2. State Machine Hoàn Hàng (Mermaid)
```mermaid
stateDiagram-v2
    [*] --> REQUESTED: Khách gửi yêu cầu hoàn (đơn COMPLETED)
    REQUESTED --> REJECTED: Admin từ chối (kèm lý do)
    REQUESTED --> APPROVED: Admin duyệt (pickup_deadline = +168h)
    REQUESTED --> CANCELLED_BY_USER: Khách tự hủy
    APPROVED --> PICKUP_SCHEDULED: Khách hẹn địa chỉ & giờ shipper (<= 168h)
    APPROVED --> EXPIRED: Quá hạn 168h (lazy_expire_returns)
    APPROVED --> CANCELLED_BY_USER: Khách tự hủy
    PICKUP_SCHEDULED --> PICKED_UP: Admin xác nhận shipper đã lấy hàng
    PICKUP_SCHEDULED --> EXPIRED: Quá hạn 168h
    PICKUP_SCHEDULED --> CANCELLED_BY_USER: Khách hủy trước khi lấy hàng
    PICKED_UP --> RECEIVED: Admin xác nhận nhận hàng & hoàn kho/hủy SP đã xóa
    RECEIVED --> REFUNDED: Admin xác nhận đã chuyển khoản hoàn tiền
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/orders/{order_id}/returns` | User | Tạo yêu cầu hoàn hàng |
| `GET` | `/api/v1/orders/{order_id}/returns` | User / Admin | Xem trạng thái yêu cầu hoàn hàng |
| `PATCH` | `/api/v1/returns/{return_id}/schedule` | User | Cập nhật địa chỉ, khung giờ shipper (trong 168h) & TK ngân hàng |
| `POST` | `/api/v1/returns/{return_id}/cancel` | User | Khách hủy yêu cầu (trước khi `PICKED_UP`) |
| `GET` | `/api/v1/admin/returns` | Admin | Danh sách yêu cầu hoàn hàng |
| `PATCH` | `/api/v1/admin/returns/{return_id}/approve` | Admin | Duyệt & kích hoạt hạn 168 giờ |
| `PATCH` | `/api/v1/admin/returns/{return_id}/reject` | Admin | Từ chối kèm `reject_reason` |
| `PATCH` | `/api/v1/admin/returns/{return_id}/picked-up` | Admin | Xác nhận shipper đã lấy hàng |
| `PATCH` | `/api/v1/admin/returns/{return_id}/received` | Admin | Xác nhận nhận lại hàng & cộng trả kho (hoặc ghi hủy nếu SP đã xóa) |
| `PATCH` | `/api/v1/admin/returns/{return_id}/refund` | Admin | Xác nhận hoàn tiền & hoàn tất quy trình |

- Backend: [returns.py](../../backend/app/api/v1/endpoints/returns.py), [services/returns.py](../../backend/app/services/returns.py)

## 4. Edge cases & Chống lỗi ngầm
- **Điều kiện tạo:** Chỉ đơn `COMPLETED` và chưa có yêu cầu hoàn trả trước đó.
- **Hạn 168 giờ:** `schedule_pickup` kiểm tra ngày/khung giờ theo `UTC+7` không được ở quá khứ, không trước `approved_at` và không vượt `approved_at + 168h`.
- **Chống cộng kho & hoàn tiền 2 lần (Concurrency):** Mọi endpoint thay đổi trạng thái khóa dòng `OrderReturn` bằng `.with_for_update()`. `mark_received` kiểm tra cờ kép `order_return.stock_restored` và `order.stock_restored`.
- **Hoàn hàng sản phẩm đã xóa mềm:** Nếu sản phẩm có `deleted_at IS NOT NULL`, `mark_received` **không cộng lại tồn kho bán** mà cộng vào `products.destroyed_qty` và ghi log vào `product_destroyed_log` (`reason = "HOAN_HANG_SP_DA_XOA"`).
- **Hoàn tiền:** Chỉ thực hiện khi `RECEIVED`, kiểm tra `0 < refund_amount <= order.total_amount`.
