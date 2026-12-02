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

export const useUIStore = create<ModalState>((set, get) => ({
  isOpen: false,
  type: 'success',
  title: '',
  message: '',

  showModal: (options) =>
    set({
      isOpen: true,
      type: options.type,
      title: options.title,
      message: options.message,
      actionText: options.actionText,
      onConfirm: options.onConfirm,
      onClose: options.onClose,
    }),

  showSuccess: (message, title = 'Thành công') =>
    set({
      isOpen: true,
      type: 'success',
      title,
      message,
      actionText: 'Đóng',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showError: (message, title = 'Thông báo lỗi') =>
    set({
      isOpen: true,
      type: 'error',
      title,
      message,
      actionText: 'Đã hiểu',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showInfo: (message, title = 'Thông báo') =>
    set({
      isOpen: true,
      type: 'info',
      title,
      message,
      actionText: 'Đã hiểu',
      onConfirm: undefined,
      onClose: undefined,
    }),

  showConfirm: (options) =>
    set({
      isOpen: true,
      type: 'confirm',
      title: options.title,
      message: options.message,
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
