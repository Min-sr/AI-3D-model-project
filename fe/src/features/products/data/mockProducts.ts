import type { Product } from '../types/product.types'

export const PRODUCTS: Product[] = [
  {
    id: 1,
    name: 'Áo Flannel Kẻ Caro Giữ Ấm',
    category: 'Unisex',
    categorySlug: 'new-arrivals',
    price: 690000,
    originalPrice: 890000,
    image: 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=600&q=80',
    colors: ['#2d2d2d', '#8B7355', '#4a6741'],
    sizes: ['S', 'M', 'L', 'XL'],
    description:
      'Áo flannel kẻ caro giữ ấm, chất liệu mềm mại phù hợp thu đông. Thiết kế unisex dễ phối.',
    isBestseller: true,
    aiTag: 'AI gợi ý',
  },
  {
    id: 2,
    name: 'Áo Len Cổ Tròn Cotton Chải Kỹ',
    category: 'Nữ',
    categorySlug: 'nu',
    price: 590000,
    image: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=600&q=80',
    colors: ['#f5f0e8', '#c4a882', '#7a6b5a'],
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    description:
      'Chất liệu cotton chải kỹ cao cấp, mềm mịn và thoáng khí. Thiết kế cổ tròn tối giản, phù hợp mọi dịp.',
    isNew: true,
  },
  {
    id: 3,
    name: 'Quần Kaki Ống Suông Lanh',
    category: 'Nữ',
    categorySlug: 'nu',
    price: 750000,
    image: 'https://images.unsplash.com/photo-1594938298603-c8148c4b95b9?w=600&q=80',
    colors: ['#e8dcc8', '#b5a99a', '#5c5348'],
    sizes: ['S', 'M', 'L'],
    description: 'Quần kaki ống suông lanh thoáng mát, dáng đứng tối giản.',
    isNew: true,
  },
  {
    id: 4,
    name: 'Áo Phao Lông Vũ Siêu Nhẹ',
    category: 'Nam',
    categorySlug: 'nam',
    price: 1290000,
    originalPrice: 1590000,
    image: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=600&q=80',
    colors: ['#1a1a1a', '#8B7355'],
    sizes: ['M', 'L', 'XL'],
    description: 'Áo phao lông vũ siêu nhẹ, giữ ấm tốt mà không tạo cảm giác cồng kềnh.',
    aiTag: 'Phù hợp thu đông',
  },
  {
    id: 5,
    name: 'Áo Thun Cotton 100% Cổ Tròn',
    category: 'Unisex',
    categorySlug: 'new-arrivals',
    price: 299000,
    image: 'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=600&q=80',
    colors: ['#ffffff', '#e8dcc8', '#2d2d2d', '#4a6741'],
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Áo thun cotton 100% cổ tròn, basic cho mọi tủ đồ.',
    isBestseller: true,
  },
  {
    id: 6,
    name: 'Áo Khoác Oversize Tweed',
    category: 'Nữ',
    categorySlug: 'nu',
    price: 1650000,
    originalPrice: 2100000,
    image: 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=600&q=80',
    colors: ['#3d3533', '#6b5f4e'],
    sizes: ['S', 'M', 'L'],
    description: 'Áo khoác oversize tweed, form rộng thanh lịch cho mùa lạnh.',
    isBestseller: true,
  },
  {
    id: 7,
    name: 'Quần Jogger Nỉ Bông Giữ Ấm',
    category: 'Nam',
    categorySlug: 'nam',
    price: 550000,
    originalPrice: 690000,
    image: 'https://images.unsplash.com/photo-1552902865-b72c031ac5ea?w=600&q=80',
    colors: ['#1a1a1a', '#4a4a4a'],
    sizes: ['M', 'L', 'XL'],
    description: 'Quần jogger nỉ bông giữ ấm, phù hợp mặc nhà hoặc dạo phố.',
  },
  {
    id: 8,
    name: 'Áo Blazer Linen Unstructured',
    category: 'Unisex',
    categorySlug: 'phu-kien',
    price: 1200000,
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&q=80',
    colors: ['#e8dcc8', '#2d2d2d'],
    sizes: ['S', 'M', 'L', 'XL'],
    description: 'Blazer linen unstructured, form mềm không đệm vai.',
    isNew: true,
    aiTag: 'Trending',
  },
]

export function getProductById(id: number): Product | undefined {
  return PRODUCTS.find((p) => p.id === id)
}

export function getProductsByCategory(slug: string): Product[] {
  if (!slug || slug === 'all') return PRODUCTS
  if (slug === 'sale') {
    return PRODUCTS.filter((p) => Boolean(p.originalPrice))
  }
  if (slug === 'new-arrivals') {
    return PRODUCTS.filter((p) => p.isNew)
  }
  if (slug === 'ai-stylist' || slug === '3d-tryon') {
    return PRODUCTS.filter((p) => Boolean(p.aiTag))
  }
  return PRODUCTS.filter((p) => p.categorySlug === slug)
}

export function getFeaturedProducts(): Product[] {
  return PRODUCTS
}
