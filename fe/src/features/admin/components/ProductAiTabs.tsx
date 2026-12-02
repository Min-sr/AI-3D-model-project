//fe/src/features/admin/components/ProductAiTabs.tsx
import { Fragment, useMemo, useState } from 'react'
import { Copy, Plus, Sparkles, Tag, Trash2, X } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import type { VariantItem } from './VariantEditorSection'
import {
  buildPresetSizeChartRows,
  extractDeclaredSizes,
  extractSizeChartDisplaySizes,
  isFreesizeValue,
  SIZE_CHART_MODE_LABELS,
  type SizeChartMode,
} from '../utils/productHelpers'
import {
  type SizeChartRow,
  type StyleTagItem,
} from '../services/adminApi'

interface ProductAiContextTabProps {
  aiContext: string
  setAiContext: (value: string) => void
  embeddingCount: number
  isEditing: boolean
}

export function ProductAiContextTab({
  aiContext,
  setAiContext,
  embeddingCount,
  isEditing,
}: ProductAiContextTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        style={{
          padding: '12px 14px',
          background: '#fafafa',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          fontSize: '13px',
          color: '#374151',
          lineHeight: 1.55,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '6px',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#111827' }}>
            <Sparkles size={15} color="#7f0019" /> Ngữ cảnh cho Trợ lý AI Stylist (RAG)
          </strong>
          {isEditing && (
            <span
              style={{
                fontSize: '11px',
                padding: '3px 8px',
                borderRadius: '999px',
                background: embeddingCount > 0 ? '#ecfdf5' : '#f3f4f6',
                color: embeddingCount > 0 ? '#047857' : '#6b7280',
                border: embeddingCount > 0 ? '1px solid #a7f3d0' : '1px solid #e5e7eb',
              }}
            >
              {embeddingCount > 0
                ? `Đã đồng bộ vector: ${embeddingCount} biến thể`
                : 'Chưa tạo vector embedding'}
            </span>
          )}
        </div>
        Mô tả thêm form dáng (rộng/ôm), độ dày vải, độ co giãn, lưu ý da nhạy cảm (ví dụ: len/sợi tổng hợp) và gợi ý phối đồ để AI tư vấn chính xác theo sản phẩm thực tế.
      </div>

      <FormField label="Ghi chú ngữ cảnh AI (ai_context)" wide>
        <textarea
          rows={6}
          value={aiContext}
          onChange={(e) => setAiContext(e.target.value)}
          placeholder="VD: Form relaxed thoáng mát, chất liệu cotton hữu cơ 100% không gây kích ứng da, không phải đồ len. Phù hợp phối cùng quần kaki suông hoặc chân váy chữ A để đi làm, đi học..."
        />
      </FormField>
    </div>
  )
}

interface ProductSizeChartTabProps {
  sizeChart: SizeChartRow[]
  setSizeChart: React.Dispatch<React.SetStateAction<SizeChartRow[]>>
  variants: VariantItem[]
  sizeChartMode: SizeChartMode
  categoryLabel?: string
}

const parseOptionalNumber = (raw: string): number | null => {
  if (!raw.trim()) return null
  const num = Number(raw)
  return Number.isNaN(num) ? null : num
}

export function ProductSizeChartTab({
  sizeChart,
  setSizeChart,
  variants,
  sizeChartMode,
  categoryLabel,
}: ProductSizeChartTabProps) {
  const showError = useUIStore((s) => s.showError)
  const declaredSizes = useMemo(() => extractDeclaredSizes(variants), [variants])
  const declaredSizeSet = useMemo(
    () => new Set(declaredSizes.map((s) => s.trim().toLowerCase())),
    [declaredSizes]
  )
  const hasF = useMemo(() => declaredSizes.some((sz) => isFreesizeValue(sz)), [declaredSizes])
  const displaySizes = useMemo(
    () => extractSizeChartDisplaySizes(variants, sizeChart),
    [variants, sizeChart]
  )

  const showChest =
    sizeChartMode === 'men_top' ||
    sizeChartMode === 'women_top' ||
    sizeChartMode === 'men_set' ||
    sizeChartMode === 'women_set' ||
    sizeChartMode === 'general'
  const showWaist =
    sizeChartMode === 'men_bottom' ||
    sizeChartMode === 'women_bottom' ||
    sizeChartMode === 'men_set' ||
    sizeChartMode === 'women_set' ||
    sizeChartMode === 'general'
  const showHip =
    sizeChartMode === 'men_bottom' ||
    sizeChartMode === 'women_bottom' ||
    sizeChartMode === 'men_set' ||
    sizeChartMode === 'women_set' ||
    sizeChartMode === 'general'

  const modeLabel = SIZE_CHART_MODE_LABELS[sizeChartMode]

  const handleLoadDefaultChart = () => {
    if (sizeChartMode === 'none') return
    setSizeChart(buildPresetSizeChartRows(sizeChartMode, variants))
  }

  const handleRemoveSize = (sizeKey: string) => {
    if (declaredSizeSet.has(sizeKey.trim().toLowerCase())) {
      showError(
        `Không thể xóa size ${sizeKey} vì sản phẩm đang có biến thể sử dụng size này!`,
        'Không thể xóa size'
      )
      return
    }
    setSizeChart(
      sizeChart.filter((r) => r.size.trim().toLowerCase() !== sizeKey.trim().toLowerCase())
    )
  }

  const handleRowChange = <K extends keyof SizeChartRow>(
    sizeKey: string,
    field: K,
    value: SizeChartRow[K]
  ) => {
    const idx = sizeChart.findIndex(
      (r) => r.size.trim().toLowerCase() === sizeKey.toLowerCase()
    )
    if (idx === -1) {
      setSizeChart([
        ...sizeChart,
        {
          size: sizeKey,
          height_min: null,
          height_max: null,
          weight_min: null,
          weight_max: null,
          chest_min: null,
          chest_max: null,
          waist_min: null,
          waist_max: null,
          hip_min: null,
          hip_max: null,
          [field]: value,
        },
      ])
      return
    }
    setSizeChart(sizeChart.map((row, i) => (i === idx ? { ...row, [field]: value } : row)))
  }

  if (sizeChartMode === 'none') {
    return (
      <div className="p-6 text-center border border-dashed border-gray-300 rounded-lg bg-gray-50 text-sm text-gray-600">
        Danh mục sản phẩm này không có bảng size.
      </div>
    )
  }

  if (displaySizes.length === 0) {
    return (
      <div className="p-6 text-center border border-dashed border-gray-300 rounded-lg bg-gray-50 text-sm text-gray-600 space-y-3">
        <p className="m-0">
          Chưa có Size nào được khai báo ở tab <strong>Biến thể</strong>. Bạn có thể chọn Size ở
          tab Biến thể hoặc bấm nút bên dưới để nạp full bảng Size chuẩn MUJI (XS–XXL).
        </p>
        <AdminButton
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLoadDefaultChart}
        >
          Nạp full bảng size {modeLabel} chuẩn MUJI (XS–XXL)
        </AdminButton>
      </div>
    )
  }

  const rowBySize = new Map(sizeChart.map((r) => [r.size.trim().toLowerCase(), r]))

  const renderRangeInputs = (
    sz: string,
    row: SizeChartRow,
    minKey: keyof SizeChartRow,
    maxKey: keyof SizeChartRow,
    pMin: string,
    pMax: string
  ) => (
    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
      <input
        type="number"
        placeholder={pMin}
        value={(row[minKey] as number | null | undefined) ?? ''}
        onChange={(e) => handleRowChange(sz, minKey, parseOptionalNumber(e.target.value))}
        style={{ width: '58px', padding: '5px 6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
      />
      <span>-</span>
      <input
        type="number"
        placeholder={pMax}
        value={(row[maxKey] as number | null | undefined) ?? ''}
        onChange={(e) => handleRowChange(sz, maxKey, parseOptionalNumber(e.target.value))}
        style={{ width: '58px', padding: '5px 6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
      />
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h3 style={{ margin: 0 }}>
            Bảng Size chuẩn: {modeLabel} {categoryLabel ? `(${categoryLabel})` : ''}
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#6b7280' }}>
            {hasF
              ? `Sản phẩm Freesize (F) · Tự động dùng thông số F riêng cho ${modeLabel}.`
              : `Đang hiển thị ${displaySizes.length} dòng size (${displaySizes.join(', ')}).`}
          </p>
        </div>
        <AdminButton
          type="button"
          variant="outline"
          size="sm"
          onClick={handleLoadDefaultChart}
        >
          {hasF
            ? `Nạp size F ${modeLabel} chuẩn MUJI`
            : `Nạp full bảng size ${modeLabel} chuẩn MUJI (XS–XXL)`}
        </AdminButton>
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>
              <th style={{ padding: '8px 8px', minWidth: '72px' }}>Size</th>
              <th style={{ padding: '8px 8px', minWidth: '140px' }}>Cao min–max (cm)</th>
              <th style={{ padding: '8px 8px', minWidth: '140px' }}>Nặng min–max (kg)</th>
              {showChest && (
                <th style={{ padding: '8px 8px', minWidth: '140px' }}>Vòng ngực (cm)</th>
              )}
              {showWaist && (
                <th style={{ padding: '8px 8px', minWidth: '140px' }}>Vòng eo (cm)</th>
              )}
              {showHip && (
                <th style={{ padding: '8px 8px', minWidth: '140px' }}>Vòng mông (cm)</th>
              )}
              <th style={{ padding: '8px 8px', textAlign: 'right', width: '56px' }}>Xóa</th>
            </tr>
          </thead>
          <tbody>
            {displaySizes.map((sz) => {
              const hasVariant = declaredSizeSet.has(sz.trim().toLowerCase())
              const row = rowBySize.get(sz.toLowerCase()) || {
                size: sz,
                height_min: null,
                height_max: null,
                weight_min: null,
                weight_max: null,
                chest_min: null,
                chest_max: null,
                waist_min: null,
                waist_max: null,
                hip_min: null,
                hip_max: null,
              }
              return (
                <tr key={sz} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '8px 8px' }}>
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded bg-gray-100 text-gray-900 font-bold text-xs">
                      {sz === 'F' ? 'F (Freesize)' : sz}
                    </span>
                  </td>
                  <td style={{ padding: '8px 8px' }}>
                    {renderRangeInputs(sz, row, 'height_min', 'height_max', '160', '170')}
                  </td>
                  <td style={{ padding: '8px 8px' }}>
                    {renderRangeInputs(sz, row, 'weight_min', 'weight_max', '50', '60')}
                  </td>
                  {showChest && (
                    <td style={{ padding: '8px 8px' }}>
                      {renderRangeInputs(sz, row, 'chest_min', 'chest_max', '84', '92')}
                    </td>
                  )}
                  {showWaist && (
                    <td style={{ padding: '8px 8px' }}>
                      {renderRangeInputs(sz, row, 'waist_min', 'waist_max', '66', '74')}
                    </td>
                  )}
                  {showHip && (
                    <td style={{ padding: '8px 8px' }}>
                      {renderRangeInputs(sz, row, 'hip_min', 'hip_max', '88', '96')}
                    </td>
                  )}
                  <td style={{ padding: '8px 8px', textAlign: 'right' }}>
                    <AdminButton
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={hasVariant}
                      onClick={() => handleRemoveSize(sz)}
                      title={
                        hasVariant
                          ? `Không thể xóa size ${sz} vì đang có biến thể dùng size này`
                          : `Xóa size ${sz} khỏi bảng size`
                      }
                    >
                      <Trash2
                        size={15}
                        className={
                          hasVariant
                            ? 'text-gray-300'
                            : 'text-gray-500 hover:text-gray-900'
                        }
                      />
                    </AdminButton>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface ColorGroup {
  colorKey: string
  colorLabel: string
  sizes: string[]
  skus: string[]
}

interface ProductVariantTagsTabProps {
  variants: VariantItem[]
  styleTags: StyleTagItem[]
  variantTagsBySku: Record<string, number[]>
  setVariantTagsBySku: React.Dispatch<React.SetStateAction<Record<string, number[]>>>
  onOpenNewTagModal: (targetSkus: string[]) => void
  onDeleteCustomTag: (tagId: number) => void
}

export function ProductVariantTagsTab({
  variants,
  styleTags,
  variantTagsBySku,
  setVariantTagsBySku,
  onOpenNewTagModal,
  onDeleteCustomTag,
}: ProductVariantTagsTabProps) {
  // Gộp biến thể theo Màu sắc duy nhất (không cho gắn tag khác nhau giữa các size cùng màu)
  const colorGroups = useMemo<ColorGroup[]>(() => {
    const groups: ColorGroup[] = []
    const byKey = new Map<string, ColorGroup>()

    variants.forEach((v, idx) => {
      const cleanColor = (v.color || '').trim()
      const key = cleanColor ? cleanColor.toLowerCase() : `__empty_${idx}`
      let g = byKey.get(key)
      if (!g) {
        g = {
          colorKey: key,
          colorLabel: cleanColor || `Chưa đặt màu #${idx + 1}`,
          sizes: [],
          skus: [],
        }
        byKey.set(key, g)
        groups.push(g)
      }
      const sz = (v.size || '').trim()
      if (sz && !g.sizes.includes(sz)) g.sizes.push(sz)
      const sku = (v.sku || '').trim()
      if (sku && !g.skus.includes(sku)) g.skus.push(sku)
    })
    return groups
  }, [variants])

  const [selectedColorKey, setSelectedColorKey] = useState<string>('')
  const activeGroup =
    colorGroups.find((g) => g.colorKey === selectedColorKey) || colorGroups[0]
  const activeSkus = useMemo(() => activeGroup?.skus || [], [activeGroup])
  const primarySku = activeSkus[0] || ''

  // Lấy hợp các tag đang gắn trên các SKU thuộc màu này để hiển thị nhất quán
  const selectedTagIds = useMemo(() => {
    const set = new Set<number>()
    for (const sku of activeSkus) {
      for (const tid of variantTagsBySku[sku] || []) {
        set.add(tid)
      }
    }
    return Array.from(set)
  }, [activeSkus, variantTagsBySku])

  const pairGroups: { pairKey: string; items: StyleTagItem[] }[] = []
  const pairIndexByKey = new Map<string, number>()
  for (const tag of styleTags) {
    if (tag.tag_group !== 'Cặp đối lập' || !tag.pair_key) continue
    const existingIdx = pairIndexByKey.get(tag.pair_key)
    if (existingIdx === undefined) {
      pairIndexByKey.set(tag.pair_key, pairGroups.length)
      pairGroups.push({ pairKey: tag.pair_key, items: [tag] })
    } else {
      pairGroups[existingIdx].items.push(tag)
    }
  }

  const styleGroupTags = styleTags.filter((t) => t.tag_group === 'Phong cách')
  const contextGroupTags = styleTags.filter((t) => t.tag_group === 'Bối cảnh')

  const updateActiveColorTags = (computeNext: (current: number[]) => number[]) => {
    if (activeSkus.length === 0) return
    setVariantTagsBySku((prev) => {
      const next = { ...prev }
      const updatedTags = computeNext(selectedTagIds)
      for (const sku of activeSkus) {
        next[sku] = updatedTags
      }
      return next
    })
  }

  const handleToggleOppositeTag = (tag: StyleTagItem, pairItems: StyleTagItem[]) => {
    const pairIds = new Set(pairItems.map((item) => item.id))
    if (tag.opposite_tag_id) pairIds.add(tag.opposite_tag_id)
    updateActiveColorTags((current) => {
      const alreadySelected = current.includes(tag.id)
      const withoutPair = current.filter((id) => !pairIds.has(id))
      return alreadySelected ? withoutPair : [...withoutPair, tag.id]
    })
  }

  const handleToggleMultiTag = (tagId: number) => {
    updateActiveColorTags((current) =>
      current.includes(tagId) ? current.filter((id) => id !== tagId) : [...current, tagId]
    )
  }

  const handleCopyTagsToAllColors = () => {
    if (!primarySku) return
    setVariantTagsBySku((prev) => {
      const next = { ...prev }
      for (const v of variants) {
        const sku = v.sku.trim()
        if (sku) next[sku] = [...selectedTagIds]
      }
      return next
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Bộ chọn Màu sắc (đã gộp các size cùng màu) */}
      <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>
            Chọn Màu sắc cần gắn Tag (tự động áp dụng cho mọi Size cùng màu):
          </span>
          {colorGroups.length > 1 && activeSkus.length > 0 && (
            <AdminButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyTagsToAllColors}
            >
              <Copy size={13} /> Áp dụng tag sang tất cả màu
            </AdminButton>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {colorGroups.map((group) => {
            const count = (() => {
              const s = new Set<number>()
              for (const sku of group.skus) {
                for (const id of variantTagsBySku[sku] || []) s.add(id)
              }
              return s.size
            })()
            const isActive = activeGroup?.colorKey === group.colorKey
            const sizesLabel = group.sizes.length > 0 ? ` (${group.sizes.join(', ')})` : ''
            return (
              <button
                key={group.colorKey}
                type="button"
                onClick={() => setSelectedColorKey(group.colorKey)}
                style={{
                  padding: '6px 10px',
                  borderRadius: '6px',
                  border: isActive ? '1.5px solid #7f0019' : '1px solid #d1d5db',
                  background: isActive ? '#fff0f3' : '#fff',
                  color: isActive ? '#7f0019' : '#374151',
                  fontSize: '12px',
                  fontWeight: isActive ? 600 : 400,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>
                  {group.colorLabel}
                  {sizesLabel}
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: isActive ? '#7f0019' : '#e5e7eb',
                    color: isActive ? '#fff' : '#374151',
                  }}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        {activeSkus.length === 0 && (
          <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#b45309' }}>
            Biến thể của màu đang chọn chưa có Mã SKU. Vui lòng nhập Mã SKU ở tab <strong>Biến thể</strong> trước khi gắn tag.
          </p>
        )}
      </div>

      {/* Khu vực A: 5 Cặp thuộc tính đối lập */}
      <div style={{ opacity: activeSkus.length > 0 ? 1 : 0.55, pointerEvents: activeSkus.length > 0 ? 'auto' : 'none' }}>
        <div style={{ marginBottom: '8px' }}>
          <h3 style={{ margin: 0 }}>Khu vực A: 5 Cặp thuộc tính đối lập</h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#6b7280' }}>
            Mỗi cặp chỉ chọn tối đa 1 cực tính (chọn bên này sẽ tự bỏ chọn cực đối lập). Nhấn lại để bỏ chọn.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {pairGroups.map(({ pairKey, items }) => {
            const activeInPair = items.find((item) => selectedTagIds.includes(item.id))
            return (
              <div
                key={pairKey}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr auto 1fr',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '8px 10px',
                  border: '1px solid #e5e7eb',
                  borderRadius: '8px',
                  background: '#fff',
                }}
              >
                {items.slice(0, 2).map((tag, itemIdx) => {
                  const isSelected = selectedTagIds.includes(tag.id)
                  const isOppositeSelected = Boolean(activeInPair && activeInPair.id !== tag.id)
                  return (
                    <Fragment key={tag.id}>
                      {itemIdx === 1 && (
                        <span style={{ fontSize: '11px', color: '#9ca3af', fontWeight: 600 }}>
                          ↔
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleToggleOppositeTag(tag, items)}
                        title={
                          isOppositeSelected
                            ? `Nhấn để chuyển từ "${activeInPair?.name}" sang "${tag.name}"`
                            : tag.name
                        }
                        style={{
                          padding: '7px 12px',
                          borderRadius: '6px',
                          border: isSelected ? '1.5px solid #7f0019' : '1px solid #d1d5db',
                          background: isSelected ? '#7f0019' : isOppositeSelected ? '#f3f4f6' : '#fff',
                          color: isSelected ? '#fff' : isOppositeSelected ? '#9ca3af' : '#111827',
                          textDecoration: isOppositeSelected ? 'line-through' : 'none',
                          fontSize: '13px',
                          fontWeight: isSelected ? 600 : 400,
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {tag.name}
                      </button>
                    </Fragment>
                  )
                })}
              </div>
            )
          })}
        </div>
      </div>

      {/* Khu vực B: Phong cách & Bối cảnh */}
      <div style={{ opacity: activeSkus.length > 0 ? 1 : 0.55, pointerEvents: activeSkus.length > 0 ? 'auto' : 'none' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '10px',
            gap: '8px',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h3 style={{ margin: 0 }}>Khu vực B: Phong cách &amp; Bối cảnh (Chọn nhiều)</h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#6b7280' }}>
              Có thể gắn đồng thời nhiều phong cách và hoàn cảnh sử dụng cho màu sắc đang chọn.
            </p>
          </div>
          <AdminButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenNewTagModal(activeSkus)}
          >
            <Plus size={14} /> Thêm Tag mới
          </AdminButton>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Tag size={13} /> Phong cách
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {styleGroupTags.map((tag) => {
                const isSelected = selectedTagIds.includes(tag.id)
                const isCustomTag = tag.id > 24
                return (
                  <div
                    key={tag.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      borderRadius: '999px',
                      border: isSelected ? '1px solid #7f0019' : '1px solid #d1d5db',
                      background: isSelected ? '#7f0019' : '#fff',
                      color: isSelected ? '#fff' : '#374151',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleMultiTag(tag.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        padding: '5px 11px',
                        fontSize: '12px',
                        fontWeight: isSelected ? 600 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      {tag.name}
                    </button>
                    {isCustomTag && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTag(tag.id)}
                        title="Xóa tag tùy chỉnh"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          padding: '4px 7px 4px 0',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#374151', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Tag size={13} /> Bối cảnh
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {contextGroupTags.map((tag) => {
                const isSelected = selectedTagIds.includes(tag.id)
                const isCustomTag = tag.id > 24
                return (
                  <div
                    key={tag.id}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      borderRadius: '999px',
                      border: isSelected ? '1px solid #7f0019' : '1px solid #d1d5db',
                      background: isSelected ? '#7f0019' : '#fff',
                      color: isSelected ? '#fff' : '#374151',
                      overflow: 'hidden',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleMultiTag(tag.id)}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'inherit',
                        padding: '5px 11px',
                        fontSize: '12px',
                        fontWeight: isSelected ? 600 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      {tag.name}
                    </button>
                    {isCustomTag && (
                      <button
                        type="button"
                        onClick={() => onDeleteCustomTag(tag.id)}
                        title="Xóa tag tùy chỉnh"
                        style={{
                          border: 'none',
                          background: 'transparent',
                          color: 'inherit',
                          padding: '4px 7px 4px 0',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        <X size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
