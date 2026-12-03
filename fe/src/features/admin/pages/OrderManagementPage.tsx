//fe/src/features/admin/pages/OrderManagementPage.tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Download, Eye, Loader2, RefreshCw, RotateCcw, Search, ShoppingBag } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { exportToCsv } from '@/utils/csv'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { CustomDateInput } from '@/components/ui/CustomDateInput'
import {
  RETURN_STATUS_META,
  type Order,
  type OrderReturn,
  type OrderStatus,
} from '@/features/orders/types/order.types'
import { AdminModal } from '../components/AdminModal'
import { AdminButton } from '../components/AdminButton'
import { adminApi } from '../services/adminApi'

type ConfirmReturnAction =
  | { kind: 'approve'; ret: OrderReturn; orderCode: string }
  | { kind: 'picked_up'; ret: OrderReturn; orderCode: string }
  | { kind: 'received'; ret: OrderReturn; orderCode: string }
  | null

const ALLOWED_ADMIN_NEXT_STATUSES: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'SHIPPING', 'COMPLETED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'COMPLETED', 'CANCELLED'],
  SHIPPING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
}

function isOrderStatusOptionVisible(current: OrderStatus, target: OrderStatus): boolean {
  return current === target || ALLOWED_ADMIN_NEXT_STATUSES[current].includes(target)
}

