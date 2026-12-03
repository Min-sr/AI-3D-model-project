# Luồng Giỏ Hàng (Cart Flow)

## 1. Mô tả hoạt động
- Người dùng đã đăng nhập (`get_current_user`) quản lý giỏ hàng gắn 1-1 với tài khoản qua `carts` và `cart_items`.
- **Phạm vi (Out of Scope):** Guest cart (giỏ hàng không đăng nhập) và Voucher/mã giảm giá nằm ngoài phạm vi đề tài; hệ thống yêu cầu đăng nhập để thêm sản phẩm vào giỏ.

## 2. Sơ đồ luồng (Mermaid)
```mermaid
flowchart TD
    A[User bấm Thêm vào giỏ] --> B{Đã đăng nhập JWT?}
    B -- Chưa --> C[Chuyển hướng /login]
    B -- Đã đăng nhập --> D[POST /api/v1/carts/items]
    D --> E{SP ACTIVE & deleted_at IS NULL?}
    E -- Không --> F[HTTP 400/404]
    E -- Có --> G{Biến thể ACTIVE & stock > 0?}
    G -- Không --> F
    G -- Có --> H{Tổng SL mới <= variant.stock?}
    H -- Không --> F
    H -- Có --> I[Lưu/Cộng dồn vào cart_items]
    I --> J[Trang /cart gọi GET /carts/check-stock]
    J --> K[Tự xóa item ẩn/hết hàng & hạ SL nếu kho giảm]
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/carts/` | User | Lấy giỏ hàng hiện tại (tự khởi tạo `Cart` nếu chưa có) |
| `POST` | `/api/v1/carts/items` | User | Thêm sản phẩm vào giỏ theo `(product_id, size, color)` |
| `PUT` | `/api/v1/carts/items/{item_id}` | User | Cập nhật số lượng (`quantity >= 1`, kiểm tra tồn kho) |
| `DELETE` | `/api/v1/carts/items/{item_id}` | User | Xóa món hàng khỏi giỏ |
| `GET` | `/api/v1/carts/check-stock` | User | Đồng bộ giỏ với tồn kho/trạng thái sản phẩm thực tế |

- Backend: [carts.py](../../backend/app/api/v1/endpoints/carts.py)
- Frontend: [cartStore.ts](../../fe/src/stores/cartStore.ts), [CartPage.tsx](../../fe/src/features/cart/pages/CartPage.tsx)

## 4. Edge cases & Xử lý lỗi ngầm
- **Biến thể ngừng bán / xóa mềm:** Kiểm tra `Product.status == "ACTIVE"`, `Product.deleted_at IS NULL`, `ProductVariant.status == "ACTIVE"`.
- **Trùng món hàng `(product_id, size, color)`:** Cộng dồn `quantity` nhưng không vượt quá `variant.stock`.
- **Số lượng âm / 0 / vượt tồn kho:** `Field(ge=1)` / `Query(ge=1)` chặn `422`; `check-stock` tự động xóa item hết hàng/ngừng bán và tự hạ số lượng nếu tồn kho giảm.
- **Đồng bộ giá:** Giá trên FE chỉ để hiển thị; giá thực tế luôn được chốt lại từ `products.price` + khuyến mãi hiệu lực ở bước checkout (`pricing.py`).
