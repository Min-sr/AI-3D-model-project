// fe/src/features/admin/services/adminApi.ts
import apiClient from '@/services/apiClient'
import type { Order, OrderStatus } from '@/features/orders/types/order.types'

export interface RecentOrderSummary {
  id: number
  order_code: string
  customer_name: string
  status: OrderStatus
  total_amount: number
  created_at: string
}

export interface BestsellerItem {
  product_id: number | null
  product_name: string
  product_image?: string | null
  units_sold: number
  revenue: number
}

export interface RevenueSeriesPoint {
  label: string
  revenue: number
  orders_count: number
}

export interface DashboardStats {
  days: number
  total_revenue: number
  total_orders: number
  total_products: number
  active_products: number
  total_customers: number
  published_pages: number
  has_appearance_config: boolean
  recent_orders: RecentOrderSummary[]
  bestsellers: BestsellerItem[]
  revenue_series: RevenueSeriesPoint[]
}

export interface StatusBreakdownItem {
  status: string
  orders_count: number
  total_amount: number
}

export interface LowStockVariantItem {
  variant_id: number
  product_id: number
  product_name: string
  color: string
  size: string
  sku: string
  stock: number
}

export interface CategoryReportItem {
  category_id: number
  category_name: string
  products_count: number
  total_stock: number
}

export interface AdminReportsData {
  days: number
  revenue_by_status: StatusBreakdownItem[]
  top_products: BestsellerItem[]
  low_stock_variants: LowStockVariantItem[]
  category_breakdown: CategoryReportItem[]
}

export interface SiteSettingsPayload {
  store_info: {
    store_name?: string
    contact_email?: string
    contact_phone?: string
    store_address?: string
  }
  appearance_banner: {
    eyebrow?: string
    title?: string
    description?: string
    cta_text?: string
    cta_link?: string
    image_url?: string
    enabled?: boolean
  }
  appearance_sections: {
    section_title?: string
    section_content?: string
    display_order?: number
    enabled?: boolean
  }
  appearance_footer: {
    footer_note?: string
    contact_email?: string
    contact_phone?: string
    address?: string
    facebook?: string
    instagram?: string
    tiktok?: string
  }
  size_chart_default?: {
    unit?: string
    rows?: SizeChartRow[]
  }
}

export interface SizeChartRow {
  size: string
  height_min?: number | null
  height_max?: number | null
  weight_min?: number | null
  weight_max?: number | null
  chest_min?: number | null
  chest_max?: number | null
  note?: string | null
}

export interface StyleTagItem {
  id: number
  name: string
  slug: string
  tag_group: 'Cặp đối lập' | 'Phong cách' | 'Bối cảnh' | string
  pair_key?: string | null
  opposite_tag_id?: number | null
}

export interface StyleTagCreatePayload {
  name: string
  tag_group: 'Phong cách' | 'Bối cảnh'
}

export interface VariantTagSummary {
  variant_id: number
  sku: string
  color: string
  size: string
  tag_ids: number[]
}

export interface VariantTagAssignment {
  variant_id: number
  tag_ids: number[]
}

export interface ProductAiInfoResponse {
  product_id: number
  ai_context: string
  size_chart: SizeChartRow[]
  variants: VariantTagSummary[]
  embedding_count: number
  updated_at?: string | null
}

export interface ProductAiInfoUpdatePayload {
  ai_context: string
  size_chart: SizeChartRow[]
  variant_tags: VariantTagAssignment[]
}

export interface ProductSizeChartResponse {
  product_id: number
  source: 'product' | 'default'
  unit: string
  rows: SizeChartRow[]
}

export interface CmsPageItem {
  id: number
  title: string
  slug: string
  content: string
  status: 'PUBLISHED' | 'DRAFT'
  updated_at: string
}

export interface CmsPagePayload {
  title: string
  slug: string
  content: string
  status: 'PUBLISHED' | 'DRAFT'
}

export interface CategoryItem {
  id: number
  name: string
  slug: string
  parent_id: number | null
  description?: string | null
  status: 'ACTIVE' | 'INACTIVE' | string
}

export interface CategoryPayload {
  name: string
  slug: string
  parent_id: number | null
  description?: string | null
  status: 'ACTIVE' | 'INACTIVE'
}

export interface NewsletterSubscribeResult {
  email: string
  message: string
  already_subscribed: boolean
  created_at: string
}

let publicSettingsPromise: Promise<SiteSettingsPayload> | null = null

