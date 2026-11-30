import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { fetchProductById } from '@/features/products'
import type { Product } from '../types/product.types'
import { formatVnd } from '@/utils/format'
import { useCartStore } from '@/stores/cartStore'
import { Heart } from 'lucide-react';
import { useWishlistStore } from '@/stores/wishlistStore';

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [product, setProduct] = useState<Product | null>(null)
  const [selectedSize, setSelectedSize] = useState<string | undefined>()
  const [added, setAdded] = useState(false)
  const addItem = useCartStore((s) => s.addItem)
  const { wishlistIds, toggleWishlist } = useWishlistStore();
  const isLiked = product ? wishlistIds.includes(product.id) : false;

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

            <div className="mt-8 flex gap-3">
              <button type="button" className="btn-primary flex-1" onClick={handleAdd}>
                <ShoppingBag size={15} strokeWidth={1.5} />
                {added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ hàng'}
              </button>
              
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className={`w-12 h-12 flex items-center justify-center border transition-colors shrink-0 ${
                  isLiked 
                    ? 'border-[#7f0019] bg-[#7f0019]/5 text-[#7f0019]' 
                    : 'border-gray-200 text-gray-400 hover:border-gray-900 hover:text-gray-900'
                }`}
              >
                <svg 
                  xmlns="http://www.w3.org/2000/svg" 
                  width="20" height="20" 
                  viewBox="0 0 24 24" 
                  fill={isLiked ? "#7f0019" : "none"} 
                  stroke={isLiked ? "#7f0019" : "currentColor"} 
                  strokeWidth="1.5" 
                  strokeLinecap="round" 
                  strokeLinejoin="round"
                >
                  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                </svg>
              </button>
            </div>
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