# Đặc Tả API — Fashion Store Backend (FastAPI)

## 1. Cấu Hình Chung
- **Base URL Dev**: `http://localhost:8000/api/v1` *(backend cũng mount alias `/api` tương ứng)*
- **Health Check**: `GET /health` và `GET /`
- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **Authentication**: Header `Authorization: Bearer <access_token>` (JWT HS256).

---

## 2. Auth (`/auth`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Đăng ký tài khoản & gửi email xác thực |
| `POST` | `/auth/verify-email` | Public | Xác thực email qua token |
| `POST` | `/auth/login` | Public | Đăng nhập & nhận JWT Access Token |
| `GET` | `/auth/me` | User | Lấy thông tin người dùng hiện tại |
| `POST` | `/auth/forgot-password` | Public | Gửi email đặt lại mật khẩu |
| `POST` | `/auth/reset-password` | Public | Đặt mật khẩu mới theo token |

---

## 3. Users, Addresses & Wishlists (`/users`, `/addresses`, `/wishlists`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `PUT` | `/users/profile` | User | Cập nhật `fullname`, `phone`, `dob`, `gender` |
| `PUT` | `/users/change-password` | User | Đổi mật khẩu |
| `GET` | `/users/` | Admin | Danh sách người dùng (`skip`, `limit`, `keyword`) |
| `GET` | `/users/{user_id}` | Admin | Chi tiết người dùng theo ID |
| `PATCH` | `/users/{user_id}` | Admin | Cập nhật vai trò (`customer`/`admin`) hoặc `is_active` (chặn tự khóa/hạ quyền chính mình) |
| `GET` / `POST` | `/addresses/` | User | Lấy sổ địa chỉ / Thêm địa chỉ giao hàng |
| `PUT` / `DELETE` | `/addresses/{address_id}` | User | Cập nhật / Xóa địa chỉ |
| `GET` | `/wishlists/` | User | Danh sách sản phẩm yêu thích (`List[ProductResponse]`) |
| `GET` | `/wishlists/ids` | User | Danh sách ID sản phẩm yêu thích |
| `POST` / `DELETE` | `/wishlists/{product_id}` | User | Thêm / Xóa sản phẩm khỏi wishlist |

---

## 4. Categories & Products (`/categories`, `/products`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/categories/` | Public | Danh sách danh mục (`is_root`, `parent_id`, `include_inactive`) |
| `POST` | `/categories/` | Admin | Tạo danh mục mới |
| `PUT` | `/categories/{category_id}` | Admin | Cập nhật danh mục (chặn `parent_id == category_id` & vòng lặp cha-con) |
| `DELETE` | `/categories/{category_id}` | Admin | Xóa danh mục (cascade danh mục con) |
| `GET` | `/products/` | Public | Danh sách sản phẩm `ACTIVE` (`category_id`, `is_sale`, `keyword`, `skip`, `limit`) |
| `GET` | `/products/{product_id}` | Public | Chi tiết sản phẩm `ACTIVE` (404 nếu bị ẩn) |
| `GET` | `/products/admin/all` | Admin | Toàn bộ sản phẩm (kể cả đã ẩn) |
| `GET` | `/products/admin/{product_id}` | Admin | Chi tiết sản phẩm (kể cả đã ẩn) |
| `POST` | `/products/upload-image` | Admin | Upload ảnh lên Cloudinary |
| `POST` | `/products/` | Admin | Tạo sản phẩm + ảnh + biến thể |
| `PUT` | `/products/{product_id}` | Admin | Cập nhật sản phẩm + ảnh + biến thể |
| `DELETE` | `/products/{product_id}` | Admin | Xóa sản phẩm |

---

## 5. Carts, Orders & Reviews (`/carts`, `/orders`, `/reviews`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/carts/` | User | Lấy giỏ hàng hiện tại |
| `POST` | `/carts/items` | User | Thêm biến thể `(product_id, size, color)` vào giỏ |
| `PUT` | `/carts/items/{item_id}` | User | Cập nhật số lượng (`ge=1`, kiểm tra tồn kho) |
| `DELETE` | `/carts/items/{item_id}` | User | Xóa item khỏi giỏ |
| `GET` | `/carts/check-stock` | User | Đồng bộ tồn kho & tự xóa item đã ẩn/hết hàng |
| `POST` | `/orders/` | User | Tạo đơn (`COD` / `VNPAY`), tính lại giá & trừ tồn kho atomic |
| `GET` | `/orders/` | User | Lịch sử đơn hàng của tôi |
| `GET` | `/orders/{order_id}` | User | Chi tiết đơn hàng (kèm trạng thái `is_reviewed` từng item) |
| `POST` | `/orders/{order_id}/cancel` | User | Hủy đơn khi `PENDING` & hoàn tồn kho |
| `POST` | `/orders/vnpay-callback` | Public | Xác nhận kết quả thanh toán VNPAY (HMAC-SHA512 hoặc Sandbox Simulator) |
| `GET` | `/orders/admin/all` | Admin | Danh sách toàn bộ đơn hàng (`status`, `keyword`) |
| `PATCH` | `/orders/admin/{order_id}/status` | Admin | Chuyển trạng thái đơn hàng (tự hoàn kho nếu hủy) |
| `GET` | `/reviews/product/{product_id}` | Public | Danh sách đánh giá của sản phẩm |
| `GET` | `/reviews/me` | User | Danh sách sản phẩm đã mua (`COMPLETED`) & trạng thái đánh giá |
| `POST` | `/reviews/` | User | Tạo đánh giá sản phẩm (1–5 sao, bắt buộc đơn `COMPLETED`) |

---

## 6. Admin Analytics, Settings, CMS Pages & Newsletter
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/dashboard` | Admin | KPI tổng quan, đơn gần đây, top bán chạy, doanh thu 7 ngày (`days`) |
| `GET` | `/admin/reports` | Admin | Doanh thu theo trạng thái, top sản phẩm, biến thể tồn kho thấp, danh mục (`days`) |
| `GET` | `/settings/public` | Public | Lấy `store_info`, `appearance_banner`, `appearance_sections`, `appearance_footer` |
| `GET` / `PUT` | `/settings/admin` | Admin | Xem / Lưu cài đặt cửa hàng & giao diện |
| `GET` | `/pages/` | Public / Admin | Danh sách trang nội dung (`include_draft`) |
| `GET` | `/pages/{slug}` | Public | Xem trang CMS đã xuất bản (`PUBLISHED`) theo `slug` |
| `POST` / `PUT` / `DELETE` | `/pages/` / `/pages/{page_id}` | Admin | Tạo / Cập nhật / Xóa trang nội dung CMS |
| `POST` | `/newsletter/subscribe` | Public | Đăng ký email nhận bản tin |
| `GET` | `/newsletter/subscribers` | Admin | Danh sách email đã đăng ký nhận bản tin |
