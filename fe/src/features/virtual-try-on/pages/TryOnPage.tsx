import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CheckCircle2,
  Ruler,
  Shirt,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import type { FitPref, SizeAdviceResult, SizeEvaluationItem } from '@/features/ai-assistant/types/ai.types'
import type { Product } from '@/features/products/types/product.types'
import { TryOnViewer } from '../components/TryOnViewer'
import { SizeInputModal } from '../components/SizeInputModal'
import { DEFAULT_DEMO_MODELS, tryOnApi } from '../services/tryOnApi'
import {
  getAvailable3dColors,
  inferCategoryGenderFromText,
  resolveEffectiveConfigAndPoseForColor,
  type AvatarGender,
  type BodyMeasurements,
  type TryOnNavigationState,
} from '../types/tryOn.types'

const SIZE_ORDER: Record<string, number> = {
  XXS: 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  '2XL': 6,
  '3XL': 7,
}

const DEFAULT_TRYON_SIZES = ['XS', 'S', 'M', 'L', 'XL']

const DEFAULT_MEASUREMENTS: BodyMeasurements = {
  height_cm: 168,
  weight_kg: 58,
  fit_pref: 'Vừa vặn',
  gender: 'male',
}

function resolveFitForSelectedSize(
  selectedSize: string,
  advice: SizeAdviceResult | null
): SizeEvaluationItem {
  const cleanSize = (selectedSize || 'M').trim()
  if (!advice) {
    return {
      size: cleanSize,
      fit_level: 'fit',
      fit_status: 'Chưa có dữ liệu',
      message: 'Nhập chiều cao và cân nặng để hệ thống phân tích độ vừa vặn cho từng size.',
    }
  }

  const fits = advice.size_fits || {}
  const exactKey = Object.keys(fits).find((k) => k.toUpperCase() === cleanSize.toUpperCase())
  if (exactKey) {
    return fits[exactKey]
  }

  const selRank = SIZE_ORDER[cleanSize.toUpperCase()] ?? 3
  const recRank = SIZE_ORDER[(advice.recommended_size || 'M').toUpperCase()] ?? 3
  if (selRank < recRank) {
    return {
      size: cleanSize,
      fit_level: 'tight',
      fit_status: 'Chật',
      message: `Size ${cleanSize} nhỏ hơn size gợi ý (${advice.recommended_size}), có thể bị chật khi mặc.`,
    }
  }
  if (selRank > recRank) {
    return {
      size: cleanSize,
      fit_level: 'loose',
      fit_status: 'Rộng',
      message: `Size ${cleanSize} lớn hơn size gợi ý (${advice.recommended_size}), phom sẽ rộng hơn.`,
    }
  }

  return {
    size: cleanSize,
    fit_level: advice.fit_level ?? 'fit',
    fit_status: advice.fit_status ?? 'Vừa vặn',
    message: advice.message || advice.fit_reason,
  }
}

