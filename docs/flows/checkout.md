# Luồng Đặt Hàng (Checkout Flow)

## 1. Mô tả hoạt động
1. Người dùng chọn địa chỉ đã lưu (`address_id`) hoặc nhập địa chỉ giao hàng mới, ghi chú và phương thức thanh toán (`COD` | `VNPAY`).
2. Backend khóa dòng `Cart` của user bằng `SELECT ... FOR UPDATE` ([orders.py](../../backend/app/api/v1/endpoints/orders.py)) rồi đọc `cart_items` tươi từ DB.
3. Với từng item, khóa dòng biến thể (`find_variant_for_update`), kiểm tra tồn kho, trừ tồn kho atomic, tính lại giá sale hiệu lực (`calculate_effective_unit_price`), tạo `orders` + `order_items` (snapshot `product_name`, `product_image`, `unit_price`, `subtotal`) và xóa `cart_items` trong cùng transaction.

## 2. State Machine Đơn Hàng
```text
PENDING ──(Admin xác nhận / VNPAY PAID)──> CONFIRMED ──> SHIPPING ──> COMPLETED
   │                                            │            │
   └──(Khách hủy / VNPAY fail / Admin hủy / TTL)┴────────────┴──> CANCELLED
```

## 3. Ngoại lệ & Lỗi ngầm đã xử lý
- **Double-click / 2 request đồng thời:** Frontend chặn đồng bộ bằng `submittingRef`; Backend khóa `Cart` bằng `.with_for_update()` nên request thứ hai thấy giỏ trống và trả `400`.
- **Oversell khi nhiều người mua món cuối:** `find_variant_for_update` khóa dòng `product_variants`, tuần tự hóa trừ kho.
- **Sản phẩm đã ẩn/xóa:** Kiểm tra `Product.status == "ACTIVE"` và `Product.deleted_at IS NULL` trước khi cho tạo đơn.
