import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import apiClient from '@/services/apiClient'
import { useUIStore } from '@/stores/uiStore'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { FormField } from '../components/FormField'
import { adminApi, type CollectionSummaryItem } from '../services/adminApi'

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
  const [loading, setLoading] = useState(true)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<CollectionSummaryItem | null>(null)
  const [eyebrow, setEyebrow] = useState('Bộ sưu tập')
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState<'ACTIVE' | 'HIDDEN'>('ACTIVE')
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([])
  const [prodQuery, setProdQuery] = useState('')
  const [saving, setSaving] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [cols, prodRes] = await Promise.all([
        adminApi.getCollections(),
        apiClient.get('/products/admin/all'),
      ])
      setCollections(cols)
      setAllProducts(prodRes.data || [])
    } catch {
      // Lỗi đã được xử lý bởi Global Error Modal
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([adminApi.getCollections(), apiClient.get('/products/admin/all')])
      .then(([cols, prodRes]) => {
        if (!cancelled) {
          setCollections(cols)
          setAllProducts(prodRes.data || [])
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
    setModalOpen(true)
  }

  const handleToggleProduct = (pid: number) => {
    setSelectedProductIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    )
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

  const filteredCatalog = allProducts.filter((p) => {
    const q = prodQuery.trim().toLowerCase()
    if (!q) return true
    return p.name?.toLowerCase().includes(q)
  })

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="NỘI DUNG TRANG CHỦ"
        title="Quản lý Bộ sưu tập"
        description="Tạo bộ sưu tập riêng (không hiển thị trên thanh menu danh mục), chọn sản phẩm và sắp xếp thứ tự 1 → hết."
        actions={
          <AdminButton onClick={openCreate}>
            <Plus /> Thêm bộ sưu tập
          </AdminButton>
        }
      />

      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">Đang tải bộ sưu tập...</div>
        ) : collections.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <Sparkles size={32} className="mx-auto mb-2" />
            <p className="text-sm">Chưa có bộ sưu tập nào. Hãy tạo bộ sưu tập đầu tiên!</p>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
              <tr>
                <th className="py-3 px-4">Nhãn / Tên bộ sưu tập</th>
                <th className="py-3 px-4">Slug</th>
                <th className="py-3 px-4">Số sản phẩm</th>
                <th className="py-3 px-4">Trạng thái</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {collections.map((col) => (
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
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={`/collections/${col.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 border border-gray-200 rounded text-gray-600 hover:text-gray-900"
                        title="Mở trang bộ sưu tập"
                      >
                        <ExternalLink size={14} />
                      </a>
                      <AdminButton size="icon" variant="ghost" onClick={() => openEdit(col)}>
                        <Edit3 size={15} />
                      </AdminButton>
                      <AdminButton size="icon" variant="ghost" onClick={() => handleDelete(col)}>
                        <Trash2 size={15} color="#b91c1c" />
                      </AdminButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'HIDDEN')}
              >
                <option value="ACTIVE">Hiển thị</option>
                <option value="HIDDEN">Ẩn</option>
              </select>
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
              <p className="text-xs font-semibold text-gray-800">
                Thứ tự sản phẩm đã chọn ({selectedProductIds.length})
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
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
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
              <p className="text-xs font-semibold text-gray-800">Chọn sản phẩm từ kho</p>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={prodQuery}
                  onChange={(e) => setProdQuery(e.target.value)}
                  placeholder="Tìm sản phẩm..."
                  className="w-full pl-8 pr-3 py-1.5 border border-gray-300 rounded text-xs outline-none"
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
                      <span className="text-[10px] text-gray-400">{p.status}</span>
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
