//fe/src/features/admin/components/ProductAiTabs.tsx
import { Fragment, useState } from 'react'
import { Copy, Plus, Sparkles, Tag, Trash2, X } from 'lucide-react'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import type { VariantItem } from './VariantEditorSection'
import {
  adminApi,
  type SizeChartRow,
  type StyleTagItem,
} from '../services/adminApi'

const FALLBACK_DEFAULT_SIZE_CHART: SizeChartRow[] = [
  { size: 'S', height_min: 150, height_max: 162, weight_min: 42, weight_max: 52, chest_min: 78, chest_max: 86, note: 'Vừa vặn / Dáng gọn' },
  { size: 'M', height_min: 160, height_max: 170, weight_min: 50, weight_max: 60, chest_min: 84, chest_max: 92, note: 'Chuẩn phổ thông' },
  { size: 'L', height_min: 168, height_max: 176, weight_min: 58, weight_max: 70, chest_min: 90, chest_max: 98, note: 'Thoải mái' },
  { size: 'XL', height_min: 174, height_max: 185, weight_min: 68, weight_max: 82, chest_min: 96, chest_max: 106, note: 'Rộng rãi' },
]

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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', gap: '8px', flexWrap: 'wrap' }}>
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
}

const parseOptionalNumber = (raw: string): number | null => {
  if (!raw.trim()) return null
  const num = Number(raw)
  return Number.isNaN(num) ? null : num
}

