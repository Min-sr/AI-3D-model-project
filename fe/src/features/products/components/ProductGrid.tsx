import type { Product } from '../types/product.types'
import { ProductCard } from './ProductCard'

interface ProductGridProps {
  products: Product[]
  onWishlist?: (id: number) => void
}

export function ProductGrid({ products, onWishlist }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <p className="text-sm text-gray-400 text-center py-16">
        Chưa có sản phẩm trong danh mục này.
      </p>
    )
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-5 md:gap-7">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onWishlist={onWishlist} />
      ))}
    </div>
  )
}
