# MUJI Style – Frontend (React + TypeScript)

Frontend cửa hàng thời trang tối giản, migrate từ Vue sang React.

## Stack

- React 19 + TypeScript
- Vite
- React Router
- Tailwind CSS
- Axios + Zustand
- Lucide React

## Chạy local

```bash
cd fe
cp .env.example .env
npm install
npm run dev
```

Mở http://localhost:5173

## Scripts

| Lệnh | Mô tả |
|------|--------|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck + production build |
| `npm run preview` | Preview bản build |
| `npm run lint` | Oxlint |

## Cấu trúc

```
src/
  components/layout/   Header, Footer
  features/products/   ProductCard, ProductGrid, mock data, productApi
  layouts/             MainLayout
  pages/               Home, Category, Product detail, Cart, placeholders
  routes/              React Router
  services/            Axios apiClient
  stores/              Zustand cart
  types/, utils/, constants/, styles/
```

## Ghi chú

- Dữ liệu sản phẩm đang dùng mock local; `productApi` tự fallback khi backend chưa sẵn sàng.
- Giỏ hàng lưu bằng Zustand + `localStorage` (`muji-cart`).
- Source Vue cũ nằm ở `../frontend/` (có thể xóa sau khi xác nhận FE mới ổn).
- Backend Spring Boot + Docker Compose sẽ thêm ở bước sau.
