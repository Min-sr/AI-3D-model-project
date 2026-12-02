import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, PackageCheck, ShoppingBag, XCircle } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { useUIStore } from '@/stores/uiStore'
import { orderApi } from '../services/orderApi'
import { RETURN_STATUS_META, type Order } from '../types/order.types'

const STATUS_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'CONFIRMED', label: 'Đã xác nhận' },
  { key: 'SHIPPING', label: 'Đang giao' },
  { key: 'COMPLETED', label: 'Hoàn thành' },
  { key: 'RETURN', label: 'Hoàn hàng / Trả tiền' },
  { key: 'CANCELLED', label: 'Đã hủy' },
] as const

const ORDER_STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ duyệt', cls: 'bg-yellow-100 text-yellow-800' },
  CONFIRMED: { label: 'Đã xác nhận', cls: 'bg-indigo-100 text-indigo-800' },
  SHIPPING: { label: 'Đang giao', cls: 'bg-blue-100 text-blue-800' },
  COMPLETED: { label: 'Hoàn thành', cls: 'bg-green-100 text-green-800' },
  CANCELLED: { label: 'Đã hủy', cls: 'bg-red-100 text-red-800' },
}

export function OrderHistoryPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const { showModal, closeModal } = useUIStore()

  const loadOrders = async (status: string) => {
    setLoading(true)
    try {
      const data = await orderApi.getMyOrders(status)
      setOrders(data)
    } catch (err) {
      console.error('Lỗi tải danh sách đơn hàng:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    orderApi
      .getMyOrders(statusFilter)
      .then((data) => {
        if (!cancelled) setOrders(data)
      })
      .catch((err) => {
        console.error('Lỗi tải danh sách đơn hàng:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter])

  const handleCancelOrder = (order: Order) => {
    showModal({
      type: 'confirm',
      title: 'Hủy đơn hàng',
      message: `Bạn có chắc chắn muốn hủy đơn ${order.order_code}? Số lượng sản phẩm sẽ được hoàn lại kho.`,
      actionText: 'Đồng ý hủy',
      onConfirm: async () => {
        closeModal()
        try {
          await orderApi.cancelOrder(order.id)
          showModal({ type: 'success', title: 'Đã hủy', message: `Đơn ${order.order_code} đã được hủy.` })
          void loadOrders(statusFilter)
        } catch (err: any) {
          showModal({
            type: 'error',
            title: 'Không thể hủy',
            message: err?.response?.data?.detail || 'Không thể hủy đơn hàng này.',
          })
        }
      },
    })
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-200">
        Đơn Hàng Của Tôi
      </h2>

      <div className="flex flex-wrap gap-2 mb-6">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setLoading(true)
              setStatusFilter(tab.key)
            }}
            className={`px-4 py-2 text-xs font-semibold rounded transition-colors ${
              statusFilter === tab.key
                ? 'bg-[#7f0019] text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500">Đang tải đơn hàng...</div>
      ) : orders.length === 0 ? (
        <div className="p-8 border border-gray-200 rounded text-center">
          <ShoppingBag size={36} strokeWidth={1} className="text-gray-300 mx-auto mb-3" />
          <p className="text-sm text-gray-500 mb-4">Bạn chưa có đơn hàng nào ở trạng thái này.</p>
          <Link to="/products" className="btn-primary">
            Mua sắm ngay
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const badge = ORDER_STATUS_BADGE[order.status] || { label: order.status, cls: 'bg-gray-100 text-gray-700' }
            return (
              <div key={order.id} className="border border-gray-200 rounded-lg p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-100">
                  <div>
                    <span className="font-mono font-bold text-gray-900 mr-3">{order.order_code}</span>
                    <span className="text-xs text-gray-400">
                      {new Date(order.created_at).toLocaleString('vi-VN')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-700 font-medium">
                      {order.payment_method} ·{' '}
                      {order.payment_status === 'PAID'
                        ? 'Đã thanh toán'
                        : order.payment_status === 'FAILED'
                          ? 'Thanh toán lỗi'
                          : 'Chưa thanh toán'}
                    </span>
                    <span className={`text-xs px-2.5 py-0.5 rounded font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {order.return_request && (
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded font-semibold ${
                          RETURN_STATUS_META[order.return_request.return_status]?.cls ||
                          'bg-gray-100 text-gray-700'
                        }`}
                      >
                        {RETURN_STATUS_META[order.return_request.return_status]?.label ||
                          order.return_request.return_status}
                      </span>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-gray-100 my-2">
                  {order.items.slice(0, 2).map((item) => (
                    <div key={item.id} className="py-2.5 flex items-center gap-3">
                      <img
                        src={item.product_image || ''}
                        alt={item.product_name}
                        className="w-12 h-14 object-cover rounded bg-gray-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-sm">
                        <p className="font-medium text-gray-900 truncate">{item.product_name}</p>
                        <p className="text-xs text-gray-400">
                          {item.color ? `Màu ${item.color}` : ''}
                          {item.size ? ` · Size ${item.size}` : ''} · x{item.quantity}
                        </p>
                      </div>
                      <span className="text-sm font-medium text-gray-800">{formatVnd(item.subtotal)}</span>
                    </div>
                  ))}
                  {order.items.length > 2 && (
                    <p className="text-xs text-gray-400 py-2">
                      ... và {order.items.length - 2} sản phẩm khác
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                  <div className="text-sm">
                    <span className="text-gray-500">Tổng cộng: </span>
                    <span className="font-bold text-[#7f0019] text-base">
                      {formatVnd(order.total_amount)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {order.status === 'PENDING' && (
                      <button
                        type="button"
                        onClick={() => handleCancelOrder(order)}
                        className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-600 rounded hover:bg-red-50 flex items-center gap-1"
                      >
                        <XCircle size={14} /> Hủy đơn
                      </button>
                    )}
                    {order.status === 'COMPLETED' && order.items.some((i) => !i.is_reviewed && i.product_id) && (
                      <Link
                        to={`/account/orders/${order.id}`}
                        className="px-3 py-1.5 text-xs font-semibold border border-[#7f0019] text-[#7f0019] rounded hover:bg-[#7f0019]/5 flex items-center gap-1"
                      >
                        <PackageCheck size={14} /> Đánh giá SP
                      </Link>
                    )}
                    <Link
                      to={`/account/orders/${order.id}`}
                      className="px-3 py-1.5 text-xs font-semibold bg-gray-900 text-white rounded hover:bg-gray-800 flex items-center gap-1"
                    >
                      <Eye size={14} /> Chi tiết
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
