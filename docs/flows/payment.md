# Luồng Thanh Toán (Payment Flow)

## 1. Mô tả hoạt động
- **COD:** Tạo đơn `payment_status = "UNPAID"`, `status = "PENDING"`. Khi Admin chuyển đơn sang `COMPLETED`, hệ thống tự động cập nhật `payment_status = "PAID"` và `paid_at`.
- **VNPAY:** Sinh URL VNPAY có chữ ký `HMAC-SHA512` (hoặc `/payment/vnpay-mock` khi `VNPAY_ALLOW_MOCK=True` ở môi trường dev). Kết quả thanh toán được xác thực qua `POST /api/v1/orders/vnpay-callback`.

## 2. Sơ đồ luồng thanh toán VNPAY & TTL (Mermaid)
```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend
    participant API as Backend (orders.py)
    participant VNP as VNPAY / Mock
    participant TTL as APScheduler (order_ttl.py)

    User->>FE: Chọn VNPAY & Đặt hàng
    FE->>API: POST /api/v1/orders/
    API-->>FE: Order (PENDING, UNPAID) + payment_url
    FE->>VNP: Điều hướng tới cổng thanh toán
    alt Thanh toán hoàn tất / thất bại
        VNP-->>FE: Redirect kèm vnp_params & vnp_SecureHash
        FE->>API: POST /api/v1/orders/vnpay-callback
        API->>API: Khóa Order FOR UPDATE + Verify HMAC-SHA512 & vnp_Amount
        alt ResponseCode == "00"
            API-->>FE: payment_status=PAID, status=CONFIRMED
        else Thất bại
            API->>API: restore_order_stock_once + status=CANCELLED
            API-->>FE: payment_status=FAILED, status=CANCELLED
        end
    else Khách đóng tab không thanh toán (> 30 phút)
        TTL->>API: expire_abandoned_vnpay_orders() mỗi 10 phút
        API->>API: status=CANCELLED, payment_status=FAILED + Hoàn kho
    end
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/orders/` | User | Tạo đơn VNPAY và trả về `payment_url` |
| `POST` | `/api/v1/orders/vnpay-callback` | User | Xác thực chữ ký `HMAC-SHA512`, `vnp_TxnRef`, `vnp_Amount` và cập nhật trạng thái |
| *Background Job* | `run_vnpay_ttl_job` | System | Job `APScheduler` chạy mỗi 10 phút (`order_ttl.py`) |

## 4. Edge cases & Bảo mật
- **Verify chữ ký & số tiền:** Kiểm tra `vnp_SecureHash`, `vnp_TxnRef`, và `vnp_Amount == round(total_amount * 100)`; khi `ENVIRONMENT=production`, `config.py` **chặn** `VNPAY_ALLOW_MOCK=True` và endpoint chặn thiếu `vnp_params`.
- **Callback trùng / Race condition với nút Hủy đơn:** Khóa dòng `Order` bằng `.with_for_update()`, bỏ qua idempotent nếu `payment_status == "PAID"`, và dùng cờ `order.stock_restored` (`restore_order_stock_once`) để hoàn kho tối đa 1 lần nếu `FAILED`.
- **Đơn VNPAY bỏ dở:** Job `APScheduler` tự hủy và hoàn kho các đơn VNPAY `PENDING + UNPAID` quá `VNPAY_EXPIRE_MINUTES` (30 phút), ghi rõ `cancel_reason`.
