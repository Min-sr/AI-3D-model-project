import apiClient from '@/services/apiClient'
import type { Product } from '../types/product.types'
import {
  getFeaturedProducts,
  getProductById,
  getProductsByCategory,
} from '../data/mockProducts'

/**
 * Hiện dùng mock local. Khi backend sẵn sàng, bỏ fallback và gọi REST thật.
 */
export async function fetchFeaturedProducts(): Promise<Product[]> {
  try {
    const { data } = await apiClient.get<Product[]>('/products/featured')
    return data
  } catch {
    return getFeaturedProducts()
  }
}

export async function fetchProductsByCategory(slug: string): Promise<Product[]> {
  try {
    const { data } = await apiClient.get<Product[]>('/products', {
      params: { category: slug },
    })
    return data
  } catch {
    return getProductsByCategory(slug)
  }
}

export async function fetchProductById(id: number): Promise<Product | undefined> {
  try {
    const { data } = await apiClient.get<Product>(`/products/${id}`)
    return data
  } catch {
    return getProductById(id)
  }
}