export function OrderManagementPage() {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)
  const showConfirm = useUIStore((s) => s.showConfirm)

  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  // Modals thao tác Hoàn hàng / Hoàn tiền
  const [confirmReturnAction, setConfirmReturnAction] = useState<ConfirmReturnAction>(null)
  const [rejectTarget, setRejectTarget] = useState<{ ret: OrderReturn; orderCode: string } | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [refundTarget, setRefundTarget] = useState<{ ret: OrderReturn; order: Order } | null>(null)
  const [refundAmount, setRefundAmount] = useState('')
  const [refundNote, setRefundNote] = useState('')
  const [returnActionLoading, setReturnActionLoading] = useState(false)

  const fetchOrders = async (status = statusFilter) => {
    setLoading(true)
    try {
      const data = await adminApi.getOrders({
        status: status !== 'ALL' ? status : undefined,
      })
      setOrders(data)
      setSelectedOrder((prev) =>
        prev ? data.find((o) => o.id === prev.id) || null : null
      )
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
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
        }
      })
      .catch(() => {
        // Lỗi đã được xử lý bởi Global Error Modal
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [statusFilter])

  const syncUpdatedReturn = (updatedRet: OrderReturn) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedRet.order_id ? { ...o, return_request: updatedRet } : o))
    )
    setSelectedOrder((prev) =>
      prev && prev.id === updatedRet.order_id ? { ...prev, return_request: updatedRet } : prev
    )
  }

  const applyOrderStatusUpdate = async (order: Order, newStatus: OrderStatus) => {
    setUpdatingId(order.id)
    try {
      const updated = await adminApi.updateOrderStatus(order.id, newStatus)
      setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)))
      if (selectedOrder?.id === order.id) setSelectedOrder(updated)
      showSuccess(`Đã cập nhật đơn ${order.order_code} sang trạng thái ${newStatus}.`)
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setUpdatingId(null)
    }
  }

  const handleStatusChange = (order: Order, newStatus: OrderStatus) => {
    if (order.status === newStatus) return
    if (!ALLOWED_ADMIN_NEXT_STATUSES[order.status].includes(newStatus)) {
      showError('Trạng thái đơn hàng chỉ được chuyển một chiều tiến tới, không thể quay ngược lại trạng thái trước.')
      return
    }
    if (newStatus === 'CANCELLED') {
      showConfirm({
        title: 'Xác nhận hủy đơn hàng',
        message: `Hủy đơn ${order.order_code}? Tồn kho sẽ được hoàn lại tự động.`,
        actionText: 'Hủy đơn hàng',
        onConfirm: () => {
          void applyOrderStatusUpdate(order, newStatus)
        },
      })
      return
    }
    void applyOrderStatusUpdate(order, newStatus)
  }

  const handleConfirmReturnSubmit = async () => {
    if (!confirmReturnAction) return
    setReturnActionLoading(true)
    try {
      let updated: OrderReturn
      if (confirmReturnAction.kind === 'approve') {
        updated = await adminApi.approveReturn(confirmReturnAction.ret.id)
      } else if (confirmReturnAction.kind === 'picked_up') {
        updated = await adminApi.markReturnPickedUp(confirmReturnAction.ret.id)
      } else {
        updated = await adminApi.markReturnReceived(confirmReturnAction.ret.id)
      }
      syncUpdatedReturn(updated)
      setConfirmReturnAction(null)
      showSuccess('Đã cập nhật yêu cầu hoàn hàng thành công!')
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setReturnActionLoading(false)
    }
  }

  const handleRejectSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!rejectTarget) return
    if (rejectReason.trim().length < 3) {
      showError('Vui lòng nhập lý do từ chối hoàn hàng (tối thiểu 3 ký tự).')
      return
    }
    setReturnActionLoading(true)
    try {
      const updated = await adminApi.rejectReturn(rejectTarget.ret.id, rejectReason.trim())
      syncUpdatedReturn(updated)
      setRejectTarget(null)
      setRejectReason('')
      showSuccess('Đã từ chối yêu cầu hoàn hàng.')
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setReturnActionLoading(false)
    }
  }

  const handleRefundSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!refundTarget) return
    const num = Number(refundAmount)
    if (!Number.isFinite(num) || num <= 0 || num > refundTarget.order.total_amount) {
      showError(`Số tiền hoàn phải > 0 và ≤ ${formatVnd(refundTarget.order.total_amount)}.`)
      return
    }
    setReturnActionLoading(true)
    try {
      const updated = await adminApi.refundReturn(refundTarget.ret.id, {
        refund_amount: num,
        refund_note: refundNote.trim() || undefined,
      })
      syncUpdatedReturn(updated)
      setRefundTarget(null)
      setRefundAmount('')
      setRefundNote('')
      showSuccess('Đã xác nhận hoàn tiền cho đơn hàng!')
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setReturnActionLoading(false)
    }
  }

  const filtered = orders.filter((o) => {
    if (dateFrom) {
      const fromMs = new Date(`${dateFrom}T00:00:00`).getTime()
      if (new Date(o.created_at).getTime() < fromMs) return false
    }
    if (dateTo) {
      const toMs = new Date(`${dateTo}T23:59:59.999`).getTime()
      if (new Date(o.created_at).getTime() > toMs) return false
    }
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      o.order_code.toLowerCase().includes(q) ||
      o.receiver_name.toLowerCase().includes(q) ||
      o.phone.includes(q)
    )
  })

  const handleExportCsv = () => {
    const totalRevenue = filtered.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0)
    exportToCsv(
      `muji_don_hang_${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Ma don',
        'Ngay dat',
        'Nguoi nhan',
        'So dien thoai',
        'Dia chi giao hang',
        'Phuong thuc TT',
        'Trang thai TT',
        'Trang thai don',
        'Tong tien (VND)',
      ],
      filtered.map((o) => [
        o.order_code,
        new Date(o.created_at).toLocaleString('vi-VN'),
        o.receiver_name,
        o.phone,
        o.shipping_address,
        o.payment_method,
        o.payment_status,
        o.status,
        o.total_amount,
      ]),
      [
        ['Khoang thoi gian (ngay)', 'Toan thoi gian'],
        ['Bo loc trang thai', statusFilter],
        ['Tong so don hang', filtered.length],
        ['Tong doanh thu (VND)', totalRevenue],
      ]
    )
    showSuccess(`Đã xuất ${filtered.length} đơn hàng ra file CSV!`)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING':
        return <span className="bg-yellow-100 text-yellow-800 text-xs px-2.5 py-0.5 rounded font-medium">Chờ duyệt</span>
      case 'CONFIRMED':
        return <span className="bg-indigo-100 text-indigo-800 text-xs px-2.5 py-0.5 rounded font-medium">Đã xác nhận</span>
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
    <div className="p-6 md:p-8 w-full max-w-full">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-[#7f0019] font-bold">Bán hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Đơn Hàng</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {orders.length} đơn hàng · Kết nối dữ liệu thực
          </p>
        </div>

        <div className="flex flex-wrap lg:flex-nowrap items-center justify-start lg:justify-end gap-2 self-start lg:self-auto">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
            <span className="text-xs text-gray-500 font-medium whitespace-nowrap">Từ:</span>
            <CustomDateInput
              aria-label="Lọc từ ngày"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={setDateFrom}
            />
            <span className="text-xs text-gray-500 font-medium whitespace-nowrap">Đến:</span>
            <CustomDateInput
              aria-label="Lọc đến ngày"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={setDateTo}
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('')
                  setDateTo('')
                }}
                className="text-xs text-gray-600 hover:text-gray-900 underline px-1 whitespace-nowrap"
              >
                Xóa
              </button>
            )}
          </div>

          <AdminButton
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || filtered.length === 0}
            className="whitespace-nowrap"
          >
            <Download size={15} />
            <span>Xuất báo cáo</span>
          </AdminButton>
          <button
            type="button"
            onClick={() => fetchOrders()}
            disabled={loading}
            className="h-[34px] w-[34px] inline-flex items-center justify-center bg-white border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors shrink-0"
            title="Tải lại đơn hàng"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-col lg:flex-row gap-4 justify-between items-center">
        <div className="flex flex-wrap gap-2 w-full lg:w-auto">
          {['ALL', 'PENDING', 'CONFIRMED', 'SHIPPING', 'COMPLETED', 'RETURN', 'CANCELLED'].map((st) => (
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
              {st === 'CONFIRMED' && 'Đã xác nhận'}
              {st === 'SHIPPING' && 'Đang giao'}
              {st === 'COMPLETED' && 'Hoàn thành'}
              {st === 'RETURN' && 'Hoàn hàng / Trả tiền'}
              {st === 'CANCELLED' && 'Đã hủy'}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80">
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
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">Mã đơn hàng</th>
                  <th className="py-3 px-4">Khách hàng</th>
                  <th className="py-3 px-4">Ngày đặt</th>
                  <th className="py-3 px-4">Tổng tiền</th>
                  <th className="py-3 px-4">Thanh toán</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4">Hoàn hàng</th>
                  <th className="py-3 px-4" style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((order) => {
                  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)
                  const retMeta = order.return_request
                    ? RETURN_STATUS_META[order.return_request.return_status]
                    : null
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
                      <td className="py-3 px-4">
                        {retMeta ? (
                          <span className={`inline-block text-xs px-2 py-0.5 rounded font-medium ${retMeta.cls}`}>
                            {retMeta.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="p-1.5 border border-gray-200 rounded text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                            title="Xem chi tiết & Xử lý hoàn hàng"
                          >
                            <Eye size={15} />
                          </button>
                          <CustomSelect
                            aria-label={`Trạng thái đơn ${order.order_code}`}
                            value={order.status}
                            disabled={
                              updatingId === order.id ||
                              order.status === 'CANCELLED' ||
                              order.status === 'COMPLETED'
                            }
                            onChange={(e) => handleStatusChange(order, e.target.value as OrderStatus)}
                            className="text-xs border border-gray-300 rounded px-2 py-1 outline-none focus:border-gray-900 bg-white disabled:opacity-50"
                          >
                            {isOrderStatusOptionVisible(order.status, 'PENDING') && (
                              <option value="PENDING">Chờ duyệt</option>
                            )}
                            {isOrderStatusOptionVisible(order.status, 'CONFIRMED') && (
                              <option value="CONFIRMED">Đã xác nhận</option>
                            )}
                            {isOrderStatusOptionVisible(order.status, 'SHIPPING') && (
                              <option value="SHIPPING">Đang giao</option>
                            )}
                            {isOrderStatusOptionVisible(order.status, 'COMPLETED') && (
                              <option value="COMPLETED">Hoàn thành</option>
                            )}
                            {isOrderStatusOptionVisible(order.status, 'CANCELLED') && (
                              <option value="CANCELLED">
                                {order.status === 'CANCELLED' ? 'Đã hủy' : 'Hủy đơn'}
                              </option>
                            )}
                          </CustomSelect>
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

      {/* Modal chi tiết đơn hàng & xử lý hoàn hàng */}
      <AdminModal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        size="lg"
        title={selectedOrder ? `Chi tiết đơn ${selectedOrder.order_code}` : ''}
        description={
          selectedOrder
            ? `Đặt lúc ${new Date(selectedOrder.created_at).toLocaleString('vi-VN')}`
            : ''
        }
        footer={
          <AdminButton variant="outline" onClick={() => setSelectedOrder(null)}>
            Đóng
          </AdminButton>
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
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

            {selectedOrder.return_request && (
              <div className="border border-amber-200 bg-amber-50/60 rounded-lg p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-gray-900 flex items-center gap-1.5">
                    <RotateCcw size={15} className="text-[#7f0019]" />
                    Yêu cầu hoàn hàng / trả tiền
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded font-semibold ${
                      RETURN_STATUS_META[selectedOrder.return_request.return_status]?.cls || ''
                    }`}
                  >
                    {RETURN_STATUS_META[selectedOrder.return_request.return_status]?.label}
                  </span>
                </div>

                <p className="text-xs text-gray-700">
                  <strong>Lý do khách gửi:</strong> {selectedOrder.return_request.reason}
                </p>
                {selectedOrder.return_request.reject_reason && (
                  <p className="text-xs text-red-700">
                    <strong>Lý do từ chối:</strong> {selectedOrder.return_request.reject_reason}
                  </p>
                )}
                {selectedOrder.return_request.pickup_deadline_at && (
                  <p className="text-xs text-gray-600">
                    <strong>Hạn chót 168h lấy hàng:</strong>{' '}
                    {new Date(selectedOrder.return_request.pickup_deadline_at).toLocaleString('vi-VN')}
                  </p>
                )}
                {selectedOrder.return_request.pickup_address && (
                  <p className="text-xs text-gray-700">
                    <strong>Lịch shipper lấy:</strong> {selectedOrder.return_request.pickup_date} (
                    {selectedOrder.return_request.pickup_time_slot}) ·{' '}
                    {selectedOrder.return_request.pickup_address}
                  </p>
                )}
                {selectedOrder.return_request.bank_account_number && (
                  <p className="text-xs text-gray-700">
                    <strong>Tài khoản hoàn tiền:</strong> {selectedOrder.return_request.bank_name} ·{' '}
                    {selectedOrder.return_request.bank_account_number} ·{' '}
                    {selectedOrder.return_request.bank_account_holder}
                  </p>
                )}
                {selectedOrder.return_request.refund_amount != null && (
                  <p className="text-xs text-emerald-700 font-semibold">
                    Đã hoàn tiền: {formatVnd(selectedOrder.return_request.refund_amount)}
                    {selectedOrder.return_request.refund_note
                      ? ` (${selectedOrder.return_request.refund_note})`
                      : ''}
                  </p>
                )}

                {/* Các nút chuyển bước xử lý hoàn hàng cho Admin */}
                <div className="flex flex-wrap gap-2 pt-2">
                  {selectedOrder.return_request.return_status === 'REQUESTED' && (
                    <>
                      <AdminButton
                        type="button"
                        size="sm"
                        onClick={() =>
                          setConfirmReturnAction({
                            kind: 'approve',
                            ret: selectedOrder.return_request!,
                            orderCode: selectedOrder.order_code,
                          })
                        }
                      >
                        Đồng ý hoàn hàng
                      </AdminButton>
                      <AdminButton
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRejectTarget({
                            ret: selectedOrder.return_request!,
                            orderCode: selectedOrder.order_code,
                          })
                          setRejectReason('')
                        }}
                      >
                        Từ chối hoàn hàng
                      </AdminButton>
                    </>
                  )}

                  {selectedOrder.return_request.return_status === 'PICKUP_SCHEDULED' && (
                    <AdminButton
                      type="button"
                      size="sm"
                      onClick={() =>
                        setConfirmReturnAction({
                          kind: 'picked_up',
                          ret: selectedOrder.return_request!,
                          orderCode: selectedOrder.order_code,
                        })
                      }
                    >
                      Xác nhận Shipper đã lấy hàng
                    </AdminButton>
                  )}

                  {selectedOrder.return_request.return_status === 'PICKED_UP' && (
                    <AdminButton
                      type="button"
                      size="sm"
                      onClick={() =>
                        setConfirmReturnAction({
                          kind: 'received',
                          ret: selectedOrder.return_request!,
                          orderCode: selectedOrder.order_code,
                        })
                      }
                    >
                      Hoàn hàng thành công (Nhận lại kho)
                    </AdminButton>
                  )}

                  {selectedOrder.return_request.return_status === 'RECEIVED' && (
                    <AdminButton
                      type="button"
                      size="sm"
                      onClick={() => {
                        setRefundTarget({
                          ret: selectedOrder.return_request!,
                          order: selectedOrder,
                        })
                        setRefundAmount(String(Math.round(selectedOrder.total_amount)))
                        setRefundNote('')
                      }}
                    >
                      Hoàn tiền cho khách
                    </AdminButton>
                  )}
                </div>
              </div>
            )}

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

      {/* Modal xác nhận duyệt / lấy hàng / nhận hàng về kho */}
      <AdminModal
        open={Boolean(confirmReturnAction)}
        onClose={() => !returnActionLoading && setConfirmReturnAction(null)}
        disableClose={returnActionLoading}
        size="sm"
        title={
          confirmReturnAction?.kind === 'approve'
            ? `Xác nhận đồng ý hoàn hàng (${confirmReturnAction.orderCode})`
            : confirmReturnAction?.kind === 'picked_up'
              ? `Xác nhận Shipper đã lấy hàng (${confirmReturnAction.orderCode})`
              : `Xác nhận Hoàn hàng thành công (${confirmReturnAction?.orderCode || ''})`
        }
        description="Hành động này sẽ cập nhật trạng thái xử lý hoàn hàng của đơn."
        footer={
          <>
            <AdminButton
              type="button"
              variant="ghost"
              disabled={returnActionLoading}
              onClick={() => setConfirmReturnAction(null)}
            >
              Hủy
            </AdminButton>
            <AdminButton
              type="button"
              disabled={returnActionLoading}
              onClick={handleConfirmReturnSubmit}
            >
              {returnActionLoading ? 'Đang xử lý...' : 'Xác nhận'}
            </AdminButton>
          </>
        }
      >
        {confirmReturnAction && (
          <p className="text-sm text-gray-700 leading-relaxed">
            {confirmReturnAction.kind === 'approve' &&
              'Bạn có chắc chắn đồng ý cho khách hàng hoàn hàng đơn này? Sau khi duyệt, khách hàng sẽ có đúng 168 giờ (7 ngày) để cập nhật địa chỉ và lịch shipper đến lấy hàng.'}
            {confirmReturnAction.kind === 'picked_up' &&
              'Xác nhận shipper đã lấy được hàng hoàn từ khách? Từ bước này khách hàng sẽ không thể tự hủy yêu cầu hoàn hàng nữa.'}
            {confirmReturnAction.kind === 'received' &&
              'Xác nhận cửa hàng đã nhận lại đầy đủ hàng trả về? Hệ thống sẽ tự động cộng hoàn số lượng sản phẩm trong đơn vào kho ngay lập tức.'}
          </p>
        )}
      </AdminModal>

      {/* Modal từ chối hoàn hàng bắt buộc nhập lý do */}
      <AdminModal
        open={Boolean(rejectTarget)}
        onClose={() => !returnActionLoading && setRejectTarget(null)}
        disableClose={returnActionLoading}
        size="sm"
        title={`Từ chối hoàn hàng (${rejectTarget?.orderCode || ''})`}
        description="Vui lòng nhập lý do từ chối để thông báo rõ cho khách hàng."
        onSubmit={handleRejectSubmit}
        footer={
          <>
            <AdminButton
              type="button"
              variant="ghost"
              disabled={returnActionLoading}
              onClick={() => setRejectTarget(null)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={returnActionLoading}>
              {returnActionLoading ? 'Đang xử lý...' : 'Xác nhận từ chối'}
            </AdminButton>
          </>
        }
      >
        <div className="text-sm">
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Lý do từ chối hoàn hàng *
          </label>
          <textarea
            rows={3}
            required
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Ví dụ: Sản phẩm đã qua sử dụng / quá hạn đổi trả..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none focus:border-gray-900"
          />
        </div>
      </AdminModal>

      {/* Modal nhập số tiền hoàn trả */}
      <AdminModal
        open={Boolean(refundTarget)}
        onClose={() => !returnActionLoading && setRefundTarget(null)}
        disableClose={returnActionLoading}
        size="md"
        title={`Hoàn tiền đơn hàng (${refundTarget?.order.order_code || ''})`}
        description="Nhập số tiền thực hoàn và ghi chú chuyển khoản (có thể trừ phí ship nếu có)."
        onSubmit={handleRefundSubmit}
        footer={
          <>
            <AdminButton
              type="button"
              variant="ghost"
              disabled={returnActionLoading}
              onClick={() => setRefundTarget(null)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={returnActionLoading}>
              {returnActionLoading ? 'Đang xử lý...' : 'Xác nhận đã hoàn tiền'}
            </AdminButton>
          </>
        }
      >
        {refundTarget && (
          <div className="space-y-4 text-sm">
            <div className="bg-gray-50 p-3 rounded text-xs space-y-1">
              <p>
                <strong>Tổng giá trị đơn:</strong> {formatVnd(refundTarget.order.total_amount)}
              </p>
              <p>
                <strong>Tài khoản khách nhận tiền:</strong> {refundTarget.ret.bank_name || '—'} ·{' '}
                {refundTarget.ret.bank_account_number || '—'} ·{' '}
                {refundTarget.ret.bank_account_holder || '—'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Số tiền hoàn (VNĐ) *
              </label>
              <input
                type="number"
                min={1}
                max={refundTarget.order.total_amount}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none focus:border-gray-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Ghi chú hoàn tiền (mã giao dịch, lý do trừ phí...)
              </label>
              <textarea
                rows={2}
                value={refundNote}
                onChange={(e) => setRefundNote(e.target.value)}
                placeholder="VD: Đã chuyển khoản qua Vietcombank (mã GD ...)"
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none focus:border-gray-900"
              />
            </div>
          </div>
        )}
      </AdminModal>
    </div>
  )
}
