import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { ProductCard } from '@/features/products'
import type { Product } from '@/features/products/types/product.types'

interface HomeProductCarouselProps {
  eyebrow: string
  title: string
  products: Product[]
  ctaText?: string
  ctaLink?: string
  alternateBg?: boolean
}

export function HomeProductCarousel({
  eyebrow,
  title,
  products,
  ctaText = 'Xem thêm',
  ctaLink = '/products',
  alternateBg = false,
}: HomeProductCarouselProps) {
  const cappedProducts = products.slice(0, 10)
  const [startIdx, setStartIdx] = useState(0)

  const pageSize = 4
  const maxStart = Math.max(0, cappedProducts.length - pageSize)
  const safeStart = Math.min(startIdx, maxStart)
  const visible = cappedProducts.slice(safeStart, safeStart + pageSize)
  const canScroll = cappedProducts.length > pageSize

  return (
    <section className={`${alternateBg ? 'bg-gray-50' : 'bg-white'} py-14`}>
      <div className="max-w-[1440px] mx-auto px-6 md:px-10">
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h2 className="section-heading">{title}</h2>
          </div>

          <div className="flex items-center gap-3">
            {canScroll && (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Sản phẩm trước"
                  disabled={safeStart <= 0}
                  onClick={() => setStartIdx((prev) => Math.max(0, prev - 2))}
                  className="w-8 h-8 border border-gray-300 flex items-center justify-center text-gray-700 hover:border-gray-900 hover:text-gray-900 disabled:opacity-35 transition-colors bg-white"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Sản phẩm tiếp theo"
                  disabled={safeStart >= maxStart}
                  onClick={() => setStartIdx((prev) => Math.min(maxStart, prev + 2))}
                  className="w-8 h-8 border border-gray-300 flex items-center justify-center text-gray-700 hover:border-gray-900 hover:text-gray-900 disabled:opacity-35 transition-colors bg-white"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            )}

            {ctaLink && (
              <Link
                to={ctaLink}
                className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold
                  tracking-wider uppercase text-gray-900 hover:text-[#7f0019]
                  transition-colors border-b border-gray-300 hover:border-[#7f0019] pb-0.5"
              >
                {ctaText} <ArrowRight size={12} strokeWidth={2} />
              </Link>
            )}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="border border-dashed border-gray-200 rounded py-10 text-center text-xs text-gray-400">
            Chưa có sản phẩm nào phù hợp trong mục này.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-8 md:gap-x-6">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {ctaLink && (
          <div className="flex justify-center mt-8 md:hidden">
            <Link to={ctaLink} className="btn-ghost">
              {ctaText} <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </div>
        )}
      </div>
    </section>
  )
}
