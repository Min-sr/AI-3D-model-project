# Đặc Tả API — Fashion Store Backend (FastAPI)

## 1. Cấu Hình Chung
- **Base URL Dev**: `http://localhost:8000/api/v1` *(backend cũng mount alias `/api` tương ứng)*
- **Health Check**: `GET /health` và `GET /`
- **Swagger UI / ReDoc** *(chỉ bật khi `ENVIRONMENT=development`)*: `GET /docs`, `GET /redoc`
- **Authentication**: Header `Authorization: Bearer <access_token>` (JWT HS256).

---

## 2. Auth (`/auth`)
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Đăng ký tài khoản & gửi email xác thực (Rate limit) |
| `POST` | `/auth/verify-email` | Public | Xác thực email qua token |
| `POST` | `/auth/login` | Public | Đăng nhập & nhận JWT Access Token (Rate limit) |
| `GET` | `/auth/me` | User | Lấy thông tin người dùng hiện tại |
| `POST` | `/auth/forgot-password` | Public | Gửi email đặt lại mật khẩu (Rate limit, phản hồi trung tính chống enumeration) |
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
| `GET` | `/wishlists/` | User | Danh sách sản phẩm yêu thích `ACTIVE` (`List[ProductResponse]`) |
| `GET` | `/wishlists/ids` | User | Danh sách ID sản phẩm yêu thích `ACTIVE` |
| `POST` / `DELETE` | `/wishlists/{product_id}` | User | Thêm / Xóa sản phẩm khỏi wishlist |

---

## 4. Categories, Collections & Products
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/categories/` | Public | Danh sách danh mục (`is_root`, `parent_id`, `include_inactive`) |
| `POST` / `PUT` / `DELETE` | `/categories/` / `/categories/{category_id}` | Admin | Tạo / Cập nhật (chống vòng lặp) / Xóa danh mục |
| `GET` | `/collections/{slug}` | Public | Xem chi tiết bộ sưu tập & danh sách sản phẩm |
| `GET` / `POST` | `/admin/collections` | Admin | Danh sách / Tạo bộ sưu tập |
| `PUT` / `DELETE` | `/admin/collections/{collection_id}` | Admin | Cập nhật / Xóa bộ sưu tập |
| `PUT` | `/admin/collections/{collection_id}/products` | Admin | Gán danh sách sản phẩm vào bộ sưu tập |
| `GET` | `/products/` | Public | Danh sách sản phẩm `ACTIVE` (`category_id`, `is_sale`, `keyword`, `sort`, `skip`, `limit`) |
| `GET` | `/products/{product_id}` | Public | Chi tiết sản phẩm `ACTIVE` (404 nếu bị ẩn) |
| `GET` | `/products/{product_id}/size-chart` | Public / Admin | Lấy bảng size riêng của sản phẩm (fallback `size_chart_default`) |
| `GET` | `/products/admin/all` | Admin | Toàn bộ sản phẩm (kể cả đã ẩn) |
| `GET` | `/products/admin/{product_id}` | Admin | Chi tiết sản phẩm (kể cả đã ẩn) |
| `POST` | `/products/upload-image` | Admin | Upload ảnh lên Cloudinary (≤5MB, kiểm tra magic bytes) |
| `POST` | `/products/upload-video` | Admin | Upload video lên Cloudinary (≤50MB, kiểm tra magic bytes) |
| `POST` | `/products/upload-glb` | Admin | Upload file 3D `.glb` lên Cloudinary (≤25MB, kiểm tra header `glTF`) |
| `POST` / `PUT` / `DELETE` | `/products/` / `/products/{product_id}` | Admin | Tạo / Cập nhật / Xóa sản phẩm & đồng bộ embedding |
| `PUT` | `/products/{product_id}/3d-config` | Admin | Lưu `glb_url`, `glb_config`, `avatar_pose` cho Thử đồ 3D |

---

## 5. Carts, Orders, Returns (168h) & Reviews
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` / `PUT` / `DELETE` | `/carts/` & `/carts/items/*` | User | Lấy, thêm, cập nhật, xóa sản phẩm trong giỏ |
| `GET` | `/carts/check-stock` | User | Đồng bộ tồn kho & tự loại bỏ item hết hàng / đã ẩn |
| `POST` | `/orders/` | User | Tạo đơn (`COD` / `VNPAY`), tính giá sale hiệu lực & trừ tồn kho atomic |
| `GET` / `GET` | `/orders/` & `/orders/{order_id}` | User | Lịch sử & chi tiết đơn hàng |
| `POST` | `/orders/{order_id}/cancel` | User | Hủy đơn khi `PENDING` & hoàn tồn kho |
| `POST` | `/orders/vnpay-callback` | Public | Xác nhận kết quả VNPAY (HMAC-SHA512 hoặc Sandbox Simulator khi dev) |
| `GET` / `PATCH` | `/orders/admin/all` & `/orders/admin/{order_id}/status` | Admin | Quản lý đơn (chuyển tiến từng bước, tự hoàn kho nếu hủy) |
| `POST` / `GET` | `/orders/{order_id}/returns` | User | Gửi / Xem yêu cầu hoàn hàng & hoàn tiền |
| `PATCH` / `POST` | `/returns/{return_id}/schedule` & `/returns/{return_id}/cancel` | User | Hẹn lịch shipper trong 168h / Hủy yêu cầu trước khi `PICKED_UP` |
| `GET` / `PATCH` | `/admin/returns` & `/admin/returns/{return_id}/{approve\|reject\|picked-up\|received\|refund}` | Admin | Duyệt, từ chối, xác nhận lấy hàng, nhận hàng (hoàn kho) & hoàn tiền |
| `GET` / `POST` | `/reviews/product/{product_id}`, `/reviews/me`, `/reviews/` | Public / User | Xem đánh giá & gửi đánh giá đơn `COMPLETED` |

