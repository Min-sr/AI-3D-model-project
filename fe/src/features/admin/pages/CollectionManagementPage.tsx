import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Download,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import apiClient from '@/services/apiClient'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { exportToCsv } from '@/utils/csv'
import { formatVnd } from '@/utils/format'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { adminApi, type CategoryItem, type CollectionSummaryItem } from '../services/adminApi'

const toCollectionSlug = (text: string) =>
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

export function CollectionManagementPage() {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)
  const showConfirm = useUIStore((s) => s.showConfirm)

  const [collections, setCollections] = useState<CollectionSummaryItem[]>([])
  const [allProducts, setAllProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'HIDDEN'>('ALL')
  const [countFilter, setCountFilter] = useState<'ALL' | 'UNDER_4' | 'RANGE_4_10' | 'RANGE_11_30'>('ALL')

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CollectionSummaryItem | null>(null)
  const [eyebrow, setEyebrow] = useState('Bộ sưu tập')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'ACTIVE' | 'HIDDEN'>('ACTIVE')
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([])
  const [prodQuery, setProdQuery] = useState('')
  const [prodCategoryFilter, setProdCategoryFilter] = useState('ALL')
  const [prodMinPrice, setProdMinPrice] = useState('')
  const [prodMaxPrice, setProdMaxPrice] = useState('')
  const [saving, setSaving] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [cols, prodRes, catRes] = await Promise.all([
        adminApi.getCollections(),
        apiClient.get('/products/admin/all'),
        adminApi.getCategories(true).catch(() => [] as CategoryItem[]),
      ])
      setCollections(cols)
      setAllProducts(prodRes.data || [])
      if (catRes.length > 0) setCategories(catRes)
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      adminApi.getCollections(),
      apiClient.get('/products/admin/all'),
      adminApi.getCategories(true).catch(() => [] as CategoryItem[]),
    ])
      .then(([cols, prodRes, catRes]) => {
        if (!cancelled) {
          setCollections(cols)
          setAllProducts(prodRes.data || [])
          setCategories(catRes || [])
        }
      })
      .catch(() => {
        // Lỗi đã được xử lý bởi Global Error Modal
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const productById = useMemo(() => {
    const m = new Map<number, any>()
    for (const p of allProducts) m.set(p.id, p)
    return m
  }, [allProducts])

  const openCreate = () => {
    setEditing(null)
    setEyebrow('Bộ sưu tập')
    setTitle('')
    setSlug('')
    setDescription('')
    setStatus('ACTIVE')
    setSelectedProductIds([])
    setProdQuery('')
    setProdCategoryFilter('ALL')
    setProdMinPrice('')
    setProdMaxPrice('')
    setModalOpen(true)
  }

  const openEdit = (col: CollectionSummaryItem) => {
    setEditing(col)
    setEyebrow(col.eyebrow)
    setTitle(col.title)
    setSlug(col.slug)
    setDescription(col.description || '')
    setStatus(col.status)
    setSelectedProductIds(col.product_ids || [])
    setProdQuery('')
    setProdCategoryFilter('ALL')
    setProdMinPrice('')
    setProdMaxPrice('')
    setModalOpen(true)
  }

  const handleToggleProduct = (pid: number) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(pid)) {
        return prev.filter((id) => id !== pid)
      }
      if (prev.length >= 30) {
        showError('Mỗi bộ sưu tập chỉ được chứa tối đa 30 sản phẩm.')
        return prev
      }
      return [...prev, pid]
    })
  }

  const moveSelectedProduct = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta
    if (nextIdx < 0 || nextIdx >= selectedProductIds.length) return
    setSelectedProductIds((prev) => {
      const copy = [...prev]
      const [item] = copy.splice(index, 1)
      copy.splice(nextIdx, 0, item)
      return copy
    })
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !slug.trim()) {
      showError('Vui lòng nhập đầy đủ Tên bộ sưu tập và Đường dẫn (slug).')
      return
    }
    if (selectedProductIds.length < 4 || selectedProductIds.length > 30) {
      showError('Bộ sưu tập bắt buộc phải có tối thiểu 4 và tối đa 30 sản phẩm.')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await adminApi.updateCollection(editing.id, {
          eyebrow: eyebrow.trim() || 'Bộ sưu tập',
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          status,
        })
        await adminApi.updateCollectionProducts(editing.id, selectedProductIds)
      } else {
        await adminApi.createCollection({
          eyebrow: eyebrow.trim() || 'Bộ sưu tập',
          title: title.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          status,
          sort_order: collections.length + 1,
          product_ids: selectedProductIds,
        })
      }
      setModalOpen(false)
      await loadAll()
      showSuccess(editing ? 'Đã cập nhật bộ sưu tập thành công!' : 'Đã tạo bộ sưu tập mới thành công!')
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = (col: CollectionSummaryItem) => {
    showConfirm({
      title: 'Xác nhận xóa bộ sưu tập',
      message: `Xóa bộ sưu tập "${col.title}"?`,
      actionText: 'Xóa bộ sưu tập',
      onConfirm: async () => {
        try {
          await adminApi.deleteCollection(col.id)
          await loadAll()
          showSuccess(`Đã xóa bộ sưu tập "${col.title}".`)
        } catch {
          // Lỗi đã được xử lý bởi Global Error Modal
        }
      },
    })
  }

  const categoryFilterIds = useMemo(() => {
    if (prodCategoryFilter === 'ALL') return null
    const targetId = Number(prodCategoryFilter)
    if (!Number.isFinite(targetId)) return null
    const set = new Set<number>([targetId])
    const queue = [targetId]
    while (queue.length > 0) {
      const cur = queue.shift()!
      for (const c of categories) {
        if (c.parent_id === cur && !set.has(c.id)) {
          set.add(c.id)
          queue.push(c.id)
        }
      }
    }
    return set
  }, [prodCategoryFilter, categories])

  const categoryOptions = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]))
    return categories.map((c) => {
      const parent = c.parent_id ? byId.get(c.parent_id) : null
      return { id: c.id, label: parent ? `${parent.name} - ${c.name}` : c.name }
    })
  }, [categories])

  const filteredCatalog = allProducts.filter((p) => {
    const q = prodQuery.trim().toLowerCase()
    if (q && !p.name?.toLowerCase().includes(q) && !p.category_name?.toLowerCase().includes(q)) {
      return false
    }
    if (categoryFilterIds && !categoryFilterIds.has(Number(p.category_id))) return false
    const priceNum = Number(p.price) || 0
    if (prodMinPrice.trim() !== '' && priceNum < Number(prodMinPrice)) return false
    if (prodMaxPrice.trim() !== '' && priceNum > Number(prodMaxPrice)) return false
    return true
  })

  const filteredCollections = collections.filter((col) => {
    if (statusFilter !== 'ALL' && col.status !== statusFilter) return false
    if (countFilter === 'UNDER_4' && col.product_count >= 4) return false
    if (countFilter === 'RANGE_4_10' && (col.product_count < 4 || col.product_count > 10)) return false
    if (countFilter === 'RANGE_11_30' && col.product_count < 11) return false
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      col.title.toLowerCase().includes(q) ||
      col.slug.toLowerCase().includes(q) ||
      col.eyebrow.toLowerCase().includes(q)
    )
  })

  const handleExportCsv = () => {
    exportToCsv(
      `muji_bo_suu_tap_${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Nhan', 'Tieu de', 'Slug', 'So san pham', 'Trang thai', 'Mo ta'],
      filteredCollections.map((c) => [
        c.id,
        c.eyebrow,
        c.title,
        `/collections/${c.slug}`,
        c.product_count,
        c.status === 'ACTIVE' ? 'Hien thi' : 'Dang an',
        c.description || '',
      ]),
      [
        ['Khoang thoi gian (ngay)', 'Toan thoi gian'],
        ['Bo loc trang thai', statusFilter],
        ['Tong so bo suu tap', filteredCollections.length],
        ['Dang hien thi', filteredCollections.filter((c) => c.status === 'ACTIVE').length],
      ]
    )
    showSuccess(`Đã xuất ${filteredCollections.length} bộ sưu tập ra file CSV!`)
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="NỘI DUNG TRANG CHỦ"
        title="Quản lý Bộ sưu tập"
        description="Tạo bộ sưu tập riêng (4–30 sản phẩm), chọn sản phẩm và sắp xếp thứ tự 1 → hết."
        actions={
          <>
            <AdminButton onClick={openCreate}>
              <Plus /> Thêm bộ sưu tập
            </AdminButton>
            <AdminButton
              variant="outline"
              onClick={handleExportCsv}
              disabled={loading || filteredCollections.length === 0}
            >
              <Download size={15} /> Xuất báo cáo
            </AdminButton>
          </>
        }
      />

      {/* Bộ lọc Bộ sưu tập */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-5 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên bộ sưu tập, nhãn hoặc slug..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-[#7f0019]"
          />
        </div>
        <CustomSelect
          aria-label="Lọc trạng thái bộ sưu tập"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'HIDDEN')}
          className="px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900 w-full sm:w-auto"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang hiển thị</option>
          <option value="HIDDEN">Đang ẩn</option>
        </CustomSelect>
        <CustomSelect
          aria-label="Lọc theo số lượng sản phẩm"
          value={countFilter}
          onChange={(e) =>
            setCountFilter(e.target.value as 'ALL' | 'UNDER_4' | 'RANGE_4_10' | 'RANGE_11_30')
          }
          className="px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900 w-full sm:w-auto"
        >
          <option value="ALL">Mọi số lượng SP</option>
          <option value="UNDER_4">&lt; 4 sản phẩm (Chưa đủ)</option>
          <option value="RANGE_4_10">4 – 10 sản phẩm</option>
          <option value="RANGE_11_30">11 – 30 sản phẩm</option>
        </CustomSelect>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Đang tải bộ sưu tập...</div>
        ) : filteredCollections.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Sparkles size={32} className="mx-auto mb-2" />
            <p className="text-sm">
              {collections.length === 0
                ? 'Chưa có bộ sưu tập nào. Hãy tạo bộ sưu tập đầu tiên!'
                : 'Không tìm thấy bộ sưu tập phù hợp với bộ lọc.'}
            </p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">Nhãn / Tên bộ sưu tập</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Số sản phẩm</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4" style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredCollections.map((col) => (
                <tr key={col.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4">
                    <span className="block text-[10px] uppercase tracking-wider text-gray-400">
                      {col.eyebrow}
                    </span>
                    <strong className="text-gray-900">{col.title}</strong>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-gray-600">
                    /collections/{col.slug}
                  </td>
                  <td className="py-3 px-4 font-semibold">{col.product_count} sản phẩm</td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded font-medium ${
                        col.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {col.status === 'ACTIVE' ? 'Hiển thị' : 'Đang ẩn'}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <a
                        href={`/collections/${col.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 border border-gray-200 rounded text-gray-600 hover:text-gray-900"
                        title="Mở trang bộ sưu tập"
                      >
                        <ExternalLink size={14} />
                      </a>
                      <AdminButton size="icon" variant="ghost" onClick={() => openEdit(col)} title="Sửa bộ sưu tập">
                        <Edit3 size={15} />
                      </AdminButton>
                      <AdminButton size="icon" variant="ghost" onClick={() => handleDelete(col)} title="Xóa bộ sưu tập">
                        <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
                      </AdminButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>
        )}
      </div>

      <AdminModal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        disableClose={saving}
        size="lg"
        title={editing ? `Sửa Bộ sưu tập: ${editing.title}` : 'Tạo Bộ sưu tập mới'}
        description="Thiết lập tiêu đề và sắp xếp thứ tự sản phẩm hiển thị từ 1 đến hết."
        onSubmit={handleSave}
        footer={
          <>
            <AdminButton
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => setModalOpen(false)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu bộ sưu tập'}
            </AdminButton>
          </>
        }
      >
        <div className="space-y-4">
          <div className="form-grid">
            <FormField label="Nhãn nhỏ (Eyebrow)">
              <input
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                placeholder="VD: Bộ sưu tập"
              />
            </FormField>

            <FormField label="Trạng thái">
              <CustomSelect
                aria-label="Trạng thái bộ sưu tập"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'HIDDEN')}
              >
                <option value="ACTIVE">Hiển thị</option>
                <option value="HIDDEN">Ẩn</option>
              </CustomSelect>
            </FormField>

            <FormField label="Tên bộ sưu tập *">
              <input
                required
                value={title}
                onChange={(e) => {
                  const val = e.target.value
                  setTitle(val)
                  if (!editing) setSlug(toCollectionSlug(val))
                }}
                placeholder="VD: Thu Đông 2026"
              />
            </FormField>

            <FormField label="Đường dẫn (Slug) *">
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="thu-dong-2026"
              />
            </FormField>

            <FormField label="Mô tả bộ sưu tập" wide>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả ngắn hiển thị ở đầu trang bộ sưu tập..."
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-gray-100 pt-3">
            {/* Danh sách sản phẩm đã chọn & sắp xếp 1 -> hết */}
            <div className="border border-gray-200 rounded p-3 space-y-2">
              <p className="text-xs font-semibold text-gray-800 flex items-center justify-between">
                <span>Thứ tự sản phẩm đã chọn</span>
                <span
                  className={
                    selectedProductIds.length < 4 || selectedProductIds.length > 30
                      ? 'text-[#7f0019]'
                      : 'text-emerald-700'
                  }
                >
                  {selectedProductIds.length} / 30 (tối thiểu 4)
                </span>
              </p>
              <p className="text-[11px] text-gray-400">
                Trang chủ hiện 10 sản phẩm đầu (4 card + cuộn 6 card tiếp); trang bộ sưu tập hiện
                toàn bộ theo thứ tự 1 → hết.
              </p>
              <div className="max-h-60 overflow-y-auto divide-y divide-gray-100">
                {selectedProductIds.length === 0 ? (
                  <p className="text-xs text-gray-400 py-4 text-center">Chưa chọn sản phẩm nào.</p>
                ) : (
                  selectedProductIds.map((pid, idx) => {
                    const p = productById.get(pid)
                    return (
                      <div key={pid} className="py-1.5 flex items-center gap-2 text-xs">
                        <span className="w-6 text-center font-mono font-bold text-[#7f0019]">
                          #{idx + 1}
                        </span>
                        <span className="flex-1 truncate text-gray-800">
                          {p?.name || `SP #${pid}`}
                        </span>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSelectedProduct(idx, -1)}
                          className="p-1 border border-gray-200 rounded disabled:opacity-30"
                          title="Lên"
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedProductIds.length - 1}
                          onClick={() => moveSelectedProduct(idx, 1)}
                          className="p-1 border border-gray-200 rounded disabled:opacity-30"
                          title="Xuống"
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleProduct(pid)}
                          className="p-1 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded"
                          title="Bỏ"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Kho sản phẩm để tick thêm */}
            <div className="border border-gray-200 rounded p-3 space-y-2">
              <p className="text-xs font-semibold text-gray-800">
                Chọn sản phẩm từ kho ({filteredCatalog.length})
              </p>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={prodQuery}
                  onChange={(e) => setProdQuery(e.target.value)}
                  placeholder="Tìm tên sản phẩm..."
                  className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs outline-none focus:border-[#7f0019]"
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <CustomSelect
                  aria-label="Lọc danh mục sản phẩm"
                  value={prodCategoryFilter}
                  onChange={(e) => setProdCategoryFilter(e.target.value)}
                  className="px-2 py-1 border border-gray-300 rounded text-[11px] bg-white outline-none focus:border-gray-900"
                >
                  <option value="ALL">Tất cả danh mục</option>
                  {categoryOptions.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.label}
                    </option>
                  ))}
                </CustomSelect>
                <input
                  type="number"
                  min={0}
                  value={prodMinPrice}
                  onChange={(e) => setProdMinPrice(e.target.value)}
                  placeholder="Giá từ"
                  className="px-2 py-1 border border-gray-300 rounded text-[11px] outline-none focus:border-[#7f0019]"
                />
                <input
                  type="number"
                  min={0}
                  value={prodMaxPrice}
                  onChange={(e) => setProdMaxPrice(e.target.value)}
                  placeholder="Giá đến"
                  className="px-2 py-1 border border-gray-300 rounded text-[11px] outline-none focus:border-[#7f0019]"
                />
              </div>
              <div className="max-h-52 overflow-y-auto divide-y divide-gray-100">
                {filteredCatalog.map((p) => {
                  const checked = selectedProductIds.includes(p.id)
                  return (
                    <label
                      key={p.id}
                      className="py-1.5 flex items-center gap-2 text-xs cursor-pointer hover:bg-gray-50 px-1"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleProduct(p.id)}
                      />
                      <span className="flex-1 truncate text-gray-800">{p.name}</span>
                      <span className="text-[10px] font-medium text-gray-500 shrink-0">
                        {formatVnd(p.price)}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </AdminModal>
    </main>
  )
}
