//fe/src/features/admin/pages/CategoryManagementPage.tsx
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Download, Edit3, FolderPlus, Layers3, Loader2, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { useUIStore } from '@/stores/uiStore'
import { exportToCsv } from '@/utils/csv'
import { adminApi, type CategoryItem, type CategoryPayload } from '../services/adminApi'

const toCategorySlug = (text: string) =>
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

function collectDescendantIds(categories: CategoryItem[], rootId: number): Set<number> {
  const result = new Set<number>()
  const queue = [rootId]
  while (queue.length > 0) {
    const current = queue.shift()!
    for (const item of categories) {
      if (item.parent_id === current && !result.has(item.id)) {
        result.add(item.id)
        queue.push(item.id)
      }
    }
  }
  return result
}

export function CategoryManagementPage() {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL')

  // Create / Edit modal state
  const [modalOpen, setModalOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null)
  const [formName, setFormName] = useState('')
  const [formSlug, setFormSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [formParentId, setFormParentId] = useState<string>('')
  const [formDescription, setFormDescription] = useState('')
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE')
  const [saving, setSaving] = useState(false)

  // Delete confirm modal state
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchCategories = async () => {
    try {
      setLoading(true)
      const data = await adminApi.getCategories(true)
      setCategories(data || [])
    } catch (err) {
      console.error('Lỗi lấy danh mục:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    adminApi
      .getCategories(true)
      .then((data) => {
        if (!cancelled) setCategories(data || [])
      })
      .catch((err) => {
        console.error('Lỗi lấy danh mục:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const openCreateModal = (presetParentId: number | null = null) => {
    setEditingCategory(null)
    setFormName('')
    setFormSlug('')
    setSlugTouched(false)
    setFormParentId(presetParentId !== null ? String(presetParentId) : '')
    setFormDescription('')
    setFormStatus('ACTIVE')
    setModalOpen(true)
  }

  const openEditModal = (category: CategoryItem) => {
    setEditingCategory(category)
    setFormName(category.name)
    setFormSlug(category.slug)
    setSlugTouched(true)
    setFormParentId(category.parent_id !== null ? String(category.parent_id) : '')
    setFormDescription(category.description || '')
    setFormStatus(category.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE')
    setModalOpen(true)
  }

  const excludedParentIds = useMemo(() => {
    if (!editingCategory) return new Set<number>()
    const blocked = collectDescendantIds(categories, editingCategory.id)
    blocked.add(editingCategory.id)
    return blocked
  }, [categories, editingCategory])

  const parentOptions = useMemo(
    () => categories.filter((c) => !excludedParentIds.has(c.id)),
    [categories, excludedParentIds]
  )

  const handleNameChange = (value: string) => {
    setFormName(value)
    if (!editingCategory && !slugTouched) {
      setFormSlug(toCategorySlug(value))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()

    const cleanName = formName.trim()
    const cleanSlug = toCategorySlug(formSlug) || formSlug.trim().replace(/^\/+/, '')
    if (!cleanName) {
      showError('Vui lòng nhập tên danh mục.')
      return
    }
    if (!cleanSlug) {
      showError('Vui lòng nhập đường dẫn (slug) hợp lệ.')
      return
    }

    const payload: CategoryPayload = {
      name: cleanName,
      slug: cleanSlug,
      parent_id: formParentId ? Number(formParentId) : null,
      description: formDescription.trim() || null,
      status: formStatus,
    }

    try {
      setSaving(true)
      if (editingCategory) {
        await adminApi.updateCategory(editingCategory.id, payload)
      } else {
        await adminApi.createCategory(payload)
      }
      setModalOpen(false)
      await fetchCategories()
      showSuccess(editingCategory ? 'Đã cập nhật danh mục thành công!' : 'Đã tạo danh mục mới thành công!')
    } catch {
      // Lỗi API được xử lý qua interceptor toàn cục
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      setDeleting(true)
      await adminApi.deleteCategory(deleteTarget.id)
      setDeleteTarget(null)
      await fetchCategories()
      showSuccess('Đã xóa danh mục thành công!')
    } catch {
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const categoryById = useMemo(() => {
    const map = new Map<number, CategoryItem>()
    for (const c of categories) map.set(c.id, c)
    return map
  }, [categories])

  const childrenByParent = useMemo(() => {
    const map = new Map<number | null, CategoryItem[]>()
    for (const c of categories) {
      const key = c.parent_id !== null && categoryById.has(c.parent_id) ? c.parent_id : null
      const list = map.get(key) || []
      list.push(c)
      map.set(key, list)
    }
    return map
  }, [categories, categoryById])

  const isFiltering = search.trim() !== '' || statusFilter !== 'ALL'

  const filteredFlat = useMemo(() => {
    const kw = search.trim().toLowerCase()
    return categories.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false
      if (!kw) return true
      return (
        c.name.toLowerCase().includes(kw) ||
        c.slug.toLowerCase().includes(kw) ||
        String(c.id) === kw
      )
    })
  }, [categories, search, statusFilter])

  const roots = childrenByParent.get(null) || []
  const inactiveCount = categories.filter((c) => c.status === 'INACTIVE').length
  const deleteDescendantCount = deleteTarget
    ? collectDescendantIds(categories, deleteTarget.id).size
    : 0

  const handleExportCsv = () => {
    const source = isFiltering ? filteredFlat : categories
    exportToCsv(
      `muji_danh_muc_${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Ten danh muc', 'Slug', 'Danh muc cha', 'Trang thai', 'Mo ta'],
      source.map((c) => [
        c.id,
        c.name,
        c.slug,
        c.parent_id ? categoryById.get(c.parent_id)?.name || `#${c.parent_id}` : 'Danh muc goc',
        c.status,
        c.description || '',
      ]),
      [
        ['Khoang thoi gian (ngay)', 'Toan thoi gian'],
        ['Tong so danh muc', source.length],
        ['Danh muc cap 1', source.filter((c) => c.parent_id === null).length],
        ['Danh muc dang an', source.filter((c) => c.status === 'INACTIVE').length],
      ]
    )
    showSuccess(`Đã xuất ${source.length} danh mục ra file CSV!`)
  }

  const renderCategoryRow = (cat: CategoryItem, depth = 0) => {
    const children = childrenByParent.get(cat.id) || []
    const isInactive = cat.status === 'INACTIVE'

    return (
      <div
        key={cat.id}
        className={
          depth === 0
            ? 'p-5 hover:bg-gray-50/50 transition-colors'
            : 'mt-3 ml-6 sm:ml-10 pl-4 border-l-2 border-gray-200'
        }
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <span className="w-8 h-8 shrink-0 rounded bg-gray-100 text-gray-700 flex items-center justify-center font-bold text-xs">
              {cat.id}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`font-bold text-gray-900 ${depth === 0 ? 'text-base' : 'text-sm'}`}>
                  {cat.name}
                </h3>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wide ${
                    isInactive
                      ? 'bg-gray-200 text-gray-600'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isInactive ? 'Đang ẩn' : 'ACTIVE'}
                </span>
                {depth === 0 && (
                  <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                    {children.length} danh mục con
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 font-mono truncate">/{cat.slug}</p>
              {cat.description && (
                <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">{cat.description}</p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openCreateModal(cat.id)}
              title="Thêm danh mục con"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded hover:bg-gray-50 transition-colors"
            >
              <FolderPlus size={13} />
              <span className="hidden md:inline">Thêm con</span>
            </button>
            <AdminButton
              size="icon"
              variant="ghost"
              onClick={() => openEditModal(cat)}
              title="Chỉnh sửa danh mục"
            >
              <Edit3 size={15} />
            </AdminButton>
            <AdminButton
              size="icon"
              variant="ghost"
              onClick={() => setDeleteTarget(cat)}
              title="Xóa danh mục"
            >
              <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
            </AdminButton>
          </div>
        </div>

        {children.length > 0 && (
          <div className="mt-2 space-y-2">
            {children.map((child) => renderCategoryRow(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="p-6 md:p-8 w-full max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-[#7f0019] font-bold">Cửa hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Danh Mục</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng {categories.length} danh mục ({roots.length} cấp 1, {inactiveCount} đang ẩn)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AdminButton onClick={() => openCreateModal(null)}>
            <Plus size={16} />
            <span>Thêm danh mục</span>
          </AdminButton>
          <AdminButton
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || categories.length === 0}
          >
            <Download size={15} />
            <span>Xuất báo cáo</span>
          </AdminButton>
          <button
            type="button"
            onClick={fetchCategories}
            disabled={loading}
            title="Tải lại"
            className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên, slug hoặc ID danh mục..."
            className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-gray-300 rounded focus:outline-none focus:border-gray-900"
          />
        </div>
        <CustomSelect
          aria-label="Lọc trạng thái danh mục"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
          className="px-3 py-2 text-sm bg-white border border-gray-300 rounded focus:outline-none focus:border-gray-900"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang hiển thị (ACTIVE)</option>
          <option value="INACTIVE">Đang ẩn (INACTIVE)</option>
        </CustomSelect>
      </div>

      {/* Content */}
      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-500">
            <Loader2 className="animate-spin inline-block mr-2" /> Đang tải danh mục...
          </div>
        ) : categories.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Layers3 size={40} strokeWidth={1} className="mx-auto mb-3" />
            <p className="mb-4">Chưa có danh mục nào</p>
            <AdminButton onClick={() => openCreateModal(null)}>
              <Plus size={16} />
              <span>Tạo danh mục đầu tiên</span>
            </AdminButton>
          </div>
        ) : isFiltering ? (
          filteredFlat.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              Không tìm thấy danh mục phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {filteredFlat.map((cat) => {
                const parent = cat.parent_id ? categoryById.get(cat.parent_id) : null
                const isInactive = cat.status === 'INACTIVE'
                return (
                  <div
                    key={cat.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 shrink-0 rounded bg-gray-100 text-gray-700 flex items-center justify-center font-bold text-xs">
                        {cat.id}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">{cat.name}</span>
                          {parent && (
                            <span className="text-[11px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                              Thuộc: {parent.name}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded uppercase ${
                              isInactive
                                ? 'bg-gray-200 text-gray-600'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}
                          >
                            {isInactive ? 'Đang ẩn' : 'ACTIVE'}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400 font-mono">/{cat.slug}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openCreateModal(cat.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded hover:bg-gray-50"
                      >
                        <FolderPlus size={13} />
                        <span>Thêm con</span>
                      </button>
                      <AdminButton
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditModal(cat)}
                        title="Chỉnh sửa danh mục"
                      >
                        <Edit3 size={15} />
                      </AdminButton>
                      <AdminButton
                        size="icon"
                        variant="ghost"
                        onClick={() => setDeleteTarget(cat)}
                        title="Xóa danh mục"
                      >
                        <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
                      </AdminButton>
                    </div>
                  </div>
                )
              })}
            </div>
          )
        ) : (
          <div className="divide-y divide-gray-200">
            {roots.map((root) => renderCategoryRow(root, 0))}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <AdminModal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        disableClose={saving}
        size="md"
        title={editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
        description={
          editingCategory
            ? `Cập nhật thông tin cho danh mục #${editingCategory.id}`
            : 'Tạo danh mục gốc mới hoặc danh mục con cho cửa hàng'
        }
        onSubmit={handleSubmit}
        footer={
          <>
            <AdminButton
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={saving}>
              {saving ? 'Đang lưu...' : editingCategory ? 'Lưu thay đổi' : 'Tạo danh mục'}
            </AdminButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Tên danh mục *">
              <input
                type="text"
                value={formName}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="VD: Áo sơ mi nam"
                required
              />
            </FormField>

            <FormField label="Đường dẫn (Slug) *">
              <input
                type="text"
                value={formSlug}
                onChange={(e) => {
                  setSlugTouched(true)
                  setFormSlug(e.target.value)
                }}
                placeholder="vd: ao-so-mi-nam"
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Danh mục cha">
              <CustomSelect
                aria-label="Danh mục cha"
                value={formParentId}
                onChange={(e) => setFormParentId(e.target.value)}
              >
                <option value="">— Danh mục gốc (Cấp 1) —</option>
                {parentOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.parent_id ? '↳ ' : ''}
                    {opt.name} ({opt.slug})
                    {opt.status === 'INACTIVE' ? ' [Đang ẩn]' : ''}
                  </option>
                ))}
              </CustomSelect>
            </FormField>

            <FormField label="Trạng thái">
              <CustomSelect
                aria-label="Trạng thái danh mục"
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
              >
                <option value="ACTIVE">Hiển thị (ACTIVE)</option>
                <option value="INACTIVE">Đang ẩn (INACTIVE)</option>
              </CustomSelect>
            </FormField>
          </div>

          <FormField label="Mô tả (tùy chọn)" wide>
            <textarea
              rows={3}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Mô tả ngắn gọn về danh mục..."
            />
          </FormField>
        </div>
      </AdminModal>

      {/* Delete Confirm Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Xác nhận xóa danh mục"
        type="confirm"
        actionText={deleting ? 'Đang xóa...' : 'Xóa danh mục'}
        onConfirm={handleConfirmDelete}
      >
        {deleteTarget && (
          <>
            Bạn có chắc chắn muốn xóa danh mục <strong>{deleteTarget.name}</strong> (/{deleteTarget.slug})?
            {deleteDescendantCount > 0
              ? `\n\nLưu ý: Danh mục này đang có ${deleteDescendantCount} danh mục con. Xóa danh mục cha sẽ xóa luôn các danh mục con, và các sản phẩm liên quan sẽ chuyển về chưa phân loại.`
              : '\n\nCác sản phẩm thuộc danh mục này (nếu có) sẽ chuyển về trạng thái chưa phân loại.'}
          </>
        )}
      </Modal>
    </div>
  )
}
