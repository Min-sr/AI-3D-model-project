import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { reviewApi } from '@/features/orders/services/orderApi'
import type { ProductReviewsSummary } from '@/features/orders/types/order.types'
import { useAuthStore } from '@/stores/authStore'

interface ProductReviewsSectionProps {
  productId: number
}

export function ProductReviewsSection({ productId }: ProductReviewsSectionProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const [summary, setSummary] = useState<ProductReviewsSummary>({
    average_rating: 0,
    total_reviews: 0,
    reviews: [],
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    reviewApi
      .getProductReviews(productId)
      .then((data) => {
        if (!cancelled) setSummary(data)
      })
      .catch((err) => {
        console.error('Lỗi tải đánh giá sản phẩm:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [productId])

  return (
    <section className="mt-16 pt-12 border-t border-gray-200">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-lg font-medium text-gray-900">Đánh Giá Sản Phẩm</h2>
          <div className="flex items-center gap-2 mt-2">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  size={16}
                  className={
                    s <= Math.round(summary.average_rating)
                      ? 'text-yellow-500 fill-yellow-400'
                      : 'text-gray-300'
                  }
                />
              ))}
            </div>
            <span className="text-sm font-semibold text-gray-900">
              {summary.average_rating.toFixed(1)} / 5
            </span>
            <span className="text-xs text-gray-400">({summary.total_reviews} đánh giá)</span>
          </div>
        </div>

        {isAuthenticated && (
          <Link
            to="/account/reviews"
            className="text-xs font-semibold text-[#7f0019] border border-[#7f0019] px-4 py-2 rounded hover:bg-[#7f0019] hover:text-white transition-colors"
          >
            Đánh giá sản phẩm đã mua
          </Link>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-gray-400">Đang tải đánh giá...</p>
      ) : summary.reviews.length === 0 ? (
        <p className="text-sm text-gray-400">
          Chưa có đánh giá nào cho sản phẩm này. Hãy mua hàng và là người đầu tiên đánh giá!
        </p>
      ) : (
        <div className="divide-y divide-gray-100">
          {summary.reviews.map((rev) => (
            <div key={rev.id} className="py-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-900">{rev.user_fullname}</span>
                <span className="text-xs text-gray-400">
                  {new Date(rev.created_at).toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div className="flex items-center gap-0.5 mt-1 mb-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={13}
                    className={s <= rev.rating ? 'text-yellow-500 fill-yellow-400' : 'text-gray-300'}
                  />
                ))}
              </div>
              {rev.comment && <p className="text-sm text-gray-600 leading-relaxed">{rev.comment}</p>}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
