export interface Product {
  id: number
  name: string
  category: string
  price: number
  originalPrice?: number
  image: string
  colors?: string[]
  sizes?: string[]
  description?: string
  isNew?: boolean
  isBestseller?: boolean
  aiTag?: string | null
  categorySlug?: string
  variants?: any[]
}
