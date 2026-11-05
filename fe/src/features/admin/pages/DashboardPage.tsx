import { useState } from 'react'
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
import { PageHeading } from '../components/PageHeading'
import { ConnectionNote } from '../components/ConnectionNote'
import { AdminButton } from '../components/AdminButton'
import { INSPIRATION_IMAGE } from '../types/admin.types'

const METRICS = [
  { label: 'Tổng doanh thu', icon: Wallet, unit: 'VNĐ' },
  { label: 'Tổng đơn hàng', icon: ShoppingBag, unit: 'đơn hàng' },
  { label: 'Sản phẩm', icon: Package, unit: 'sản phẩm' },
  { label: 'Khách hàng', icon: Users, unit: 'khách hàng' },
] as const

const SETUP_STEPS = [
  {
    title: 'Thêm sản phẩm đầu tiên',
    desc: 'Đưa bộ sưu tập của bạn lên kệ',
    path: '/admin/products',
  },
  {
    title: 'Tùy chỉnh giao diện',
    desc: 'Kể câu chuyện thương hiệu',
    path: '/admin/appearance',
  },
  {
    title: 'Hoàn thiện nội dung',
    desc: 'Thông tin & chính sách cửa hàng',
    path: '/admin/pages',
  },
] as const

export function DashboardPage() {
  const [period, setPeriod] = useState('30 ngày qua')
  const [metric, setMetric] = useState('Doanh thu')
  const [notice, setNotice] = useState('')

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="KHÔNG GIAN QUẢN TRỊ"
        title="Tổng quan cửa hàng"
        description="Chào ngày mới, cùng chăm chút cho cửa hàng của bạn."
        actions={
          <>
            <div className="select-wrap">
              <CalendarDays size={16} />
              <select
                aria-label="Khoảng thời gian"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                {['Hôm nay', '7 ngày qua', '30 ngày qua', '90 ngày qua', 'Năm nay'].map(
                  (x) => (
                    <option key={x}>{x}</option>
                  ),
                )}
              </select>
              <ChevronDown size={14} />
            </div>
            <AdminButton
              variant="outline"
              onClick={() => setNotice('Chưa có dữ liệu để xuất báo cáo.')}
            >
              <Download /> Xuất báo cáo
            </AdminButton>
          </>
        }
      />

      <ConnectionNote
        action={
          <AdminButton variant="link" to="/admin/settings">
            Thiết lập <ArrowRight />
          </AdminButton>
        }
      >
        Cửa hàng chưa kết nối dữ liệu{' '}
        <span className="note-extra">— Các chỉ số sẽ xuất hiện khi có dữ liệu thực.</span>
      </ConnectionNote>

      {notice && (
        <div role="status" className="inline-notice">
          {notice}
          <AdminButton
            size="icon"
            variant="ghost"
            aria-label="Đóng thông báo"
            onClick={() => setNotice('')}
          >
            ×
          </AdminButton>
        </div>
      )}

      <div className="metrics-grid">
        {METRICS.map((m) => (
          <div className="metric-card" key={m.label}>
            <div className="metric-top">
              <span>{m.label}</span>
              <span className="metric-icon">
                <m.icon size={19} />
              </span>
            </div>
            <div className="metric-value">
              — <span>{m.unit}</span>
            </div>
            <div className="metric-bottom">
              <span className="tiny-dash">—</span> Chưa có dữ liệu
              <span className="metric-period">{period.toLowerCase()}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="overview-middle">
        <section className="chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Hiệu quả kinh doanh</h2>
              <p>Doanh thu và đơn hàng theo thời gian</p>
            </div>
            <div className="segmented">
              {['Doanh thu', 'Đơn hàng'].map((x) => (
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

          <div className="chart-legend">
            <span>
              <i className="legend-current" />
              {metric}
            </span>
            <span>
              <i className="legend-previous" />
              Kỳ trước
            </span>
            <span className="chart-unit">
              {metric === 'Doanh thu' ? 'Đơn vị: VNĐ' : 'Đơn vị: đơn hàng'}
            </span>
          </div>

          <div className="empty-chart">
            <div className="chart-y">
              <span>—</span>
              <span>—</span>
              <span>—</span>
              <span>—</span>
            </div>
            <div className="chart-grid">
              <div />
              <div />
              <div />
              <div />
              <div className="chart-empty-message">
                <span className="empty-icon">
                  <ChartNoAxesCombined size={24} />
                </span>
                <strong>Chưa có dữ liệu {metric.toLowerCase()}</strong>
                <p>Dữ liệu sẽ được cập nhật khi cửa hàng có đơn hàng.</p>
              </div>
            </div>
          </div>
          <div className="chart-x">
            <span>Đầu kỳ</span>
            <span>{period}</span>
            <span>Cuối kỳ</span>
          </div>
        </section>

        <section className="getting-started">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">BẮT ĐẦU TỪ NHỮNG ĐIỀU NHỎ</span>
              <h2>Sẵn sàng cho cửa hàng</h2>
            </div>
            <Store size={21} />
          </div>
          <p>Hoàn thiện cửa hàng theo cách của bạn.</p>
          <div className="setup-progress">
            <span>Thiết lập cửa hàng</span>
            <span>0 / 3</span>
          </div>
          <div className="progress-track">
            <span />
          </div>
          {SETUP_STEPS.map((s, i) => (
            <Link to={s.path} key={s.path} className="setup-item">
              <span className="setup-number">{i + 1}</span>
              <span>
                <strong>{s.title}</strong>
                <small>{s.desc}</small>
              </span>
              <ArrowUpRight size={17} />
            </Link>
          ))}
          <div className="setup-bottom">
            <CircleCheck size={15} /> Một khởi đầu tốt, một hành trình dài.
          </div>
        </section>
      </div>

      <div className="overview-bottom">
        <section className="orders-panel">
          <div className="panel-heading">
            <div>
              <h2>Đơn hàng mới nhất</h2>
              <p>Những đơn hàng gần đây của cửa hàng</p>
            </div>
            <AdminButton variant="link" to="/admin/orders">
              Xem tất cả <ArrowUpRight />
            </AdminButton>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {['MÃ ĐƠN HÀNG', 'KHÁCH HÀNG', 'TRẠNG THÁI', 'TỔNG TIỀN'].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
            </table>
          </div>
          <div className="empty-orders">
            <span className="empty-icon">
              <ShoppingBag size={25} />
            </span>
            <strong>Chưa có đơn hàng nào</strong>
            <p>Đơn hàng mới sẽ được hiển thị tại đây.</p>
          </div>
          <div className="panel-footer">
            <span>Chưa có dữ liệu đơn hàng</span>
            <span>
              <RefreshCw size={12} /> Chờ cập nhật
            </span>
          </div>
        </section>

        <section className="bestseller-panel">
          <div className="panel-heading">
            <div>
              <h2>Sản phẩm bán chạy</h2>
              <p>Những thiết kế được yêu thích nhất</p>
            </div>
            <AdminButton variant="ghost" size="icon" to="/admin/reports" aria-label="Xem báo cáo sản phẩm">
              <ArrowUpRight />
            </AdminButton>
          </div>
          <div className="bestseller-empty">
            <span className="empty-icon">
              <Boxes size={25} />
            </span>
            <strong>Chưa có sản phẩm bán chạy</strong>
            <p>Thứ hạng sẽ xuất hiện khi có doanh số.</p>
            <AdminButton to="/admin/products" variant="outline">
              <Plus />
              Thêm sản phẩm
            </AdminButton>
          </div>
        </section>
      </div>

      <section className="collection-banner">
        <img
          src={INSPIRATION_IMAGE}
          alt="Bộ sưu tập thời trang MUJI"
          width={1536}
          height={768}
          loading="lazy"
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
          <Circle size={7} /> KHÔNG GIAN SÁNG TẠO
        </div>
      </section>
    </main>
  )
}
