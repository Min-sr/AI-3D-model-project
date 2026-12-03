# Luồng Hoàn Hàng / Trả Tiền 168 Giờ (Returns & Refunds Flow)

## 1. State Machine Hoàn Hàng
```text
REQUESTED ──(Admin Reject)──> REJECTED
    │
(Admin Approve: gán pickup_deadline_at = approved_at + 168h)
    ▼
APPROVED ──(Khách hẹn shipper trong 168h)──> PICKUP_SCHEDULED ──> PICKED_UP ──> RECEIVED ──> REFUNDED
    │                                                │
    ├──(Khách hủy trước PICKED_UP)───────────────────┴──> CANCELLED_BY_USER
    └──(Quá hạn 168h)───────────────────────────────────> EXPIRED
```

## 2. Quy tắc nghiệp vụ & Chống lỗi ngầm
- **Điều kiện tạo:** Chỉ đơn `COMPLETED` và chưa có yêu cầu hoàn trả trước đó.
- **Hạn 168 giờ:** `schedule_pickup` và `lazy_expire_returns` kiểm tra ngày/khung giờ theo múi giờ Việt Nam (UTC+7) nằm trong `[approved_at, approved_at + 168h]`.
- **Chống cộng kho & hoàn tiền 2 lần:** Mọi endpoint thay đổi trạng thái ([returns.py](../../backend/app/api/v1/endpoints/returns.py)) khóa dòng `OrderReturn` bằng `.with_for_update()`. `mark_received` kiểm tra cờ kép `order_return.stock_restored` và `order.stock_restored`.
- **Hoàn hàng sản phẩm đã xóa mềm:** Nếu sản phẩm trong đơn có `deleted_at IS NOT NULL`, `mark_received` **không cộng lại tồn kho bán** mà cộng vào `products.destroyed_qty` và ghi bản ghi `product_destroyed_log` (`reason = "HOAN_HANG_SP_DA_XOA"`).
- **Hoàn tiền:** Chỉ thực hiện khi `RECEIVED`, kiểm tra `0 < refund_amount <= order.total_amount`.
