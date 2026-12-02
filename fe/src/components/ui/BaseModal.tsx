import { useEffect, useId, type FormEventHandler, type ReactNode } from 'react'
import { X } from 'lucide-react'

export type BaseModalSize = 'sm' | 'md' | 'lg' | 'xl'

export interface BaseModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  tabs?: ReactNode
  size?: BaseModalSize
  onSubmit?: FormEventHandler<HTMLFormElement>
  disableClose?: boolean
  className?: string
  bodyClassName?: string
}

const SIZE_CLASSES: Record<BaseModalSize, string> = {
  sm: 'max-w-md',
  md: 'max-w-2xl',
  lg: 'max-w-3xl',
  xl: 'max-w-4xl',
}

export function BaseModal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  tabs,
  size = 'md',
  onSubmit,
  disableClose = false,
  className = '',
  bodyClassName = '',
}: BaseModalProps) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disableClose) onClose()
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose, disableClose])

  if (!open) return null

  const content = (
    <>
      {tabs && (
        <div className="shrink-0 border-b border-gray-100 bg-white px-4 sm:px-6 pt-3 pb-2">
          {tabs}
        </div>
      )}
      <div className={`flex-1 overflow-y-auto p-4 sm:p-6 ${bodyClassName}`.trim()}>
        {children}
      </div>
      {footer && (
        <div className="shrink-0 flex flex-col-reverse sm:flex-row sm:flex-wrap sm:items-center sm:justify-end gap-2.5 border-t border-gray-100 bg-gray-50 px-4 sm:px-6 py-4 [&>*]:w-full sm:[&>*]:w-auto">
          {footer}
        </div>
      )}
    </>
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/55 p-4 backdrop-blur-[1px]"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !disableClose) onClose()
      }}
    >
      <div
        className={`relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl ${SIZE_CLASSES[size]} ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="shrink-0 flex items-start justify-between gap-4 border-b border-gray-100 px-4 sm:px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="m-0 text-lg font-semibold text-gray-900 leading-snug">
              {title}
            </h2>
            {description && (
              <p className="mt-1 mb-0 text-xs text-gray-500 leading-relaxed">{description}</p>
            )}
          </div>
          <button
            type="button"
            disabled={disableClose}
            onClick={onClose}
            aria-label="Đóng"
            className="shrink-0 rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        {onSubmit ? (
          <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            {content}
          </form>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">{content}</div>
        )}
      </div>
    </div>
  )
}
