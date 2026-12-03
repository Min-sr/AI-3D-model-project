import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'
import { reviewApi } from '@/features/orders/services/orderApi'
import type { ReviewableProductItem } from '@/features/orders/types/order.types'
import { useUIStore } from '@/stores/uiStore'

export function ReviewsPage() {
  const [items, setItems] = useState<ReviewableProductItem[]>([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'pending' | 'done'>('pending')

  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { showModal } = useUIStore()

  const loadItems = async () => {
    const data = await reviewApi.getMyReviewableItems()
    setItems(data)
  }

  useEffect(() => {
    let cancelled = false
    reviewApi
      .getMyReviewableItems()
      .then((data) => {
        if (!cancelled) setItems(data)
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách đánh giá:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const pendingItems = items.filter((i) => !i.already_reviewed)
  const doneItems = items.filter((i) => i.already_reviewed)
  const displayed = tab === 'pending' ? pendingItems : doneItems

  const handleSubmit = async (e: FormEvent, item: ReviewableProductItem) => {
    e.preventDefault()
    if (item.product_id == null) return
    setSubmitting(true)
    try {
      await reviewApi.createReview({
        order_id: item.order_id,
        product_id: item.product_id,
        rating,
        comment: comment.trim() || undefined,
      })
      setActiveKey(null)
      setRating(5)
      setComment('')
      await loadItems()
      showModal({
        type: 'success',
        title: 'Thành công',
        message: 'Cảm ơn bạn đã đánh giá sản phẩm!',
      })
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Không thể gửi đánh giá',
        message: err?.response?.data?.detail || 'Vui lòng thử lại sau.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-200">
        Đánh Giá Sản Phẩm Đã Mua
      </h2>

      <div className="flex gap-2 mb-6">
        <button
          type="button"
          onClick={() => setTab('pending')}
          className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${
            tab === 'pending' ? 'bg-[#7f0019] text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Chờ đánh giá ({pendingItems.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('done')}
          className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${
            tab === 'done' ? 'bg-[#7f0019] text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Đã đánh giá ({doneItems.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500">Đang tải dữ liệu...</div>
      ) : displayed.length === 0 ? (
        <div className="p-8 border border-gray-200 rounded text-center text-sm text-gray-500">
          {tab === 'pending'
            ? 'Bạn chưa có sản phẩm nào từ đơn hàng hoàn thành cần đánh giá.'
            : 'Bạn chưa gửi đánh giá sản phẩm nào.'}
        </div>
      ) : (
        <div className="space-y-4">
          {displayed.map((item) => {
            const itemKey = `${item.order_id}-${item.product_id}`
            const isWriting = activeKey === itemKey

            return (
              <div key={itemKey} className="border border-gray-200 rounded-lg p-4">
                <div className="flex flex-wrap items-center gap-4">
                  <img
                    src={item.product_image || ''}
                    alt={item.product_name}
                    className="w-16 h-20 object-cover rounded bg-gray-100 shrink-0"
                  />
                  <div className="flex-1 min-w-[200px]">
                    {item.product_status === 'DELETED' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-700 text-sm">{item.product_name}</span>
                        <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-gray-100 text-gray-600">
                          SP không còn tồn tại
                        </span>
                      </div>
                    ) : item.product_status === 'HIDDEN' ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-gray-800 text-sm">{item.product_name}</span>
                        <span className="px-2 py-0.5 text-[11px] font-medium rounded bg-amber-50 text-amber-700">
                          SP tạm ngừng bán
                        </span>
                      </div>
                    ) : (
                      <Link
                        to={`/product/${item.product_id}`}
                        className="font-semibold text-gray-900 hover:text-[#7f0019] text-sm"
                      >
                        {item.product_name}
                      </Link>
                    )}
                    <p className="text-xs text-gray-400 mt-1">
                      Đơn {item.order_code}
                      {item.color ? ` · Màu ${item.color}` : ''}
                      {item.size ? ` · Size ${item.size}` : ''}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Mua ngày: {new Date(item.purchased_at).toLocaleDateString('vi-VN')}
                    </p>
                  </div>

                  {!item.already_reviewed && item.product_id != null && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveKey(isWriting ? null : itemKey)
                        setRating(5)
                        setComment('')
                      }}
                      className="px-4 py-2 text-xs font-semibold bg-[#7f0019] text-white rounded hover:bg-[#5c0013]"
                    >
                      {isWriting ? 'Đóng' : 'Viết đánh giá'}
                    </button>
                  )}
                </div>

                {item.already_reviewed && item.review && (
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center gap-1 mb-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          size={14}
                          className={
                            s <= item.review!.rating ? 'text-yellow-500 fill-yellow-400' : 'text-gray-300'
                          }
                        />
                      ))}
                      <span className="text-xs text-gray-400 ml-2">
                        {new Date(item.review.created_at).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    {item.review.comment && (
                      <p className="text-sm text-gray-700">{item.review.comment}</p>
                    )}
                  </div>
                )}

                {isWriting && (
                  <form
                    onSubmit={(e) => handleSubmit(e, item)}
                    className="mt-4 pt-4 border-t border-gray-100 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-600 mr-1">Đánh giá:</span>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="p-0.5"
                          aria-label={`${star} sao`}
                        >
                          <Star
                            size={18}
                            className={star <= rating ? 'text-yellow-500 fill-yellow-400' : 'text-gray-300'}
                          />
                        </button>
                      ))}
                    </div>

                    <textarea
                      rows={3}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Chia sẻ trải nghiệm sản phẩm..."
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveKey(null)}
                        className="px-3 py-1.5 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-1.5 text-xs font-semibold bg-[#7f0019] text-white rounded hover:bg-[#5c0013] disabled:opacity-50"
                      >
                        {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
