import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ProductCard } from '../components/ProductCard'
import { ProductFilterSidebar } from '../components/ProductFilterSidebar'
import {
  fetchCollectionBySlug,
  type PublicCollectionDetail,
} from '../services/productApi'

const PAGE_SIZE = 12

export function CollectionDetailPage() {
  const { slug } = useParams<{ slug: string }>()
  const [collection, setCollection] = useState<PublicCollectionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [priceRange, setPriceRange] = useState({ min: 0, max: 10000000 })
  const [selectedSizes, setSelectedSizes] = useState<string[]>([])
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    fetchCollectionBySlug(slug)
      .then((res) => {
        if (!cancelled) {
          setCollection(res)
          setCurrentPage(1)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  const filteredProducts = useMemo(() => {
    const items = collection?.products || []
    return items.filter((p) => {
      if (p.price < priceRange.min || p.price > priceRange.max) return false
      if (selectedSizes.length > 0) {
        const hasSize = (p.sizes || []).some((sz) => selectedSizes.includes(sz))
        if (!hasSize) return false
      }
      return true
    })
  }, [collection, priceRange, selectedSizes])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginated = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  if (loading) {
    return (
      <div className="max-w-[1240px] mx-auto px-5 py-16 text-center text-sm text-gray-500">
        Đang tải bộ sưu tập...
      </div>
    )
  }

  if (!collection) {
    return (
      <div className="max-w-[1240px] mx-auto px-5 py-20 text-center space-y-4">
        <h1 className="text-2xl font-light text-gray-900">Không tìm thấy bộ sưu tập</h1>
        <Link to="/products" className="btn-primary inline-flex">
          Xem tất cả sản phẩm
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-[1240px] mx-auto px-5 py-10 flex flex-col md:flex-row gap-10">
      <ProductFilterSidebar
        categories={[]}
        selectedCategory={null}
        setSelectedCategory={() => {}}
        priceRange={priceRange}
        setPriceRange={(r) => {
          setPriceRange(r)
          setCurrentPage(1)
        }}
        selectedSizes={selectedSizes}
        setSelectedSizes={(s) => {
          setSelectedSizes(s)
          setCurrentPage(1)
        }}
      />

      <main className="flex-1 min-w-0">
        <div className="mb-6">
          <p className="eyebrow mb-1">{collection.eyebrow}</p>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-2xl font-light text-gray-900 uppercase">
              {collection.title}
            </h1>
            <span className="text-sm text-gray-400">
              {filteredProducts.length} mặt hàng
            </span>
          </div>
          {collection.description && (
            <p className="text-sm text-gray-500 mt-2 max-w-2xl">{collection.description}</p>
          )}
        </div>

        {paginated.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">
            Không có sản phẩm nào trong bộ sưu tập khớp với bộ lọc hiện tại.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
              {paginated.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 mt-10">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(safePage - 1)}
                  className="px-3 py-1.5 text-xs border border-gray-300 rounded disabled:opacity-40"
                >
                  Trước
                </button>
                <span className="text-xs text-gray-600 px-2">
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(safePage + 1)}
                  className="px-3 py-1.5 text-xs border border-gray-300 rounded disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
