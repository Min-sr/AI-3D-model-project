// src/stores/uiStore.ts
import { create } from 'zustand';

interface ModalState {
  isOpen: boolean;
  type: 'success' | 'error' | 'info' | 'confirm';
  title: string;
  message: string;
  actionText?: string;
  onConfirm?: () => void;
  onClose?: () => void; // Khai báo onClose ở đây
  
  // Khai báo onClose trong hàm showModal
  showModal: (options: { 
    type: 'success' | 'error' | 'info' | 'confirm'; 
    title: string; 
    message: string; 
    actionText?: string; 
    onConfirm?: () => void; 
    onClose?: () => void; // Thêm vào đây
  }) => void;
  
  closeModal: () => void;
}

export const useUIStore = create<ModalState>((set, get) => ({
  isOpen: false,
  type: 'success',
  title: '',
  message: '',
  
  showModal: (options) => set({ isOpen: true, ...options }),
  
  closeModal: () => {
    const { onClose } = get();
    if (onClose) onClose(); // Gọi hàm reset trạng thái
    set({ isOpen: false, onClose: undefined }); 
  },
}));