export function ProductSizeChartTab({ sizeChart, setSizeChart }: ProductSizeChartTabProps) {
  const [loadingDefault, setLoadingDefault] = useState(false)

  const handleLoadDefaultChart = async () => {
    try {
      setLoadingDefault(true)
      const settings = await adminApi.getPublicSettings()
      const defaultRows = settings.size_chart_default?.rows
      if (defaultRows && defaultRows.length > 0) {
        setSizeChart(defaultRows.map((row) => ({ ...row })))
      } else {
        setSizeChart(FALLBACK_DEFAULT_SIZE_CHART.map((row) => ({ ...row })))
      }
    } catch {
      setSizeChart(FALLBACK_DEFAULT_SIZE_CHART.map((row) => ({ ...row })))
    } finally {
      setLoadingDefault(false)
    }
  }

  const handleAddRow = () => {
    setSizeChart((prev) => [
      ...prev,
      {
        size: '',
        height_min: null,
        height_max: null,
        weight_min: null,
        weight_max: null,
        chest_min: null,
        chest_max: null,
        note: '',
      },
    ])
  }

  const handleRemoveRow = (index: number) => {
    setSizeChart((prev) => prev.filter((_, idx) => idx !== index))
  }

  const handleRowChange = <K extends keyof SizeChartRow>(
    index: number,
    field: K,
    value: SizeChartRow[K]
  ) => {
    setSizeChart((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
        <div>
          <h3 style={{ margin: 0 }}>Bảng Size riêng của sản phẩm (cm / kg)</h3>
          <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#6b7280' }}>
            Nếu để trống, hệ thống & AI Tư vấn Size sẽ tự động dùng bảng Size chuẩn MUJI.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <AdminButton
            type="button"
            variant="outline"
            size="sm"
            disabled={loadingDefault}
            onClick={handleLoadDefaultChart}
          >
            {loadingDefault ? 'Đang nạp...' : 'Nạp bảng Size chuẩn MUJI'}
          </AdminButton>
          <AdminButton type="button" size="sm" onClick={handleAddRow}>
            <Plus size={14} /> Thêm dòng Size
          </AdminButton>
        </div>
      </div>

      {sizeChart.length === 0 ? (
        <div
          style={{
            padding: '24px 16px',
            textAlign: 'center',
            border: '1px dashed #d1d5db',
            borderRadius: '8px',
            color: '#6b7280',
            fontSize: '13px',
          }}
        >
          Chưa cấu hình bảng size riêng. Nhấn <strong>&quot;Nạp bảng Size chuẩn MUJI&quot;</strong> để tùy chỉnh nhanh hoặc <strong>&quot;Thêm dòng Size&quot;</strong>.
        </div>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ background: '#f9fafb', borderBottom: '1px solid #e5e7eb', textAlign: 'left' }}>
                <th style={{ padding: '8px 6px', minWidth: '70px' }}>Size *</th>
                <th style={{ padding: '8px 6px', minWidth: '125px' }}>Cao min–max (cm)</th>
                <th style={{ padding: '8px 6px', minWidth: '125px' }}>Nặng min–max (kg)</th>
                <th style={{ padding: '8px 6px', minWidth: '125px' }}>Ngực/Eo min–max</th>
                <th style={{ padding: '8px 6px', minWidth: '130px' }}>Ghi chú form</th>
                <th style={{ padding: '8px 4px', width: '36px' }} />
              </tr>
            </thead>
            <tbody>
              {sizeChart.map((row, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      value={row.size}
                      placeholder="M"
                      onChange={(e) => handleRowChange(idx, 'size', e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                    />
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <input
                        type="number"
                        placeholder="160"
                        value={row.height_min ?? ''}
                        onChange={(e) => handleRowChange(idx, 'height_min', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                      <span>-</span>
                      <input
                        type="number"
                        placeholder="170"
                        value={row.height_max ?? ''}
                        onChange={(e) => handleRowChange(idx, 'height_max', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                    </div>
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <input
                        type="number"
                        placeholder="50"
                        value={row.weight_min ?? ''}
                        onChange={(e) => handleRowChange(idx, 'weight_min', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                      <span>-</span>
                      <input
                        type="number"
                        placeholder="60"
                        value={row.weight_max ?? ''}
                        onChange={(e) => handleRowChange(idx, 'weight_max', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                    </div>
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <input
                        type="number"
                        placeholder="84"
                        value={row.chest_min ?? ''}
                        onChange={(e) => handleRowChange(idx, 'chest_min', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                      <span>-</span>
                      <input
                        type="number"
                        placeholder="92"
                        value={row.chest_max ?? ''}
                        onChange={(e) => handleRowChange(idx, 'chest_max', parseOptionalNumber(e.target.value))}
                        style={{ width: '56px', padding: '6px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                      />
                    </div>
                  </td>
                  <td style={{ padding: '6px 4px' }}>
                    <input
                      value={row.note ?? ''}
                      placeholder="Chuẩn phổ thông"
                      onChange={(e) => handleRowChange(idx, 'note', e.target.value)}
                      style={{ width: '100%', padding: '6px 8px', border: '1px solid #d1d5db', borderRadius: '6px' }}
                    />
                  </td>
                  <td style={{ padding: '6px 4px', textAlign: 'center' }}>
                    <AdminButton
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveRow(idx)}
                      aria-label="Xóa dòng size"
                    >
                      <Trash2 size={15} color="#dc2626" />
                    </AdminButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

interface ProductVariantTagsTabProps {
  variants: VariantItem[]
  styleTags: StyleTagItem[]
  variantTagsBySku: Record<string, number[]>
  setVariantTagsBySku: React.Dispatch<React.SetStateAction<Record<string, number[]>>>
  onOpenNewTagModal: (targetSku: string) => void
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
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0)
  const safeIdx = selectedVariantIdx < variants.length ? selectedVariantIdx : 0
  const activeVariant = variants[safeIdx]
  const activeSku = activeVariant?.sku?.trim() || ''
  const selectedTagIds = activeSku ? variantTagsBySku[activeSku] || [] : []

  // Gom 5 cặp đối lập theo pair_key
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

  const handleToggleOppositeTag = (tag: StyleTagItem, pairItems: StyleTagItem[]) => {
    if (!activeSku) return
    const pairIds = new Set(pairItems.map((item) => item.id))
    if (tag.opposite_tag_id) pairIds.add(tag.opposite_tag_id)

    setVariantTagsBySku((prev) => {
      const current = prev[activeSku] || []
      const alreadySelected = current.includes(tag.id)
      const withoutPair = current.filter((id) => !pairIds.has(id))
      const next = alreadySelected ? withoutPair : [...withoutPair, tag.id]
      return { ...prev, [activeSku]: next }
    })
  }

  const handleToggleMultiTag = (tagId: number) => {
    if (!activeSku) return
    setVariantTagsBySku((prev) => {
      const current = prev[activeSku] || []
      const next = current.includes(tagId)
        ? current.filter((id) => id !== tagId)
        : [...current, tagId]
      return { ...prev, [activeSku]: next }
    })
  }

  const handleCopyTagsToAllVariants = () => {
    if (!activeSku) return
    const sourceTags = [...(variantTagsBySku[activeSku] || [])]
    setVariantTagsBySku((prev) => {
      const next = { ...prev }
      for (const v of variants) {
        const sku = v.sku.trim()
        if (sku) next[sku] = [...sourceTags]
      }
      return next
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Bộ chọn biến thể */}
      <div style={{ padding: '12px', background: '#f9fafb', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '8px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#111827' }}>
            Chọn biến thể cần gắn Tag (theo Màu / Size / SKU):
          </span>
          {variants.length > 1 && activeSku && (
            <AdminButton
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyTagsToAllVariants}
            >
              <Copy size={13} /> Áp dụng tag sang tất cả biến thể
            </AdminButton>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {variants.map((v, idx) => {
            const sku = v.sku.trim()
            const count = sku ? (variantTagsBySku[sku] || []).length : 0
            const isActive = idx === safeIdx
            const label = [v.color || 'Chưa màu', v.size || 'Chưa size'].join(' - ')
            return (
              <button
                key={`${sku || 'row'}-${idx}`}
                type="button"
                onClick={() => setSelectedVariantIdx(idx)}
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
                <span>{label}{sku ? ` (${sku})` : ''}</span>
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

        {!activeSku && (
          <p style={{ margin: '8px 0 0', fontSize: '12px', color: '#b45309' }}>
            Biến thể đang chọn chưa có Mã SKU. Vui lòng nhập Mã SKU ở tab <strong>Biến thể</strong> trước khi gắn tag.
          </p>
        )}
      </div>

      {/* Khu vực A: 5 Cặp thuộc tính đối lập */}
      <div style={{ opacity: activeSku ? 1 : 0.55, pointerEvents: activeSku ? 'auto' : 'none' }}>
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
      <div style={{ opacity: activeSku ? 1 : 0.55, pointerEvents: activeSku ? 'auto' : 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0 }}>Khu vực B: Phong cách &amp; Bối cảnh (Chọn nhiều)</h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#6b7280' }}>
              Có thể gắn đồng thời nhiều phong cách và hoàn cảnh sử dụng cho biến thể.
            </p>
          </div>
          <AdminButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenNewTagModal(activeSku)}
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
