//fe/src/features/admin/pages/OrderManagementPage.tsx
import { useState } from 'react'
import { ShoppingBag, Search } from 'lucide-react'
import { formatVnd } from '@/utils/format'

// Dữ liệu mẫu đơn hàng ban đầu cho Admin
const INITIAL_ORDERS = [
  {
    id: 101,
    code: 'ORD-202611-001',
    customer_name: 'Nguyễn Văn An',
    phone: '0912345678',
    total_amount: 598000,
    items_count: 2,
    status: 'PENDING', // PENDING, SHIPPING, COMPLETED, CANCELLED
    created_at: '2026-11-29 10:15',
    payment_method: 'COD'
  },
  {
    id: 102,
    code: 'ORD-202611-002',
    customer_name: 'Trần Thị Mai',
    phone: '0988776655',
    total_amount: 1250000,
    items_count: 4,
    status: 'SHIPPING',
    created_at: '2026-11-29 14:30',
    payment_method: 'VNPAY'
  },
  {
    id: 103,
    code: 'ORD-202611-003',
    customer_name: 'Lê Hoàng Long',
    phone: '0903112233',
    total_amount: 350000,
    items_count: 1,
    status: 'COMPLETED',
    created_at: '2026-11-28 09:20',
    payment_method: 'COD'
  }
]

export function OrderManagementPage() {
  const [orders, setOrders] = useState(INITIAL_ORDERS)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')

  const handleStatusChange = (orderId: number, newStatus: string) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: newStatus } : o))
  }

  const filtered = orders.filter(o => {
    const matchSearch = o.code.toLowerCase().includes(search.toLowerCase()) ||
      o.customer_name.toLowerCase().includes(search.toLowerCase()) ||
      o.phone.includes(search)
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter
    return matchSearch && matchStatus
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
        return null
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
            Theo dõi, duyệt đơn và cập nhật trạng thái giao hàng
          </p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-col md:flex-row gap-4 justify-between items-center">
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {['ALL', 'PENDING', 'SHIPPING', 'COMPLETED', 'CANCELLED'].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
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
            placeholder="Tìm theo mã đơn, khách hàng..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {filtered.length === 0 ? (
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
                  <th className="py-3 px-4 text-right">Chuyển trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(order => (
                  <tr key={order.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-gray-900">
                      {order.code}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-gray-900">{order.customer_name}</p>
                      <p className="text-xs text-gray-400">{order.phone}</p>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-500">
                      {order.created_at}
                    </td>
                    <td className="py-3 px-4 font-semibold text-gray-900">
                      {formatVnd(order.total_amount)}
                      <span className="block text-[11px] text-gray-400 font-normal">
                        ({order.items_count} món)
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-mono font-medium bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                        {order.payment_method}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {getStatusBadge(order.status)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={order.status}
                        onChange={e => handleStatusChange(order.id, e.target.value)}
                        className="text-xs border border-gray-300 rounded px-2 py-1 outline-none focus:border-gray-900 bg-white"
                      >
                        <option value="PENDING">Chờ duyệt</option>
                        <option value="SHIPPING">Đang giao</option>
                        <option value="COMPLETED">Hoàn thành</option>
                        <option value="CANCELLED">Hủy đơn</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
