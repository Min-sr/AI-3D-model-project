export type PaymentMethod = 'COD' | 'VNPAY'
export type PaymentStatus = 'UNPAID' | 'PAID' | 'FAILED'
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPING' | 'COMPLETED' | 'CANCELLED'

export type ReturnStatus =
  | 'REQUESTED'
  | 'APPROVED'
  | 'PICKUP_SCHEDULED'
  | 'PICKED_UP'
  | 'RECEIVED'
  | 'REFUNDED'
  | 'REJECTED'
  | 'CANCELLED_BY_USER'
  | 'EXPIRED'

export const RETURN_STATUS_META: Record<ReturnStatus, { label: string; cls: string }> = {
  REQUESTED: { label: 'Chờ duyệt hoàn hàng', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'Đã duyệt · Chờ hẹn lấy hàng', cls: 'bg-blue-100 text-blue-800' },
  PICKUP_SCHEDULED: { label: 'Đã hẹn shipper lấy hàng', cls: 'bg-indigo-100 text-indigo-800' },
  PICKED_UP: { label: 'Shipper đã lấy hàng', cls: 'bg-purple-100 text-purple-800' },
  RECEIVED: { label: 'Hoàn hàng thành công · Chờ hoàn tiền', cls: 'bg-teal-100 text-teal-800' },
  REFUNDED: { label: 'Đã hoàn tiền', cls: 'bg-emerald-100 text-emerald-800' },
  REJECTED: { label: 'Từ chối hoàn hàng', cls: 'bg-red-100 text-red-800' },
  CANCELLED_BY_USER: { label: 'Khách đã hủy yêu cầu', cls: 'bg-gray-100 text-gray-600' },
  EXPIRED: { label: 'Hết hạn 168h · Trả hàng thất bại', cls: 'bg-red-100 text-red-700' },
}

export interface OrderReturn {
  id: number
  order_id: number
  user_id: number
  return_status: ReturnStatus
  reason: string
  reject_reason?: string | null
  bank_name?: string | null
  bank_account_number?: string | null
  bank_account_holder?: string | null
  pickup_address?: string | null
  pickup_date?: string | null
  pickup_time_slot?: string | null
  pickup_scheduled_at?: string | null
  approved_at?: string | null
  pickup_deadline_at?: string | null
  picked_up_at?: string | null
  received_at?: string | null
  refunded_at?: string | null
  refund_amount?: number | null
  refund_note?: string | null
  stock_restored: boolean
  created_at: string
  updated_at: string
  order_code?: string | null
  order_total_amount?: number | null
  receiver_name?: string | null
  phone?: string | null
}

export interface OrderReturnCreatePayload {
  reason: string
  bank_name?: string
  bank_account_number?: string
  bank_account_holder?: string
}

export interface OrderReturnSchedulePayload {
  pickup_address: string
  pickup_date: string
  pickup_time_slot: string
  bank_name: string
  bank_account_number: string
  bank_account_holder: string
}

export interface OrderItem {
  id: number
  product_id: number | null
  product_name: string
  product_image?: string | null
  size?: string | null
  color?: string | null
  unit_price: number
  quantity: number
  subtotal: number
  is_reviewed: boolean
}

export interface Order {
  id: number
  order_code: string
  user_id: number
  receiver_name: string
  phone: string
  shipping_address: string
  note?: string | null
  cancel_reason?: string | null
  total_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  status: OrderStatus
  vnpay_txn_ref?: string | null
  paid_at?: string | null
  stock_restored?: boolean
  created_at: string
  updated_at: string
  items: OrderItem[]
  return_request?: OrderReturn | null
}

export interface OrderCreatePayload {
  address_id?: number
  receiver_name?: string
  phone?: string
  shipping_address?: string
  note?: string
  payment_method: PaymentMethod
}

export interface OrderCheckoutResponse {
  order: Order
  payment_url?: string | null
}

export interface Review {
  id: number
  user_id: number
  user_fullname: string
  product_id: number
  product_name?: string | null
  product_image?: string | null
  order_id: number
  rating: number
  comment?: string | null
  created_at: string
}

export interface ProductReviewsSummary {
  average_rating: number
  total_reviews: number
  reviews: Review[]
}

export interface ReviewableProductItem {
  order_id: number
  order_code: string
  product_id: number | null
  product_name: string
  product_image?: string | null
  size?: string | null
  color?: string | null
  purchased_at: string
  already_reviewed: boolean
  product_status?: 'ACTIVE' | 'HIDDEN' | 'DELETED'
  review?: Review | null
}

export interface ReviewCreatePayload {
  product_id: number
  order_id: number
  rating: number
  comment?: string
}
