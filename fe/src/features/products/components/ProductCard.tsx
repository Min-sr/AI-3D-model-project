import { Link } from 'react-router-dom'
import { Heart } from 'lucide-react'
import type { Product } from '../types/product.types'
import { discountPercent, formatVnd } from '@/utils/format'

interface ProductCardProps {
  product: Product
  onWishlist?: (id: number) => void
}

export function ProductCard({ product, onWishlist }: ProductCardProps) {
  const discount = discountPercent(product.price, product.originalPrice)

  return (
    <article className="product-card group">
      <Link to={`/product/${product.id}`}>
        <div className="product-card-img">
          <img src={product.image} alt={product.name} loading="lazy" />

          <div className="absolute top-3 left-3 flex flex-col gap-1.5">
            {product.isNew && (
              <span className="text-[9px] tracking-widest px-2 py-0.5 bg-gray-800 text-white uppercase">
                New
              </span>
            )}
            {discount !== null && (
              <span className="text-[9px] tracking-widest px-2 py-0.5 bg-[#7f0019] text-white uppercase">
                -{discount}%
              </span>
            )}
            {product.isBestseller && (
              <span className="text-[9px] tracking-widest px-2 py-0.5 bg-white text-gray-700 uppercase border border-gray-200">
                Best
              </span>
            )}
          </div>

          <button
            type="button"
            className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center
              bg-white/80 backdrop-blur-sm opacity-0 group-hover:opacity-100
              transition-opacity duration-200 hover:bg-[#7f0019] hover:text-white
              text-gray-500"
            onClick={(e) => {
              e.preventDefault()
              onWishlist?.(product.id)
            }}
            aria-label="Thêm vào yêu thích"
          >
            <Heart size={14} strokeWidth={1.5} />
          </button>

          {product.aiTag && (
            <div
              className="absolute bottom-3 left-3 flex items-center gap-1 bg-white/90
                backdrop-blur-sm text-[9px] tracking-widest px-2 py-1 text-gray-600"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#7f0019] animate-pulse" />
              {product.aiTag}
            </div>
          )}
        </div>

        <div className="mt-3">
          <p className="text-[10px] tracking-widest text-gray-400 uppercase">
            {product.category}
          </p>
          <h3 className="text-xs text-gray-800 leading-snug mt-0.5 line-clamp-2">
            {product.name}
          </h3>
          {product.colors && product.colors.length > 0 && (
            <div className="flex gap-1.5 mt-2">
              {product.colors.map((color) => (
                <span
                  key={color}
                  className="w-3 h-3 rounded-full border border-gray-200"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          )}
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-sm font-medium text-gray-900">
              {formatVnd(product.price)}
            </span>
            {product.originalPrice && (
              <span className="text-xs text-gray-400 line-through">
                {formatVnd(product.originalPrice)}
              </span>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}
