//fe/src/features/admin/pages/ManagementPage.tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Check, Edit3, Plus, Search, Trash2 } from 'lucide-react'
import apiClient from '@/services/apiClient'
import type { ManagementKind } from '../types/admin.types'
import { MANAGEMENT_CONFIGS } from '../types/admin.types'
import { getPrimaryImageUrl } from '@/utils/format'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { EntityEditor } from '../components/EntityEditor'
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

export function ManagementPage({ kind }: { kind: ManagementKind }) {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

  const config = MANAGEMENT_CONFIGS[kind]
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PUBLISHED' | 'DRAFT'>('ALL')
  const [open, setOpen] = useState(false)
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editData, setEditData] = useState<any>(null)

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [deleteId, setDeleteId] = useState<number | null>(null)

  // State form cho CMS Page (kind === 'pages')
  const [pageTitle, setPageTitle] = useState('')
  const [pageSlug, setPageSlug] = useState('')
  const [pageContent, setPageContent] = useState('')
  const [pageStatus, setPageStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED')
  const [savingPage, setSavingPage] = useState(false)

  const canCreate = ['products', 'pages'].includes(kind)

  const fetchData = async () => {
    try {
      setLoading(true)
      if (kind === 'pages') {
        const pages = await adminApi.getPages(true)
        setData(pages)
      } else if (kind === 'products') {
        const res = await apiClient.get('/products/admin/all')
        setData(res.data || [])
      }
    } catch (error) {
      console.error(error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    const loader =
      kind === 'pages'
        ? adminApi.getPages(true)
        : kind === 'products'
          ? apiClient.get('/products/admin/all').then((r) => r.data || [])
          : Promise.resolve([])

    loader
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
    if (kind === 'pages') {
      setPageTitle('')
      setPageSlug('')
      setPageContent('')
      setPageStatus('PUBLISHED')
    }
    setOpen(true)
  }

  const openEditModal = (item: any) => {
    setEditData(item)
    if (kind === 'pages') {
      const p = item as CmsPageItem
      setPageTitle(p.title)
      setPageSlug(p.slug)
      setPageContent(p.content)
      setPageStatus(p.status)
    }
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

  const filteredData = data.filter((item: any) => {
    if (kind === 'pages' && statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false
    }
    const q = query.toLowerCase()
    return (
      item.name?.toLowerCase().includes(q) ||
      item.title?.toLowerCase().includes(q) ||
      item.slug?.toLowerCase().includes(q)
    )
  })

  const confirmDelete = async () => {
    if (!deleteId) return
    try {
      if (kind === 'pages') {
        await adminApi.deletePage(deleteId)
      } else {
        await apiClient.delete(`/products/${deleteId}`)
      }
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
          canCreate ? (
            <AdminButton onClick={openCreateModal}>
              <Plus /> Thêm {config.singular}
            </AdminButton>
          ) : undefined
        }
      />

      <section className="management-panel">
        <div className="management-toolbar">
          <div className="filter-tabs">
            {kind === 'pages' ? (
              <>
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
              </>
            ) : (
              <AdminButton variant="ghost" className="selected">
                Tất cả <span>—</span> {data.length}
              </AdminButton>
            )}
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
                {kind === 'products' && <th style={{ textAlign: 'right' }}>THAO TÁC</th>}
              </tr>
            </thead>
            <tbody>
              {filteredData.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '24px' }}>
                    Chưa có {config.singular} nào
                  </td>
                </tr>
              )}
              {kind === 'pages'
                ? filteredData.map((page: CmsPageItem) => (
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
                  ))
                : filteredData.map((item: any) => (
                    <tr key={item.id}>
                      <td style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={getPrimaryImageUrl(item.images)}
                          alt={item.name}
                          style={{ width: '40px', height: '40px', objectFit: 'cover' }}
                        />
                        <span>{item.name}</span>
                      </td>
                      <td>{item.variants?.[0]?.sku || '—'}</td>
                      <td>{item.category_name || item.category_id}</td>
                      <td>{Number(item.price).toLocaleString('vi-VN')} đ</td>
                      <td>{item.variants?.reduce((sum: number, v: any) => sum + v.stock, 0) || 0}</td>
                      <td>
                        <span
                          className={`subtle-badge ${
                            item.status === 'ACTIVE' ? 'text-[#7f0019] bg-[#7f0019]/10' : ''
                          }`}
                        >
                          {item.status === 'ACTIVE' ? 'Đang hiển thị' : 'Đã ẩn'}
                        </span>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <AdminButton
                            size="icon"
                            variant="ghost"
                            title="Sửa"
                            onClick={() => openEditModal(item)}
                          >
                            <Edit3 size={15} />
                          </AdminButton>
                          <AdminButton
                            size="icon"
                            variant="ghost"
                            title="Xóa"
                            onClick={() => {
                              setDeleteId(item.id)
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

      {kind === 'products' && (
        <EntityEditor
          kind={kind}
          open={open}
          onOpenChange={setOpen}
          onSuccess={fetchData}
          editData={editData}
        />
      )}

      {kind === 'pages' && (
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
      )}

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
