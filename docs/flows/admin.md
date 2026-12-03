# Luồng Quản Trị (Admin Flow)

## 1. Phân quyền & Bảo mật
- Mọi endpoint quản trị kiểm tra `get_current_active_admin` (`role.lower() == "admin"` và JWT `ver == user.token_version`).
- Admin không thể tự khóa hoặc tự hạ quyền chính mình (`users.py`).

## 2. Quản lý Sản phẩm: Tách bạch Ẩn vs Xóa mềm (Phụ lục A)
- **Tạm ẩn (`status = 'HIDDEN'`):** Ẩn khỏi shop, đơn cũ xử lý bình thường, Admin có thể bật lại `ACTIVE`.
- **Xóa mềm (`deleted_at = now()`, giữ nguyên `status`):**
  - Nếu còn đơn chưa giao (`PENDING`/`CONFIRMED`) hoặc đang giao (`SHIPPING`), lần gọi đầu trả `409` yêu cầu Admin xác nhận (`?confirm=true`).
  - Đơn chưa giao → tự động chuyển `CANCELLED` (`cancel_reason = "Sản phẩm không còn tồn tại"`), hoàn kho và tự tạo bản ghi `REFUNDED` 100% nếu đã `PAID`.
  - Đơn đang giao (`SHIPPING`) và hoàn thành (`COMPLETED`) → giữ nguyên để khách vẫn nhận hàng và đánh giá bình thường (`product_status = "DELETED"`).
  - Xóa vector embedding của biến thể khỏi `product_variant_embeddings` để AI không còn gợi ý.

## 3. Thống kê Dashboard & Reports
- Cả `/admin/dashboard` và `/admin/reports` ([admin_analytics.py](../../backend/app/api/v1/endpoints/admin_analytics.py)) dùng chung cửa sổ ngày theo giờ Việt Nam (`00:00` UTC+7).
- `total_orders` và `total_revenue` thống nhất chỉ tính các đơn hợp lệ đã thu tiền (loại `CANCELLED`, `UNPAID`, `FAILED`) và trừ đi `refund_amount` của các đơn `REFUNDED`.
