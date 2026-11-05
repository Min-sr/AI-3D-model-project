import { useState } from 'react'
import { Search, Plus, ChevronDown, SlidersHorizontal, Download } from 'lucide-react'
import type { ManagementKind } from '../types/admin.types'
import { MANAGEMENT_CONFIGS } from '../types/admin.types'
import { PageHeading } from '../components/PageHeading'
import { ConnectionNote } from '../components/ConnectionNote'
import { AdminButton } from '../components/AdminButton'
import { EntityEditor } from '../components/EntityEditor'

type ManagementPageProps = {
  kind: ManagementKind
}

export function ManagementPage({ kind }: ManagementPageProps) {
  const config = MANAGEMENT_CONFIGS[kind]
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Tất cả trạng thái')
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const canCreate = ['products', 'categories', 'pages'].includes(kind)

  const filterLabel =
    kind === 'orders' ? 'Chờ xử lý' : kind === 'pages' ? 'Đã xuất bản' : 'Đang hiển thị'

  return (
    <main className="page-content">
      <PageHeading
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.subtitle}
        actions={
          <>
            <AdminButton
              variant="outline"
              onClick={() => setNotice('Chưa có dữ liệu để xuất.')}
            >
              <Download />
              Xuất dữ liệu
            </AdminButton>
            {canCreate && (
              <AdminButton onClick={() => setOpen(true)}>
                <Plus />
                Thêm {config.singular}
              </AdminButton>
            )}
          </>
        }
      />

      <ConnectionNote>
        Chưa kết nối dữ liệu cửa hàng. Chưa có {config.singular} được tải về.
      </ConnectionNote>

      {notice && (
        <div className="inline-notice" role="status">
          {notice}
        </div>
      )}

      <section className="management-panel">
        <div className="management-toolbar">
          <div className="filter-tabs">
            <AdminButton variant="ghost" className="selected">
              Tất cả <span>—</span>
            </AdminButton>
            {kind !== 'customers' && (
              <AdminButton
                variant="ghost"
                onClick={() =>
                  setFilter(filter === filterLabel ? 'Tất cả trạng thái' : filterLabel)
                }
              >
                {filterLabel}
              </AdminButton>
            )}
          </div>

          <div className="filter-tools">
            <div className="table-search">
              <Search size={16} />
              <input
                placeholder={`Tìm kiếm ${config.singular}...`}
                aria-label={`Tìm kiếm ${config.singular}`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="select-wrap">
              <SlidersHorizontal size={15} />
              <select
                aria-label="Lọc trạng thái"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option>Tất cả trạng thái</option>
                <option>Đang hiển thị</option>
                <option>Bản nháp</option>
                <option>Đã ẩn</option>
              </select>
              <ChevronDown size={14} />
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {config.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
          </table>
        </div>

        <div className="management-empty">
          <span className="empty-icon large">
            <config.icon size={30} />
          </span>
          <h2>
            {query ? `Không tìm thấy “${query}”` : `Chưa có ${config.singular}`}
          </h2>
          <p>
            {query
              ? 'Thử một từ khóa khác hoặc xóa bộ lọc.'
              : `Danh sách ${config.singular} sẽ xuất hiện khi kết nối dữ liệu cửa hàng.`}
          </p>
          {canCreate && (
            <AdminButton onClick={() => setOpen(true)}>
              <Plus />
              Thêm {config.singular} đầu tiên
            </AdminButton>
          )}
          {query && (
            <AdminButton
              variant="outline"
              onClick={() => {
                setQuery('')
                setFilter('Tất cả trạng thái')
              }}
            >
              Xóa bộ lọc
            </AdminButton>
          )}
        </div>

        <div className="panel-footer">
          <span>0 kết quả</span>
          <div className="pagination">
            <span>10 / trang</span>
            <AdminButton size="icon" variant="outline" disabled aria-label="Trang trước">
              ‹
            </AdminButton>
            <AdminButton size="icon" variant="outline" disabled aria-label="Trang sau">
              ›
            </AdminButton>
          </div>
        </div>
      </section>

      {canCreate && <EntityEditor kind={kind} open={open} onOpenChange={setOpen} />}
    </main>
  )
}
