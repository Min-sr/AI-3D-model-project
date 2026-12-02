import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CreditCard, Star, XCircle } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { useUIStore } from '@/stores/uiStore'
import { orderApi, reviewApi } from '../services/orderApi'
import { OrderReturnSection } from '../components/OrderReturnSection'
import type { Order, OrderItem } from '../types/order.types'

const ORDER_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ duyệt', cls: 'bg-yellow-100 text-yellow-800' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'bg-indigo-100 text-indigo-800' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-blue-100 text-blue-800' },
  COMPLETED: { label: 'Hoàn thành', cls: 'bg-green-100 text-green-800' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-red-100 text-red-800' },
}

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showModal, closeModal } = useUIStore()

  const orderId = Number(id)
  const isValidId = Number.isFinite(orderId)

  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  // State form đánh giá từng sản phẩm
  const [reviewTarget, setReviewTarget] = useState<OrderItem | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  const reloadOrder = async () => {
    if (!isValidId) return
    const data = await orderApi.getOrderDetail(orderId)
    setOrder(data)
  }

  useEffect(() => {
    if (!isValidId) return
    let cancelled = false
    orderApi
      .getOrderDetail(orderId)
      .then((data) => {
        if (!cancelled) setOrder(data)
      })
      .catch((err) => {
        console.error('Lỗi tải chi tiết đơn:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [orderId, isValidId])

  const handleCancel = () => {
    if (!order) return
    showModal({
      type: 'confirm',
      title: 'Xác nhận hủy đơn hàng',
      message: `Hủy đơn hàng ${order.order_code}? Tồn kho sẽ được hoàn lại tự động.`,
      actionText: 'Hủy đơn',
      onConfirm: async () => {
        closeModal()
        try {
          const updated = await orderApi.cancelOrder(order.id)
          setOrder(updated)
          showModal({ type: 'success', title: 'Đã hủy đơn', message: 'Đơn hàng đã được hủy thành công.' })
        } catch (err: any) {
          showModal({
            type: 'error',
            title: 'Lỗi',
            message: err?.response?.data?.detail || 'Không thể hủy đơn hàng.',
          })
        }
      },
    })
  }

  const handleRetryVnpay = () => {
    if (!order || !order.vnpay_txn_ref) return
    navigate(
      `/payment/vnpay-mock?order_id=${order.id}&txn_ref=${order.vnpay_txn_ref}&amount=${Math.round(order.total_amount)}`
    )
  }

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!order || !reviewTarget?.product_id) return
    setSubmittingReview(true)
    try {
      await reviewApi.createReview({
        order_id: order.id,
        product_id: reviewTarget.product_id,
        rating,
        comment: comment.trim() || undefined,
      })
      setReviewTarget(null)
      setRating(5)
      setComment('')
      await reloadOrder()
      showModal({
        type: 'success',
        title: 'Cảm ơn bạn',
        message: 'Đánh giá sản phẩm của bạn đã được ghi nhận!',
      })
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Không thể gửi đánh giá',
        message: err?.response?.data?.detail || 'Đã xảy ra lỗi khi gửi đánh giá.',
      })
    } finally {
      setSubmittingReview(false)
    }
  }

  if (!isValidId) {
    return <div className="py-12 text-center text-gray-500">Mã đơn hàng không hợp lệ.</div>
  }
  if (loading) {
    return <div className="py-12 text-center text-sm text-gray-500">Đang tải chi tiết đơn hàng...</div>
  }
  if (!order) {
    return <div className="py-12 text-center text-gray-500">Không tìm thấy đơn hàng.</div>
  }

  const badge = ORDER_STATUS_LABELS[order.status] || { label: order.status, cls: 'bg-gray-100 text-gray-700' }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div>
          <Link
            to="/account/orders"
            className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-[#7f0019] mb-2"
          >
            <ArrowLeft size={14} /> Quay lại danh sách đơn hàng
          </Link>
          <h2 className="text-2xl font-bold text-gray-900 flex items-center gap-3">
            <span>Đơn hàng {order.order_code}</span>
            <span className={`text-xs px-2.5 py-1 rounded font-semibold ${badge.cls}`}>{badge.label}</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Ngày đặt: {new Date(order.created_at).toLocaleString('vi-VN')}
          </p>
        </div>

        <div className="flex gap-2">
          {order.payment_method === 'VNPAY' &&
            order.payment_status !== 'PAID' &&
            order.status === 'PENDING' &&
            order.vnpay_txn_ref && (
              <button
                type="button"
                onClick={handleRetryVnpay}
                className="px-4 py-2 text-xs font-semibold bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-1.5"
              >
                <CreditCard size={14} /> Thanh toán VNPAY
              </button>
            )}
          {order.status === 'PENDING' && (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 text-xs font-semibold border border-red-200 text-red-600 rounded hover:bg-red-50 flex items-center gap-1.5"
            >
              <XCircle size={14} /> Hủy đơn hàng
            </button>
          )}
        </div>
      </div>

      {/* Thông tin giao hàng & thanh toán */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-gray-200 rounded p-4 text-sm space-y-1.5">
          <h3 className="font-semibold text-gray-900 mb-2">Thông tin nhận hàng</h3>
          <p>
            <span className="text-gray-500">Người nhận:</span>{' '}
            <span className="font-medium text-gray-900">{order.receiver_name}</span>
          </p>
          <p>
            <span className="text-gray-500">Số điện thoại:</span> {order.phone}
          </p>
          <p>
            <span className="text-gray-500">Địa chỉ:</span> {order.shipping_address}
          </p>
          {order.note && (
            <p>
              <span className="text-gray-500">Ghi chú:</span> {order.note}
            </p>
          )}
        </div>

        <div className="border border-gray-200 rounded p-4 text-sm space-y-1.5">
          <h3 className="font-semibold text-gray-900 mb-2">Thanh toán</h3>
          <p>
            <span className="text-gray-500">Phương thức:</span>{' '}
            <span className="font-medium text-gray-900">{order.payment_method}</span>
          </p>
          <p>
            <span className="text-gray-500">Trạng thái:</span>{' '}
            <span
              className={`font-semibold ${
                order.payment_status === 'PAID'
                  ? 'text-green-700'
                  : order.payment_status === 'FAILED'
                    ? 'text-red-600'
                    : 'text-yellow-700'
              }`}
            >
              {order.payment_status === 'PAID'
                ? 'Đã thanh toán'
                : order.payment_status === 'FAILED'
                  ? 'Thanh toán thất bại (đã hủy & hoàn kho)'
                  : 'Chưa thanh toán'}
            </span>
          </p>
          {order.paid_at && (
            <p>
              <span className="text-gray-500">Thời gian thanh toán:</span>{' '}
              {new Date(order.paid_at).toLocaleString('vi-VN')}
            </p>
          )}
          <p className="pt-2 border-t border-gray-100 text-base font-bold text-[#7f0019]">
            Tổng tiền: {formatVnd(order.total_amount)}
          </p>
        </div>
      </div>

      {/* Khu vực Hoàn hàng / Trả tiền 168h */}
      <OrderReturnSection order={order} onReloadOrder={reloadOrder} />

      {/* Danh sách sản phẩm trong đơn */}
      <div className="border border-gray-200 rounded overflow-hidden">
        <div className="bg-gray-50 px-4 py-3 border-b border-gray-200 text-xs font-semibold uppercase text-gray-600">
          Sản phẩm đã đặt ({order.items.length})
        </div>
        <div className="divide-y divide-gray-100">
          {order.items.map((item) => (
            <div key={item.id} className="p-4 flex flex-wrap items-center gap-4">
              <img
                src={item.product_image || ''}
                alt={item.product_name}
                className="w-16 h-20 object-cover rounded bg-gray-100 shrink-0"
              />
              <div className="flex-1 min-w-[200px]">
                {item.product_id ? (
                  <Link
                    to={`/product/${item.product_id}`}
                    className="font-medium text-gray-900 hover:text-[#7f0019] text-sm"
                  >
                    {item.product_name}
                  </Link>
                ) : (
                  <p className="font-medium text-gray-900 text-sm">{item.product_name}</p>
                )}
                <p className="text-xs text-gray-400 mt-1">
                  {item.color ? `Màu ${item.color}` : ''}
                  {item.size ? ` · Size ${item.size}` : ''}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {formatVnd(item.unit_price)} × {item.quantity}
                </p>
              </div>

              <div className="text-right space-y-2">
                <p className="text-sm font-bold text-gray-900">{formatVnd(item.subtotal)}</p>

                {order.status === 'COMPLETED' && item.product_id && (
                  item.is_reviewed ? (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 bg-green-50 text-green-700 border border-green-200 rounded">
                      <Star size={12} className="fill-green-600" /> Đã đánh giá
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget(item)
                        setRating(5)
                        setComment('')
                      }}
                      className="inline-flex items-center gap-1 text-xs px-3 py-1.5 border border-[#7f0019] text-[#7f0019] rounded hover:bg-[#7f0019] hover:text-white transition-colors"
                    >
                      <Star size={12} /> Đánh giá sản phẩm
                    </button>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Form đánh giá sản phẩm */}
      {reviewTarget && (
        <form onSubmit={handleReviewSubmit} className="border border-[#7f0019]/30 bg-red-50/10 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-gray-900 text-sm">
              Đánh giá sản phẩm: {reviewTarget.product_name}
            </h3>
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="text-xs text-gray-500 hover:text-gray-900"
            >
              Đóng
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-600 mr-2">Số sao:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1"
                aria-label={`${star} sao`}
              >
                <Star
                  size={20}
                  className={star <= rating ? 'text-yellow-500 fill-yellow-400' : 'text-gray-300'}
                />
              </button>
            ))}
          </div>

          <div>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Chia sẻ cảm nhận về chất liệu, form dáng, kích cỡ..."
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900 bg-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="px-4 py-2 text-xs font-semibold bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submittingReview}
              className="px-4 py-2 text-xs font-semibold bg-[#7f0019] text-white rounded hover:bg-[#5c0013] disabled:opacity-50"
            >
              {submittingReview ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
