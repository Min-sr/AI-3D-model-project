import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ProductGrid, fetchProductsByCategory } from '@/features/products'
import type { Product } from '../types/product.types'
import { slugToTitle } from '@/utils/format'

export function ProductListPage() {
  const { slug = 'all' } = useParams<{ slug: string }>()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    void fetchProductsByCategory(slug).then((data) => {
      setProducts(data)
      setLoading(false)
    })
  }, [slug])

  return (
    <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12">
      <h1 className="section-title mb-8 capitalize">{slugToTitle(slug)}</h1>
      {loading ? (
        <p className="text-sm text-gray-400 py-12 text-center">Đang tải sản phẩm...</p>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  )
}