export const adminApi = {
  // Orders
  getOrders: async (params?: { status?: string; keyword?: string }): Promise<Order[]> => {
    const res = await apiClient.get<Order[]>('/orders/admin/all', { params })
    return res.data
  },

  updateOrderStatus: async (orderId: number, status: OrderStatus): Promise<Order> => {
    const res = await apiClient.patch<Order>(`/orders/admin/${orderId}/status`, { status })
    return res.data
  },

  // Analytics
  getDashboard: async (days = 30): Promise<DashboardStats> => {
    const res = await apiClient.get<DashboardStats>('/admin/dashboard', { params: { days } })
    return res.data
  },

  getReports: async (days = 30): Promise<AdminReportsData> => {
    const res = await apiClient.get<AdminReportsData>('/admin/reports', { params: { days } })
    return res.data
  },

  // Settings & Appearance
  getPublicSettings: async (forceRefresh = false): Promise<SiteSettingsPayload> => {
    if (forceRefresh || !publicSettingsPromise) {
      publicSettingsPromise = apiClient
        .get<SiteSettingsPayload>('/settings/public')
        .then((res) => res.data)
        .catch((err) => {
          publicSettingsPromise = null
          throw err
        })
    }
    return publicSettingsPromise
  },

  invalidatePublicSettingsCache: () => {
    publicSettingsPromise = null
  },

  getAdminSettings: async (): Promise<SiteSettingsPayload> => {
    const res = await apiClient.get<SiteSettingsPayload>('/settings/admin')
    return res.data
  },

  updateAdminSettings: async (payload: Partial<SiteSettingsPayload>): Promise<SiteSettingsPayload> => {
    const res = await apiClient.put<SiteSettingsPayload>('/settings/admin', {
      store_info: payload.store_info || {},
      appearance_banner: payload.appearance_banner || {},
      appearance_sections: payload.appearance_sections || {},
      appearance_footer: payload.appearance_footer || {},
      size_chart_default: payload.size_chart_default || {},
    })
    publicSettingsPromise = Promise.resolve(res.data)
    return res.data
  },

  subscribeNewsletter: async (email: string): Promise<NewsletterSubscribeResult> => {
    const res = await apiClient.post<NewsletterSubscribeResult>('/newsletter/subscribe', { email })
    return res.data
  },

  uploadImage: async (file: File): Promise<string> => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await apiClient.post<{ image_url: string }>('/products/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.image_url
  },

  // CMS Pages
  getPages: async (includeDraft = true): Promise<CmsPageItem[]> => {
    const res = await apiClient.get<CmsPageItem[]>('/pages/', {
      params: { include_draft: includeDraft },
    })
    return res.data
  },

  getPageBySlug: async (slug: string): Promise<CmsPageItem> => {
    const res = await apiClient.get<CmsPageItem>(`/pages/${slug}`)
    return res.data
  },

  createPage: async (payload: CmsPagePayload): Promise<CmsPageItem> => {
    const res = await apiClient.post<CmsPageItem>('/pages/', payload)
    return res.data
  },

  updatePage: async (pageId: number, payload: CmsPagePayload): Promise<CmsPageItem> => {
    const res = await apiClient.put<CmsPageItem>(`/pages/${pageId}`, payload)
    return res.data
  },

  deletePage: async (pageId: number): Promise<void> => {
    await apiClient.delete(`/pages/${pageId}`)
  },

  // Categories
  getCategories: async (includeInactive = true): Promise<CategoryItem[]> => {
    const res = await apiClient.get<CategoryItem[]>('/categories/', {
      params: { include_inactive: includeInactive },
    })
    return res.data
  },

  createCategory: async (payload: CategoryPayload): Promise<CategoryItem> => {
    const res = await apiClient.post<CategoryItem>('/categories/', payload)
    return res.data
  },

  updateCategory: async (categoryId: number, payload: Partial<CategoryPayload>): Promise<CategoryItem> => {
    const res = await apiClient.put<CategoryItem>(`/categories/${categoryId}`, payload)
    return res.data
  },

  deleteCategory: async (categoryId: number): Promise<void> => {
    await apiClient.delete(`/categories/${categoryId}`)
  },

  // AI Metadata, Size Chart & Style Tags
  getStyleTags: async (): Promise<StyleTagItem[]> => {
    const res = await apiClient.get<StyleTagItem[]>('/style-tags/')
    return res.data
  },

  createStyleTag: async (payload: StyleTagCreatePayload): Promise<StyleTagItem> => {
    const res = await apiClient.post<StyleTagItem>('/admin/style-tags', payload)
    return res.data
  },

  deleteStyleTag: async (tagId: number): Promise<void> => {
    await apiClient.delete(`/admin/style-tags/${tagId}`)
  },

  getProductAiInfo: async (productId: number): Promise<ProductAiInfoResponse> => {
    const res = await apiClient.get<ProductAiInfoResponse>(`/admin/products/${productId}/ai-info`)
    return res.data
  },

  updateProductAiInfo: async (
    productId: number,
    payload: ProductAiInfoUpdatePayload
  ): Promise<ProductAiInfoResponse> => {
    const res = await apiClient.patch<ProductAiInfoResponse>(
      `/admin/products/${productId}/ai-info`,
      payload
    )
    return res.data
  },

  getProductSizeChart: async (productId: number): Promise<ProductSizeChartResponse> => {
    const res = await apiClient.get<ProductSizeChartResponse>(`/products/${productId}/size-chart`)
    return res.data
  },
}
