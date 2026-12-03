import { lazy } from 'react'

export const AiStylistPage = lazy(() =>
  import('@/features/ai-assistant/pages/AiStylistPage').then((m) => ({
    default: m.AiStylistPage,
  }))
)

export const TryOnPage = lazy(() =>
  import('@/features/virtual-try-on/pages/TryOnPage').then((m) => ({
    default: m.TryOnPage,
  }))
)

export const DashboardPage = lazy(() =>
  import('@/features/admin/pages/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  }))
)

export const ProductManagementPage = lazy(() =>
  import('@/features/admin/pages/ProductManagementPage').then((m) => ({
    default: m.ProductManagementPage,
  }))
)

export const CategoryManagementPage = lazy(() =>
  import('@/features/admin/pages/CategoryManagementPage').then((m) => ({
    default: m.CategoryManagementPage,
  }))
)

export const CollectionManagementPage = lazy(() =>
  import('@/features/admin/pages/CollectionManagementPage').then((m) => ({
    default: m.CollectionManagementPage,
  }))
)

export const UserManagementPage = lazy(() =>
  import('@/features/admin/pages/UserManagementPage').then((m) => ({
    default: m.UserManagementPage,
  }))
)

export const OrderManagementPage = lazy(() =>
  import('@/features/admin/pages/OrderManagementPage').then((m) => ({
    default: m.OrderManagementPage,
  }))
)

export const ManagementPage = lazy(() =>
  import('@/features/admin/pages/ManagementPage').then((m) => ({
    default: m.ManagementPage,
  }))
)

export const ReportsPage = lazy(() =>
  import('@/features/admin/pages/ReportsPage').then((m) => ({
    default: m.ReportsPage,
  }))
)

export const AppearancePage = lazy(() =>
  import('@/features/admin/pages/AppearancePage').then((m) => ({
    default: m.AppearancePage,
  }))
)

export const NotificationsPage = lazy(() =>
  import('@/features/admin/pages/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
)

export const SettingsPage = lazy(() =>
  import('@/features/admin/pages/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  }))
)

export const AdminProfilePage = lazy(() =>
  import('@/features/admin/pages/AdminProfilePage').then((m) => ({
    default: m.AdminProfilePage,
  }))
)
