//fe/src/features/admin/pages/ProductManagementPage.tsx
import { useState, useEffect } from 'react'
import { Download, Plus, Search, Edit3, Trash2, Loader2, Package, RefreshCw } from 'lucide-react'
import apiClient from '@/services/apiClient'
import { formatVnd } from '@/utils/format'
import { exportToCsv } from '@/utils/csv'
import { Modal } from '@/components/ui/Modal'
import { useUIStore } from '@/stores/uiStore'
import { AdminButton } from '../components/AdminButton'
import { ProductModalEditor } from '../components/ProductModalEditor'

export function ProductManagementPage() {
  const showSuccess = useUIStore((s) => s.showSuccess)

  const [products, setProducts] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [openEditor, setOpenEditor] = useState(false)
  const [editData, setEditData] = useState<any>(null)

  const fetchProducts = async () => {
    try {
      setLoading(true)
      const res = await apiClient.get('/products/admin/all')
      setProducts(res.data || [])
    } catch (err: any) {
      console.error("Lỗi lấy danh sách sản phẩm:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    apiClient
      .get('/products/admin/all')
      .then((res) => {
        if (!cancelled) setProducts(res.data || [])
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

  const handleDelete = async () => {
    if (!deleteId) return
    try {
      setDeleting(true)
      await apiClient.delete(`/products/${deleteId}`)
      setDeleteId(null)
      await fetchProducts()
      showSuccess('Đã xóa sản phẩm thành công!')
    } catch {
      setDeleteId(null)
    } finally {
      setDeleting(false)
    }
  }

  const filtered = products.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase()) ||
    p.category_name?.toLowerCase().includes(search.toLowerCase())
  )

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
          <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Cửa hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Sản Phẩm</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {products.length} sản phẩm trong kho
          </p>
        </div>

        <div className="flex items-center gap-3">
          <AdminButton
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || filtered.length === 0}
          >
            <Download size={15} />
            <span>Xuất báo cáo</span>
          </AdminButton>
          <button
            onClick={fetchProducts}
            disabled={loading}
            className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors"
            title="Tải lại dữ liệu"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>

          <button 
            onClick={() => { setEditData(null); setOpenEditor(true); }}
            className="flex items-center gap-2 bg-[#7f0019] text-white px-4 py-2 rounded text-sm font-semibold hover:bg-[#660014] transition-colors"
          >
            <Plus size={16} /> Thêm Sản Phẩm Mới
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo tên sản phẩm hoặc danh mục..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
          />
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
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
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
                  const primaryImg = product.images?.[0]?.image_url || ''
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
                          product.status === 'ACTIVE'
                            ? 'bg-green-50 text-green-700 border border-green-200'
                            : 'bg-gray-100 text-gray-600 border border-gray-200'
                        }`}>
                          {product.status === 'ACTIVE' ? 'Đang bán' : 'Đã ẩn'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => { setEditData(product); setOpenEditor(true); }}
                            className="p-1.5 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded"
                            title="Sửa sản phẩm"
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteId(product.id)}
                            className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded"
                            title="Xóa sản phẩm"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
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
        onClose={() => !deleting && setDeleteId(null)}
        title="Xác nhận xóa sản phẩm?"
        type="confirm"
        actionText={deleting ? 'Đang xóa...' : 'Đồng ý xóa'}
        onConfirm={handleDelete}
      >
        <p>Hành động này sẽ xóa vĩnh viễn sản phẩm và tất cả các biến thể, hình ảnh liên quan.</p>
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
