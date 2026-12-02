import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import {
  isFreesizeValue,
  isStandardClothingSize,
  VARIANT_SIZE_OPTIONS,
} from '../utils/productHelpers'

export interface VariantItem {
  color: string
  size: string
  sku: string
  stock: number
  price?: number
}

interface VariantEditorSectionProps {
  variants: VariantItem[]
  setVariants: React.Dispatch<React.SetStateAction<VariantItem[]>>
  disallowNone?: boolean
  forceNoneSize?: boolean
}

export function VariantEditorSection({
  variants,
  setVariants,
  disallowNone = false,
  forceNoneSize = false,
}: VariantEditorSectionProps) {
  const showError = useUIStore((s) => s.showError)

  const hasAnyF = variants.some((v) => isFreesizeValue(v.size))

  const handleAddRow = () => {
    setVariants([
      ...variants,
      {
        color: '',
        size: forceNoneSize ? 'None' : hasAnyF ? 'F' : 'M',
        sku: '',
        stock: 0,
      },
    ])
  }

  const handleRemoveRow = (index: number) => {
    if (variants.length <= 1) {
      showError('Sản phẩm phải có ít nhất 1 biến thể. Không thể xóa dòng cuối cùng!', 'Không thể xóa')
      return
    }

    const newVariants = variants.filter((_, i) => i !== index)
    setVariants(newVariants)
  }

  const handleFieldChange = (
    index: number,
    field: keyof VariantItem,
    value: any
  ) => {
    const updated = [...variants]
    updated[index] = { ...updated[index], [field]: value }
    setVariants(updated)
  }

  const knownValues = new Set(VARIANT_SIZE_OPTIONS.map((o) => o.value))

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '10px',
        }}
      >
        <div>
          <h3 style={{ margin: 0 }}>Danh sách biến thể (Màu, Size, SKU, Tồn kho)</h3>
          <p className="m-0 mt-0.5 text-xs text-gray-500">
            {forceNoneSize
              ? 'Danh mục ngoài Nam / Nữ hoặc Phụ kiện tự động cố định Size là None cho toàn bộ biến thể. Không được trùng Màu hoặc Mã SKU.'
              : disallowNone
                ? 'Danh mục con Nam / Nữ bắt buộc chọn Size (XS–XXXL hoặc F, không được chọn None). Nếu chọn F (Freesize) thì không chọn kèm XS–XXXL.'
                : 'Không được trùng cặp (Màu + Size) hoặc trùng Mã SKU. Nếu chọn F (Freesize) thì không chọn kèm XS–XXXL.'}
          </p>
        </div>
        <AdminButton type="button" size="sm" onClick={handleAddRow}>
          <Plus size={14} /> Thêm dòng
        </AdminButton>
      </div>

      {variants.map((v, index) => {
        const isKeepFreesize = forceNoneSize && isFreesizeValue(v.size)
        const curSize = forceNoneSize ? (isKeepFreesize ? v.size.trim() : 'None') : v.size || ''
        const hasLegacySize = Boolean(curSize) && !knownValues.has(curSize)
        const otherHasF = variants.some((other, i) => i !== index && isFreesizeValue(other.size))
        const otherHasStd = variants.some(
          (other, i) => i !== index && isStandardClothingSize(other.size)
        )
        return (
          <div
            key={index}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2.5 mb-3 pb-3 border-b border-gray-100 sm:border-b-0 sm:pb-0 items-end"
          >
            <FormField label="Màu sắc *">
              <input
                placeholder="VD: Trắng, Đen..."
                value={v.color}
                onChange={(e) => handleFieldChange(index, 'color', e.target.value)}
              />
            </FormField>

            <FormField label={forceNoneSize ? 'Size (Cố định None)' : 'Size *'}>
              <CustomSelect
                aria-label="Chọn Size"
                value={curSize}
                disabled={forceNoneSize}
                onChange={(e) => handleFieldChange(index, 'size', e.target.value)}
              >
                <option value="">-- Chọn Size --</option>
                {VARIANT_SIZE_OPTIONS.filter((opt) => {
                  if (disallowNone && opt.value === 'None') return false
                  if (otherHasF && isStandardClothingSize(opt.value)) return false
                  if (otherHasStd && isFreesizeValue(opt.value)) return false
                  return true
                }).map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
                {hasLegacySize && <option value={curSize}>{curSize}</option>}
              </CustomSelect>
            </FormField>

            <FormField label="Mã SKU *">
              <input
                placeholder="SP-M"
                value={v.sku}
                onChange={(e) => handleFieldChange(index, 'sku', e.target.value)}
              />
            </FormField>

            <FormField label="Tồn kho">
              <input
                type="number"
                min={0}
                value={v.stock}
                onChange={(e) =>
                  handleFieldChange(index, 'stock', Number(e.target.value))
                }
              />
            </FormField>

            <AdminButton
              type="button"
              variant="ghost"
              size="icon"
              title="Xóa biến thể"
              onClick={() => handleRemoveRow(index)}
            >
              <Trash2 size={15} className="text-gray-500 hover:text-gray-900" />
            </AdminButton>
          </div>
        )
      })}
    </div>
  )
}
