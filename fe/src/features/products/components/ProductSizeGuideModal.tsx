import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, Ruler, Sparkles, X } from 'lucide-react'
import { aiApi } from '@/features/ai-assistant/services/aiApi'
import type {
  AdvisorProductType,
  FitPref,
  ProductSizeChartResponse,
  SizeAdviceResult,
  SizeChartRow,
} from '@/features/ai-assistant/types/ai.types'

interface ProductSizeGuideModalProps {
  open: boolean
  onClose: () => void
  productId: number
  productName: string
  category?: string
  availableSizes: string[]
  onSelectSize?: (size: string) => void
}

function inferGuideProductType(
  category?: string,
  productName?: string,
  rows?: SizeChartRow[]
): AdvisorProductType {
  const text = `${category || ''} ${productName || ''}`.toLowerCase()
  if (/(nguyên bộ|đồ bộ|set | bộ|bộ đồ|combo|pijama|pyjama)/.test(text)) {
    return 'SET'
  }
  if (/(quần|quan |váy|chân váy|jean|kaki|chino|short|jogger|trouser|skirt)/.test(text)) {
    return 'BOTTOM'
  }
  if (/(áo|shirt|tee|polo|hoodie|sweater|cardigan|jacket|blazer|vest)/.test(text)) {
    return 'TOP'
  }
  if (rows && rows.length > 0) {
    const hasChest = rows.some((r) => r.chest_min != null || r.chest_max != null)
    const hasBottom = rows.some(
      (r) => r.waist_min != null || r.waist_max != null || r.hip_min != null || r.hip_max != null
    )
    if (hasChest && hasBottom) return 'SET'
    if (hasBottom && !hasChest) return 'BOTTOM'
  }
  return 'TOP'
}

function formatRange(
  min?: number | null,
  max?: number | null,
  unit = ''
): string {
  if (min == null && max == null) return '—'
  if (min != null && max != null) return `${min} - ${max}${unit}`
  if (min != null) return `Từ ${min}${unit}`
  return `Đến ${max}${unit}`
}

