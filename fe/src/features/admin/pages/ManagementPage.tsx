//fe/src/features/admin/pages/ManagementPage.tsx
import { useEffect, useState, type FormEvent } from 'react'
import { Check, Edit3, Plus, Search, Trash2 } from 'lucide-react'
import apiClient from '@/services/apiClient'
import type { ManagementKind } from '../types/admin.types'
import { MANAGEMENT_CONFIGS } from '../types/admin.types'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { EntityEditor } from '../components/EntityEditor'
import { Button } from '../../../components/ui/Button'
import { Modal } from '../../../components/ui/Modal'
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
  const config = MANAGEMENT_CONFIGS[kind]
  const [query, setQuery] = useState('')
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
  const [pageError, setPageError] = useState('')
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
      setPageError('')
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
      setPageError('')
    }
    setOpen(true)
  }

  const handleSavePage = async (e: FormEvent) => {
    e.preventDefault()
    if (!pageTitle.trim() || !pageSlug.trim()) {
      setPageError('Vui lòng nhập đầy đủ tiêu đề và đường dẫn (slug).')
      return
    }
    setSavingPage(true)
    setPageError('')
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
    } catch (err: any) {
      setPageError(err?.response?.data?.detail || 'Không thể lưu trang nội dung.')
    } finally {
      setSavingPage(false)
    }
  }

  const filteredData = data.filter((item: any) => {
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
    } catch (err) {
      console.error(err)
      alert('Lỗi khi xóa mục đã chọn!')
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
            <AdminButton variant="ghost" className="selected">
              Tất cả <span>—</span> {data.length}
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

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {config.columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
                {kind === 'products' && <th>THAO TÁC</th>}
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
                      <td style={{ display: 'flex', gap: '8px' }}>
                        <Button variant="primary" size="sm" onClick={() => openEditModal(page)}>
                          <Edit3 size={13} /> Sửa
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeleteId(page.id)
                            setIsDeleteModalOpen(true)
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </td>
                    </tr>
                  ))
                : filteredData.map((item: any) => (
                    <tr key={item.id}>
                      <td style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img
                          src={item.images?.[0]?.image_url}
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
                      <td style={{ display: 'flex', gap: '8px' }}>
                        <Button variant="primary" size="sm" onClick={() => openEditModal(item)}>
                          Sửa
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setDeleteId(item.id)
                            setIsDeleteModalOpen(true)
                          }}
                        >
                          <Trash2 size={14} />
                        </Button>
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
          onClose={() => setOpen(false)}
          title={editData ? 'Chỉnh sửa trang nội dung' : 'Thêm trang nội dung'}
          description="Ví dụ slug: about, philosophy, returns, support, privacy, terms..."
        >
          <form onSubmit={handleSavePage} className="space-y-4">
            {pageError && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded">
                {pageError}
              </div>
            )}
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
                <select
                  value={pageStatus}
                  onChange={(e) => setPageStatus(e.target.value as 'PUBLISHED' | 'DRAFT')}
                >
                  <option value="PUBLISHED">Đã xuất bản</option>
                  <option value="DRAFT">Bản nháp</option>
                </select>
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
            <div className="editor-footer">
              <AdminButton variant="ghost" type="button" onClick={() => setOpen(false)}>
                Hủy
              </AdminButton>
              <AdminButton type="submit" disabled={savingPage}>
                <Check /> {savingPage ? 'Đang lưu...' : 'Lưu trang'}
              </AdminButton>
            </div>
          </form>
        </AdminModal>
      )}

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Xác nhận xóa"
        type="error"
        actionText="Xóa ngay"
      >
        <p>Bạn có chắc chắn muốn xóa mục này? Hành động này không thể hoàn tác.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="outline" size="sm" onClick={() => setIsDeleteModalOpen(false)}>
            Hủy
          </Button>
          <Button variant="primary" size="sm" onClick={confirmDelete}>
            Xóa ngay
          </Button>
        </div>
      </Modal>
    </main>
  )
}
