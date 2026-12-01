// src/features/products/services/productApi.ts
import apiClient from '@/services/apiClient'
import type { Product } from '../types/product.types'

export async function fetchFeaturedProducts(): Promise<Product[]> {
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
      variants: p.variants || [], // <-- Thêm dòng này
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
      variants: p.variants || [], // <-- Thêm dòng này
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
    // GỌI ĐÚNG API CHI TIẾT: /products/{id} thay vì lấy toàn bộ danh sách
    const { data } = await apiClient.get<any>(`/products/${id}`)
    if (!data) return undefined

    return {
      id: data.id,
      name: data.name,
      price: Number(data.price),
      image: data.images?.[0]?.image_url || '',
      category: data.category_name || '',
      description: data.description || '',
      sizes: Array.from(new Set(data.variants?.map((v: any) => v.size))) as string[],
      colors: Array.from(new Set(data.variants?.map((v: any) => v.color))) as string[],
      variants: data.variants || [], // <-- THÊM DÒNG QUAN TRỌNG NHẤT
      is_new: data.is_new,
      is_sale: data.is_sale,
      discount_percent: data.discount_percent,
    } as Product
  } catch (error) {
    console.error("Lỗi lấy chi tiết sản phẩm:", error)
    return undefined
  }
}