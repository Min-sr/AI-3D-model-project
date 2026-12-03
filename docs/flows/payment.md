# Luồng Thanh Toán (Payment Flow)

## 1. Mô tả hoạt động
- **COD:** Tạo đơn `payment_status = "UNPAID"`, `status = "PENDING"`. Khi Admin chuyển đơn sang `COMPLETED`, tự động chuyển `payment_status = "PAID"`.
- **VNPAY:** Sinh URL VNPAY có chữ ký `HMAC-SHA512` (hoặc `/payment/vnpay-mock` khi `VNPAY_ALLOW_MOCK=True` ở dev). Kết quả đi qua `POST /api/v1/orders/vnpay-callback`.

## 2. Ngoại lệ & Bảo mật
- **Verify chữ ký & số tiền:** Kiểm tra `vnp_SecureHash`, `vnp_TxnRef`, và `vnp_Amount == round(total_amount * 100)`; Production chặn `VNPAY_ALLOW_MOCK=True` và chặn `vnp_params = null`.
- **Callback trùng / Race condition:** Khóa dòng `Order` bằng `.with_for_update()`, bỏ qua idempotent nếu `payment_status == "PAID"`, hoàn kho tối đa 1 lần qua `restore_order_stock_once` nếu `FAILED`.
- **Đơn VNPAY bỏ dở (đóng tab không thanh toán):** Job `APScheduler` ([order_ttl.py](../../backend/app/services/order_ttl.py)) chạy mỗi 10 phút tự hủy và hoàn kho các đơn VNPAY `PENDING + UNPAID` quá 30 phút (`cancel_reason` được ghi nhận rõ).
