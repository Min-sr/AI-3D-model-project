import React from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'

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
}

export function VariantEditorSection({
  variants,
  setVariants,
}: VariantEditorSectionProps) {
  const showError = useUIStore((s) => s.showError)

  const handleAddRow = () => {
    setVariants([...variants, { color: '', size: '', sku: '', stock: 0 }])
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

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginBottom: '10px',
        }}
      >
        <h3>Danh sách biến thể (Màu, Size, Tồn kho)</h3>
        <AdminButton type="button" size="sm" onClick={handleAddRow}>
          <Plus size={14} /> Thêm dòng
        </AdminButton>
      </div>

      {variants.map((v, index) => (
        <div
          key={index}
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr 1fr auto',
            gap: '10px',
            marginBottom: '10px',
            alignItems: 'end',
          }}
        >
          <FormField label="Màu sắc">
            <input
              placeholder="Đỏ..."
              value={v.color}
              onChange={(e) => handleFieldChange(index, 'color', e.target.value)}
            />
          </FormField>

          <FormField label="Size">
            <input
              placeholder="M..."
              value={v.size}
              onChange={(e) => handleFieldChange(index, 'size', e.target.value)}
            />
          </FormField>

          <FormField label="Mã SKU">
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
            onClick={() => handleRemoveRow(index)}
          >
            <Trash2 size={16} color="red" />
          </AdminButton>
        </div>
      ))}
    </div>
  )
}
