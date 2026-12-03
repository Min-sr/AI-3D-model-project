import apiClient from '@/services/apiClient'
import type {
  AdvisorProductType,
  AiStatusResponse,
  ChatResponse,
  FitPref,
  ProductSizeChartResponse,
  SizeAdviceResult,
} from '../types/ai.types'

export const aiApi = {
  getStatus: async (): Promise<AiStatusResponse> => {
    const res = await apiClient.get<AiStatusResponse>('/ai/status', {
      skipGlobalError: true,
    })
    return res.data
  },

  sendChatMessage: async (
    message: string,
    productId?: number,
    limit = 4,
    history?: { role: 'user' | 'assistant'; content: string }[]
  ): Promise<ChatResponse> => {
    const res = await apiClient.post<ChatResponse>(
      '/ai/chat',
      {
        message,
        product_id: productId ?? null,
        limit,
        history: history ?? [],
      },
      { timeout: 60000, skipGlobalError: true }
    )
    return res.data
  },

  getProductSizeChart: async (
    productId: number
  ): Promise<ProductSizeChartResponse> => {
    const res = await apiClient.get<ProductSizeChartResponse>(
      `/products/${productId}/size-chart`
    )
    return res.data
  },

  getSizeAdvice: async (payload: {
    product_id?: number
    height_cm?: number
    weight_kg?: number
    chest_cm?: number
    waist_cm?: number
    hip_cm?: number
    selected_size?: string
    fit_pref?: FitPref
    product_type?: AdvisorProductType
    gender?: 'male' | 'female' | 'unisex'
  }): Promise<SizeAdviceResult | null> => {
    const res = await apiClient.post<SizeAdviceResult | null>(
      '/ai/size-advice',
      payload
    )
    return res.data
  },
}
