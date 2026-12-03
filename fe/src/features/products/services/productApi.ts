// src/features/products/services/productApi.ts
import apiClient from '@/services/apiClient'
import { checkProductStatus } from '@/utils/format'
import type { Product } from '../types/product.types'

export function mapApiProduct(p: any): Product {
  const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(p)
  const imageUrls: string[] = Array.isArray(p.images)
    ? p.images
        .slice()
        .sort((a: any, b: any) => {
          const pa = a.is_primary ? 1 : 0
          const pb = b.is_primary ? 1 : 0
          if (pa !== pb) return pb - pa
          return (a.sort_order ?? 0) - (b.sort_order ?? 0)
        })
        .map((img: any) => img.image_url)
        .filter(Boolean)
    : []

  const variants = Array.isArray(p.variants) ? p.variants : []

  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: finalPrice,
    originalPrice: isSaleActive ? Number(p.price) : undefined,
    image: imageUrls[0] || '',
    images: imageUrls,
    category: p.category_name || '',
    description: p.description || '',
    material: p.material ?? null,
    glb_url: p.glb_url ?? null,
    glb_config: p.glb_config ?? null,
    avatar_pose: p.avatar_pose ?? null,
    category_gender: p.category_gender ?? null,
    sizes: Array.from(new Set(variants.map((v: any) => v.size).filter(Boolean))) as string[],
    colors: Array.from(new Set(variants.map((v: any) => v.color).filter(Boolean))) as string[],
    variants,
    isNew: isNewActive,
    is_new: p.is_new,
    is_sale: p.is_sale,
    discount_percent: p.discount_percent,
    new_from: p.new_from ?? null,
    new_to: p.new_to ?? null,
    sale_from: p.sale_from ?? null,
    sale_to: p.sale_to ?? null,
  }
}

export async function fetchFeaturedProducts(): Promise<Product[]> {
  try {
    const { data } = await apiClient.get<any[]>('/products/', { params: { limit: 12 } })
    return (data || []).map(mapApiProduct)
  } catch (error) {
    console.error('Lỗi lấy sản phẩm nổi bật:', error)
    return []
  }
}

export function collectCategoryDescendantIds(
  categories: { id: number; parent_id?: number | null }[],
  rootId: number
): number[] {
  const visited = new Set<number>([rootId])
  const queue = [rootId]
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const cat of categories) {
      if (cat.parent_id === current && !visited.has(cat.id)) {
        visited.add(cat.id)
        queue.push(cat.id)
      }
    }
  }
  return Array.from(visited)
}

export async function fetchProductsByCategory(slug: string): Promise<Product[]> {
  try {
    const [{ data: products }, { data: categories }] = await Promise.all([
      apiClient.get<any[]>('/products/', { params: { limit: 200 } }),
      apiClient.get<any[]>('/categories/'),
    ])

    const mapped = (products || []).map(mapApiProduct)
    if (!slug || slug === 'all') return mapped
    if (slug === 'new-arrivals') return mapped.filter((p) => p.isNew)
    if (slug === 'sale') return mapped.filter((p) => Boolean(p.originalPrice))

    const targetCat = (categories || []).find((c: any) => c.slug === slug)
    if (!targetCat) return mapped

    const validIds = new Set(collectCategoryDescendantIds(categories || [], targetCat.id))

    return (products || [])
      .filter((p: any) => validIds.has(p.category_id))
      .map(mapApiProduct)
  } catch (error) {
    console.error('Lỗi lấy sản phẩm theo danh mục:', error)
    return []
  }
}

export async function fetchProductById(id: number): Promise<Product | undefined> {
  try {
    const { data } = await apiClient.get<any>(`/products/${id}`)
    if (!data) return undefined
    return mapApiProduct(data)
  } catch (error) {
    console.error('Lỗi lấy chi tiết sản phẩm:', error)
    return undefined
  }
}

export interface PublicCollectionDetail {
  id: number
  eyebrow: string
  title: string
  slug: string
  description?: string | null
  status: string
  sort_order: number
  products: Product[]
}

export async function fetchCollectionBySlug(
  slug: string
): Promise<PublicCollectionDetail | null> {
  try {
    const { data } = await apiClient.get<any>(`/collections/${slug}`)
    return {
      ...data,
      products: Array.isArray(data?.products) ? data.products.map(mapApiProduct) : [],
    }
  } catch (error) {
    console.error('Lỗi lấy bộ sưu tập:', error)
    return null
  }
}
