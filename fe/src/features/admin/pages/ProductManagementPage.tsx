//fe/src/features/admin/pages/ProductManagementPage.tsx
import { useState, useEffect, useMemo } from 'react'
import { Download, Plus, Search, Edit3, Trash2, Loader2, Package, RefreshCw } from 'lucide-react'
import apiClient from '@/services/apiClient'
import { formatVnd, getPrimaryImageUrl } from '@/utils/format'
import { exportToCsv } from '@/utils/csv'
import { Modal } from '@/components/ui/Modal'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { useUIStore } from '@/stores/uiStore'
import { AdminButton } from '../components/AdminButton'
import { ProductModalEditor } from '../components/ProductModalEditor'
import { adminApi, type CategoryItem } from '../services/adminApi'

export function ProductManagementPage() {
  const showSuccess = useUIStore((s) => s.showSuccess)

  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'HIDDEN' | 'DELETED'>('ALL')
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [deleteConfirmWarning, setDeleteConfirmWarning] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [openEditor, setOpenEditor] = useState(false)
  const [editData, setEditData] = useState<any>(null)

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const [prodRes, catRes] = await Promise.all([
        apiClient.get('/products/admin/all'),
        adminApi.getCategories(true).catch(() => [] as CategoryItem[]),
      ])
      setProducts(prodRes.data || [])
      if (catRes.length > 0) setCategories(catRes)
    } catch (err: any) {
      console.error("Lỗi lấy danh sách sản phẩm:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    Promise.all([
      apiClient.get('/products/admin/all'),
      adminApi.getCategories(true).catch(() => [] as CategoryItem[]),
    ])
      .then(([prodRes, catRes]) => {
        if (cancelled) return
        setProducts(prodRes.data || [])
        setCategories(catRes || [])
      })
      .catch((err: any) => {
        console.error("Lỗi lấy danh sách sản phẩm:", err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const categoryFilterIds = useMemo(() => {
    if (categoryFilter === 'ALL') return null
    const targetId = Number(categoryFilter)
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
  }, [categoryFilter, categories])

  const categoryOptions = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]))
    return categories.map((c) => {
      const parent = c.parent_id ? byId.get(c.parent_id) : null
      return {
        id: c.id,
        label: parent ? `${parent.name} - ${c.name}` : c.name,
      }
    })
  }, [categories])

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      setDeleting(true)
      const forceConfirm = Boolean(deleteConfirmWarning)
      await apiClient.delete(`/products/${deleteId}`, {
        params: forceConfirm ? { confirm: true } : undefined,
        skipGlobalError: true,
      })
      setDeleteId(null)
      setDeleteConfirmWarning(null)
      await fetchProducts()
      showSuccess('Đã xóa sản phẩm thành công!')
    } catch (err: any) {
      if (err?.response?.status === 409 && err?.response?.data?.requires_confirm) {
        setDeleteConfirmWarning(err.response.data.detail)
      } else {
        setDeleteId(null)
        setDeleteConfirmWarning(null)
      }
    } finally {
      setDeleting(false)
    }
  }

  const filtered = products.filter((p) => {
    const q = search.trim().toLowerCase()
    if (
      q &&
      !p.name?.toLowerCase().includes(q) &&
      !p.category_name?.toLowerCase().includes(q) &&
      !p.slug?.toLowerCase().includes(q)
    ) {
      return false
    }
    const isDeleted = Boolean(p.deleted_at)
    if (statusFilter === 'DELETED') {
      if (!isDeleted) return false
    } else if (statusFilter === 'ACTIVE' || statusFilter === 'HIDDEN') {
      if (isDeleted || p.status !== statusFilter) return false
    }
    if (categoryFilterIds && !categoryFilterIds.has(Number(p.category_id))) return false

    const priceNum = Number(p.price) || 0
    if (minPrice.trim() !== '' && priceNum < Number(minPrice)) return false
    if (maxPrice.trim() !== '' && priceNum > Number(maxPrice)) return false
    return true
  })

  const handleExportCsv = () => {
    const getTotalStock = (p: any) =>
      p.variants?.reduce((sum: number, v: any) => sum + (v.stock || 0), 0) ?? 0
    const totalStockAll = filtered.reduce((sum, p) => sum + getTotalStock(p), 0)

    exportToCsv(
      `muji_san_pham_${new Date().toISOString().slice(0, 10)}.csv`,
      ['ID', 'Ten san pham', 'Slug', 'Danh muc', 'Gia ban (VND)', 'Tong ton kho', 'So bien the', 'Trang thai', 'Chat lieu'],
      filtered.map((p) => [
        p.id,
        p.name,
        p.slug,
        p.category_name || 'Chua phan loai',
        p.price,
        getTotalStock(p),
        p.variants?.length || 0,
        p.status,
        p.material || '',
      ]),
      [
        ['Khoang thoi gian (ngay)', 'Toan thoi gian'],
        ['Tong so san pham', filtered.length],
        ['Tong ton kho', totalStockAll],
        ['San pham dang ban', filtered.filter((p) => p.status === 'ACTIVE').length],
      ]
    )
    showSuccess(`Đã xuất ${filtered.length} sản phẩm ra file CSV!`)
  }

  return (
    <div className="p-6 md:p-8 w-full max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-[#7f0019] font-bold">Cửa hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Sản Phẩm</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {products.length} sản phẩm trong kho · Hiển thị {filtered.length} sản phẩm
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <AdminButton onClick={() => { setEditData(null); setOpenEditor(true); }}>
            <Plus size={15} />
            <span>Thêm Sản Phẩm Mới</span>
          </AdminButton>
          <AdminButton
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || filtered.length === 0}
          >
            <Download size={15} />
            <span>Xuất báo cáo</span>
          </AdminButton>
          <button
            type="button"
            onClick={fetchProducts}
            disabled={loading}
            className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors"
            title="Tải lại dữ liệu"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
        <div className="relative lg:col-span-4">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo tên sản phẩm, slug hoặc danh mục..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-[#7f0019]"
          />
        </div>

        <div className="lg:col-span-3">
          <CustomSelect
            aria-label="Lọc theo danh mục"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
          >
            <option value="ALL">Tất cả danh mục</option>
            {categoryOptions.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.label}
              </option>
            ))}
          </CustomSelect>
        </div>

        <div className="lg:col-span-3 flex items-center gap-2">
          <input
            type="number"
            min={0}
            placeholder="Giá từ (đ)"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-[#7f0019]"
          />
          <span className="text-gray-400 text-xs">-</span>
          <input
            type="number"
            min={0}
            placeholder="Đến (đ)"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-[#7f0019]"
          />
        </div>

        <div className="lg:col-span-2">
          <CustomSelect
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'HIDDEN' | 'DELETED')}
            className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang bán</option>
            <option value="HIDDEN">Tạm ẩn</option>
            <option value="DELETED">Đã xóa</option>
          </CustomSelect>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-gray-500">
            <Loader2 className="animate-spin inline-block mr-2" /> Đang tải danh sách sản phẩm...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Package size={40} strokeWidth={1} className="mx-auto mb-3" />
            <p>Không tìm thấy sản phẩm nào</p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">Hình ảnh</th>
                  <th className="py-3 px-4">Tên sản phẩm</th>
                  <th className="py-3 px-4">Danh mục</th>
                  <th className="py-3 px-4">Giá bán</th>
                  <th className="py-3 px-4">Biến thể / Kho</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(product => {
                  const primaryImg = getPrimaryImageUrl(product.images)
                  const totalStock = product.variants?.reduce((sum: number, v: any) => sum + (v.stock || 0), 0) ?? 0

                  return (
                    <tr key={product.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3 px-4">
                        {primaryImg ? (
                          <img
                            src={primaryImg}
                            alt={product.name}
                            className="w-12 h-14 object-cover rounded border border-gray-200 bg-gray-50"
                          />
                        ) : (
                          <div className="w-12 h-14 rounded border border-gray-200 bg-gray-50 flex items-center justify-center text-gray-400">
                            <Package size={18} />
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-gray-900 line-clamp-1">{product.name}</p>
                        <p className="text-xs text-gray-400 mt-0.5 font-mono">{product.slug}</p>
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        <span className="bg-gray-100 text-gray-700 text-xs px-2 py-0.5 rounded">
                          {product.category_name || 'Chưa phân loại'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        {formatVnd(product.price)}
                      </td>
                      <td className="py-3 px-4 text-gray-600">
                        <div className="text-xs">
                          <span className="font-medium text-gray-900">{totalStock}</span> trong kho
                          <span className="text-gray-400 block mt-0.5">{product.variants?.length || 0} biến thể</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                          product.deleted_at
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : product.status === 'ACTIVE'
                              ? 'bg-green-50 text-green-700 border border-green-200'
                              : 'bg-gray-100 text-gray-600 border border-gray-200'
                        }`}>
                          {product.deleted_at ? 'Đã xóa' : product.status === 'ACTIVE' ? 'Đang bán' : 'Tạm ẩn'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {!product.deleted_at ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <AdminButton
                              size="icon"
                              variant="ghost"
                              onClick={() => { setEditData(product); setOpenEditor(true); }}
                              title="Sửa sản phẩm"
                            >
                              <Edit3 size={15} />
                            </AdminButton>
                            <AdminButton
                              size="icon"
                              variant="ghost"
                              onClick={() => { setDeleteConfirmWarning(null); setDeleteId(product.id); }}
                              title="Xóa sản phẩm"
                            >
                              <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
                            </AdminButton>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic">Lưu trữ vĩnh viễn</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteId)}
        onClose={() => { if (!deleting) { setDeleteId(null); setDeleteConfirmWarning(null); } }}
        title={deleteConfirmWarning ? 'Cảnh báo đơn hàng đang hoạt động' : 'Xác nhận xóa sản phẩm?'}
        type="confirm"
        actionText={deleting ? 'Đang xóa...' : deleteConfirmWarning ? 'Xác nhận xóa & hủy đơn chưa giao' : 'Đồng ý xóa'}
        onConfirm={handleDelete}
      >
        <p>
          {deleteConfirmWarning ||
            'Sản phẩm sẽ bị xóa mềm vĩnh viễn khỏi gian hàng nhưng vẫn giữ lại lịch sử đơn hàng và đánh giá cũ.'}
        </p>
      </Modal>
      <ProductModalEditor 
        open={openEditor} 
        onOpenChange={setOpenEditor} 
        onSuccess={fetchProducts} 
        editData={editData} 
      />
    </div>
  )
}