export function TryOnPage() {
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const navState = (location.state as TryOnNavigationState | null) ?? null

  const queryProductId = Number(searchParams.get('productId')) || undefined
  const initialProductId = navState?.productId ?? queryProductId

  const [catalogProducts, setCatalogProducts] = useState<Product[]>([])
  const [activeProduct, setActiveProduct] = useState<Product | null>(() => {
    if (navState?.glbUrl) {
      return {
        id: navState.productId ?? -1,
        name: navState.productName || 'Sản phẩm thử đồ 3D',
        category: navState.category || '',
        price: 0,
        image: '',
        glb_url: navState.glbUrl,
        glb_config: navState.glbConfig ?? null,
        avatar_pose: navState.avatarPose ?? null,
        category_gender: navState.categoryGender ?? null,
        colors: navState.availableColors,
        sizes: navState.availableSizes,
      }
    }
    return null
  })

  const [measurements, setMeasurements] = useState<BodyMeasurements>(
    () => navState?.measurements ?? DEFAULT_MEASUREMENTS
  )
  const [advice, setAdvice] = useState<SizeAdviceResult | null>(() => navState?.initialAdvice ?? null)
  const [selectedColor, setSelectedColor] = useState<string>(() => navState?.selectedColor || '')
  const [selectedSize, setSelectedSize] = useState<string>(
    () => navState?.selectedSize || navState?.initialAdvice?.recommended_size || 'M'
  )
  const [isMeasureModalOpen, setIsMeasureModalOpen] = useState(false)

  // Nạp danh sách sản phẩm hỗ trợ 3D (hoặc mẫu .glb demo)
  useEffect(() => {
    let cancelled = false
    tryOnApi
      .loadTryOnProducts(initialProductId)
      .then(({ products, activeProduct: resolved }) => {
        if (cancelled) return
        setCatalogProducts(products)
        if (!navState?.glbUrl && resolved) {
          setActiveProduct(resolved)
          if (!navState?.measurements) {
            const first3dColor = getAvailable3dColors(
              resolved.colors ?? [],
              resolved.glb_config ?? null,
              resolved.glb_url ?? null
            )[0]?.color
            const resolvedPoseGender = resolveEffectiveConfigAndPoseForColor(
              first3dColor,
              resolved.glb_config ?? null,
              resolved.avatar_pose ?? null
            ).avatarPose?.gender
            if (resolvedPoseGender) {
              setMeasurements((prev) => ({
                ...prev,
                gender: resolvedPoseGender,
              }))
            }
          }
        }
      })
      .catch(() => {
        // Giữ fallback demo nếu lỗi mạng
      })
    return () => {
      cancelled = true
    }
  }, [initialProductId, navState?.glbUrl, navState?.measurements])

  // Tự động tính gợi ý size ban đầu khi vào thẳng /3d-tryon chưa có navState.initialAdvice
  useEffect(() => {
    if (navState?.initialAdvice) return
    let cancelled = false
    const pid = activeProduct?.id ?? initialProductId
    tryOnApi
      .calculateSizeAdvice({
        productId: pid && pid > 0 ? pid : undefined,
        measurements,
      })
      .then((res) => {
        if (cancelled || !res) return
        setAdvice(res)
        if (!navState?.selectedSize && res.recommended_size) {
          setSelectedSize(res.recommended_size)
        }
      })
      .catch(() => {
        // Bỏ qua nếu backend chưa sẵn sàng
      })
    return () => {
      cancelled = true
    }
  }, [activeProduct?.id, initialProductId, measurements, navState?.initialAdvice, navState?.selectedSize])

  const sizeOptions = useMemo(() => {
    const productSizes = activeProduct?.sizes?.length ? activeProduct.sizes : []
    const baseSizes = productSizes.length > 0 ? productSizes : DEFAULT_TRYON_SIZES
    const unique = Array.from(new Set(baseSizes))
    return unique.sort((a, b) => (SIZE_ORDER[a.toUpperCase()] ?? 99) - (SIZE_ORDER[b.toUpperCase()] ?? 99))
  }, [activeProduct])

  const effectiveSelectedSize = useMemo(() => {
    const matched = sizeOptions.find((sz) => sz.toUpperCase() === selectedSize.trim().toUpperCase())
    if (matched) return matched
    const recMatched = advice?.recommended_size
      ? sizeOptions.find((sz) => sz.toUpperCase() === advice.recommended_size.trim().toUpperCase())
      : undefined
    return recMatched || sizeOptions[0] || selectedSize
  }, [advice, selectedSize, sizeOptions])

  const activeFit = useMemo(
    () => resolveFitForSelectedSize(effectiveSelectedSize, advice),
    [effectiveSelectedSize, advice]
  )

  const badgeStyles = useMemo(() => {
    if (activeFit.fit_level === 'tight') {
      return {
        wrapper: 'border-red-200 bg-red-50 text-red-700',
        dot: 'bg-red-600',
      }
    }
    if (activeFit.fit_level === 'loose') {
      return {
        wrapper: 'border-amber-200 bg-amber-50 text-amber-800',
        dot: 'bg-amber-500',
      }
    }
    return {
      wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      dot: 'bg-emerald-600',
    }
  }, [activeFit.fit_level])

  const rawGlbConfig = activeProduct ? (activeProduct.glb_config ?? null) : (navState?.glbConfig ?? null)
  const rawAvatarPose = activeProduct ? (activeProduct.avatar_pose ?? null) : (navState?.avatarPose ?? null)
  const available3dColors = useMemo(
    () =>
      getAvailable3dColors(
        activeProduct?.colors ?? navState?.availableColors ?? [],
        rawGlbConfig,
        activeProduct?.glb_url ?? navState?.glbUrl ?? null
      ),
    [activeProduct?.colors, activeProduct?.glb_url, navState?.availableColors, navState?.glbUrl, rawGlbConfig]
  )
  const activeColorOption = useMemo(
    () =>
      available3dColors.find(
        (c) => c.color.toLowerCase() === selectedColor.trim().toLowerCase()
      ) ||
      available3dColors[0] ||
      null,
    [available3dColors, selectedColor]
  )
  const effectiveColor = activeColorOption?.color
  const effectiveGlbUrl =
    activeColorOption?.glbUrl || activeProduct?.glb_url || DEFAULT_DEMO_MODELS[0].glb_url
  const effectiveProductName =
    activeProduct?.name || DEFAULT_DEMO_MODELS[0].name
  const effectiveCategory =
    activeProduct?.category || DEFAULT_DEMO_MODELS[0].category
  const lockedGender =
    activeProduct?.category_gender ??
    (activeProduct && activeProduct.id !== navState?.productId ? null : navState?.categoryGender) ??
    inferCategoryGenderFromText(activeProduct?.category)
  const effectiveGender: AvatarGender = lockedGender ?? measurements.gender
  const { glbConfig: resolvedGlbConfig, avatarPose: resolvedAvatarPose } = useMemo(
    () => resolveEffectiveConfigAndPoseForColor(effectiveColor, rawGlbConfig, rawAvatarPose),
    [effectiveColor, rawAvatarPose, rawGlbConfig]
  )

  const handleSelectCatalogProduct = async (productIdStr: string) => {
    const targetId = Number(productIdStr)
    const found = catalogProducts.find((p) => p.id === targetId)
    if (!found) return
    setActiveProduct(found)
    setSelectedColor('')

    const first3dColor = getAvailable3dColors(
      found.colors ?? [],
      found.glb_config ?? null,
      found.glb_url ?? null
    )[0]?.color
    const nextPoseGender = resolveEffectiveConfigAndPoseForColor(
      first3dColor,
      found.glb_config ?? null,
      found.avatar_pose ?? null
    ).avatarPose?.gender
    const nextLockedGender =
      found.category_gender ?? inferCategoryGenderFromText(found.category)
    const nextMeasurements: BodyMeasurements =
      !nextLockedGender && nextPoseGender
        ? { ...measurements, gender: nextPoseGender }
        : measurements
    if (nextMeasurements !== measurements) {
      setMeasurements(nextMeasurements)
    }

    try {
      const nextAdvice = await tryOnApi.calculateSizeAdvice({
        productId: found.id > 0 ? found.id : undefined,
        measurements: nextMeasurements,
      })
      setAdvice(nextAdvice)
      if (nextAdvice?.recommended_size) {
        setSelectedSize(nextAdvice.recommended_size)
      }
    } catch {
      // Giữ nguyên state hiện tại nếu lỗi
    }
  }

  const handleChangeFitPref = async (nextFit: FitPref) => {
    const updatedMeasurements: BodyMeasurements = { ...measurements, fit_pref: nextFit }
    setMeasurements(updatedMeasurements)
    try {
      const pid = activeProduct?.id ?? initialProductId
      const nextAdvice = await tryOnApi.calculateSizeAdvice({
        productId: pid && pid > 0 ? pid : undefined,
        measurements: updatedMeasurements,
      })
      if (nextAdvice) {
        setAdvice(nextAdvice)
        if (nextAdvice.recommended_size) {
          setSelectedSize(nextAdvice.recommended_size)
        }
      }
    } catch {
      // Giữ nguyên state hiện tại nếu lỗi
    }
  }

  return (
    <div className="min-h-[80vh] bg-white px-4 sm:px-6 md:px-10 py-8">
      <div className="max-w-[1360px] mx-auto">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7f0019]">
              <Box size={13} /> Phòng Thử Đồ 3D Trực Quan
            </div>
            <h1 className="mt-1 text-xl sm:text-2xl font-light text-gray-900">
              {effectiveProductName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeProduct && activeProduct.id > 0 ? (
              <Link
                to={`/product/${activeProduct.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-700 hover:border-gray-900"
              >
                <ArrowLeft size={14} /> Quay lại chi tiết sản phẩm
              </Link>
            ) : (
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3.5 py-2 text-xs font-medium text-gray-700 hover:border-gray-900"
              >
                <ShoppingBag size={14} /> Xem sản phẩm cửa hàng
              </Link>
            )}
            <button
              type="button"
              onClick={() => setIsMeasureModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7f0019] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5c0013]"
            >
              <Ruler size={14} /> Nhập / Sửa số đo
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Khung 3D ở giữa */}
          <div className="lg:col-span-8">
            <TryOnViewer
              gender={effectiveGender}
              glbUrl={effectiveGlbUrl}
              productName={effectiveProductName}
              category={effectiveCategory}
              selectedSize={effectiveSelectedSize}
              activeColor={effectiveColor}
              glbConfig={resolvedGlbConfig}
              avatarPose={resolvedAvatarPose}
            />
          </div>

          {/* Bảng điều khiển bên phải */}
          <aside className="lg:col-span-4 space-y-5 rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            {/* Thông tin sản phẩm / chọn mẫu thử */}
            <div className="border-b border-gray-100 pb-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400">
                    {effectiveCategory || 'Trang phục 3D'}
                  </span>
                  <h2 className="mt-1 text-base font-medium text-gray-900">
                    {effectiveProductName}
                  </h2>
                </div>
                <Shirt size={18} className="shrink-0 text-[#7f0019]" />
              </div>

              {catalogProducts.length > 1 && (
                <div className="mt-3">
                  <label htmlFor="tryon-model-select" className="mb-1 block text-[11px] text-gray-500">
                    Đổi mẫu trang phục 3D
                  </label>
                  <select
                    id="tryon-model-select"
                    value={activeProduct?.id ?? catalogProducts[0]?.id ?? ''}
                    onChange={(e) => handleSelectCatalogProduct(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-800 outline-none focus:border-[#7f0019]"
                  >
                    {catalogProducts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Chọn Màu sắc có model 3D */}
            {available3dColors.length > 0 && (
              <div>
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                  Màu sắc có mẫu 3D ({available3dColors.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {available3dColors.map((opt) => (
                    <button
                      key={opt.color}
                      type="button"
                      onClick={() => setSelectedColor(opt.color)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        effectiveColor === opt.color
                          ? 'border-[#7f0019] bg-[#7f0019] text-white'
                          : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {opt.color}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chọn Gu mặc */}
            <div>
              <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                Gu mặc mong muốn
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Vừa vặn', 'Thoải mái', 'Rất rộng'] as FitPref[]).map((fp) => (
                  <button
                    key={fp}
                    type="button"
                    onClick={() => handleChangeFitPref(fp)}
                    className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                      (measurements.fit_pref ?? 'Vừa vặn') === fp
                        ? 'border-[#7f0019] bg-[#7f0019] text-white'
                        : 'border-gray-200 text-gray-700 hover:border-gray-400'
                    }`}
                  >
                    {fp}
                  </button>
                ))}
              </div>
            </div>

            {/* Dropdown chọn Size */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <label htmlFor="tryon-size-select" className="text-xs font-semibold uppercase tracking-wider text-gray-700">
                  Chọn Size thử đồ
                </label>
                {advice?.recommended_size && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#7f0019]">
                    <Sparkles size={12} />{' '}
                    {advice.recommended_size_exists === false && advice.ideal_size
                      ? `Hợp ${advice.ideal_size} · Còn ${advice.recommended_size}`
                      : `Gợi ý: Size ${advice.recommended_size}`}
                  </span>
                )}
              </div>
              <select
                id="tryon-size-select"
                value={effectiveSelectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-900 outline-none focus:border-[#7f0019]"
              >
                {sizeOptions.map((sz) => (
                  <option key={sz} value={sz}>
                    Size {sz}
                    {advice?.recommended_size?.toUpperCase() === sz.toUpperCase()
                      ? advice?.recommended_size_exists === false
                        ? ' (Gần nhất hiện có)'
                        : ' (AI khuyên dùng)'
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Badge Feedback Chật / Vừa / Rộng */}
            <div className="space-y-2.5 rounded-xl border border-gray-100 bg-gray-50/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-gray-500">
                  Đánh giá độ vừa vặn
                </span>
                <span
                  data-testid="tryon-fit-badge"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyles.wrapper}`}
                >
                  <span className={`h-2 w-2 rounded-full ${badgeStyles.dot}`} />
                  {activeFit.fit_status}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-gray-700">{activeFit.message}</p>

              {advice?.fit_reason &&
                effectiveSelectedSize.toUpperCase() === advice.recommended_size.toUpperCase() &&
                advice.fit_reason !== activeFit.message && (
                  <p className="text-[11px] leading-relaxed text-gray-500 border-t border-gray-200/70 pt-2">
                    {advice.fit_reason}
                  </p>
                )}

              {advice?.product_type === 'SET' && (advice.size_ao || advice.size_quan) && (
                <div className="flex flex-wrap gap-2 text-[11px] text-gray-600">
                  {advice.size_ao && (
                    <span className="rounded bg-white border border-gray-200 px-2 py-0.5">
                      Áo: <strong>{advice.size_ao}</strong>
                    </span>
                  )}
                  {advice.size_quan && (
                    <span className="rounded bg-white border border-gray-200 px-2 py-0.5">
                      Quần: <strong>{advice.size_quan}</strong>
                    </span>
                  )}
                </div>
              )}

              {advice?.warning && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] ${
                    advice.warning_level === 'danger'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  <AlertTriangle
                    size={14}
                    className={`mt-0.5 shrink-0 ${
                      advice.warning_level === 'danger' ? 'text-red-600' : 'text-amber-600'
                    }`}
                  />
                  <span>{advice.warning}</span>
                </div>
              )}
            </div>

            {/* Số đo hiện tại & đổi Avatar */}
            <div className="rounded-xl border border-gray-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-800">Số đo cơ thể của bạn</span>
                {advice?.bmi && (
                  <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                    BMI {advice.bmi}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-gray-600">
                <div className="rounded-lg bg-gray-50 px-3 py-2">
                  <span className="block text-[10px] text-gray-400">Chiều cao</span>
                  <strong className="text-gray-900">{measurements.height_cm} cm</strong>
                </div>
                <div className="rounded-lg bg-gray-50 px-3 py-2">
                  <span className="block text-[10px] text-gray-400">Cân nặng</span>
                  <strong className="text-gray-900">{measurements.weight_kg} kg</strong>
                </div>
                {(measurements.chest_cm || measurements.waist_cm || measurements.hip_cm) && (
                  <div className="col-span-2 rounded-lg bg-gray-50 px-3 py-2 text-[11px]">
                    3 vòng:{' '}
                    <strong className="text-gray-900">
                      {measurements.chest_cm ?? '—'} / {measurements.waist_cm ?? '—'} /{' '}
                      {measurements.hip_cm ?? '—'} cm
                    </strong>
                  </div>
                )}
              </div>

              {lockedGender ? (
                <div className="flex items-center justify-between rounded-lg border border-[#7f0019]/20 bg-[#7f0019]/5 px-3 py-2 text-xs text-[#7f0019]">
                  <span className="font-semibold">
                    {lockedGender === 'female' ? 'Avatar Nữ' : 'Avatar Nam'}
                  </span>
                  <span className="text-[11px] text-gray-600">Tự động theo danh mục</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {(['male', 'female'] as AvatarGender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setMeasurements((prev) => ({ ...prev, gender: g }))}
                      className={`rounded-lg border py-1.5 text-xs font-medium transition-colors ${
                        effectiveGender === g
                          ? 'border-[#7f0019] bg-[#7f0019]/5 text-[#7f0019]'
                          : 'border-gray-200 text-gray-600 hover:border-gray-400'
                      }`}
                    >
                      {g === 'male' ? 'Avatar Nam' : 'Avatar Nữ'}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {activeProduct && activeProduct.id > 0 && (
              <Link
                to={`/product/${activeProduct.id}?size=${encodeURIComponent(effectiveSelectedSize)}`}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#7f0019]"
              >
                <CheckCircle2 size={15} /> Chọn mua Size {effectiveSelectedSize}
              </Link>
            )}
          </aside>
        </div>
      </div>

      <SizeInputModal
        open={isMeasureModalOpen}
        onClose={() => setIsMeasureModalOpen(false)}
        productId={activeProduct && activeProduct.id > 0 ? activeProduct.id : undefined}
        productName={effectiveProductName}
        category={effectiveCategory}
        lockedGender={lockedGender}
        initialMeasurements={{ ...measurements, gender: effectiveGender }}
        onSubmitSuccess={({ measurements: nextMeasurements, advice: nextAdvice }) => {
          setMeasurements(nextMeasurements)
          setAdvice(nextAdvice)
          if (nextAdvice?.recommended_size) {
            setSelectedSize(nextAdvice.recommended_size)
          }
          setIsMeasureModalOpen(false)
        }}
      />
    </div>
  )
}
