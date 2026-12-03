import { aiApi } from '@/features/ai-assistant/services/aiApi'
import type { SizeAdviceResult } from '@/features/ai-assistant/types/ai.types'
import { fetchFeaturedProducts, fetchProductById } from '@/features/products/services/productApi'
import type { Product } from '@/features/products/types/product.types'
import type { BodyMeasurements } from '../types/tryOn.types'

export const DEFAULT_DEMO_MODELS: Array<{
  id: number
  name: string
  category: string
  glb_url: string
  sizes: string[]
}> = [
  {
    id: -1,
    name: 'Áo Mẫu Cotton Cơ Bản (3D Demo)',
    category: 'Áo',
    glb_url: '/models/ao-mau.glb',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
  },
  {
    id: -2,
    name: 'Quần Mẫu Dáng Suông (3D Demo)',
    category: 'Quần',
    glb_url: '/models/quan-mau.glb',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
  },
]

export const tryOnApi = {
  calculateSizeAdvice: async (params: {
    productId?: number
    measurements: BodyMeasurements
    selectedSize?: string
  }): Promise<SizeAdviceResult | null> => {
    const validProductId = params.productId && params.productId > 0 ? params.productId : undefined
    return aiApi.getSizeAdvice({
      product_id: validProductId,
      height_cm: params.measurements.height_cm,
      weight_kg: params.measurements.weight_kg,
      chest_cm: params.measurements.chest_cm,
      waist_cm: params.measurements.waist_cm,
      hip_cm: params.measurements.hip_cm,
      selected_size: params.selectedSize,
      fit_pref: params.measurements.fit_pref ?? 'Vừa vặn',
      gender: params.measurements.gender,
    })
  },

  loadTryOnProducts: async (targetProductId?: number): Promise<{
    products: Product[]
    activeProduct: Product | null
  }> => {
    const [featured, direct] = await Promise.all([
      fetchFeaturedProducts(),
      targetProductId && targetProductId > 0 ? fetchProductById(targetProductId) : Promise.resolve(undefined),
    ])

    const byId = new Map<number, Product>()
    if (direct) byId.set(direct.id, direct)
    for (const item of featured) {
      if (!byId.has(item.id)) byId.set(item.id, item)
    }

    const with3d = Array.from(byId.values()).filter((p) => Boolean(p.glb_url))
    if (with3d.length > 0) {
      return {
        products: with3d,
        activeProduct: direct && direct.glb_url ? direct : with3d[0],
      }
    }

    // Fallback sang 2 mẫu .glb sẵn có trong /public/models nếu DB chưa gắn glb_url cho sản phẩm
    const fallbackProducts: Product[] = DEFAULT_DEMO_MODELS.map((m) => ({
      id: m.id,
      name: m.name,
      category: m.category,
      price: 0,
      image: '',
      glb_url: m.glb_url,
      sizes: m.sizes,
    }))
    return {
      products: fallbackProducts,
      activeProduct: direct ?? fallbackProducts[0],
    }
  },
}
