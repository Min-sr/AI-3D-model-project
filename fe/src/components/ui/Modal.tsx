// src/components/ui/Modal.tsx
import React, { useEffect } from 'react'
import { AlertCircle, AlertTriangle, Check, Info, X } from 'lucide-react'

interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  type?: 'success' | 'error' | 'info' | 'confirm'
  email?: string
  actionText?: string
  onConfirm?: () => void
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  type,
  email,
  actionText,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      className="modal-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className="modal-content"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-800 transition-colors"
        >
          <X size={18} />
        </button>

        {title && <h2 className="text-lg font-semibold text-gray-900 mb-3 pr-6">{title}</h2>}
        {email && <p className="text-sm font-semibold text-gray-800 mb-5">{email}</p>}

        {type && (
          <div
            className={`mx-auto mb-5 flex items-center justify-center w-14 h-14 rounded-full border-2 ${
              type === 'success'
                ? 'border-emerald-500 bg-emerald-50 text-emerald-600'
                : type === 'error'
                  ? 'border-red-500 bg-red-50 text-red-600'
                  : type === 'confirm'
                    ? 'border-[#7f0019] bg-red-50 text-[#7f0019]'
                    : 'border-blue-500 bg-blue-50 text-blue-600'
            }`}
          >
            {type === 'success' && <Check size={26} strokeWidth={2.2} />}
            {type === 'error' && <AlertCircle size={26} strokeWidth={2.2} />}
            {type === 'confirm' && <AlertTriangle size={26} strokeWidth={2.2} />}
            {type === 'info' && <Info size={26} strokeWidth={2.2} />}
          </div>
        )}

        <div
          className={
            type
              ? 'text-center text-sm text-gray-600 leading-relaxed mb-6 whitespace-pre-line break-words'
              : 'text-left'
          }
        >
          {children}
        </div>

        {type &&
          (type === 'confirm' ? (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors duration-200"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="flex-1 py-2.5 rounded-lg text-sm font-semibold text-white bg-[#7f0019] hover:bg-[#5c0013] transition-colors duration-200"
              >
                {actionText || 'Đồng ý'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className={`w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-colors duration-200 ${
                type === 'success'
                  ? 'bg-[#7f0019] hover:bg-[#5c0013]'
                  : type === 'error'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-gray-800 hover:bg-gray-900'
              }`}
            >
              {type === 'success' ? actionText || 'Đóng' : actionText || 'Đã hiểu'}
            </button>
          ))}
      </div>
    </div>
  )
}
