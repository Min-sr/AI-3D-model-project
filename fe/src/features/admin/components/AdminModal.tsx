import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { AdminButton } from './AdminButton'

type AdminModalProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}

export function AdminModal({
  open,
  onClose,
  title,
  description,
  children,
  className = '',
}: AdminModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="admin-modal-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={`admin-modal ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-modal-title"
      >
        <div className="admin-modal-header">
          <h2 id="admin-modal-title">{title}</h2>
          {description && <p>{description}</p>}
        </div>
        <AdminButton
          variant="ghost"
          size="icon"
          className="admin-modal-close"
          aria-label="Đóng"
          onClick={onClose}
        >
          <X />
        </AdminButton>
        {children}
      </div>
    </div>
  )
}
