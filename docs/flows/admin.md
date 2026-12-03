# Luồng Quản Trị (Admin Flow)

## 1. Mô tả hoạt động
- Toàn bộ khu vực quản trị `/admin/*` sử dụng guard `get_current_active_admin` (`role.lower() == "admin"` và `JWT ver == user.token_version`).
- Bao gồm quản lý Sản phẩm (ẩn vs xóa mềm, upload media Cloudinary, cấu hình 3D & AI Metadata), Danh mục, Bộ sưu tập, Đơn hàng, Hoàn trả 168h, Người dùng, Dashboard/Reports, CMS Pages, Cài đặt giao diện & Newsletter.

## 2. Sơ đồ luồng Xóa mềm Sản phẩm & Thống kê (Mermaid)
```mermaid
flowchart TD
    A[Admin bấm Xóa sản phẩm] --> B{Còn đơn PENDING/CONFIRMED hoặc SHIPPING?}
    B -- Không --> C[Gán deleted_at = now, xóa vector embedding]
    B -- Có & chưa confirm --> D[Trả HTTP 409 kèm danh sách đơn]
    D --> E{Admin xác nhận ?confirm=true}
    E -- Hủy --> Z[Giữ nguyên sản phẩm]
    E -- Xác nhận --> F[Đơn PENDING/CONFIRMED -> CANCELLED + Hoàn kho + Auto REFUNDED nếu PAID]
    F --> G[Đơn SHIPPING / COMPLETED -> giữ nguyên để giao tiếp & review DELETED]
    G --> C
```

## 3. API & Thành phần liên quan
| Nhóm chức năng | Endpoint chính | File xử lý |
| :--- | :--- | :--- |
| **Dashboard & Reports** | `GET /admin/dashboard`, `GET /admin/reports` | [admin_analytics.py](../../backend/app/api/v1/endpoints/admin_analytics.py) |
| **Sản phẩm & Media/3D** | `GET /products/admin/all`, `POST/PUT/DELETE /products/*`, `POST /products/upload-{image\|video\|glb}`, `PUT /products/{id}/3d-config` | [products.py](../../backend/app/api/v1/endpoints/products.py) |
| **AI Admin** | `GET/POST/DELETE /admin/style-tags*`, `GET/PATCH /admin/products/{id}/ai-info` | [ai_admin.py](../../backend/app/api/v1/endpoints/ai_admin.py) |
| **Đơn hàng & Hoàn trả** | `GET /orders/admin/all`, `PATCH /orders/admin/{id}/status`, `/admin/returns/*` | [orders.py](../../backend/app/api/v1/endpoints/orders.py), [returns.py](../../backend/app/api/v1/endpoints/returns.py) |
| **Người dùng & Thông báo** | `GET/PATCH /users/*`, `GET/PATCH /admin/notifications*` | [users.py](../../backend/app/api/v1/endpoints/users.py), [notifications.py](../../backend/app/api/v1/endpoints/notifications.py) |
| **Giao diện, CMS, Newsletter** | `GET/PUT /settings/admin`, `CRUD /pages/*`, `GET/POST /newsletter/*` | [site.py](../../backend/app/api/v1/endpoints/site.py) |

## 4. Edge cases & Kiểm soát an toàn
- **Tách bạch Ẩn (`status='HIDDEN'`) vs Xóa mềm (`deleted_at`):** Tạm ẩn vẫn có thể bật lại `ACTIVE`; Xóa mềm giữ nguyên `status` để phân biệt lịch sử và giữ `reviews` (hiển thị `product_status = "DELETED"`).
- **Chống tự khóa / tự hạ quyền Admin:** `PATCH /users/{user_id}` từ chối nếu Admin thao tác lên chính ID mình.
- **Thống kê Dashboard & Reports nhất quán:** Cùng dùng cửa sổ ngày theo giờ Việt Nam (`UTC+7`), `total_orders` và `total_revenue` chỉ tính đơn hợp lệ đã thu tiền (loại `CANCELLED`, `UNPAID`, `FAILED`) và trừ đi `refund_amount` của các đơn `REFUNDED`.
- **Upload bảo mật:** Kiểm tra dung lượng tối đa (5 MB ảnh / 50 MB video / 25 MB GLB) và magic bytes thật trước khi đẩy lên Cloudinary.
