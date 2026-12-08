import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Box, Loader2, Ruler, Sparkles, User, X } from 'lucide-react'
import type { FitPref, SizeAdviceResult } from '@/features/ai-assistant/types/ai.types'
import { tryOnApi } from '../services/tryOnApi'
import type { AvatarGender, BodyMeasurements } from '../types/tryOn.types'

const FIT_PREF_OPTIONS: Array<{ value: FitPref; hint: string }> = [
  { value: 'Vừa vặn', hint: 'Ôm vừa chuẩn (-1cm)' },
  { value: 'Thoải mái', hint: 'Dư nhẹ dễ vận động (+2cm)' },
  { value: 'Rất rộng', hint: 'Oversize thoải mái (+5~6cm)' },
]

interface SizeInputModalProps {
  open: boolean
  onClose: () => void
  productId?: number
  productName: string
  category?: string
  lockedGender?: AvatarGender | null
  defaultGender?: AvatarGender | null
  initialMeasurements?: Partial<BodyMeasurements>
  onSubmitSuccess: (payload: {
    measurements: BodyMeasurements
    advice: SizeAdviceResult | null
  }) => void
}

function inferDefaultGender(category?: string, productName?: string): AvatarGender {
  const text = `${category || ''} ${productName || ''}`.toLowerCase()
  if (/(nữ|female|woman|women|váy|đầm)/.test(text)) return 'female'
  return 'male'
}

