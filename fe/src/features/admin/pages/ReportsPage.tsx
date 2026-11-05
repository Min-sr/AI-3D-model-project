import { useState } from 'react'
import { ChevronDown, Download, ChartNoAxesCombined } from 'lucide-react'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'

const REPORT_PANELS = [
  'Doanh thu & đơn hàng',
  'Sản phẩm bán chạy',
  'Tồn kho thấp & hết hàng',
  'Thống kê theo danh mục',
] as const

export function ReportsPage() {
  const [period, setPeriod] = useState('30 ngày qua')
  const [notice, setNotice] = useState('')

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="HIỂU CỬA HÀNG CỦA BẠN"
        title="Báo cáo & thống kê"
        description="Góc nhìn rõ ràng về hoạt động kinh doanh."
        actions={
          <>
            <div className="select-wrap">
              <select
                aria-label="Kỳ báo cáo"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option>7 ngày qua</option>
                <option>30 ngày qua</option>
                <option>90 ngày qua</option>
                <option>Năm nay</option>
              </select>
              <ChevronDown size={15} />
            </div>
            <AdminButton
              variant="outline"
              onClick={() => setNotice('Chưa có dữ liệu để xuất báo cáo.')}
            >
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

      <div className="reports-grid">
        {REPORT_PANELS.map((t) => (
          <section className="report-panel" key={t}>
            <div className="panel-heading">
              <h2>{t}</h2>
              <span className="subtle-badge">{period}</span>
            </div>
            <div className="management-empty">
              <span className="empty-icon">
                <ChartNoAxesCombined />
              </span>
              <h3>Chưa có dữ liệu báo cáo</h3>
              <p>Kết nối dữ liệu cửa hàng để xem thống kê thực.</p>
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
