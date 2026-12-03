# Luồng Giỏ Hàng (Cart Flow)

## 1. Mô tả hoạt động
- Người dùng đã đăng nhập (`get_current_user`) quản lý giỏ hàng gắn 1-1 với tài khoản qua `carts` và `cart_items`.
- **Phạm vi (Out of Scope):** Guest cart (giỏ hàng không đăng nhập) và Voucher/mã giảm giá nằm ngoài phạm vi đề tài; hệ thống yêu cầu đăng nhập để thêm sản phẩm vào giỏ.

## 2. API & Thành phần chính
- Backend: [carts.py](../../backend/app/api/v1/endpoints/carts.py) (`GET /carts/`, `POST /carts/items`, `PUT /carts/items/{item_id}`, `DELETE /carts/items/{item_id}`, `GET /carts/check-stock`).
- Frontend: [cartStore.ts](../../fe/src/stores/cartStore.ts), [CartPage.tsx](../../fe/src/features/cart/pages/CartPage.tsx).

## 3. Ngoại lệ & Xử lý lỗi ngầm
- **Biến thể ngừng bán / xóa mềm:** Kiểm tra `Product.status == "ACTIVE"`, `Product.deleted_at IS NULL`, `ProductVariant.status == "ACTIVE"`.
- **Trùng món hàng `(product_id, size, color)`:** Cộng dồn `quantity` nhưng không vượt quá `variant.stock`.
- **Số lượng âm / 0 / vượt tồn kho:** `Field(ge=1)` / `Query(ge=1)` chặn 422; `check-stock` tự động xóa item hết hàng/ngừng bán và tự hạ số lượng nếu tồn kho giảm.
- **Đồng bộ giá:** Giá trên FE chỉ để hiển thị; giá thực tế luôn được chốt lại từ `products.price` + khuyến mãi ở bước checkout (`pricing.py`).