export function SizeInputModal({
  open,
  onClose,
  productId,
  productName,
  category,
  lockedGender = null,
  defaultGender = null,
  initialMeasurements,
  onSubmitSuccess,
}: SizeInputModalProps) {
  const [heightCm, setHeightCm] = useState(() =>
    initialMeasurements?.height_cm ? String(initialMeasurements.height_cm) : ''
  )
  const [weightKg, setWeightKg] = useState(() =>
    initialMeasurements?.weight_kg ? String(initialMeasurements.weight_kg) : ''
  )
  const [chestCm, setChestCm] = useState(() =>
    initialMeasurements?.chest_cm ? String(initialMeasurements.chest_cm) : ''
  )
  const [waistCm, setWaistCm] = useState(() =>
    initialMeasurements?.waist_cm ? String(initialMeasurements.waist_cm) : ''
  )
  const [hipCm, setHipCm] = useState(() =>
    initialMeasurements?.hip_cm ? String(initialMeasurements.hip_cm) : ''
  )
  const [genderOverride, setGenderOverride] = useState<AvatarGender | null>(null)
  const effectiveGender =
    lockedGender ??
    genderOverride ??
    initialMeasurements?.gender ??
    defaultGender ??
    inferDefaultGender(category, productName)
  const [fitPref, setFitPref] = useState<FitPref>(
    () => initialMeasurements?.fit_pref ?? 'Vừa vặn'
  )

  const [errorMsg, setErrorMsg] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleClose = useCallback(() => {
    setGenderOverride(null)
    onClose()
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, handleClose])

  // Tính BMI live để hiển thị cảnh báo mềm nếu số đo bất thường (VD: 140cm - 100kg) nhưng vẫn cho thử đồ
  const liveBmiInfo = useMemo(() => {
    const h = Number(heightCm)
    const w = Number(weightKg)
    if (!heightCm.trim() || !weightKg.trim() || Number.isNaN(h) || Number.isNaN(w) || h <= 0 || w <= 0) {
      return { bmi: null as number | null, warning: '' }
    }
    const bmi = Number((w / Math.pow(h / 100, 2)).toFixed(1))
    if (bmi > 35 || bmi < 14) {
      return {
        bmi,
        warning: `Lưu ý: Tỉ lệ chiều cao ${h}cm / cân nặng ${w}kg cho BMI = ${bmi} (nằm ngoài ngưỡng phổ thông). Hệ thống vẫn cho phép thử đồ nhưng bạn nên đối chiếu thêm số đo 3 vòng.`,
      }
    }
    return { bmi, warning: '' }
  }, [heightCm, weightKg])

  if (!open) return null

  const parseOptional = (raw: string, label: string, min: number, max: number): { value?: number; error?: string } => {
    const trimmed = raw.trim()
    if (!trimmed) return {}
    const num = Number(trimmed)
    if (Number.isNaN(num) || num < min || num > max) {
      return { error: `${label} hợp lệ nằm trong khoảng ${min} - ${max} cm.` }
    }
    return { value: num }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')

    const h = Number(heightCm)
    const w = Number(weightKg)
    if (!heightCm.trim() || Number.isNaN(h) || h < 100 || h > 230) {
      setErrorMsg('Vui lòng nhập Chiều cao hợp lệ (100 - 230 cm).')
      return
    }
    if (!weightKg.trim() || Number.isNaN(w) || w < 25 || w > 200) {
      setErrorMsg('Vui lòng nhập Cân nặng hợp lệ (25 - 200 kg).')
      return
    }

    const chest = parseOptional(chestCm, 'Vòng 1 (ngực)', 50, 180)
    if (chest.error) return setErrorMsg(chest.error)
    const waist = parseOptional(waistCm, 'Vòng 2 (eo)', 40, 180)
    if (waist.error) return setErrorMsg(waist.error)
    const hip = parseOptional(hipCm, 'Vòng 3 (mông)', 50, 180)
    if (hip.error) return setErrorMsg(hip.error)

    const measurements: BodyMeasurements = {
      height_cm: h,
      weight_kg: w,
      chest_cm: chest.value,
      waist_cm: waist.value,
      hip_cm: hip.value,
      fit_pref: fitPref,
      gender: effectiveGender,
    }

    try {
      setSubmitting(true)
      const advice = await tryOnApi.calculateSizeAdvice({
        productId,
        measurements,
      })
      setGenderOverride(null)
      onSubmitSuccess({ measurements, advice })
    } catch {
      setErrorMsg('Không thể kết nối máy chủ tư vấn Size. Vui lòng thử lại.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose()
      }}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Nhập số đo thử đồ 3D"
      >
        <div className="flex items-start justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Box size={18} className="text-[#7f0019]" />
              <h2 className="text-base font-medium text-gray-900">
                Nhập số đo cơ thể để Thử đồ 3D
              </h2>
            </div>
            <p className="mt-1 text-xs text-gray-500 line-clamp-1">{productName}</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng modal nhập số đo"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[80vh] overflow-y-auto px-6 py-5 space-y-5">
          {/* Dáng Avatar (tự động theo danh mục Nam/Nữ nếu sản phẩm thuộc danh mục con Nam/Nữ) */}
          <div>
            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-gray-500">
              <User size={13} /> Dáng người mẫu 3D
            </span>
            {lockedGender ? (
              <div className="flex items-center justify-between rounded-lg border border-[#7f0019]/25 bg-[#7f0019]/5 px-3 py-2 text-xs text-[#7f0019]">
                <span className="font-semibold">
                  {lockedGender === 'female' ? 'Avatar Nữ' : 'Avatar Nam'}
                </span>
                <span className="text-[11px] text-gray-600">Tự động theo danh mục</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    { id: 'male', label: 'Avatar Nam' },
                    { id: 'female', label: 'Avatar Nữ' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGenderOverride(opt.id)}
                    className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      effectiveGender === opt.id
                        ? 'border-[#7f0019] bg-[#7f0019]/5 text-[#7f0019]'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Bắt buộc: Chiều cao & Cân nặng */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-gray-500">
                <Ruler size={13} /> Thông số bắt buộc
              </span>
              {liveBmiInfo.bmi !== null && (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-700">
                  BMI: {liveBmiInfo.bmi}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tryon-height" className="mb-1 block text-xs font-medium text-gray-700">
                  Chiều cao (cm) <span className="text-[#7f0019]">*</span>
                </label>
                <input
                  id="tryon-height"
                  type="number"
                  required
                  min={100}
                  max={230}
                  step="any"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  placeholder="VD: 168"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#7f0019]"
                />
              </div>
              <div>
                <label htmlFor="tryon-weight" className="mb-1 block text-xs font-medium text-gray-700">
                  Cân nặng (kg) <span className="text-[#7f0019]">*</span>
                </label>
                <input
                  id="tryon-weight"
                  type="number"
                  required
                  min={25}
                  max={200}
                  step="any"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder="VD: 58"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#7f0019]"
                />
              </div>
            </div>
          </div>

          {/* Gu mặc */}
          <div>
            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-gray-500">
              <Sparkles size={13} /> Gu mặc mong muốn
            </span>
            <div className="grid grid-cols-3 gap-2">
              {FIT_PREF_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFitPref(opt.value)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    fitPref === opt.value
                      ? 'border-[#7f0019] bg-[#7f0019]/5 text-[#7f0019]'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  <span className="block text-xs font-semibold">{opt.value}</span>
                  <span className="block text-[10px] text-gray-500 mt-0.5">{opt.hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Tùy chọn: Số đo 3 vòng */}
          <div>
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-gray-500">
              Số đo 3 vòng (Tùy chọn — giúp cảnh báo Chật/Rộng chính xác hơn)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="tryon-chest" className="mb-1 block text-xs text-gray-600">
                  Vòng 1 - Ngực (cm)
                </label>
                <input
                  id="tryon-chest"
                  type="number"
                  min={50}
                  max={180}
                  step="any"
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                  placeholder="VD: 90"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                />
              </div>
              <div>
                <label htmlFor="tryon-waist" className="mb-1 block text-xs text-gray-600">
                  Vòng 2 - Eo (cm)
                </label>
                <input
                  id="tryon-waist"
                  type="number"
                  min={40}
                  max={180}
                  step="any"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  placeholder="VD: 74"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                />
              </div>
              <div>
                <label htmlFor="tryon-hip" className="mb-1 block text-xs text-gray-600">
                  Vòng 3 - Mông (cm)
                </label>
                <input
                  id="tryon-hip"
                  type="number"
                  min={50}
                  max={180}
                  step="any"
                  value={hipCm}
                  onChange={(e) => setHipCm(e.target.value)}
                  placeholder="VD: 92"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs outline-none focus:border-[#7f0019]"
                />
              </div>
            </div>
          </div>

          {liveBmiInfo.warning && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
              <p className="leading-relaxed">{liveBmiInfo.warning}</p>
            </div>
          )}

          {errorMsg && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-600">{errorMsg}</p>
          )}

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="w-full sm:w-auto rounded-lg border border-gray-200 px-4 py-2.5 text-xs font-medium text-gray-600 hover:border-gray-400"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-[#7f0019] px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#5c0013] disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Đang tính toán...
                </>
              ) : (
                <>
                  <Box size={14} /> Bắt đầu thử đồ
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
