import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Download,
  Wallet,
  ShoppingBag,
  Package,
  Users,
  ChartNoAxesCombined,
  ArrowRight,
  Plus,
  Circle,
  CircleCheck,
  Boxes,
  Store,
  RefreshCw,
} from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { exportToCsv } from '@/utils/csv'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { adminApi, type DashboardStats } from '../services/adminApi'

const PERIOD_DAYS: Record<string, number> = {
  'Hôm nay': 1,
  '7 ngày qua': 7,
  '30 ngày qua': 30,
  '90 ngày qua': 90,
  'Năm nay': 365,
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ duyệt',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

export function DashboardPage() {
  const showSuccess = useUIStore((s) => s.showSuccess)

  const [period, setPeriod] = useState('30 ngày qua')
  const [metric, setMetric] = useState<'Doanh thu' | 'Đơn hàng'>('Doanh thu')
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)

  const days = PERIOD_DAYS[period] ?? 30

  useEffect(() => {
    let cancelled = false
    adminApi
      .getDashboard(days)
      .then((data) => {
        if (!cancelled) setStats(data)
      })
      .catch((err) => {
        console.error('Lỗi tải dashboard:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [days])

  const handleExportCsv = () => {
    if (!stats) return
    exportToCsv(
      `dashboard-${stats.days}ngay.csv`,
      ['Chi so', 'Gia tri'],
      [
        ['Khoang thoi gian (ngay)', stats.days],
        ['Tong doanh thu (VND)', stats.total_revenue],
        ['Tong don hang', stats.total_orders],
        ['San pham dang ban', stats.active_products],
        ['Khach hang', stats.total_customers],
      ]
    )
    showSuccess(`Đã xuất báo cáo tổng quan (${stats.days} ngày) ra file CSV!`)
  }

  const metricCards = [
    {
      label: 'Tổng doanh thu',
      icon: Wallet,
      value: stats ? formatVnd(stats.total_revenue) : '—',
      sub: period.toLowerCase(),
    },
    {
      label: 'Tổng đơn hàng',
      icon: ShoppingBag,
      value: stats ? String(stats.total_orders) : '—',
      sub: 'đơn hàng',
    },
    {
      label: 'Sản phẩm',
      icon: Package,
      value: stats ? `${stats.active_products}/${stats.total_products}` : '—',
      sub: 'đang hiển thị',
    },
    {
      label: 'Khách hàng',
      icon: Users,
      value: stats ? String(stats.total_customers) : '—',
      sub: 'tài khoản',
    },
  ]

  const setupSteps = [
    {
      title: 'Thêm sản phẩm đầu tiên',
      desc: 'Đưa bộ sưu tập của bạn lên kệ',
      path: '/admin/products',
      done: (stats?.total_products ?? 0) > 0,
    },
    {
      title: 'Tùy chỉnh giao diện',
      desc: 'Kể câu chuyện thương hiệu',
      path: '/admin/appearance',
      done: Boolean(stats?.has_appearance_config),
    },
    {
      title: 'Hoàn thiện nội dung',
      desc: 'Thông tin & chính sách cửa hàng',
      path: '/admin/pages',
      done: (stats?.published_pages ?? 0) > 0,
    },
  ]
  const doneCount = setupSteps.filter((s) => s.done).length
  const series = stats?.revenue_series || []
  const maxSeriesValue = Math.max(
    1,
    ...series.map((p) => (metric === 'Doanh thu' ? p.revenue : p.orders_count)),
  )

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="KHÔNG GIAN QUẢN TRỊ"
        title="Tổng quan cửa hàng"
        description="Theo dõi doanh thu, đơn hàng và hoạt động kinh doanh theo thời gian thực."
        actions={
          <>
            <div className="select-wrap">
              <CalendarDays size={16} />
              <CustomSelect
                variant="inline"
                hideChevron
                aria-label="Khoảng thời gian"
                value={period}
                onChange={(e) => {
                  setLoading(true)
                  setPeriod(e.target.value)
                }}
              >
                {Object.keys(PERIOD_DAYS).map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </CustomSelect>
              <ChevronDown size={14} />
            </div>
            <AdminButton variant="outline" onClick={handleExportCsv} disabled={!stats}>
              <Download /> Xuất báo cáo
            </AdminButton>
          </>
        }
      />

      <div className="metrics-grid">
        {metricCards.map((m) => (
          <div className="metric-card" key={m.label}>
            <div className="metric-top">
              <span>{m.label}</span>
              <span className="metric-icon">
                <m.icon size={19} />
              </span>
            </div>
            <div className="metric-value">{loading ? '...' : m.value}</div>
            <div className="metric-bottom">
              <span>Dữ liệu thực</span>
              <span className="metric-period">{m.sub}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-4">
        <section className="chart-panel xl:col-span-2 min-w-0">
          <div className="panel-heading">
            <div>
              <h2>Hiệu quả kinh doanh</h2>
              <p>
                {days === 1
                  ? 'Doanh thu và đơn hàng hôm nay theo giờ'
                  : `Doanh thu và đơn hàng trong ${period.toLowerCase()}`}
              </p>
            </div>
            <div className="segmented">
              {(['Doanh thu', 'Đơn hàng'] as const).map((x) => (
                <AdminButton
                  key={x}
                  variant="ghost"
                  className={metric === x ? 'selected' : ''}
                  onClick={() => setMetric(x)}
                >
                  {x}
                </AdminButton>
              ))}
            </div>
          </div>

          {series.length === 0 ? (
            <div className="empty-chart">
              <div className="chart-grid">
                <div className="chart-empty-message">
                  <span className="empty-icon">
                    <ChartNoAxesCombined size={24} />
                  </span>
                  <strong>Chưa có dữ liệu {metric.toLowerCase()} trong {period.toLowerCase()}</strong>
                  <p>Biểu đồ sẽ hiển thị khi cửa hàng phát sinh đơn hàng.</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              <div
                className={`h-52 flex items-end border-b border-gray-200 pb-3 px-2 ${
                  series.length > 60 ? 'gap-px' : series.length > 14 ? 'gap-1' : 'gap-3'
                }`}
              >
                {series.map((pt) => {
                  const val = metric === 'Doanh thu' ? pt.revenue : pt.orders_count
                  const pct = val > 0 ? Math.max(8, Math.round((val / maxSeriesValue) * 100)) : 2
                  return (
                    <div key={pt.label} className="flex-1 min-w-0 flex flex-col items-center gap-1.5 h-full justify-end">
                      {series.length <= 14 && val > 0 && (
                        <span className="text-[10px] text-gray-500 font-medium truncate max-w-full">
                          {metric === 'Doanh thu' ? formatVnd(val) : `${val}`}
                        </span>
                      )}
                      <div
                        className={`w-full max-w-[42px] rounded-t transition-all ${
                          val > 0 ? 'bg-[#7f0019]' : 'bg-gray-200'
                        }`}
                        style={{ height: `${pct}%` }}
                        title={`${pt.label}: ${metric === 'Doanh thu' ? formatVnd(val) : `${val} đơn`}`}
                      />
                    </div>
                  )
                })}
              </div>
              {series.length <= 14 ? (
                <div className="flex gap-3 px-2 pt-2">
                  {series.map((pt) => (
                    <div key={pt.label} className="flex-1 min-w-0 text-center text-xs text-gray-500 truncate">
                      {pt.label}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex justify-between px-2 pt-2 text-[11px] text-gray-500">
                  {[0, 1, 2, 3, 4, 5].map((tick) => {
                    const idx = Math.round((tick * (series.length - 1)) / 5)
                    return <span key={tick}>{series[idx]?.label}</span>
                  })}
                </div>
              )}
            </div>
          )}
        </section>

        <section className="getting-started min-w-0">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">TIẾN ĐỘ THIẾT LẬP</span>
              <h2>Sẵn sàng cho cửa hàng</h2>
            </div>
            <Store size={21} />
          </div>
          <p>Trạng thái hoàn thiện dữ liệu cửa hàng.</p>
          <div className="setup-progress">
            <span>Thiết lập cửa hàng</span>
            <span>{doneCount} / 3</span>
          </div>
          <div className="progress-track">
            <span style={{ width: `${Math.round((doneCount / 3) * 100)}%`, display: 'block', height: '100%', background: '#7f0019' }} />
          </div>
          {setupSteps.map((s, i) => (
            <Link to={s.path} key={s.path} className="setup-item">
              <span className="setup-number">{s.done ? '✓' : i + 1}</span>
              <span>
                <strong>{s.title}</strong>
                <small>{s.desc}</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>
          ))}
          <div className="setup-bottom">
            <CircleCheck size={15} /> Đã kết nối dữ liệu PostgreSQL thực.
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 mb-4">
        <section className="orders-panel xl:col-span-3 min-w-0">
          <div className="panel-heading">
            <div>
              <h2>Đơn hàng mới nhất</h2>
              <p>Những đơn hàng gần đây của cửa hàng</p>
            </div>
            <AdminButton variant="link" to="/admin/orders">
              Xem tất cả <ArrowUpRight />
            </AdminButton>
          </div>
          {!stats || stats.recent_orders.length === 0 ? (
            <div className="empty-orders">
              <span className="empty-icon">
                <ShoppingBag size={25} />
              </span>
              <strong>Chưa có đơn hàng nào</strong>
              <p>Đơn hàng mới sẽ được hiển thị tại đây.</p>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {['MÃ ĐƠN HÀNG', 'KHÁCH HÀNG', 'TRẠNG THÁI', 'TỔNG TIỀN'].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.recent_orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="font-mono font-semibold">{ord.order_code}</td>
                      <td>{ord.customer_name}</td>
                      <td>{STATUS_LABELS[ord.status] || ord.status}</td>
                      <td className="font-semibold">{formatVnd(ord.total_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="panel-footer">
            <span>{stats ? `${stats.recent_orders.length} đơn gần nhất` : 'Đang tải...'}</span>
            <span>
              <RefreshCw size={12} /> Dữ liệu thực
            </span>
          </div>
        </section>

        <section className="bestseller-panel xl:col-span-2 min-w-0">
          <div className="panel-heading">
            <div>
              <h2>Sản phẩm bán chạy</h2>
              <p>Top sản phẩm trong {period.toLowerCase()}</p>
            </div>
            <AdminButton variant="ghost" size="icon" to="/admin/reports" aria-label="Xem báo cáo sản phẩm">
              <ArrowUpRight />
            </AdminButton>
          </div>
          {!stats || stats.bestsellers.length === 0 ? (
            <div className="bestseller-empty">
              <span className="empty-icon">
                <Boxes size={25} />
              </span>
              <strong>Chưa có sản phẩm bán chạy</strong>
              <p>Thứ hạng sẽ xuất hiện khi có đơn hàng.</p>
              <AdminButton to="/admin/products" variant="outline">
                <Plus />
                Thêm sản phẩm
              </AdminButton>
            </div>
          ) : (
            <ul className="divide-y divide-gray-100 mt-3">
              {stats.bestsellers.map((item, idx) => (
                <li key={`${item.product_name}-${idx}`} className="py-2.5 flex items-center gap-3 text-sm">
                  <span className="w-6 h-6 rounded-full bg-gray-100 text-gray-700 text-xs font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  {item.product_image && (
                    <img
                      src={item.product_image}
                      alt={item.product_name}
                      className="w-9 h-11 object-cover rounded bg-gray-100 shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 truncate">{item.product_name}</p>
                    <p className="text-xs text-gray-400">Đã bán: {item.units_sold}</p>
                  </div>
                  <span className="font-semibold text-[#7f0019] text-xs">{formatVnd(item.revenue)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section
        className="collection-banner"
        style={{
          background:
            'linear-gradient(135deg, #27221f 0%, #3a312c 48%, #7f0019 100%)',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'radial-gradient(circle at 82% 28%, rgba(255,255,255,0.12) 0%, transparent 45%), linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 48px 48px, 48px 48px',
          }}
        />
        <div className="collection-copy">
          <span>MUJI · YOUR BRAND, YOUR STORY</span>
          <h2>
            Một cửa hàng.
            <br />
            Dấu ấn của riêng bạn.
          </h2>
          <AdminButton to="/admin/appearance" variant="outline">
            Chăm chút giao diện <ArrowRight />
          </AdminButton>
        </div>
        <div className="banner-caption">
          <Circle size={7} /> KHÔNG GIAN SÁNG TẠO MUJI
        </div>
      </section>
    </main>
  )
}
