import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { fetchProductById } from '@/features/products' // Gọi API từ file productApi
import type { Product } from '../types/product.types'
import { formatVnd } from '@/utils/format'
import { useCartStore } from '@/stores/cartStore'

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<Product | null>(null)
  const [selectedSize, setSelectedSize] = useState<string | undefined>()
  const [added, setAdded] = useState(false)
  const addItem = useCartStore((s) => s.addItem)

  useEffect(() => {
    const productId = Number(id)
    if (!Number.isFinite(productId)) {
      setProduct(null)
      return
    }
    // Gọi hàm fetchProductById (lấy từ productApi.ts)
    void fetchProductById(productId).then((data) => {
      console.log("Dữ liệu lấy được từ API:", data);
      setProduct(data ?? null)
      setSelectedSize(data?.sizes?.[0])
      setAdded(false)
    })
  }, [id])

  if (!product) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-20 text-center">
        <h1 className="section-title mb-3">Không tìm thấy sản phẩm</h1>
        <Link to="/" className="btn-primary mt-6 inline-flex">
          Về trang chủ
        </Link>
      </div>
    )
  }

  const handleAdd = () => {
    addItem(product, { size: selectedSize, color: product.colors?.[0] })
    setAdded(true)
  }

  return (
    <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12">
      <div className="grid md:grid-cols-2 gap-12">
        <div className="aspect-[3/4] bg-gray-50 overflow-hidden">
          <img
            src={product.image}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col justify-center max-w-md">
          <p className="text-[10px] tracking-widest text-gray-400 uppercase">
            {product.category}
          </p>
          <h1 className="text-xl font-light text-gray-900 mt-2 leading-snug">{product.name}</h1>
          <p className="text-xl font-medium text-gray-900 mt-4">{formatVnd(product.price)}</p>
          {product.originalPrice && (
            <p className="text-sm text-gray-400 line-through mt-1">
              {formatVnd(product.originalPrice)}
            </p>
          )}
          <p className="text-xs text-gray-500 mt-6 leading-relaxed">
            {product.description ?? 'Sản phẩm thời trang tối giản từ MUJI Style.'}
          </p>

          {product.sizes && product.sizes.length > 0 && (
            <div className="mt-8">
              <p className="text-[10px] tracking-widest uppercase text-gray-500 mb-3">Size</p>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-10 px-3 py-2 text-xs border transition-colors ${
                      selectedSize === size
                        ? 'border-gray-900 bg-gray-900 text-white'
                        : 'border-gray-200 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button type="button" className="btn-primary mt-8 w-full" onClick={handleAdd}>
            <ShoppingBag size={15} strokeWidth={1.5} />
            {added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ hàng'}
          </button>

          {added && (
            <Link
              to="/cart"
              className="mt-3 text-center text-xs text-[#7f0019] hover:underline tracking-wide"
            >
              Xem giỏ hàng →
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}