export function ProductSizeGuideModal({
  open,
  onClose,
  productId,
  productName,
  category,
  availableSizes,
  onSelectSize,
}: ProductSizeGuideModalProps) {
  const [chart, setChart] = useState<ProductSizeChartResponse | null>(null)
  const [loadedProductId, setLoadedProductId] = useState<number | null>(null)

  const [heightCm, setHeightCm] = useState('')
  const [weightKg, setWeightKg] = useState('')
  const [chestCm, setChestCm] = useState('')
  const [waistCm, setWaistCm] = useState('')
  const [hipCm, setHipCm] = useState('')
  const [fitPref, setFitPref] = useState<FitPref>('Vừa vặn')
  const [adviceState, setAdviceState] = useState<{ productId: number; result: SizeAdviceResult | null } | null>(null)
  const [advising, setAdvising] = useState(false)
  const [adviceErrorState, setAdviceErrorState] = useState<{ productId: number; message: string } | null>(null)

  const inferredProductType = useMemo(
    () => inferGuideProductType(category, productName, chart?.rows),
    [category, productName, chart]
  )
  const showChestInput = inferredProductType === 'TOP' || inferredProductType === 'SET'
  const showBottomInputs = inferredProductType === 'BOTTOM' || inferredProductType === 'SET'

  const advice = adviceState?.productId === productId ? adviceState.result : null
  const adviceError = adviceErrorState?.productId === productId ? adviceErrorState.message : ''
  const loadingChart = open && loadedProductId !== productId

  useEffect(() => {
    if (!open) return
    let cancelled = false
    aiApi
      .getProductSizeChart(productId)
      .then((res) => {
        if (!cancelled) {
          setChart(res)
          setLoadedProductId(productId)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setChart(null)
          setLoadedProductId(productId)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, productId])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  const handleCalculateSize = async (e: React.FormEvent) => {
    e.preventDefault()
    const h = heightCm.trim() ? Number(heightCm) : undefined
    const w = weightKg.trim() ? Number(weightKg) : undefined

    if (!h && !w) {
      setAdviceErrorState({ productId, message: 'Vui lòng nhập ít nhất chiều cao (cm) hoặc cân nặng (kg).' })
      return
    }
    if (h !== undefined && (Number.isNaN(h) || h < 100 || h > 230)) {
      setAdviceErrorState({ productId, message: 'Chiều cao hợp lệ trong khoảng 100 - 230 cm.' })
      return
    }
    if (w !== undefined && (Number.isNaN(w) || w < 25 || w > 200)) {
      setAdviceErrorState({ productId, message: 'Cân nặng hợp lệ trong khoảng 25 - 200 kg.' })
      return
    }

    const chest = showChestInput && chestCm.trim() ? Number(chestCm) : undefined
    if (chest !== undefined && (Number.isNaN(chest) || chest < 50 || chest > 180)) {
      setAdviceErrorState({ productId, message: 'Vòng ngực hợp lệ trong khoảng 50 - 180 cm.' })
      return
    }
    const waist = showBottomInputs && waistCm.trim() ? Number(waistCm) : undefined
    if (waist !== undefined && (Number.isNaN(waist) || waist < 40 || waist > 180)) {
      setAdviceErrorState({ productId, message: 'Vòng eo hợp lệ trong khoảng 40 - 180 cm.' })
      return
    }
    const hip = showBottomInputs && hipCm.trim() ? Number(hipCm) : undefined
    if (hip !== undefined && (Number.isNaN(hip) || hip < 50 || hip > 180)) {
      setAdviceErrorState({ productId, message: 'Vòng mông hợp lệ trong khoảng 50 - 180 cm.' })
      return
    }

    const inferredGender = (() => {
      const t = `${category || ''} ${productName || ''}`.toLowerCase()
      if (/\b(nữ|nu|female|woman|women|váy|đầm)\b/.test(t)) return 'female' as const
      if (/\b(nam|male|man|men)\b/.test(t)) return 'male' as const
      return 'unisex' as const
    })()

    try {
      setAdvising(true)
      setAdviceErrorState(null)
      const res = await aiApi.getSizeAdvice({
        product_id: productId,
        height_cm: h,
        weight_kg: w,
        chest_cm: chest,
        waist_cm: waist,
        hip_cm: hip,
        fit_pref: fitPref,
        product_type: inferredProductType,
        gender: inferredGender,
      })
      setAdviceState({ productId, result: res })
      if (!res) {
        setAdviceErrorState({ productId, message: 'Chưa tìm được size phù hợp từ bảng thông số hiện tại.' })
      }
    } catch {
      setAdviceErrorState({ productId, message: 'Không thể tính gợi ý size lúc này. Vui lòng thử lại.' })
    } finally {
      setAdvising(false)
    }
  }

  const canApplyRecommended = Boolean(
    advice?.recommended_size &&
      onSelectSize &&
      availableSizes.some(
        (s) => s.toUpperCase() === advice.recommended_size.toUpperCase()
      )
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Bảng Size & Gợi ý chọn Size"
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Ruler size={17} className="text-[#7f0019]" />
              <h2 className="text-base font-medium text-gray-900">
                Bảng Size &amp; Tư vấn kích cỡ
              </h2>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              {productName}{' '}
              {chart && (
                <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-[10px] text-gray-600">
                  {chart.source === 'product'
                    ? 'Bảng Size riêng của sản phẩm'
                    : 'Bảng Size chuẩn MUJI'}
                </span>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng size"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="max-h-[75vh] space-y-5 overflow-y-auto px-6 py-5">
          {/* Công cụ nhập số đo gợi ý Size */}
          <form
            onSubmit={handleCalculateSize}
            className="rounded-xl border border-gray-200 bg-[#fafafa] p-4"
          >
            <div className="mb-3 flex items-center gap-1.5 text-xs font-medium text-gray-900">
              <Sparkles size={14} className="text-[#7f0019]" />
              <span>Nhập số đo cơ thể để gợi ý Size nhanh</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 sm:items-end">
              <div>
                <label className="mb-1 block text-[11px] text-gray-600">
                  Chiều cao (cm)
                </label>
                <input
                  type="number"
                  min={100}
                  max={230}
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="VD: 165"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-gray-600">
                  Cân nặng (kg)
                </label>
                <input
                  type="number"
                  min={25}
                  max={200}
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="VD: 55"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-gray-600">
                  Gu mặc
                </label>
                <select
                  value={fitPref}
                  onChange={(e) => setFitPref(e.target.value as FitPref)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs outline-none focus:border-[#7f0019]"
                >
                  <option value="Vừa vặn">Vừa vặn</option>
                  <option value="Thoải mái">Thoải mái</option>
                  <option value="Rất rộng">Rất rộng</option>
                </select>
              </div>

              {showChestInput && (
                <div>
                  <label className="mb-1 block text-[11px] text-gray-600">
                    Vòng ngực (cm) <span className="text-gray-400">(tùy chọn)</span>
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={180}
                    value={chestCm}
                    onChange={(e) => setChestCm(e.target.value)}
                    placeholder="VD: 88"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                  />
                </div>
              )}

              {showBottomInputs && (
                <>
                  <div>
                    <label className="mb-1 block text-[11px] text-gray-600">
                      Vòng eo (cm) <span className="text-gray-400">(tùy chọn)</span>
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={180}
                      value={waistCm}
                      onChange={(e) => setWaistCm(e.target.value)}
                      placeholder="VD: 70"
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-gray-600">
                      Vòng mông (cm) <span className="text-gray-400">(tùy chọn)</span>
                    </label>
                    <input
                      type="number"
                      min={50}
                      max={180}
                      value={hipCm}
                      onChange={(e) => setHipCm(e.target.value)}
                      placeholder="VD: 92"
                      className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={advising}
                className="flex h-[34px] items-center justify-center gap-1.5 rounded-lg bg-[#7f0019] px-4 text-xs font-medium text-white transition-colors hover:bg-[#5c0013] disabled:opacity-50"
              >
                {advising ? (
                  <>
                    <Loader2 size={13} className="animate-spin" /> Đang tính...
                  </>
                ) : (
                  'Gợi ý Size'
                )}
              </button>
            </div>

            {adviceError && (
              <p className="mt-2.5 text-xs text-red-600">{adviceError}</p>
            )}

            {advice && (
              <div
                className={`mt-3 space-y-2 rounded-lg border px-3.5 py-2.5 ${
                  advice.warning_level === 'danger'
                    ? 'border-red-200 bg-red-50'
                    : advice.recommended_size_exists === false || advice.warning_level === 'warning'
                      ? 'border-amber-200 bg-amber-50'
                      : 'border-emerald-200 bg-emerald-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        advice.warning_level === 'danger'
                          ? 'text-red-900'
                          : advice.recommended_size_exists === false || advice.warning_level === 'warning'
                            ? 'text-amber-900'
                            : 'text-emerald-900'
                      }`}
                    >
                      {advice.recommended_size_exists === false && advice.ideal_size
                        ? `Size hợp nhất: ${advice.ideal_size} (SP không có) · Size gần nhất: ${advice.recommended_size}`
                        : `Size phù hợp: ${advice.recommended_size}`}
                      {advice.fit_status ? ` (${advice.fit_status})` : ''}
                      {advice.note ? ` — ${advice.note}` : ''}
                    </p>
                    <p
                      className={`mt-0.5 text-[11px] ${
                        advice.warning_level === 'danger'
                          ? 'text-red-800'
                          : advice.recommended_size_exists === false || advice.warning_level === 'warning'
                            ? 'text-amber-800'
                            : 'text-emerald-800'
                      }`}
                    >
                      {advice.fit_reason}
                    </p>
                  </div>

                  {canApplyRecommended && (
                    <button
                      type="button"
                      onClick={() => {
                        const matched = availableSizes.find(
                          (s) =>
                            s.toUpperCase() ===
                            advice.recommended_size.toUpperCase()
                        )
                        if (matched && onSelectSize) {
                          onSelectSize(matched)
                          onClose()
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-800"
                    >
                      <Check size={13} /> Chọn Size {advice.recommended_size}
                    </button>
                  )}
                </div>
              </div>
            )}
          </form>

          {/* Bảng thông số */}
          {loadingChart ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs text-gray-500">
              <Loader2 size={15} className="animate-spin text-[#7f0019]" />
              <span>Đang tải bảng size...</span>
            </div>
          ) : !chart || chart.rows.length === 0 ? (
            <p className="py-6 text-center text-xs text-gray-500">
              Sản phẩm chưa có thông số bảng size chi tiết.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              {(() => {
                const hasChest = chart.rows.some((r) => r.chest_min != null || r.chest_max != null)
                const hasWaist = chart.rows.some((r) => r.waist_min != null || r.waist_max != null)
                const hasHip = chart.rows.some((r) => r.hip_min != null || r.hip_max != null)
                const showLegacyChest = hasChest || (!hasWaist && !hasHip)
                return (
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-medium text-gray-600">
                        <th className="px-3 py-2.5">Size</th>
                        <th className="px-3 py-2.5">Chiều cao</th>
                        <th className="px-3 py-2.5">Cân nặng</th>
                        {showLegacyChest && (
                          <th className="px-3 py-2.5">
                            {hasWaist || hasHip ? 'Vòng ngực' : 'Ngực / Eo'}
                          </th>
                        )}
                        {hasWaist && <th className="px-3 py-2.5">Vòng eo</th>}
                        {hasHip && <th className="px-3 py-2.5">Vòng mông</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {chart.rows.map((row) => {
                        const isHighlighted =
                          advice?.recommended_size?.toUpperCase() ===
                          row.size.toUpperCase()
                        return (
                          <tr
                            key={row.size}
                            className={`border-b border-gray-100 last:border-b-0 ${
                              isHighlighted ? 'bg-amber-50/80 font-medium' : 'bg-white'
                            }`}
                          >
                            <td className="px-3 py-2.5 font-semibold text-gray-900">
                              {row.size}
                              {isHighlighted && (
                                <span className="ml-1.5 rounded bg-[#7f0019] px-1.5 py-0.5 text-[9px] text-white">
                                  Gợi ý
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-gray-700">
                              {formatRange(row.height_min, row.height_max, ' cm')}
                            </td>
                            <td className="px-3 py-2.5 text-gray-700">
                              {formatRange(row.weight_min, row.weight_max, ' kg')}
                            </td>
                            {showLegacyChest && (
                              <td className="px-3 py-2.5 text-gray-700">
                                {formatRange(row.chest_min, row.chest_max, ' cm')}
                              </td>
                            )}
                            {hasWaist && (
                              <td className="px-3 py-2.5 text-gray-700">
                                {formatRange(row.waist_min, row.waist_max, ' cm')}
                              </td>
                            )}
                            {hasHip && (
                              <td className="px-3 py-2.5 text-gray-700">
                                {formatRange(row.hip_min, row.hip_max, ' cm')}
                              </td>
                            )}
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
