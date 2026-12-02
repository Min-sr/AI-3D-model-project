import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Layers3,
  Users,
  ChartNoAxesCombined,
  PanelsTopLeft,
  FileText,
  Settings2,
  Sparkles,
  Bell,
  type LucideIcon,
} from 'lucide-react'

export type AdminNavItem = {
  label: string
  path: string
  icon: LucideIcon
  group?: string
}

export const ADMIN_NAV: AdminNavItem[] = [
  { label: 'Tổng quan', path: '/admin', icon: LayoutDashboard, group: 'CỬA HÀNG' },
  { label: 'Đơn hàng', path: '/admin/orders', icon: ShoppingBag },
  { label: 'Sản phẩm', path: '/admin/products', icon: Package },
  { label: 'Danh mục', path: '/admin/categories', icon: Layers3 },
  { label: 'Khách hàng', path: '/admin/customers', icon: Users },
  { label: 'Báo cáo & thống kê', path: '/admin/reports', icon: ChartNoAxesCombined },
  {
    label: 'Giao diện website',
    path: '/admin/appearance',
    icon: PanelsTopLeft,
    group: 'NỘI DUNG',
  },
  { label: 'Bộ sưu tập', path: '/admin/collections', icon: Sparkles },
  { label: 'Trang nội dung', path: '/admin/pages', icon: FileText },
  { label: 'Thông báo & Bản tin', path: '/admin/notifications', icon: Bell, group: 'HỆ THỐNG' },
  { label: 'Cài đặt', path: '/admin/settings', icon: Settings2 },
]

export function getAdminPageTitle(pathname: string): string {
  if (pathname.startsWith('/admin/profile')) return 'Hồ sơ cá nhân'
  const exact = ADMIN_NAV.find((n) => n.path === pathname)
  if (exact) return exact.label
  const prefix = ADMIN_NAV.find(
    (n) => n.path !== '/admin' && pathname.startsWith(n.path),
  )
  return prefix?.label ?? 'Tổng quan'
}
