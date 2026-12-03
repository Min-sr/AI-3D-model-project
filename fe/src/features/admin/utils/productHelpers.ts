import type { VariantItem } from '../components/VariantEditorSection'
import type { SizeChartRow } from '../services/adminApi'

export type SizeChartMode =
  | 'men_top'
  | 'women_top'
  | 'men_bottom'
  | 'women_bottom'
  | 'men_set'
  | 'women_set'
  | 'general'
  | 'none'

export const STANDARD_SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const
export const FULL_MUJI_LOAD_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const

const STANDARD_SIZE_SET = new Set<string>(STANDARD_SIZE_ORDER)

export function isStandardClothingSize(size?: string | null): boolean {
  return STANDARD_SIZE_SET.has((size || '').trim().toUpperCase())
}

export function isFreesizeValue(size?: string | null): boolean {
  const norm = (size || '').trim().toUpperCase()
  return norm === 'F' || norm === 'FREESIZE' || norm === 'FREE SIZE'
}

export const VARIANT_SIZE_OPTIONS: { value: string; label: string }[] = [
  { value: 'XS', label: 'XS' },
  { value: 'S', label: 'S' },
  { value: 'M', label: 'M' },
  { value: 'L', label: 'L' },
  { value: 'XL', label: 'XL' },
  { value: 'XXL', label: 'XXL' },
  { value: 'XXXL', label: 'XXXL' },
  { value: 'F', label: 'F (Freesize)' },
  { value: 'None', label: 'None (Ngoài Nam / Nữ / Phụ kiện)' },
]

export const SIZE_CHART_MODE_LABELS: Record<SizeChartMode, string> = {
  men_top: 'Áo Nam',
  women_top: 'Áo Nữ',
  men_bottom: 'Quần Nam',
  women_bottom: 'Quần / Váy Nữ',
  men_set: 'Set đồ Nam',
  women_set: 'Set đồ Nữ',
  general: 'Thời trang chung',
  none: 'Phụ kiện (Không bảng Size)',
}

