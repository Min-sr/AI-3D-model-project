// src/stores/uiStore.ts
import { create } from 'zustand'

export type ModalType = 'success' | 'error' | 'info' | 'confirm'

export interface ShowModalOptions {
  type: ModalType
  title: string
  message: string
  actionText?: string
  onConfirm?: () => void
  onClose?: () => void
}

interface ModalState {
  isOpen: boolean
  type: ModalType
  title: string
  message: string
  actionText?: string
  onConfirm?: () => void
  onClose?: () => void

  showModal: (options: ShowModalOptions) => void
  showSuccess: (message: string, title?: string) => void
  showError: (message: string, title?: string) => void
  showInfo: (message: string, title?: string) => void
  showConfirm: (options: Omit<ShowModalOptions, 'type'>) => void
  closeModal: () => void
}

function normalizeModalText(raw: unknown, fallback = ''): string {
  if (typeof raw === 'string') return raw
  if (raw === null || raw === undefined) return fallback
  if (Array.isArray(raw)) {
    const formatted = raw
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object') {
          const obj = item as { loc?: unknown; msg?: unknown }
          const loc = Array.isArray(obj.loc) ? obj.loc[obj.loc.length - 1] : ''
          const msg = typeof obj.msg === 'string' ? obj.msg : JSON.stringify(item)
          return loc ? `- ${String(loc)}: ${msg}` : `- ${msg}`
        }
        return String(item)
      })
      .filter(Boolean)
      .join('\n')
    return formatted || fallback
  }
  if (raw instanceof Error) return raw.message || fallback
  if (typeof raw === 'object') {
    const obj = raw as { detail?: unknown; message?: unknown }
    if (obj.detail !== undefined) return normalizeModalText(obj.detail, fallback)
    if (obj.message !== undefined) return normalizeModalText(obj.message, fallback)
    return JSON.stringify(raw)
  }
  return String(raw)
}

export const useUIStore = create<ModalState>((set, get) => ({
  isOpen: false,
  type: 'success',
  title: '',
  message: '',

  showModal: (options) =>
    set({
      isOpen: true,
      type: options.type,
      title: normalizeModalText(options.title, 'Thông báo'),
      message: normalizeModalText(options.message, 'Đã xảy ra lỗi. Vui lòng thử lại.'),
      actionText: options.actionText,
      onConfirm: options.onConfirm,
      onClose: options.onClose,
    }),

  showSuccess: (message, title = 'Thành công') =>
    set({
      isOpen: true,
      type: 'success',
      title: normalizeModalText(title, 'Thành công'),
      message: normalizeModalText(message, 'Thao tác thành công.'),
      actionText: 'Đóng',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showError: (message, title = 'Thông báo lỗi') =>
    set({
      isOpen: true,
      type: 'error',
      title: normalizeModalText(title, 'Thông báo lỗi'),
      message: normalizeModalText(message, 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại!'),
      actionText: 'Đã hiểu',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showInfo: (message, title = 'Thông báo') =>
    set({
      isOpen: true,
      type: 'info',
      title: normalizeModalText(title, 'Thông báo'),
      message: normalizeModalText(message, ''),
      actionText: 'Đã hiểu',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showConfirm: (options) =>
    set({
      isOpen: true,
      type: 'confirm',
      title: normalizeModalText(options.title, 'Xác nhận'),
      message: normalizeModalText(options.message, ''),
      actionText: options.actionText || 'Đồng ý',
      onConfirm: options.onConfirm,
      onClose: options.onClose,
    }),

  closeModal: () => {
    const { onClose } = get()
    set({
      isOpen: false,
      onClose: undefined,
      onConfirm: undefined,
      actionText: undefined,
    })
    if (onClose) onClose()
  },
}))
