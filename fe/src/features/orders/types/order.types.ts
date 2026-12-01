export type PaymentMethod = 'COD' | 'VNPAY'
export type PaymentStatus = 'UNPAID' | 'PAID' | 'FAILED'
export type OrderStatus = 'PENDING' | 'SHIPPING' | 'COMPLETED' | 'CANCELLED'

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
  total_amount: number
  payment_method: PaymentMethod
  payment_status: PaymentStatus
  status: OrderStatus
  vnpay_txn_ref?: string | null
  paid_at?: string | null
  created_at: string
  updated_at: string
  items: OrderItem[]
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
  product_id: number
  product_name: string
  product_image?: string | null
  size?: string | null
  color?: string | null
  purchased_at: string
  already_reviewed: boolean
  review?: Review | null
}

export interface ReviewCreatePayload {
  product_id: number
  order_id: number
  rating: number
  comment?: string
}