export const SIZE_PRESETS_BY_MODE: Record<Exclude<SizeChartMode, 'none'>, SizeChartRow[]> = {
  women_top: [
    { size: 'XS', height_min: 148, height_max: 155, weight_min: 38, weight_max: 44, chest_min: 74, chest_max: 79 },
    { size: 'S', height_min: 152, height_max: 160, weight_min: 43, weight_max: 49, chest_min: 78, chest_max: 83 },
    { size: 'M', height_min: 156, height_max: 165, weight_min: 48, weight_max: 55, chest_min: 82, chest_max: 88 },
    { size: 'L', height_min: 160, height_max: 170, weight_min: 54, weight_max: 62, chest_min: 87, chest_max: 93 },
    { size: 'XL', height_min: 163, height_max: 174, weight_min: 61, weight_max: 70, chest_min: 92, chest_max: 98 },
    { size: 'XXL', height_min: 165, height_max: 176, weight_min: 68, weight_max: 78, chest_min: 97, chest_max: 104 },
    { size: 'XXXL', height_min: 167, height_max: 178, weight_min: 75, weight_max: 86, chest_min: 102, chest_max: 110 },
    { size: 'F', height_min: 150, height_max: 168, weight_min: 42, weight_max: 60, chest_min: 78, chest_max: 92 },
  ],
  men_top: [
    { size: 'XS', height_min: 158, height_max: 165, weight_min: 48, weight_max: 55, chest_min: 82, chest_max: 87 },
    { size: 'S', height_min: 163, height_max: 170, weight_min: 54, weight_max: 62, chest_min: 86, chest_max: 92 },
    { size: 'M', height_min: 168, height_max: 175, weight_min: 60, weight_max: 69, chest_min: 91, chest_max: 97 },
    { size: 'L', height_min: 172, height_max: 180, weight_min: 68, weight_max: 77, chest_min: 96, chest_max: 103 },
    { size: 'XL', height_min: 176, height_max: 185, weight_min: 76, weight_max: 86, chest_min: 102, chest_max: 109 },
    { size: 'XXL', height_min: 180, height_max: 190, weight_min: 84, weight_max: 96, chest_min: 108, chest_max: 116 },
    { size: 'XXXL', height_min: 184, height_max: 195, weight_min: 94, weight_max: 108, chest_min: 115, chest_max: 124 },
    { size: 'F', height_min: 165, height_max: 180, weight_min: 56, weight_max: 78, chest_min: 88, chest_max: 104 },
  ],
  women_bottom: [
    { size: 'XS', height_min: 148, height_max: 155, weight_min: 38, weight_max: 44, waist_min: 58, waist_max: 62, hip_min: 82, hip_max: 86 },
    { size: 'S', height_min: 152, height_max: 160, weight_min: 43, weight_max: 49, waist_min: 62, waist_max: 66, hip_min: 85, hip_max: 90 },
    { size: 'M', height_min: 156, height_max: 165, weight_min: 48, weight_max: 55, waist_min: 66, waist_max: 71, hip_min: 89, hip_max: 94 },
    { size: 'L', height_min: 160, height_max: 170, weight_min: 54, weight_max: 62, waist_min: 70, waist_max: 76, hip_min: 93, hip_max: 99 },
    { size: 'XL', height_min: 163, height_max: 174, weight_min: 61, weight_max: 70, waist_min: 75, waist_max: 82, hip_min: 98, hip_max: 104 },
    { size: 'XXL', height_min: 165, height_max: 176, weight_min: 68, weight_max: 78, waist_min: 81, waist_max: 88, hip_min: 103, hip_max: 110 },
    { size: 'XXXL', height_min: 167, height_max: 178, weight_min: 75, weight_max: 86, waist_min: 87, waist_max: 95, hip_min: 109, hip_max: 116 },
    { size: 'F', height_min: 150, height_max: 168, weight_min: 42, weight_max: 60, waist_min: 62, waist_max: 76, hip_min: 85, hip_max: 99 },
  ],
  men_bottom: [
    { size: 'XS', height_min: 158, height_max: 165, weight_min: 48, weight_max: 55, waist_min: 68, waist_max: 72, hip_min: 84, hip_max: 88 },
    { size: 'S', height_min: 163, height_max: 170, weight_min: 54, weight_max: 62, waist_min: 72, waist_max: 77, hip_min: 88, hip_max: 93 },
    { size: 'M', height_min: 168, height_max: 175, weight_min: 60, weight_max: 69, waist_min: 77, waist_max: 82, hip_min: 92, hip_max: 97 },
    { size: 'L', height_min: 172, height_max: 180, weight_min: 68, weight_max: 77, waist_min: 82, waist_max: 87, hip_min: 96, hip_max: 102 },
    { size: 'XL', height_min: 176, height_max: 185, weight_min: 76, weight_max: 86, waist_min: 87, waist_max: 93, hip_min: 101, hip_max: 107 },
    { size: 'XXL', height_min: 180, height_max: 190, weight_min: 84, weight_max: 96, waist_min: 92, waist_max: 99, hip_min: 106, hip_max: 113 },
    { size: 'XXXL', height_min: 184, height_max: 195, weight_min: 94, weight_max: 108, waist_min: 98, waist_max: 106, hip_min: 112, hip_max: 120 },
    { size: 'F', height_min: 165, height_max: 180, weight_min: 56, weight_max: 78, waist_min: 74, waist_max: 88, hip_min: 90, hip_max: 104 },
  ],
  women_set: [
    { size: 'XS', height_min: 148, height_max: 155, weight_min: 38, weight_max: 44, chest_min: 74, chest_max: 79, waist_min: 58, waist_max: 62, hip_min: 82, hip_max: 86 },
    { size: 'S', height_min: 152, height_max: 160, weight_min: 43, weight_max: 49, chest_min: 78, chest_max: 83, waist_min: 62, waist_max: 66, hip_min: 85, hip_max: 90 },
    { size: 'M', height_min: 156, height_max: 165, weight_min: 48, weight_max: 55, chest_min: 82, chest_max: 88, waist_min: 66, waist_max: 71, hip_min: 89, hip_max: 94 },
    { size: 'L', height_min: 160, height_max: 170, weight_min: 54, weight_max: 62, chest_min: 87, chest_max: 93, waist_min: 70, waist_max: 76, hip_min: 93, hip_max: 99 },
    { size: 'XL', height_min: 163, height_max: 174, weight_min: 61, weight_max: 70, chest_min: 92, chest_max: 98, waist_min: 75, waist_max: 82, hip_min: 98, hip_max: 104 },
    { size: 'XXL', height_min: 165, height_max: 176, weight_min: 68, weight_max: 78, chest_min: 97, chest_max: 104, waist_min: 81, waist_max: 88, hip_min: 103, hip_max: 110 },
    { size: 'XXXL', height_min: 167, height_max: 178, weight_min: 75, weight_max: 86, chest_min: 102, chest_max: 110, waist_min: 87, waist_max: 95, hip_min: 109, hip_max: 116 },
    { size: 'F', height_min: 150, height_max: 168, weight_min: 42, weight_max: 60, chest_min: 78, chest_max: 92, waist_min: 62, waist_max: 76, hip_min: 85, hip_max: 99 },
  ],
  men_set: [
    { size: 'XS', height_min: 158, height_max: 165, weight_min: 48, weight_max: 55, chest_min: 82, chest_max: 87, waist_min: 68, waist_max: 72, hip_min: 84, hip_max: 88 },
    { size: 'S', height_min: 163, height_max: 170, weight_min: 54, weight_max: 62, chest_min: 86, chest_max: 92, waist_min: 72, waist_max: 77, hip_min: 88, hip_max: 93 },
    { size: 'M', height_min: 168, height_max: 175, weight_min: 60, weight_max: 69, chest_min: 91, chest_max: 97, waist_min: 77, waist_max: 82, hip_min: 92, hip_max: 97 },
    { size: 'L', height_min: 172, height_max: 180, weight_min: 68, weight_max: 77, chest_min: 96, chest_max: 103, waist_min: 82, waist_max: 87, hip_min: 96, hip_max: 102 },
    { size: 'XL', height_min: 176, height_max: 185, weight_min: 76, weight_max: 86, chest_min: 102, chest_max: 109, waist_min: 87, waist_max: 93, hip_min: 101, hip_max: 107 },
    { size: 'XXL', height_min: 180, height_max: 190, weight_min: 84, weight_max: 96, chest_min: 108, chest_max: 116, waist_min: 92, waist_max: 99, hip_min: 106, hip_max: 113 },
    { size: 'XXXL', height_min: 184, height_max: 195, weight_min: 94, weight_max: 108, chest_min: 115, chest_max: 124, waist_min: 98, waist_max: 106, hip_min: 112, hip_max: 120 },
    { size: 'F', height_min: 165, height_max: 180, weight_min: 56, weight_max: 78, chest_min: 88, chest_max: 104, waist_min: 74, waist_max: 88, hip_min: 90, hip_max: 104 },
  ],
  general: [
    { size: 'XS', height_min: 145, height_max: 155, weight_min: 38, weight_max: 45, chest_min: 74, chest_max: 80, waist_min: 60, waist_max: 66, hip_min: 82, hip_max: 88 },
    { size: 'S', height_min: 150, height_max: 162, weight_min: 42, weight_max: 52, chest_min: 78, chest_max: 86, waist_min: 64, waist_max: 71, hip_min: 86, hip_max: 92 },
    { size: 'M', height_min: 160, height_max: 170, weight_min: 50, weight_max: 60, chest_min: 84, chest_max: 92, waist_min: 70, waist_max: 77, hip_min: 90, hip_max: 97 },
    { size: 'L', height_min: 168, height_max: 176, weight_min: 58, weight_max: 70, chest_min: 90, chest_max: 98, waist_min: 76, waist_max: 84, hip_min: 95, hip_max: 102 },
    { size: 'XL', height_min: 174, height_max: 185, weight_min: 68, weight_max: 82, chest_min: 96, chest_max: 106, waist_min: 83, waist_max: 92, hip_min: 100, hip_max: 108 },
    { size: 'XXL', height_min: 178, height_max: 190, weight_min: 78, weight_max: 92, chest_min: 104, chest_max: 114, waist_min: 90, waist_max: 99, hip_min: 106, hip_max: 115 },
    { size: 'XXXL', height_min: 182, height_max: 195, weight_min: 88, weight_max: 105, chest_min: 110, chest_max: 122, waist_min: 97, waist_max: 107, hip_min: 112, hip_max: 122 },
    { size: 'F', height_min: 150, height_max: 175, weight_min: 42, weight_max: 68, chest_min: 78, chest_max: 100, waist_min: 64, waist_max: 82, hip_min: 86, hip_max: 102 },
  ],
}

