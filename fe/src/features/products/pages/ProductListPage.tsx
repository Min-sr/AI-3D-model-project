// src/features/products/pages/ProductListPage.tsx
import { useState, useEffect, useMemo } from 'react'
import { useParams, useSearchParams, Link, useNavigate } from 'react-router-dom'
import apiClient from '@/services/apiClient'
import { checkProductStatus, getPrimaryImageUrl } from '@/utils/format'
import { ProductFilterSidebar } from '../components/ProductFilterSidebar'
import { useWishlistStore } from '@/stores/wishlistStore'
import { collectCategoryDescendantIds } from '../services/productApi'

const PAGE_SIZE = 12

export function ProductListPage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const filterType = searchParams.get('filter')
  const searchQuery = (searchParams.get('q') || '').trim()

  const [products, setProducts] = useState<any[]>([])
  const [allCategories, setAllCategories] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')

  const [selectedCategory, setSelectedCategory] = useState<number | null>(null)
  const [priceRange, setPriceRange] = useState({ min: 0, max: 10000000 })
  const [selectedSizes, setSelectedSizes] = useState<string[]>([])
  const [currentCategoryId, setCurrentCategoryId] = useState<number | null>(null)
  const [currentCategoryName, setCurrentCategoryName] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)

  const { wishlistIds, toggleWishlist } = useWishlistStore()

  useEffect(() => {
    let cancelled = false

    const effectiveFilter =
      filterType === 'new' || slug === 'new-arrivals'
        ? 'new'
        : filterType === 'sale' || slug === 'sale'
          ? 'sale'
          : filterType === 'best_sellers' || slug === 'best-sellers'
            ? 'best_sellers'
            : undefined

    Promise.all([
      apiClient.get('/categories/'),
      apiClient.get('/products/', {
        params: {
          limit: 200,
          keyword: searchQuery || undefined,
          filter: effectiveFilter,
        },
      }),
    ])
      .then(([catRes, prodRes]) => {
        if (cancelled) return

        const all = catRes.data || []
        setAllCategories(all)
        const currentRoot = slug && slug !== 'all' ? all.find((c: any) => c.slug === slug) : null

        if (currentRoot) {
          setCurrentCategoryId(currentRoot.id)
          setCurrentCategoryName(currentRoot.name)
          const children = all.filter((c: any) => c.parent_id === currentRoot.id)
          setCategories(children)
        } else {
          setCurrentCategoryId(null)
          setCurrentCategoryName(null)
          setCategories(all.filter((c: any) => !c.parent_id))
        }

        setSelectedCategory(null)
        setCurrentPage(1)
        setErrorMsg('')
        setProducts(prodRes.data || [])
      })
      .catch((err) => {
        if (cancelled) return
        console.error('Lỗi tải danh sách sản phẩm:', err)
        setErrorMsg('Không thể tải danh sách sản phẩm. Vui lòng thử lại!')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug, searchQuery, filterType])

  const filteredProducts = useMemo(() => {
    const validCurrentCategoryIds = currentCategoryId
      ? new Set(collectCategoryDescendantIds(allCategories, currentCategoryId))
      : null
    const validSelectedCategoryIds = selectedCategory
      ? new Set(collectCategoryDescendantIds(allCategories, selectedCategory))
      : null

    return products.filter((p) => {
      const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(p)

      if (validCurrentCategoryIds && !validCurrentCategoryIds.has(p.category_id)) {
        return false
      }
      if (validSelectedCategoryIds && !validSelectedCategoryIds.has(p.category_id)) {
        return false
      }
      if (finalPrice < priceRange.min || finalPrice > priceRange.max) return false
      if (selectedSizes.length > 0) {
        const hasSize = p.variants?.some((v: any) => selectedSizes.includes(v.size))
        if (!hasSize) return false
      }
      if (filterType === 'new' && !isNewActive) return false
      if (filterType === 'sale' && !isSaleActive) return false
      if (slug === 'new-arrivals' && !isNewActive) return false
      if (slug === 'sale' && !isSaleActive) return false

      return true
    })
  }, [
    products,
    allCategories,
    currentCategoryId,
    selectedCategory,
    priceRange,
    selectedSizes,
    filterType,
    slug,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginatedProducts = filteredProducts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const handleSelectCategory = (id: number | null) => {
    setSelectedCategory(id)
    setCurrentPage(1)
  }

  const handlePriceChange = (range: { min: number; max: number }) => {
    setPriceRange(range)
    setCurrentPage(1)
  }

  const handleSizeChange = (sizes: string[]) => {
    setSelectedSizes(sizes)
    setCurrentPage(1)
  }

  const pageTitle = searchQuery
    ? `KẾT QUẢ TÌM KIẾM: "${searchQuery}"`
    : filterType === 'best_sellers' || slug === 'best-sellers'
      ? currentCategoryName
        ? `${currentCategoryName.toUpperCase()} · BÁN CHẠY NHẤT`
        : 'BÁN CHẠY NHẤT (30 NGÀY)'
      : filterType === 'new' || slug === 'new-arrivals'
        ? 'HÀNG MỚI VỀ'
        : filterType === 'sale' || slug === 'sale'
          ? 'KHUYẾN MÃI'
          : currentCategoryName
            ? currentCategoryName.toUpperCase()
            : slug && slug !== 'all'
              ? slug.toUpperCase()
              : 'TẤT CẢ SẢN PHẨM'

  return (
    <div className="max-w-[1240px] mx-auto px-5 py-10 flex flex-col md:flex-row gap-10">
      <ProductFilterSidebar
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={handleSelectCategory}
        priceRange={priceRange}
        setPriceRange={handlePriceChange}
        selectedSizes={selectedSizes}
        setSelectedSizes={handleSizeChange}
      />

      <main className="flex-1 min-w-0">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-light text-gray-900">
            {pageTitle}{' '}
            <span className="text-sm text-gray-400 font-normal ml-2">
              {filteredProducts.length} mặt hàng
            </span>
          </h1>
        </div>

        {loading ? (
          <p className="py-12 text-center text-sm text-gray-500">Đang tải sản phẩm...</p>
        ) : errorMsg ? (
          <div className="p-6 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
            {errorMsg}
          </div>
        ) : paginatedProducts.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">
            Không tìm thấy sản phẩm nào phù hợp.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
              {paginatedProducts.map((p) => {
                const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(p)
                const isLiked = wishlistIds.includes(p.id)
                const imageUrl = getPrimaryImageUrl(p.images)

                return (
                  <div key={p.id} className="relative flex flex-col">
                    {/* Nút yêu thích đặt ngoài Link */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        toggleWishlist(p.id)
                      }}
                      className="absolute top-2.5 right-2.5 z-20 bg-white/95 rounded-full p-1.5 shadow-sm cursor-pointer flex items-center justify-center"
                      aria-label="Thêm vào yêu thích"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill={isLiked ? '#7f0019' : 'none'}
                        stroke={isLiked ? '#7f0019' : '#9ca3af'}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                      </svg>
                    </button>

                    <Link
                      to={`/product/${p.id}`}
                      className="product-card block no-underline text-inherit flex-1"
                    >
                      <div className="product-card-img bg-gray-100 relative">
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={p.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-xs text-gray-400">
                            Chưa có ảnh
                          </div>
                        )}

                        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10">
                          {isNewActive && (
                            <span className="bg-gray-900 text-white px-2 py-1 text-[11px] font-bold">
                              NEW
                            </span>
                          )}
                          {isSaleActive && (
                            <span className="bg-[#7f0019] text-white px-2 py-1 text-[11px] font-bold">
                              SALE {p.discount_percent}%
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="py-2.5">
                        <h3 className="text-sm text-gray-900 mb-1 line-clamp-2">{p.name}</h3>
                        <div className="flex items-center gap-2">
                          <p className="text-sm text-[#7f0019] font-bold">
                            {finalPrice.toLocaleString('vi-VN')} VND
                          </p>
                          {isSaleActive && (
                            <p className="text-xs text-gray-400 line-through">
                              {Number(p.price).toLocaleString('vi-VN')} VND
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>

                    {/* Tách nút Mua Hàng ra khỏi thẻ <Link> */}
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${p.id}`)}
                      className="w-full py-2 border border-gray-200 bg-white hover:border-[#7f0019] hover:text-[#7f0019] transition-colors mt-1 cursor-pointer text-[13px] text-gray-900"
                    >
                      Mua Hàng
                    </button>
                  </div>
                )
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 text-xs border border-gray-200 disabled:opacity-40 hover:border-gray-900"
                >
                  Trước
                </button>
                <span className="text-xs text-gray-500 px-3">
                  Trang {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 text-xs border border-gray-200 disabled:opacity-40 hover:border-gray-900"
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
