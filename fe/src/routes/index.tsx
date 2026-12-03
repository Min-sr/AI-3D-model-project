//fe/src/routes/index.tsx
import { Suspense, type ReactNode } from 'react'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import { MainLayout } from '@/layouts/MainLayout'
import { AdminLayout } from '@/layouts/AdminLayout'
import { HomePage } from '@/features/home/pages/HomePage'
import { ProductListPage } from '@/features/products/pages/ProductListPage'
import { CollectionDetailPage } from '@/features/products/pages/CollectionDetailPage'
import { ProductDetailPage } from '@/features/products/pages/ProductDetailPage'
import { CartPage } from '@/features/cart/pages/CartPage'
import { PlaceholderPage } from '@/features/home/pages/PlaceholderPage'
import { NotFoundPage } from '@/features/home/pages/NotFoundPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { ProfilePage } from '@/features/users/pages/ProfilePage'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import { VerifyEmailPage } from '@/features/auth/pages/VerifyEmailPage'
import { AccountLayout } from '@/layouts/AccountLayout'
import { AddressPage } from '@/features/users/pages/AddressPage'
import { WishlistPage } from '@/features/users/pages/WishlistPage'
import { ReviewsPage } from '@/features/users/pages/ReviewsPage'
import { CheckoutPage } from '@/features/orders/pages/CheckoutPage'
import { OrderHistoryPage } from '@/features/orders/pages/OrderHistoryPage'
import { OrderDetailPage } from '@/features/orders/pages/OrderDetailPage'
import { VnpaySandboxPage } from '@/features/orders/pages/VnpaySandboxPage'
import { TestUI } from '@/components/ui/TestUI'
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage'
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage'
import { AdminRoute } from './AdminRoute'
import {
  AdminProfilePage,
  AiStylistPage,
  AppearancePage,
  CategoryManagementPage,
  CollectionManagementPage,
  DashboardPage,
  ManagementPage,
  NotificationsPage,
  OrderManagementPage,
  ProductManagementPage,
  ReportsPage,
  SettingsPage,
  TryOnPage,
  UserManagementPage,
} from './lazyPages'

const withSuspense = (node: ReactNode) => (
  <Suspense fallback={<div className="py-16 text-center text-sm text-gray-500">Đang tải...</div>}>
    {node}
  </Suspense>
)

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'category/:slug', element: <ProductListPage /> },
      { path: 'collections/:slug', element: <CollectionDetailPage /> },
      { path: 'products', element: <ProductListPage /> },
      { path: 'product/:id', element: <ProductDetailPage /> },
      { path: 'cart', element: <CartPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: 'checkout', element: <CheckoutPage /> },
          { path: 'payment/vnpay-mock', element: <VnpaySandboxPage /> },
          { path: 'payment/vnpay-return', element: <VnpaySandboxPage /> },
          {
            path: 'account',
            element: <AccountLayout />,
            children: [
              { index: true, element: <ProfilePage /> },
              { path: 'orders', element: <OrderHistoryPage /> },
              { path: 'orders/:id', element: <OrderDetailPage /> },
              { path: 'addresses', element: <AddressPage /> },
              { path: 'wishlist', element: <WishlistPage /> },
              { path: 'reviews', element: <ReviewsPage /> },
            ]
          }
        ]
      },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'orders', element: <Navigate to="/account/orders" replace /> },
      { path: 'returns', element: <PlaceholderPage title="Đổi trả & Hoàn tiền" /> },
      { path: 'support', element: <PlaceholderPage title="Hỗ trợ khách hàng" /> },
      { path: 'about', element: <PlaceholderPage title="Câu chuyện thương hiệu" /> },
      { path: 'philosophy', element: <PlaceholderPage title="Triết lý thiết kế" /> },
      {
        path: 'sustainability',
        element: <PlaceholderPage title="Bền vững & Môi trường" />,
      },
      { path: 'careers', element: <PlaceholderPage title="Tuyển dụng" /> },
      { path: 'blog', element: <PlaceholderPage title="Blog thời trang" /> },
      { path: 'lookbook', element: <PlaceholderPage title="Lookbook" /> },
      { path: 'ai-stylist', element: withSuspense(<AiStylistPage />) },
      { path: '3d-tryon', element: withSuspense(<TryOnPage />) },
      { path: 'privacy', element: <PlaceholderPage title="Chính sách bảo mật" /> },
      { path: 'terms', element: <PlaceholderPage title="Điều khoản sử dụng" /> },
      { path: 'cookies', element: <PlaceholderPage title="Cookie" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/admin',
    element: <AdminRoute />,
    children: [
      {
        path: '', 
        element: <AdminLayout />, 
        children: [
          { index: true, element: withSuspense(<DashboardPage />) },
          { path: 'orders', element: withSuspense(<OrderManagementPage />) },
          { path: 'products', element: withSuspense(<ProductManagementPage />) },
          { path: 'categories', element: withSuspense(<CategoryManagementPage />) },
          { path: 'customers', element: withSuspense(<UserManagementPage />) },
          { path: 'reports', element: withSuspense(<ReportsPage />) },
          { path: 'appearance', element: withSuspense(<AppearancePage />) },
          { path: '3d-editor', element: <Navigate to="/admin/products" replace /> },
          { path: 'collections', element: withSuspense(<CollectionManagementPage />) },
          { path: 'pages', element: withSuspense(<ManagementPage kind="pages" />) },
          { path: 'notifications', element: withSuspense(<NotificationsPage />) },
          { path: 'settings', element: withSuspense(<SettingsPage />) },
          { path: 'profile', element: withSuspense(<AdminProfilePage />) },
          { path: '*', element: <Navigate to="/admin" replace /> },
        ]
      }
    ]
  },
  ...(import.meta.env.DEV
    ? [
        {
          path: '/test-ui',
          element: <TestUI />,
        },
      ]
    : []),
])
