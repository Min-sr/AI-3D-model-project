//fe/src/features/admin/pages/CategoryManagementPage.tsx
import { useState, useEffect } from 'react'
import { Layers3, Loader2, RefreshCw } from 'lucide-react'
import apiClient from '@/services/apiClient'

export function CategoryManagementPage() {
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(false)

  const fetchCategories = async () => {
    try {
      setLoading(true)
      const res = await apiClient.get('/categories/')
      setCategories(res.data || [])
    } catch (err) {
      console.error("Lỗi lấy danh mục:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    apiClient
      .get('/categories/')
      .then((res) => {
        if (!cancelled) setCategories(res.data || [])
      })
      .catch((err) => {
        console.error("Lỗi lấy danh mục:", err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const roots = categories.filter((c: any) => !c.parent_id)
  const getChildren = (parentId: number) => categories.filter((c: any) => c.parent_id === parentId)

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Cửa hàng</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Danh Mục</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Phân loại danh mục gốc (Nam, Nữ, Phụ kiện) và các danh mục con
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchCategories}
            disabled={loading}
            className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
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
            <p>Chưa có danh mục nào</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {roots.map(root => {
              const children = getChildren(root.id)
              return (
                <div key={root.id} className="p-5 hover:bg-gray-50/50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded bg-gray-100 text-gray-700 flex items-center justify-center font-bold text-xs">
                        {root.id}
                      </span>
                      <div>
                        <h3 className="font-bold text-gray-900 text-base">{root.name}</h3>
                        <p className="text-xs text-gray-400 font-mono">slug: {root.slug}</p>
                      </div>
                    </div>
                    <span className="text-xs bg-gray-100 text-gray-700 px-2.5 py-1 rounded font-medium">
                      {children.length} danh mục con
                    </span>
                  </div>

                  {/* Subcategories */}
                  {children.length > 0 && (
                    <div className="mt-4 pl-11 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                      {children.map(sub => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between p-2.5 bg-gray-50 border border-gray-200 rounded text-xs"
                        >
                          <div>
                            <span className="font-semibold text-gray-900">{sub.name}</span>
                            <span className="text-gray-400 block font-mono">/{sub.slug}</span>
                          </div>
                          <span className="text-[10px] text-gray-500 bg-white border border-gray-200 px-1.5 py-0.5 rounded">
                            ID: {sub.id}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
