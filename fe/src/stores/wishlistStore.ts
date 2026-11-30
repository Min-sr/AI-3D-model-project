// src/stores/wishlistStore.ts
import { create } from 'zustand';
import apiClient from '@/services/apiClient';
import { useAuthStore } from './authStore';

interface WishlistState {
  wishlistIds: number[];
  fetchWishlist: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  resetWishlist: () => void;
  
  // State quản lý Modal dùng chung của bạn
  modal: {
    isOpen: boolean;
    type: 'success' | 'error' | 'confirm';
    title: string;
    message: string;
    onConfirm?: () => void;
  };
  closeModal: () => void;
}

export const useWishlistStore = create<WishlistState>((set, get) => ({
  wishlistIds: [],
  modal: { isOpen: false, type: 'success', title: '', message: '' },

  closeModal: () => set({ modal: { ...get().modal, isOpen: false } }),

  fetchWishlist: async () => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    if (!isAuth) return set({ wishlistIds: [] });
    try {
      const res = await apiClient.get('/wishlists/ids');
      set({ wishlistIds: res.data });
    } catch (error) { console.error(error); }
  },

  toggleWishlist: async (productId: number) => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    if (!isAuth) {
      return set({ modal: { isOpen: true, type: 'error', title: 'Chưa đăng nhập', message: 'Vui lòng đăng nhập để thêm vào danh sách yêu thích!' } });
    }

    const { wishlistIds } = get();
    const isCurrentlyLiked = wishlistIds.includes(productId);

    // NẾU ĐANG THÍCH -> HIỆN XÁC NHẬN XÓA (Dùng chung Modal)
    if (isCurrentlyLiked) {
      set({
        modal: {
          isOpen: true,
          type: 'confirm',
          title: 'Bỏ yêu thích',
          message: 'Bạn có chắc chắn muốn xóa sản phẩm này khỏi danh sách yêu thích?',
          onConfirm: async () => {
            set({ wishlistIds: wishlistIds.filter(id => id !== productId), modal: { ...get().modal, isOpen: false } });
            try {
              await apiClient.delete(`/wishlists/${productId}`);
              set({ modal: { isOpen: true, type: 'success', title: 'Thành công', message: 'Đã xóa khỏi danh sách yêu thích.' } });
            } catch { 
              set({ wishlistIds }); 
            }
          }
        }
      });
      return;
    }

    // NẾU CHƯA THÍCH -> THÊM VÀ HIỆN THÀNH CÔNG
    set({ wishlistIds: [...wishlistIds, productId] });
    try {
      await apiClient.post(`/wishlists/${productId}`);
      set({ modal: { isOpen: true, type: 'success', title: 'Thành công', message: 'Đã thêm sản phẩm vào danh sách yêu thích!' } });
    } catch {
      set({ wishlistIds });
    }
  },

  resetWishlist: () => set({ wishlistIds: [] }),
}));