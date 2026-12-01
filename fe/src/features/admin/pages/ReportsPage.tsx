import { useEffect, useState } from 'react'
import { ChevronDown, Download, Loader2 } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { adminApi, type AdminReportsData } from '../services/adminApi'

const PERIOD_DAYS: Record<string, number> = {
  '7 ngày qua': 7,
  '30 ngày qua': 30,
  '90 ngày qua': 90,
  'Năm nay': 365,
}

const STATUS_NAMES: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

export function ReportsPage() {
  const [period, setPeriod] = useState('30 ngày qua')
  const [data, setData] = useState<AdminReportsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')

  const days = PERIOD_DAYS[period] ?? 30

  useEffect(() => {
    let cancelled = false
    adminApi
      .getReports(days)
      .then((res) => {
        if (!cancelled) {
          setData(res)
          setNotice('')
        }
      })
      .catch((err) => {
        console.error('Lỗi tải báo cáo:', err)
        if (!cancelled) setNotice('Không thể tải dữ liệu báo cáo.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [days])

  const handleExport = () => {
    if (!data) return
    const lines = [
      ['Trang thai', 'So don', 'Tong tien (VND)'],
      ...data.revenue_by_status.map((s) => [
        STATUS_NAMES[s.status] || s.status,
        String(s.orders_count),
        String(s.total_amount),
      ]),
    ]
    const csv = lines.map((r) => r.join(',')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bao-cao-${days}ngay.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="HIỂU CỬA HÀNG CỦA BẠN"
        title="Báo cáo & thống kê"
        description="Số liệu doanh thu, sản phẩm bán chạy, tồn kho thấp và danh mục."
        actions={
          <>
            <div className="select-wrap">
              <select
                aria-label="Kỳ báo cáo"
                value={period}
                onChange={(e) => {
                  setLoading(true)
                  setPeriod(e.target.value)
                }}
              >
                {Object.keys(PERIOD_DAYS).map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </div>
            <AdminButton variant="outline" onClick={handleExport} disabled={!data}>
              <Download />
              Xuất báo cáo
            </AdminButton>
          </>
        }
      />

      {notice && (
        <div className="inline-notice" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center text-gray-500 text-sm">
          <Loader2 className="animate-spin inline-block mr-2" /> Đang tổng hợp báo cáo...
        </div>
      ) : (
        <div className="reports-grid">
          {/* 1. Doanh thu & đơn hàng */}
          <section className="report-panel">
            <div className="panel-heading">
              <h2>Doanh thu & đơn hàng</h2>
              <span className="subtle-badge">{period}</span>
            </div>
            <div className="mt-4 space-y-2.5">
              {(data?.revenue_by_status || []).map((row) => (
                <div
                  key={row.status}
                  className="flex items-center justify-between text-sm py-2 border-b border-gray-100 last:border-0"
                >
                  <span className="font-medium text-gray-800">
                    {STATUS_NAMES[row.status] || row.status}
                  </span>
                  <div className="text-right">
                    <span className="font-semibold text-gray-900 mr-3">{row.orders_count} đơn</span>
                    <span className="text-xs text-[#7f0019] font-semibold">
                      {formatVnd(row.total_amount)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Sản phẩm bán chạy */}
          <section className="report-panel">
            <div className="panel-heading">
              <h2>Sản phẩm bán chạy</h2>
              <span className="subtle-badge">{period}</span>
            </div>
            {!data || data.top_products.length === 0 ? (
              <p className="text-sm text-gray-400 py-8 text-center">Chưa có sản phẩm bán ra trong kỳ.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {data.top_products.map((p, idx) => (
                  <div
                    key={`${p.product_name}-${idx}`}
                    className="flex items-center justify-between text-sm py-2 border-b border-gray-100 last:border-0"
                  >
                    <span className="truncate pr-3 text-gray-800">
                      #{idx + 1} {p.product_name}
                    </span>
                    <div className="text-right shrink-0">
                      <span className="text-xs text-gray-500 mr-2">{p.units_sold} cái</span>
                      <span className="font-semibold text-[#7f0019]">{formatVnd(p.revenue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Tồn kho thấp & hết hàng */}
          <section className="report-panel">
            <div className="panel-heading">
              <h2>Tồn kho thấp & hết hàng</h2>
              <span className="subtle-badge">Stock ≤ 5</span>
            </div>
            {!data || data.low_stock_variants.length === 0 ? (
              <p className="text-sm text-gray-400 py-8 text-center">Không có biến thể sắp hết hàng.</p>
            ) : (
              <div className="mt-4 space-y-2">
                {data.low_stock_variants.map((v) => (
                  <div
                    key={v.variant_id}
                    className="flex items-center justify-between text-xs py-2 border-b border-gray-100 last:border-0"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium text-gray-900 truncate">{v.product_name}</p>
                      <p className="text-gray-400">
                        {v.color} / {v.size} · SKU: {v.sku}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-bold shrink-0 ${
                        v.stock <= 0 ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      Còn {v.stock}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Thống kê theo danh mục */}
          <section className="report-panel">
            <div className="panel-heading">
              <h2>Thống kê theo danh mục</h2>
              <span className="subtle-badge">Hiện tại</span>
            </div>
            <div className="mt-4 space-y-2">
              {(data?.category_breakdown || []).map((c) => (
                <div
                  key={c.category_id}
                  className="flex items-center justify-between text-sm py-2 border-b border-gray-100 last:border-0"
                >
                  <span className="text-gray-800">{c.category_name}</span>
                  <span className="text-xs text-gray-500">
                    <strong className="text-gray-900">{c.products_count}</strong> SP · Tồn:{' '}
                    <strong className="text-gray-900">{c.total_stock}</strong>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
