# MUJI Style – Frontend (React + TypeScript)

Frontend cửa hàng thời trang tối giản xây dựng bằng **React 19 + TypeScript + Vite + Tailwind CSS + Three.js**.

## Stack

- React 19 + TypeScript
- Vite
- React Router v7
- Tailwind CSS
- Axios + Zustand
- Three.js (Thử đồ 3D `.glb` & Căn chỉnh 3D Admin)
- Lucide React

## Chạy local

```bash
cd fe
cp .env.example .env
npm install
npm run dev
```

Mở `http://localhost:5173`

## Scripts

| Lệnh | Mô tả |
|------|--------|
| `npm run dev` | Dev server |
| `npm run build` | Typecheck (`tsc -b`) + production build |
| `npm run preview` | Preview bản build |
| `npm run lint` | Oxlint |

## Cấu trúc chính

```text
src/
  components/         Header, Footer (site_settings + newsletter), Button, BaseModal, Modal, CustomSelect, CustomDateInput
  constants/          nav.ts (menu, footer, marquee)
  features/
    admin/            Dashboard, Orders (+ Returns), Products (+ ProductAiTabs, Product3dConfigurator), Categories (CRUD), Collections, Users, Reports, Appearance, Pages, Notifications & Newsletter, Settings, AdminProfilePage
    ai-assistant/     AiStylistPage, ChatWidget, ChatMessage, aiApi, ai.types, chatStorage
    auth/             Login, Register, VerifyEmail, ForgotPassword, ResetPassword
    cart/             CartPage, CartItem, CartSummary
    home/             HomePage, HeroSection, BrandStorySection, CategoriesGrid, Lookbook, TechPromo, NewsletterSection, useNewsletterForm, PlaceholderPage, NotFoundPage
    orders/           CheckoutPage, VnpaySandboxPage, OrderHistoryPage, OrderDetailPage, OrderReturnSection, orderApi
    products/         ProductListPage, CollectionDetailPage, ProductDetailPage, ProductGallery, ProductReviewsSection, ProductSizeGuideModal, productApi
    users/            ProfilePage, ProfileAccountPanel, AddressPage, WishlistPage, ReviewsPage
    virtual-try-on/   TryOnPage, TryOnViewer (Three.js), SizeInputModal, tryOnApi, tryOn.types
  layouts/            MainLayout, AccountLayout, AdminLayout
  routes/             React Router + lazyPages + ProtectedRoute + AdminRoute
  services/           apiClient.ts (Axios + JWT interceptor)
  stores/             authStore, cartStore, wishlistStore, uiStore
  utils/              format.ts (formatVnd, checkProductStatus), csv.ts
```

## Ghi chú

- Giao tiếp trực tiếp với FastAPI Backend qua `VITE_API_BASE_URL` (mặc định `http://localhost:8000/api/v1`).
- Giỏ hàng và danh sách yêu thích đồng bộ trực tiếp với PostgreSQL qua Backend API.
