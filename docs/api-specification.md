# Đặc Tả API - Tài Khoản Người Dùng (Auth & Users)

## 1. Cấu Hình Chung
- **Base URL Dev**: `http://localhost:8000/api` hoặc `http://localhost:8000/api/v1`
- **Swagger Docs**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`
- **Authentication Header**: `Authorization: Bearer <access_token>`

---

## 2. Danh Sách Endpoint

### 2.1. Đăng ký tài khoản mới
- **Endpoint**: `POST /auth/register`
- **Quyền truy cập**: Public
- **Request Body**:
```json
{
  "email": "user@example.com",
  "password": "strongPassword123",
  "fullname": "Nguyễn Văn A",
  "phone": "0912345678"
}
```
- **Response `201 Created`**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullname": "Nguyễn Văn A",
    "phone": "0912345678",
    "role": "customer",
    "avatar_url": null,
    "is_active": true,
    "is_verified": false,
    "created_at": "2026-11-29T06:40:00Z",
    "updated_at": "2026-11-29T06:40:00Z"
  }
}
```

---

### 2.2. Đăng nhập
- **Endpoint**: `POST /auth/login`
- **Quyền truy cập**: Public
- **Request Body**:
```json
{
  "email": "user@example.com",
  "password": "strongPassword123"
}
```
- **Response `200 OK`**:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "email": "user@example.com",
    "fullname": "Nguyễn Văn A",
    "phone": "0912345678",
    "role": "customer",
    "avatar_url": null,
    "is_active": true,
    "is_verified": false,
    "created_at": "2026-11-29T06:40:00Z",
    "updated_at": "2026-11-29T06:40:00Z"
  }
}
```

---

### 2.3. Lấy thông tin cá nhân hiện tại
- **Endpoint**: `GET /auth/me`
- **Quyền truy cập**: Yêu cầu xác thực (`Bearer Token`)
- **Headers**: `Authorization: Bearer <token>`
- **Response `200 OK`**:
```json
{
  "id": 1,
  "email": "user@example.com",
  "fullname": "Nguyễn Văn A",
  "phone": "0912345678",
  "role": "customer",
  "avatar_url": null,
  "is_active": true,
  "is_verified": false,
  "created_at": "2026-11-29T06:40:00Z",
  "updated_at": "2026-11-29T06:40:00Z"
}
```

---

### 2.4. Cập nhật hồ sơ người dùng
- **Endpoint**: `PUT /users/profile`
- **Quyền truy cập**: Yêu cầu xác thực (`Bearer Token`)
- **Request Body**:
```json
{
  "fullname": "Nguyễn Văn B",
  "phone": "0987654321",
  "avatar_url": "https://example.com/avatar.jpg"
}
```
- **Response `200 OK`**: Trả về thông tin `user` sau khi cập nhật.

---

### 2.5. Đổi mật khẩu
- **Endpoint**: `PUT /users/change-password`
- **Quyền truy cập**: Yêu cầu xác thực (`Bearer Token`)
- **Request Body**:
```json
{
  "current_password": "oldPassword123",
  "new_password": "newSecurePassword456"
}
```
- **Response `200 OK`**:
```json
{
  "message": "Đổi mật khẩu thành công!"
}
```

---

### 2.6. [Admin] Quản trị người dùng
- `GET /users/` : Danh sách tất cả người dùng (hỗ trợ `skip`, `limit`, `keyword`).
- `GET /users/{user_id}` : Xem chi tiết người dùng theo ID.
- `PATCH /users/{user_id}` : Cập nhật vai trò (`customer`/`admin`) hoặc trạng thái (`is_active`).
