import type { LucideIcon } from 'lucide-react'
import {
  Package,
  Layers3,
  ShoppingBag,
  Users,
  FileText,
} from 'lucide-react'

export type ManagementKind =
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'pages'

export type ManagementConfig = {
  title: string
  subtitle: string
  singular: string
  icon: LucideIcon
  columns: string[]
  eyebrow: string
}

export const MANAGEMENT_CONFIGS: Record<ManagementKind, ManagementConfig> = {
  products: {
    title: 'Sản phẩm',
    subtitle: 'Quản lý những thiết kế và bộ sưu tập của cửa hàng.',
    singular: 'sản phẩm',
    icon: Package,
    columns: ['SẢN PHẨM', 'SKU', 'DANH MỤC', 'GIÁ BÁN', 'TỒN KHO', 'TRẠNG THÁI'],
    eyebrow: 'QUẢN LÝ CỬA HÀNG',
  },
  categories: {
    title: 'Danh mục',
    subtitle: 'Sắp xếp sản phẩm thành những danh mục rõ ràng.',
    singular: 'danh mục',
    icon: Layers3,
    columns: ['DANH MỤC', 'SLUG', 'SẢN PHẨM', 'TRẠNG THÁI', 'THAO TÁC'],
    eyebrow: 'QUẢN LÝ CỬA HÀNG',
  },
  orders: {
    title: 'Đơn hàng',
    subtitle: 'Theo dõi và quản lý từng đơn hàng của cửa hàng.',
    singular: 'đơn hàng',
    icon: ShoppingBag,
    columns: ['MÃ ĐƠN', 'KHÁCH HÀNG', 'NGÀY ĐẶT', 'THANH TOÁN', 'TRẠNG THÁI', 'TỔNG TIỀN'],
    eyebrow: 'QUẢN LÝ CỬA HÀNG',
  },
  customers: {
    title: 'Khách hàng',
    subtitle: 'Chăm sóc những khách hàng đã đồng hành cùng bạn.',
    singular: 'khách hàng',
    icon: Users,
    columns: ['KHÁCH HÀNG', 'EMAIL', 'SỐ ĐƠN', 'TỔNG CHI TIÊU', 'NGÀY THAM GIA'],
    eyebrow: 'QUẢN LÝ CỬA HÀNG',
  },
  pages: {
    title: 'Trang nội dung',
    subtitle: 'Viết và quản lý câu chuyện, thông tin và chính sách cửa hàng.',
    singular: 'trang nội dung',
    icon: FileText,
    columns: ['TIÊU ĐỀ', 'ĐƯỜNG DẪN', 'TRẠNG THÁI', 'CẬP NHẬT', 'THAO TÁC'],
    eyebrow: 'NỘI DUNG WEBSITE',
  },
}

export const INSPIRATION_IMAGE =
  'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1200&q=80'
