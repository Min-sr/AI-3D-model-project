// src/features/products/components/ProductCard.tsx
import { Link } from 'react-router-dom'
import type { Product } from '../types/product.types'
import { discountPercent, formatVnd } from '@/utils/format'
import { useWishlistStore } from '@/stores/wishlistStore';

interface ProductCardProps {
  product: Product
  onWishlist?: (id: number) => void
}

export function ProductCard({ product }: ProductCardProps) {
  const discount = discountPercent(product.price, product.originalPrice)
  const { wishlistIds, toggleWishlist } = useWishlistStore();
  const isLiked = wishlistIds.includes(product.id);

  return (
    <article className="product-card group relative">
      {/* NÚT TRÁI TIM: Đặt ngoài thẻ Link, dùng absolute để đè lên ảnh */}
      <button
        type="button"
        className={`absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full z-20
          bg-white/90 shadow-sm backdrop-blur-sm transition-all duration-200
          ${isLiked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 hover:bg-white'}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleWishlist(product.id);
        }}
        aria-label="Thêm vào yêu thích"
      >
        <svg 
          xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" 
          fill={isLiked ? "#7f0019" : "none"} 
          stroke={isLiked ? "#7f0019" : "#9ca3af"} 
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        >
          <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
        </svg>
      </button>

      {/* PHẦN ẢNH VÀ THÔNG TIN: Được bọc trong Link để click vào chuyển trang */}
      <Link to={`/product/${product.id}`}>
        <div className="product-card-img relative bg-gray-100">
          {product.image ? (
             <img src={product.image} alt={product.name} loading="lazy" className="w-full h-full object-cover" />
          ) : (
             <div className="w-full h-full flex items-center justify-center text-gray-400">Chưa có ảnh</div>
          )}

          <div className="absolute top-3 left-3 flex flex-col gap-1.5">
            {product.isNew && (
              <span className="text-[9px] tracking-widest px-2 py-0.5 bg-gray-800 text-white uppercase">New</span>
            )}
            {discount !== null && (
              <span className="text-[9px] tracking-widest px-2 py-0.5 bg-[#7f0019] text-white uppercase">-{discount}%</span>
            )}
          </div>
        </div>

        <div className="mt-3">
          <p className="text-[10px] tracking-widest text-gray-400 uppercase">{product.category}</p>
          <h3 className="text-xs text-gray-800 leading-snug mt-0.5 line-clamp-2">{product.name}</h3>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-sm font-medium text-gray-900">{formatVnd(product.price)}</span>
            {product.originalPrice && (
              <span className="text-xs text-gray-400 line-through">{formatVnd(product.originalPrice)}</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}