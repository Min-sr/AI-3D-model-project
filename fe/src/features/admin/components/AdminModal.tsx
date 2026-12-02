import { BaseModal, type BaseModalProps } from '@/components/ui/BaseModal'

export type AdminModalProps = BaseModalProps

export function AdminModal({ className = '', ...props }: AdminModalProps) {
  return <BaseModal {...props} className={`admin-modal-shell ${className}`.trim()} />
}
