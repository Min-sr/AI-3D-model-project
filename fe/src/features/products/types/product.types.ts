export interface Product {
  id: number
  name: string
  category: string
  price: number
  originalPrice?: number
  image: string
  images?: string[]
  colors?: string[]
  sizes?: string[]
  description?: string
  material?: string | null
  isNew?: boolean
  isBestseller?: boolean
  aiTag?: string | null
  categorySlug?: string
  variants?: any[]
  is_new?: boolean
  is_sale?: boolean
  discount_percent?: number
  new_from?: string | null
  new_to?: string | null
  sale_from?: string | null
  sale_to?: string | null
}
