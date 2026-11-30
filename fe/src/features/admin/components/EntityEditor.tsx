//fe/src/features/admin/components/EntityEditor.tsx
import type { ManagementKind } from '../types/admin.types'
import { ProductModalEditor } from './ProductModalEditor'

export type EntityEditorProps = {
  kind: ManagementKind
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  editData?: any
}

/**
 * Adapter tương thích ngược: Ủy quyền toàn bộ sang ProductModalEditor
 * để không ảnh hưởng đến bất kỳ code nào đang gọi <EntityEditor ... />
 */
export function EntityEditor({
  open,
  onOpenChange,
  onSuccess,
  editData,
}: EntityEditorProps) {
  return (
    <ProductModalEditor
      open={open}
      onOpenChange={onOpenChange}
      onSuccess={onSuccess}
      editData={editData}
    />
  )
}
