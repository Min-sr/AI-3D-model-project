//fe/src/features/admin/pages/ManagementPage.tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Check, Edit3, Plus, Search, Trash2 } from 'lucide-react'
import type { ManagementKind } from '../types/admin.types'
import { MANAGEMENT_CONFIGS } from '../types/admin.types'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { Modal } from '../../../components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { useUIStore } from '@/stores/uiStore'
import { adminApi, type CmsPageItem } from '../services/adminApi'

const toPageSlug = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

export function ManagementPage({ kind = 'pages' }: { kind?: ManagementKind }) {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

  const config = MANAGEMENT_CONFIGS[kind] ?? MANAGEMENT_CONFIGS.pages
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL')
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<CmsPageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [editData, setEditData] = useState<CmsPageItem | null>(null)

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)

  const [pageTitle, setPageTitle] = useState('')
  const [pageSlug, setPageSlug] = useState('')
  const [pageContent, setPageContent] = useState('')
  const [pageStatus, setPageStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED')
  const [savingPage, setSavingPage] = useState(false)

  const fetchData = async () => {
    try {
      setLoading(true)
      const pages = await adminApi.getPages(true)
      setData(pages)
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    adminApi
      .getPages(true)
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch(console.error)
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [kind])

  const openCreateModal = () => {
    setEditData(null)
    setPageTitle('')
    setPageSlug('')
    setPageContent('')
    setPageStatus('PUBLISHED')
    setOpen(true)
  }

  const openEditModal = (page: CmsPageItem) => {
    setEditData(page)
    setPageTitle(page.title)
    setPageSlug(page.slug)
    setPageContent(page.content)
    setPageStatus(page.status)
    setOpen(true)
  }

  const handleSavePage = async (e: FormEvent) => {
    e.preventDefault()
    if (!pageTitle.trim() || !pageSlug.trim()) {
      showError('Vui lòng nhập đầy đủ tiêu đề và đường dẫn (slug).')
      return
    }
    setSavingPage(true)
    try {
      const payload = {
        title: pageTitle.trim(),
        slug: pageSlug.trim().replace(/^\/+/, ''),
        content: pageContent,
        status: pageStatus,
      }
      if (editData?.id) {
        await adminApi.updatePage(editData.id, payload)
      } else {
        await adminApi.createPage(payload)
      }
      setOpen(false)
      await fetchData()
      showSuccess(editData?.id ? 'Đã cập nhật trang nội dung!' : 'Đã tạo trang nội dung mới!')
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setSavingPage(false)
    }
  }

  const filteredData = data.filter((item) => {
    if (statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false
    }
    const q = query.toLowerCase()
    return (
      item.title.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q)
    )
  })

  const confirmDelete = async () => {
    if (!deleteId) return
    try {
      await adminApi.deletePage(deleteId)
      setIsDeleteModalOpen(false)
      await fetchData()
      showSuccess('Đã xóa mục đã chọn thành công!')
    } catch (err) {
      console.error(err)
      setIsDeleteModalOpen(false)
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow={config.eyebrow}
        title={config.title}
        description={config.subtitle}
        actions={
          <AdminButton onClick={openCreateModal}>
            <Plus /> Thêm {config.singular}
          </AdminButton>
        }
      />

      <section className="management-panel">
        <div className="management-toolbar">
          <div className="filter-tabs">
            <AdminButton
              variant="ghost"
              className={statusFilter === 'ALL' ? 'selected' : ''}
              onClick={() => setStatusFilter('ALL')}
            >
              Tất cả ({data.length})
            </AdminButton>
            <AdminButton
              variant="ghost"
              className={statusFilter === 'PUBLISHED' ? 'selected' : ''}
              onClick={() => setStatusFilter('PUBLISHED')}
            >
              Đã xuất bản ({data.filter((p) => p.status === 'PUBLISHED').length})
            </AdminButton>
            <AdminButton
              variant="ghost"
              className={statusFilter === 'DRAFT' ? 'selected' : ''}
              onClick={() => setStatusFilter('DRAFT')}
            >
              Bản nháp ({data.filter((p) => p.status === 'DRAFT').length})
            </AdminButton>
          </div>
          <div className="filter-tools">
            <div className="table-search">
              <Search size={16} />
              <input
                placeholder="Tìm kiếm..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="min-w-[800px]">
            <thead>
              <tr>
                {config.columns.map((c) => (
                  <th
                    key={c}
                    style={c === 'THAO TÁC' ? { textAlign: 'right' } : undefined}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredData.length === 0 && !loading && (
                <tr>
                  <td colSpan={config.columns.length} style={{ textAlign: 'center', padding: '24px' }}>
                    Chưa có {config.singular} nào
                  </td>
                </tr>
              )}
              {filteredData.map((page) => (
                <tr key={page.id}>
                  <td className="font-semibold text-gray-900">{page.title}</td>
                  <td className="font-mono text-xs text-gray-500">/{page.slug}</td>
                  <td>
                    <span
                      className={`subtle-badge ${
                        page.status === 'PUBLISHED' ? 'text-[#7f0019] bg-[#7f0019]/10' : ''
                      }`}
                    >
                      {page.status === 'PUBLISHED' ? 'Đã xuất bản' : 'Bản nháp'}
                    </span>
                  </td>
                  <td className="text-xs text-gray-500">
                    {new Date(page.updated_at).toLocaleString('vi-VN')}
                  </td>
                  <td className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <AdminButton
                        size="icon"
                        variant="ghost"
                        title="Sửa trang nội dung"
                        onClick={() => openEditModal(page)}
                      >
                        <Edit3 size={15} />
                      </AdminButton>
                      <AdminButton
                        size="icon"
                        variant="ghost"
                        title="Xóa trang nội dung"
                        onClick={() => {
                          setDeleteId(page.id)
                          setIsDeleteModalOpen(true)
                        }}
                      >
                        <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
                      </AdminButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <AdminModal
        open={open}
        onClose={() => !savingPage && setOpen(false)}
        disableClose={savingPage}
        size="lg"
        title={editData ? 'Chỉnh sửa trang nội dung' : 'Thêm trang nội dung'}
        description="Ví dụ slug: about, philosophy, returns, support, privacy, terms..."
        onSubmit={handleSavePage}
        footer={
          <>
            <AdminButton
              variant="ghost"
              type="button"
              disabled={savingPage}
              onClick={() => setOpen(false)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={savingPage}>
              <Check /> {savingPage ? 'Đang lưu...' : 'Lưu trang'}
            </AdminButton>
          </>
        }
      >
        <div className="form-grid">
          <FormField label="Tiêu đề trang *" wide>
            <input
              value={pageTitle}
              onChange={(e) => {
                const val = e.target.value
                setPageTitle(val)
                if (!editData) setPageSlug(toPageSlug(val))
              }}
              placeholder="VD: Câu chuyện thương hiệu"
            />
          </FormField>
          <FormField label="Đường dẫn (slug) *">
            <input
              value={pageSlug}
              onChange={(e) => setPageSlug(e.target.value)}
              placeholder="about"
            />
          </FormField>
          <FormField label="Trạng thái">
            <CustomSelect
              aria-label="Trạng thái trang"
              value={pageStatus}
              onChange={(e) => setPageStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
            >
              <option value="PUBLISHED">Đã xuất bản</option>
              <option value="DRAFT">Bản nháp</option>
            </CustomSelect>
          </FormField>
          <FormField label="Nội dung trang" wide>
            <textarea
              rows={8}
              value={pageContent}
              onChange={(e) => setPageContent(e.target.value)}
              placeholder="Nhập nội dung hiển thị cho khách hàng..."
            />
          </FormField>
        </div>
      </AdminModal>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Xác nhận xóa"
        type="confirm"
        actionText="Xóa ngay"
        onConfirm={confirmDelete}
      >
        <p>Bạn có chắc chắn muốn xóa mục này? Hành động này không thể hoàn tác.</p>
      </Modal>
    </main>
  )
}