---

## 6. AI Client, AI Admin, Analytics, Settings, CMS & Newsletter
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/ai/status` | Public | Trạng thái model embedding (`BAAI/bge-m3`), số vector & Ollama |
| `POST` | `/ai/parse` | Public | Parse NLU câu hỏi tiếng Việt (Rate limit 30/phút) |
| `POST` | `/ai/search` | Public | Tìm kiếm vector `pgvector` + filter giá sale/giới tính/hàng mới/tags (Rate limit 30/phút) |
| `POST` | `/ai/size-advice` | Public | Tư vấn size theo chiều cao, cân nặng, 3 vòng, gu mặc & tồn kho thật |
| `POST` | `/ai/chat` | Public | Trợ lý AI Stylist (NLU + RAG + Size Advisor + `history`, Rate limit) |
| `GET` | `/style-tags/` | Public | Danh sách `style_tags` & cặp đối lập |
| `POST` / `DELETE` | `/admin/style-tags` & `/admin/style-tags/{tag_id}` | Admin | Tạo / Xóa style tag |
| `GET` / `PATCH` | `/admin/products/{product_id}/ai-info` | Admin | Quản lý `ai_context`, `size_chart`, `variant_tags` & sync embedding |
| `GET` | `/admin/dashboard` & `/admin/reports` | Admin | KPI tổng quan, doanh thu, top bán chạy, tồn kho thấp |
| `GET` / `PATCH` | `/admin/notifications` & `/admin/notifications/{read-all\|{id}/read}` | Admin | Xem & đánh dấu đã đọc thông báo |
| `GET` | `/settings/public` & `/home-feed` | Public | Cài đặt giao diện & feed trang chủ động |
| `GET` / `PUT` | `/settings/admin` (`/admin/appearance`) | Admin | Cập nhật cài đặt cửa hàng, giao diện & `size_chart_default` |
| `GET` / `POST` / `PUT` / `DELETE` | `/pages/` & `/pages/{slug\|id}` | Public / Admin | CMS Pages (`include_draft=true` yêu cầu Admin) |
| `POST` | `/newsletter/subscribe` | Public | Đăng ký nhận bản tin (Rate limit) |
| `GET` / `POST` | `/newsletter/subscribers`, `/newsletter/campaigns`, `/newsletter/send` | Admin | Danh sách subscriber & gửi chiến dịch email có hạn mức |
