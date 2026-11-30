import apiClient from '@/services/apiClient'
import type { Product } from '../types/product.types'

export async function fetchFeaturedProducts(): Promise<Product[]> {
  try {
    const { data } = await apiClient.get<any[]>('/products/')
    // Map dữ liệu trả về cho đúng chuẩn
    return data.map((p: any) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      image: p.images?.[0]?.image_url || '',
      category: p.category_name || '',
      description: p.description || '',
      sizes: Array.from(new Set(p.variants?.map((v: any) => v.size))) as string[],
      colors: Array.from(new Set(p.variants?.map((v: any) => v.color))) as string[],
      is_new: p.is_new,
      is_sale: p.is_sale,
      discount_percent: p.discount_percent,
    })) as Product[]
  } catch (error) {
    console.error("Lỗi lấy sản phẩm nổi bật:", error)
    return []
  }
}

export async function fetchProductsByCategory(_slug: string): Promise<Product[]> {
  try {
    const { data } = await apiClient.get<any[]>('/products/')
    return data.map((p: any) => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      image: p.images?.[0]?.image_url || '',
      category: p.category_name || '',
      description: p.description || '',
      sizes: Array.from(new Set(p.variants?.map((v: any) => v.size))) as string[],
      colors: Array.from(new Set(p.variants?.map((v: any) => v.color))) as string[],
      is_new: p.is_new,
      is_sale: p.is_sale,
      discount_percent: p.discount_percent,
    })) as Product[]
  } catch (error) {
    console.error("Lỗi lấy sản phẩm theo danh mục:", error)
    return []
  }
}

export async function fetchProductById(id: number): Promise<Product | undefined> {
  try {
    const { data } = await apiClient.get<any[]>('/products/')
    const rawData = data.find((p: any) => p.id === id)
    if (!rawData) return undefined

    return {
      id: rawData.id,
      name: rawData.name,
      price: Number(rawData.price),
      image: rawData.images?.[0]?.image_url || '',
      category: rawData.category_name || '',
      description: rawData.description || '',
      sizes: Array.from(new Set(rawData.variants?.map((v: any) => v.size))) as string[],
      colors: Array.from(new Set(rawData.variants?.map((v: any) => v.color))) as string[],
      is_new: rawData.is_new,
      is_sale: rawData.is_sale,
      discount_percent: rawData.discount_percent,
    } as Product
  } catch (error) {
    console.error("Lỗi lấy chi tiết sản phẩm:", error)
    return undefined
  }
}