import apiClient from '@/services/apiClient'
import type {
  Order,
  OrderCheckoutResponse,
  OrderCreatePayload,
  OrderReturn,
  OrderReturnCreatePayload,
  OrderReturnSchedulePayload,
  ProductReviewsSummary,
  Review,
  ReviewCreatePayload,
  ReviewableProductItem,
} from '../types/order.types'

export const orderApi = {
  createOrder: async (payload: OrderCreatePayload): Promise<OrderCheckoutResponse> => {
    const res = await apiClient.post<OrderCheckoutResponse>('/orders/', payload, {
      skipGlobalError: true,
    })
    return res.data
  },

  vnpayCallback: async (payload: {
    order_id: number
    txn_ref: string
    success: boolean
    vnp_params?: Record<string, string>
  }): Promise<Order> => {
    const res = await apiClient.post<Order>('/orders/vnpay-callback', payload, {
      skipGlobalError: true,
    })
    return res.data
  },

  getMyOrders: async (status?: string): Promise<Order[]> => {
    const res = await apiClient.get<Order[]>('/orders/', {
      params: status && status !== 'ALL' ? { status } : undefined,
    })
    return res.data
  },

  getOrderDetail: async (orderId: number): Promise<Order> => {
    const res = await apiClient.get<Order>(`/orders/${orderId}`)
    return res.data
  },

  cancelOrder: async (orderId: number): Promise<Order> => {
    const res = await apiClient.post<Order>(`/orders/${orderId}/cancel`, undefined, {
      skipGlobalError: true,
    })
    return res.data
  },

  requestReturn: async (
    orderId: number,
    payload: OrderReturnCreatePayload
  ): Promise<OrderReturn> => {
    const res = await apiClient.post<OrderReturn>(`/orders/${orderId}/returns`, payload)
    return res.data
  },

  getReturn: async (orderId: number): Promise<OrderReturn> => {
    const res = await apiClient.get<OrderReturn>(`/orders/${orderId}/returns`)
    return res.data
  },

  scheduleReturnPickup: async (
    returnId: number,
    payload: OrderReturnSchedulePayload
  ): Promise<OrderReturn> => {
    const res = await apiClient.patch<OrderReturn>(`/returns/${returnId}/schedule`, payload)
    return res.data
  },

  cancelReturn: async (returnId: number): Promise<OrderReturn> => {
    const res = await apiClient.post<OrderReturn>(`/returns/${returnId}/cancel`)
    return res.data
  },
}

export const reviewApi = {
  getProductReviews: async (productId: number): Promise<ProductReviewsSummary> => {
    const res = await apiClient.get<ProductReviewsSummary>(`/reviews/product/${productId}`)
    return res.data
  },

  getMyReviewableItems: async (): Promise<ReviewableProductItem[]> => {
    const res = await apiClient.get<ReviewableProductItem[]>('/reviews/me')
    return res.data
  },

  createReview: async (payload: ReviewCreatePayload): Promise<Review> => {
    const res = await apiClient.post<Review>('/reviews/', payload, {
      skipGlobalError: true,
    })
    return res.data
  },
}
