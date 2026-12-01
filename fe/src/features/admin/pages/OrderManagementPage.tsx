//fe/src/features/admin/pages/OrderManagementPage.tsx
import { useEffect, useState } from 'react'
import { Eye, Loader2, RefreshCw, Search, ShoppingBag } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import type { Order, OrderStatus } from '@/features/orders/types/order.types'
import { AdminModal } from '../components/AdminModal'
import { adminApi } from '../services/adminApi'

export function OrderManagementPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  const fetchOrders = async (status = statusFilter) => {
    setLoading(true)
    setErrorMsg('')
    try {
      const data = await adminApi.getOrders({
        status: status !== 'ALL' ? status : undefined,
      })
      setOrders(data)
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Không thể tải danh sách đơn hàng.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    adminApi
      .getOrders({ status: statusFilter !== 'ALL' ? statusFilter : undefined })
      .then((data) => {
        if (!cancelled) {
          setOrders(data)
          setErrorMsg('')
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setErrorMsg(err?.response?.data?.detail || 'Không thể tải danh sách đơn hàng.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter])

  const handleStatusChange = async (order: Order, newStatus: OrderStatus) => {
    if (order.status === newStatus) return
    if (
      newStatus === 'CANCELLED' &&
      !window.confirm(`Hủy đơn ${order.order_code}? Tồn kho sẽ được hoàn lại tự động.`)
    ) {
      return
    }
    setUpdatingId(order.id)
    try {
      const updated = await adminApi.updateOrderStatus(order.id, newStatus)
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)))
      if (selectedOrder?.id === order.id) setSelectedOrder(updated)
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Không thể cập nhật trạng thái đơn hàng.')
    } finally {
      setUpdatingId(null)
    }
  }

  const filtered = orders.filter((o) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.order_code.toLowerCase().includes(q) ||
      o.receiver_name.toLowerCase().includes(q) ||
      o.phone.includes(q)
    )
  })

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <span className="bg-yellow-100 text-yellow-800 text-xs px-2.5 py-0.5 rounded font-medium">Chờ duyệt</span>
      case 'SHIPPING':
        return <span className="bg-blue-100 text-blue-800 text-xs px-2.5 py-0.5 rounded font-medium">Đang giao</span>
      case 'COMPLETED':
        return <span className="bg-green-100 text-green-800 text-xs px-2.5 py-0.5 rounded font-medium">Hoàn thành</span>
      case 'CANCELLED':
        return <span className="bg-red-100 text-red-800 text-xs px-2.5 py-0.5 rounded font-medium">Đã hủy</span>
      default:
        return <span className="bg-gray-100 text-gray-700 text-xs px-2.5 py-0.5 rounded font-medium">{status}</span>
    }
  }

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Bán hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Đơn Hàng</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {orders.length} đơn hàng · Kết nối dữ liệu thực
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchOrders()}
          disabled={loading}
          className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors self-start sm:self-auto"
          title="Tải lại đơn hàng"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {errorMsg && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
          {errorMsg}
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {['ALL', 'PENDING', 'SHIPPING', 'COMPLETED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setLoading(true)
                setStatusFilter(st)
              }}
              className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors ${
                statusFilter === st
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {st === 'ALL' && 'Tất cả'}
              {st === 'PENDING' && 'Chờ duyệt'}
              {st === 'SHIPPING' && 'Đang giao'}
              {st === 'COMPLETED' && 'Hoàn thành'}
              {st === 'CANCELLED' && 'Đã hủy'}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, khách hàng, SĐT..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-gray-500">
            <Loader2 className="animate-spin inline-block mr-2" /> Đang tải đơn hàng...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <ShoppingBag size={40} strokeWidth={1} className="mx-auto mb-3" />
            <p>Không có đơn hàng nào phù hợp</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">Mã đơn hàng</th>
                  <th className="py-3 px-4">Khách hàng</th>
                  <th className="py-3 px-4">Ngày đặt</th>
                  <th className="py-3 px-4">Tổng tiền</th>
                  <th className="py-3 px-4">Thanh toán</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((order) => {
                  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)
                  return (
                    <tr key={order.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-gray-900">
                        {order.order_code}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900">{order.receiver_name}</p>
                        <p className="text-xs text-gray-400">{order.phone}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-500">
                        {new Date(order.created_at).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        {formatVnd(order.total_amount)}
                        <span className="block text-[11px] text-gray-400 font-normal">
                          ({totalQty} sản phẩm)
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-xs font-mono font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                          {order.payment_method}
                        </span>
                        <span
                          className={`block text-[11px] mt-1 font-medium ${
                            order.payment_status === 'PAID'
                              ? 'text-green-700'
                              : order.payment_status === 'FAILED'
                                ? 'text-red-600'
                                : 'text-gray-400'
                          }`}
                        >
                          {order.payment_status === 'PAID'
                            ? 'Đã thanh toán'
                            : order.payment_status === 'FAILED'
                              ? 'Lỗi thanh toán'
                              : 'Chưa thanh toán'}
                        </span>
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(order.status)}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="p-1.5 border border-gray-200 rounded text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                            title="Xem chi tiết"
                          >
                            <Eye size={15} />
                          </button>
                          <select
                            value={order.status}
                            disabled={updatingId === order.id || order.status === 'CANCELLED'}
                            onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                            className="text-xs border border-gray-300 rounded px-2 py-1 outline-none focus:border-gray-900 bg-white disabled:opacity-50"
                          >
                            <option value="PENDING">Chờ duyệt</option>
                            <option value="SHIPPING">Đang giao</option>
                            <option value="COMPLETED">Hoàn thành</option>
                            <option value="CANCELLED">Hủy đơn</option>
                          </select>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal chi tiết đơn hàng */}
      <AdminModal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Chi tiết đơn ${selectedOrder.order_code}` : ''}
        description={
          selectedOrder
            ? `Đặt lúc ${new Date(selectedOrder.created_at).toLocaleString('vi-VN')}`
            : ''
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm max-h-[65vh] overflow-y-auto p-1">
            <div className="bg-gray-50 rounded p-3 space-y-1">
              <p>
                <strong>Người nhận:</strong> {selectedOrder.receiver_name} ({selectedOrder.phone})
              </p>
              <p>
                <strong>Địa chỉ:</strong> {selectedOrder.shipping_address}
              </p>
              {selectedOrder.note && (
                <p>
                  <strong>Ghi chú:</strong> {selectedOrder.note}
                </p>
              )}
              <p>
                <strong>Thanh toán:</strong> {selectedOrder.payment_method} —{' '}
                {selectedOrder.payment_status}
              </p>
            </div>

            <div className="divide-y divide-gray-100 border border-gray-200 rounded">
              {selectedOrder.items.map((item) => (
                <div key={item.id} className="p-3 flex items-center gap-3">
                  <img
                    src={item.product_image || ''}
                    alt={item.product_name}
                    className="w-12 h-14 object-cover rounded bg-gray-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900">{item.product_name}</p>
                    <p className="text-xs text-gray-400">
                      {item.color ? `Màu ${item.color}` : ''}
                      {item.size ? ` · Size ${item.size}` : ''} · {formatVnd(item.unit_price)} ×{' '}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-gray-900">{formatVnd(item.subtotal)}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center pt-2 font-bold text-base">
              <span>Tổng cộng</span>
              <span className="text-[#7f0019]">{formatVnd(selectedOrder.total_amount)}</span>
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
