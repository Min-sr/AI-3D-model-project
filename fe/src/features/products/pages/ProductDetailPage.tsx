// src/features/products/pages/ProductDetailPage.tsx
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Box, Minus, Plus, Ruler, ShoppingBag } from 'lucide-react'
import { fetchProductById } from '@/features/products'
import { ProductGallery } from '../components/ProductGallery'
import { ProductReviewsSection } from '../components/ProductReviewsSection'
import { ProductSizeGuideModal } from '../components/ProductSizeGuideModal'
import { SizeInputModal } from '@/features/virtual-try-on/components/SizeInputModal'
import {
  getAvailable3dColors,
  resolve3dModelForColor,
} from '@/features/virtual-try-on/types/tryOn.types'
import type { Product } from '../types/product.types'
import { discountPercent, formatVnd } from '@/utils/format'
import { useCartStore } from '@/stores/cartStore'
import { useWishlistStore } from '@/stores/wishlistStore'
import { useUIStore } from '@/stores/uiStore'

interface ProductVariant {
  id?: number | string
  size?: string | null
  color?: string | null
  stock?: number | null
}

export function ProductDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedSize = searchParams.get('size')?.trim() || ''

  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)

  // Trạng thái có thể là undefined (chưa chọn)
  const [selectedSize, setSelectedSize] = useState<string | undefined>()
  const [selectedColor, setSelectedColor] = useState<string | undefined>()
  const [quantity, setQuantity] = useState(1)
  const [added, setAdded] = useState(false)
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false)
  const [isTryOnModalOpen, setIsTryOnModalOpen] = useState(false)

  const addItem = useCartStore((s) => s.addItem)
  const { wishlistIds, toggleWishlist } = useWishlistStore()
  const isLiked = product ? wishlistIds.includes(product.id) : false
  const { showModal } = useUIStore()

  const variants: ProductVariant[] = useMemo(
    () => (Array.isArray(product?.variants) ? product.variants : []),
    [product]
  )

  const displayColors: string[] = useMemo(() => {
    const fromVariants = Array.from(
      new Set(variants.map((v) => v.color).filter((c): c is string => Boolean(c)))
    )
    return fromVariants.length > 0 ? fromVariants : product?.colors || []
  }, [variants, product])

  const displaySizes: string[] = useMemo(() => {
    const fromVariants = Array.from(
      new Set(variants.map((v) => v.size).filter((s): s is string => Boolean(s)))
    )
    return fromVariants.length > 0 ? fromVariants : product?.sizes || []
  }, [variants, product])

  // Kiểm tra xem cặp Màu + Size có tồn tại trong DB không
  const hasVariant = (color?: string, size?: string) => {
    if (variants.length === 0) return true;
    return variants.some((v) => {
      const matchColor = !color || v.color === color;
      const matchSize = !size || v.size === size;
      return matchColor && matchSize;
    });
  };

  const numericId = Number(id)
  const isValidId = Number.isFinite(numericId)

  useEffect(() => {
    if (!isValidId) return

    let cancelled = false
    void fetchProductById(numericId)
      .then((data) => {
        if (cancelled) return
        setProduct(data ?? null)
        setAdded(false)
        setQuantity(1)

        const vList: ProductVariant[] = Array.isArray(data?.variants) ? data.variants : []

        // Tự động chọn biến thể theo ?size= (nếu quay lại từ phòng thử đồ 3D) hoặc biến thể đầu tiên còn hàng
        if (vList.length > 0) {
          const matchedRequested = requestedSize
            ? vList.find(
                (v) =>
                  v.size?.toUpperCase() === requestedSize.toUpperCase() && (v.stock ?? 0) > 0
              ) || vList.find((v) => v.size?.toUpperCase() === requestedSize.toUpperCase())
            : undefined
          const inStockVariant = matchedRequested || vList.find((v) => (v.stock ?? 0) > 0) || vList[0]
          setSelectedColor(inStockVariant.color ?? undefined)
          setSelectedSize(inStockVariant.size ?? undefined)
        } else {
          setSelectedColor(undefined)
          setSelectedSize(undefined)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [numericId, isValidId, requestedSize])

  // Logic chọn Màu
  const handleSelectColor = (color: string) => {
    setAdded(false);
    if (selectedColor === color) {
      setSelectedColor(undefined); // Bỏ chọn nếu bấm lại
      return;
    }
    
    setSelectedColor(color);
    
    // Nếu Size đang chọn không kết hợp được với Màu mới, tự động bỏ chọn Size
    if (selectedSize && !hasVariant(color, selectedSize)) {
      setSelectedSize(undefined);
    }
  }

  // Logic chọn Size
  const handleSelectSize = (size: string) => {
    setAdded(false);
    if (selectedSize === size) {
      setSelectedSize(undefined); // Bỏ chọn nếu bấm lại
      return;
    }

    setSelectedSize(size);

    // Nếu Màu đang chọn không kết hợp được với Size mới, tự động bỏ chọn Màu
    if (selectedColor && !hasVariant(selectedColor, size)) {
      setSelectedColor(undefined);
    }
  }

  // Nút Màu này có được click không
  const isColorClickable = (color: string) => {
    if (variants.length === 0) return true;
    if (selectedSize) {
      return hasVariant(color, selectedSize);
    }
    return true; // Nếu chưa chọn size, màu nào cũng click được
  }

  // Nút Size này có được click không
  const isSizeClickable = (size: string) => {
    if (variants.length === 0) return true;
    if (selectedColor) {
      return hasVariant(selectedColor, size);
    }
    return true; // Nếu chưa chọn màu, size nào cũng click được
  }

  // Tìm biến thể khớp
  const currentVariant = useMemo(() => {
    if (variants.length === 0) return undefined;
    return variants.find((v) => v.color === selectedColor && v.size === selectedSize);
  }, [variants, selectedColor, selectedSize]);

  const isSelectionComplete = 
    (displayColors.length === 0 || !!selectedColor) && 
    (displaySizes.length === 0 || !!selectedSize);

  // Trạng thái nút Thêm vào giỏ
  const maxStock =
    isSelectionComplete && variants.length > 0 ? Math.max(0, Number(currentVariant?.stock ?? 0)) : 99
  const isOutOfStock = isSelectionComplete && variants.length > 0
    ? (!currentVariant || (currentVariant.stock ?? 0) <= 0)
    : false
  const effectiveQty = Math.min(Math.max(1, quantity), Math.max(1, maxStock))

  const available3dColors = useMemo(
    () =>
      getAvailable3dColors(
        displayColors,
        product?.glb_config ?? null,
        product?.glb_url ?? null
      ),
    [displayColors, product?.glb_config, product?.glb_url]
  )
  const resolvedTryOnModel = useMemo(
    () =>
      resolve3dModelForColor(
        selectedColor,
        product?.glb_config ?? null,
        product?.glb_url ?? null
      ),
    [selectedColor, product?.glb_config, product?.glb_url]
  )
  const hasAny3dSupport = available3dColors.length > 0
  const canTryOn3d = Boolean(resolvedTryOnModel)
  const tryOnDisabledTooltip = !hasAny3dSupport
    ? 'Sản phẩm này chưa hỗ trợ thử đồ 3D'
    : `Màu "${selectedColor}" chưa hỗ trợ thử đồ 3D`

  // Bấm thêm vào giỏ
  const handleAdd = async () => {
    if (!product) return;
    if (displaySizes.length > 0 && !selectedSize) {
      return showModal({ type: 'error', title: 'Lỗi', message: 'Vui lòng chọn size!' });
    }
    if (displayColors.length > 0 && !selectedColor) {
      return showModal({ type: 'error', title: 'Lỗi', message: 'Vui lòng chọn màu!' });
    }
    
    // Nếu đã chọn đủ cả màu và size mà không tìm thấy biến thể
    if (variants.length > 0 && !currentVariant) {
      return showModal({ type: 'error', title: 'Lỗi', message: 'Kết hợp màu và size này không tồn tại!' });
    }

    try {
      await addItem(product, { size: selectedSize, color: selectedColor, quantity: effectiveQty });
      setAdded(true);
      setQuantity(1);
      showModal({
        type: 'success', title: 'Thành công', message: `Đã thêm ${effectiveQty} sản phẩm vào giỏ hàng!`,
        onClose: () => setAdded(false)
      });
    } catch (error: any) {
      const msg = error?.response?.data?.detail || error?.message || 'Không thể thêm vào giỏ hàng.';
      showModal({ type: 'error', title: 'Thêm thất bại', message: msg });
    }
  }

  if (!isValidId) {
    return <div className="py-20 text-center text-gray-500">Không tìm thấy sản phẩm</div>
  }
  if (loading) {
    return <div className="py-20 text-center text-gray-500">Đang tải sản phẩm...</div>
  }
  if (!product) {
    return <div className="py-20 text-center text-gray-500">Không tìm thấy sản phẩm</div>
  }

  const galleryImages = product.images?.length
    ? product.images
    : product.image
      ? [product.image]
      : []
  const discount = discountPercent(product.price, product.originalPrice)

  return (
    <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12">
      <div className="grid md:grid-cols-2 gap-12">
        <ProductGallery
          key={product.id}
          images={galleryImages}
          name={product.name}
          isNew={product.isNew}
          discount={discount}
        />

        <div className="flex flex-col justify-center max-w-md">
          <p className="text-[10px] tracking-widest text-gray-400 uppercase">{product.category}</p>
          <h1 className="text-xl font-light text-gray-900 mt-2 leading-snug">{product.name}</h1>
          <div className="flex items-baseline gap-3 mt-4">
            <p className="text-xl font-medium text-[#7f0019]">{formatVnd(product.price)}</p>
            {product.originalPrice && (
              <p className="text-sm text-gray-400 line-through">{formatVnd(product.originalPrice)}</p>
            )}
          </div>
          {product.material && (
            <p className="text-xs text-gray-500 mt-3">
              Chất liệu: <span className="text-gray-800">{product.material}</span>
            </p>
          )}
          <p className="text-xs text-gray-500 mt-4 leading-relaxed">{product.description}</p>

          {/* CHỌN MÀU */}
          {displayColors.length > 0 && (
            <div className="mt-8">
              <p className="text-[10px] tracking-widest uppercase text-gray-500 mb-3">Màu sắc</p>
              <div className="flex flex-wrap gap-2">
                {displayColors.map((color) => {
                  const clickable = isColorClickable(color);
                  const isSelected = selectedColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectColor(color)}
                      disabled={!clickable && !isSelected}
                      className={`min-w-10 px-3 py-2 text-xs border transition-colors ${
                        isSelected
                          ? 'border-[#7f0019] bg-[#7f0019] text-white'
                          : clickable
                            ? 'border-gray-200 text-gray-700 hover:border-gray-400 bg-white'
                            : 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed' // Đã bỏ line-through
                      }`}
                    >
                      {color}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* CHỌN SIZE */}
          {displaySizes.length > 0 && (
            <div className="mt-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <p className="text-[10px] tracking-widest uppercase text-gray-500">Size</p>
                <button
                  type="button"
                  onClick={() => setIsSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] text-gray-600 underline underline-offset-2 transition-colors hover:text-[#7f0019]"
                >
                  <Ruler size={12} /> Bảng Size &amp; Gợi ý AI
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {displaySizes.map((size) => {
                  const clickable = isSizeClickable(size);
                  const isSelected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSelectSize(size)}
                      disabled={!clickable && !isSelected}
                      className={`min-w-10 px-3 py-2 text-xs border transition-colors ${
                        isSelected
                          ? 'border-[#7f0019] bg-[#7f0019] text-white'
                          : clickable
                            ? 'border-gray-200 text-gray-700 hover:border-gray-400 bg-white'
                            : 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed' // Đã bỏ line-through
                      }`}
                    >
                      {size}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* SỐ LƯỢNG & NÚT THÊM VÀO GIỎ */}
          <div className="mt-8 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] tracking-widest uppercase text-gray-500">Số lượng</span>
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-gray-200 rounded-sm bg-white">
                  <button
                    type="button"
                    aria-label="Giảm số lượng"
                    disabled={isOutOfStock || effectiveQty <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    type="number"
                    aria-label="Số lượng"
                    min={1}
                    max={Math.max(1, maxStock)}
                    disabled={isOutOfStock}
                    value={effectiveQty}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      if (Number.isNaN(val)) return
                      setQuantity(Math.min(Math.max(1, Math.floor(val)), Math.max(1, maxStock)))
                    }}
                    className="w-12 h-9 text-center text-xs font-medium text-gray-900 border-x border-gray-200 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label="Tăng số lượng"
                    disabled={isOutOfStock || effectiveQty >= maxStock}
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                    className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
            <button 
              type="button" 
              className={`flex-1 font-semibold py-3 rounded-sm transition-colors flex items-center justify-center gap-2 border ${
                !isSelectionComplete
                  ? 'border-[#7f0019] bg-white text-[#7f0019] cursor-not-allowed' // Chưa chọn đủ
                  : isOutOfStock || added
                    ? 'border-transparent bg-gray-300 text-gray-500 cursor-not-allowed' // Hết hàng hoặc đã thêm
                    : 'border-transparent bg-[#7f0019] text-white hover:bg-[#5c0013]' // Bình thường
              }`}
              onClick={handleAdd}
              disabled={isOutOfStock || added || !isSelectionComplete}
            >
              <ShoppingBag size={15} strokeWidth={1.5} />
              {!isSelectionComplete 
                ? 'Vui lòng chọn Size/Màu' 
                : isOutOfStock 
                  ? 'Hết hàng' 
                  : added ? 'Đã thêm vào giỏ' : 'Thêm vào giỏ hàng'}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className={`w-12 h-12 flex items-center justify-center border transition-colors shrink-0 ${
                isLiked
                  ? 'border-[#7f0019] bg-[#7f0019]/5 text-[#7f0019]'
                  : 'border-gray-200 text-gray-400 hover:border-gray-900 hover:text-gray-900'
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill={isLiked ? '#7f0019' : 'none'} stroke={isLiked ? '#7f0019' : 'currentColor'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
              </svg>
            </button>
            </div>

            {/* Nút Thử đồ 3D theo Màu sắc */}
            <div
              className="group relative"
              title={!canTryOn3d ? tryOnDisabledTooltip : undefined}
            >
              <button
                type="button"
                disabled={!canTryOn3d}
                onClick={() => setIsTryOnModalOpen(true)}
                title={
                  canTryOn3d
                    ? 'Nhập số đo và thử đồ trên Avatar 3D'
                    : tryOnDisabledTooltip
                }
                className={`w-full py-3 rounded-sm border font-semibold text-sm transition-colors flex items-center justify-center gap-2 ${
                  canTryOn3d
                    ? 'border-[#7f0019] bg-white text-[#7f0019] hover:bg-[#7f0019]/5'
                    : 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed opacity-70'
                }`}
              >
                <Box size={16} strokeWidth={1.75} />
                <span>Thử đồ 3D</span>
                {!canTryOn3d && (
                  <span className="text-[11px] font-normal text-gray-400">
                    ({hasAny3dSupport ? 'Màu này chưa có 3D' : 'Chưa có mẫu 3D'})
                  </span>
                )}
              </button>
              {!canTryOn3d && (
                <div
                  role="tooltip"
                  className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-opacity absolute left-1/2 -translate-x-1/2 -top-9 z-20 whitespace-nowrap rounded bg-gray-900 px-2.5 py-1 text-[11px] text-white shadow-md"
                >
                  {tryOnDisabledTooltip}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <ProductReviewsSection key={product.id} productId={product.id} />

      <ProductSizeGuideModal
        open={isSizeGuideOpen}
        onClose={() => setIsSizeGuideOpen(false)}
        productId={product.id}
        productName={product.name}
        category={product.category}
        availableSizes={displaySizes}
        onSelectSize={(size) => {
          setAdded(false)
          setSelectedSize(size)
          if (selectedColor && !hasVariant(selectedColor, size)) {
            const firstColorForSize = variants.find(
              (v) => v.size === size && v.color
            )?.color
            setSelectedColor(firstColorForSize ?? undefined)
          }
        }}
      />

      <SizeInputModal
        open={isTryOnModalOpen}
        onClose={() => setIsTryOnModalOpen(false)}
        productId={product.id}
        productName={product.name}
        category={product.category}
        lockedGender={product.category_gender ?? null}
        onSubmitSuccess={({ measurements, advice }) => {
          setIsTryOnModalOpen(false)
          navigate(`/3d-tryon?productId=${product.id}`, {
            state: {
              productId: product.id,
              productName: product.name,
              category: product.category,
              glbUrl: resolvedTryOnModel?.glbUrl ?? product.glb_url,
              glbConfig: product.glb_config ?? null,
              avatarPose: product.avatar_pose ?? null,
              categoryGender: product.category_gender ?? null,
              availableColors: available3dColors.map((c) => c.color),
              selectedColor: resolvedTryOnModel?.color,
              availableSizes: displaySizes,
              selectedSize: advice?.recommended_size || selectedSize || displaySizes[0] || 'M',
              measurements,
              initialAdvice: advice,
            },
          })
        }}
      />
    </div>
  )
}