function normalizeAscii(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

export interface CategoryHierarchyMeta {
  name?: string
  slug?: string
  parentName?: string
  parentSlug?: string
  grandParentName?: string
  grandParentSlug?: string
}

function buildCategoryHierarchyText(category: CategoryHierarchyMeta): string {
  return normalizeAscii(
    [
      category.grandParentName,
      category.grandParentSlug,
      category.parentName,
      category.parentSlug,
      category.name,
      category.slug,
    ]
      .filter(Boolean)
      .join(' ')
  )
}

export function isAccessoryCategory(category?: CategoryHierarchyMeta | null): boolean {
  if (!category) return false
  const text = buildCategoryHierarchyText(category)
  return /(phu-kien|phu kien|tui xach|tui deo|ba lo|balo|vi da|that lung|that-lung|khan choang|gang tay|\bmu\b|\bnon\b|\btat\b|\bvo\b|\bkinh\b|\btui\b)/.test(
    text
  )
}

export function isWithinMenOrWomenCategory(category?: CategoryHierarchyMeta | null): boolean {
  if (!category || isAccessoryCategory(category)) return false
  const text = buildCategoryHierarchyText(category)
  return /\b(nam|nu|men|women)\b/.test(text)
}

export function isOutsideMenOrWomenCategory(category?: CategoryHierarchyMeta | null): boolean {
  if (!category) return false
  return !isWithinMenOrWomenCategory(category)
}

export function isApparelCategoryRequiringSize(category?: CategoryHierarchyMeta | null): boolean {
  return isWithinMenOrWomenCategory(category)
}

export function resolveCategoryGender(
  category?: CategoryHierarchyMeta | null
): 'male' | 'female' | null {
  if (!category) return null
  const levels = [
    [category.name, category.slug],
    [category.parentName, category.parentSlug],
    [category.grandParentName, category.grandParentSlug],
  ]
  for (const [nm, sl] of levels) {
    const tokText = normalizeAscii([nm, sl].filter(Boolean).join(' '))
    if (/\b(nu|women|woman|female)\b/.test(tokText)) return 'female'
    if (/\b(nam|men|man|male)\b/.test(tokText)) return 'male'
  }
  return null
}

export function resolveSizeChartMode(category?: CategoryHierarchyMeta | null): SizeChartMode {
  if (!category) return 'general'
  if (!isWithinMenOrWomenCategory(category)) return 'none'

  const text = buildCategoryHierarchyText(category)

  const isMen = /\bnam\b|men/.test(text)
  const isWomen = /\bnu\b|women/.test(text)

  const isSet = /(\bset\b|\bbo do\b|\bbo mac\b|\bdam\b|combo)/.test(text)
  const isBottom = /(quan|chan vay|chan-vay|\bvay\b|short|legging|jogger|kaki|jean)/.test(text)
  const isTop = /(\bao\b|khoac|so mi|so-mi|thun|len|polo|hoodie|sweater|cardigan|blazer|vest)/.test(
    text
  )

  if (isSet || (isTop && isBottom)) {
    return isMen && !isWomen ? 'men_set' : isWomen && !isMen ? 'women_set' : 'women_set'
  }
  if (isBottom) {
    return isMen && !isWomen ? 'men_bottom' : 'women_bottom'
  }
  if (isTop) {
    return isMen && !isWomen ? 'men_top' : 'women_top'
  }
  return 'general'
}

export function extractDeclaredSizes(variants: VariantItem[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const v of variants) {
    const raw = (v.size || '').trim()
    if (!raw) continue
    const lower = raw.toLowerCase()
    if (lower === 'none') continue
    if (!seen.has(lower)) {
      seen.add(lower)
      result.push(raw)
    }
  }
  return result
}

export function extractSizeChartDisplaySizes(
  variants: VariantItem[],
  loadedSizeChart: SizeChartRow[]
): string[] {
  const declared = extractDeclaredSizes(variants)
  const hasF = declared.some((sz) => isFreesizeValue(sz))
  if (hasF) {
    return ['F']
  }

  const byKey = new Map<string, string>()
  for (const sz of declared) {
    const key = sz.trim().toUpperCase()
    if (key !== 'F' && key !== 'NONE' && !byKey.has(key)) {
      byKey.set(key, sz.trim())
    }
  }
  for (const row of loadedSizeChart) {
    const raw = (row.size || '').trim()
    const key = raw.toUpperCase()
    if (raw && key !== 'F' && key !== 'NONE' && !byKey.has(key)) {
      byKey.set(key, raw)
    }
  }

  const ordered: string[] = []
  for (const std of STANDARD_SIZE_ORDER) {
    const found = byKey.get(std)
    if (found) {
      ordered.push(found)
      byKey.delete(std)
    }
  }
  for (const rest of byKey.values()) {
    ordered.push(rest)
  }
  return ordered
}

export function getPresetRowForSize(mode: SizeChartMode, sizeKey: string): SizeChartRow {
  const cleanSize = sizeKey.trim()
  if (mode === 'none') {
    return { size: cleanSize }
  }
  const showChest =
    mode === 'men_top' ||
    mode === 'women_top' ||
    mode === 'men_set' ||
    mode === 'women_set' ||
    mode === 'general'
  const showWaist =
    mode === 'men_bottom' ||
    mode === 'women_bottom' ||
    mode === 'men_set' ||
    mode === 'women_set' ||
    mode === 'general'
  const showHip =
    mode === 'men_bottom' ||
    mode === 'women_bottom' ||
    mode === 'men_set' ||
    mode === 'women_set' ||
    mode === 'general'

  const pool = SIZE_PRESETS_BY_MODE[mode] || SIZE_PRESETS_BY_MODE.general
  const match = pool.find((r) => r.size.trim().toLowerCase() === cleanSize.toLowerCase())
  return {
    size: cleanSize,
    height_min: match?.height_min ?? null,
    height_max: match?.height_max ?? null,
    weight_min: match?.weight_min ?? null,
    weight_max: match?.weight_max ?? null,
    chest_min: showChest ? (match?.chest_min ?? null) : null,
    chest_max: showChest ? (match?.chest_max ?? null) : null,
    waist_min: showWaist ? (match?.waist_min ?? null) : null,
    waist_max: showWaist ? (match?.waist_max ?? null) : null,
    hip_min: showHip ? (match?.hip_min ?? null) : null,
    hip_max: showHip ? (match?.hip_max ?? null) : null,
  }
}

export function buildPresetSizeChartRows(
  mode: SizeChartMode,
  variants: VariantItem[]
): SizeChartRow[] {
  if (mode === 'none') return []
  const declared = extractDeclaredSizes(variants)
  const hasF = declared.some((sz) => isFreesizeValue(sz))
  if (hasF) {
    return [getPresetRowForSize(mode, 'F')]
  }

  const targetSizes: string[] = [...FULL_MUJI_LOAD_SIZES]
  const seen = new Set(targetSizes.map((s) => s.toUpperCase()))
  for (const sz of declared) {
    const key = sz.trim().toUpperCase()
    if (key && key !== 'F' && key !== 'NONE' && !seen.has(key)) {
      seen.add(key)
      targetSizes.push(sz.trim())
    }
  }
  return targetSizes.map((sz) => getPresetRowForSize(mode, sz))
}

function rowMid(row: SizeChartRow, minKey: keyof SizeChartRow, maxKey: keyof SizeChartRow): number | null {
  const vmin = row[minKey] as number | null | undefined
  const vmax = row[maxKey] as number | null | undefined
  if (vmin == null && vmax == null) return null
  const lo = vmin ?? vmax!
  const hi = vmax ?? vmin!
  return (lo + hi) / 2
}

function sameRange(
  aMin: number | null | undefined,
  aMax: number | null | undefined,
  bMin: number | null | undefined,
  bMax: number | null | undefined
): boolean {
  if (aMin == null || aMax == null || bMin == null || bMax == null) return false
  return Math.abs(aMin - bMin) < 1e-6 && Math.abs(aMax - bMax) < 1e-6
}

const SIZE_ORDER_RANK: Record<string, number> = {
  XXS: 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  '2XL': 6,
  XXXL: 7,
  '3XL': 7,
  F: 50,
  FREESIZE: 50,
  'FREE SIZE': 50,
}

export function validateSizeChartRows(rows: SizeChartRow[]): string | null {
  const valid = rows.filter((r) => Boolean(r.size?.trim()))
  if (valid.length === 0) return null

  const ordered = valid
    .slice()
    .sort((a, b) => {
      const ra = SIZE_ORDER_RANK[a.size.trim().toUpperCase()] ?? 100
      const rb = SIZE_ORDER_RANK[b.size.trim().toUpperCase()] ?? 100
      return ra - rb
    })

  const metricSpecs: Array<[keyof SizeChartRow, keyof SizeChartRow, string, string]> = [
    ['height_min', 'height_max', 'Chiều cao', 'cm'],
    ['weight_min', 'weight_max', 'Cân nặng', 'kg'],
    ['chest_min', 'chest_max', 'Vòng ngực', 'cm'],
    ['waist_min', 'waist_max', 'Vòng eo', 'cm'],
    ['hip_min', 'hip_max', 'Vòng mông', 'cm'],
  ]

  const seenSizes = new Set<string>()
  for (const row of ordered) {
    const sz = row.size.trim()
    const key = sz.toUpperCase()
    if (seenSizes.has(key)) {
      return `Bảng Size: Size ${sz} bị trùng lặp.`
    }
    seenSizes.add(key)

    for (const [kMin, kMax, label, unit] of metricSpecs) {
      const vmin = row[kMin] as number | null | undefined
      const vmax = row[kMax] as number | null | undefined
      if (vmin != null && vmax != null && vmax <= vmin) {
        return `Bảng Size (${sz}): ${label} tối đa (${vmax}${unit}) phải lớn hơn tối thiểu (${vmin}${unit}).`
      }
    }
  }

  const standardRows = ordered.filter((r) => !isFreesizeValue(r.size))
  const strictMetrics: Array<[keyof SizeChartRow, keyof SizeChartRow, string]> = [
    ['weight_min', 'weight_max', 'Cân nặng'],
    ['chest_min', 'chest_max', 'Vòng ngực'],
    ['waist_min', 'waist_max', 'Vòng eo'],
    ['hip_min', 'hip_max', 'Vòng mông'],
  ]

  for (let i = 0; i < standardRows.length - 1; i++) {
    const prev = standardRows[i]
    const curr = standardRows[i + 1]
    const prevSz = prev.size.trim()
    const currSz = curr.size.trim()

    for (const [kMin, kMax, label] of strictMetrics) {
      const prevMid = rowMid(prev, kMin, kMax)
      const currMid = rowMid(curr, kMin, kMax)
      if (prevMid != null && currMid != null) {
        if (
          sameRange(
            prev[kMin] as number | null | undefined,
            prev[kMax] as number | null | undefined,
            curr[kMin] as number | null | undefined,
            curr[kMax] as number | null | undefined
          )
        ) {
          return `Bảng Size không hợp lệ: Không được nhập trùng ${label.toLowerCase()} giữa size ${prevSz} và size ${currSz}.`
        }
        if (currMid <= prevMid) {
          return `Bảng Size không hợp lệ: ${label} trung bình của size ${currSz} (${currMid}) phải lớn hơn size ${prevSz} (${prevMid}).`
        }
      }
    }

    const hPrevMid = rowMid(prev, 'height_min', 'height_max')
    const hCurrMid = rowMid(curr, 'height_min', 'height_max')
    if (hPrevMid != null && hCurrMid != null) {
      if (sameRange(prev.height_min, prev.height_max, curr.height_min, curr.height_max)) {
        return `Bảng Size không hợp lệ: Không được nhập trùng chiều cao giữa size ${prevSz} và size ${currSz}.`
      }
      if (hCurrMid < hPrevMid) {
        return `Bảng Size không hợp lệ: Chiều cao trung bình của size ${currSz} (${hCurrMid}cm) không được nhỏ hơn size ${prevSz} (${hPrevMid}cm).`
      }
    }
  }

  return null
}
