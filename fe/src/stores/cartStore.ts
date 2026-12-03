import { create } from 'zustand'
import apiClient from '@/services/apiClient'
import type { Product } from '@/features/products/types/product.types'
import { checkProductStatus, getPrimaryImageUrl } from '@/utils/format'
import { useAuthStore } from './authStore'

export interface CartItem {
  id: number
  product: Product
  quantity: number
  size?: string
  color?: string
}

interface CartState {
  items: CartItem[]
  loading: boolean
  fetchCart: () => Promise<void>
  addItem: (product: Product, options?: { size?: string; color?: string; quantity?: number }) => Promise<void>
  removeItem: (itemId: number) => Promise<void>
  updateQuantity: (itemId: number, quantity: number) => Promise<void>
  clearCart: () => void
  totalCount: () => number
  totalAmount: () => number
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  loading: false,

  fetchCart: async () => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    const token = localStorage.getItem('accessToken');
    if (!isAuth || !token) return;

    set({ loading: true });
    try {
      const res = await apiClient.get('/carts/');

      const mappedItems: CartItem[] = (res.data.items || []).map((i: any) => {
        const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(i.product);
        const originalPrice = isSaleActive ? Number(i.product.price) : undefined;

        return {
          id: i.id,
          product: {
            id: i.product.id,
            name: i.product.name,
            category: i.product.category_name || 'Sản phẩm',
            price: finalPrice,
            originalPrice,
            image: getPrimaryImageUrl(i.product.images),
            isNew: isNewActive,
          },
          quantity: i.quantity,
          size: i.size ?? undefined,
          color: i.color ?? undefined,
        };
      });
      set({ items: mappedItems });
    } catch (error) {
      console.error("Lỗi lấy giỏ hàng:", error);
    } finally {
      set({ loading: false });
    }
  },

  // 2. Thêm vào giỏ
  addItem: async (product, options) => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    const token = localStorage.getItem('accessToken');
    if (!isAuth || !token) {
      throw new Error('Vui lòng đăng nhập để thêm vào giỏ hàng!');
    }

    await apiClient.post('/carts/items', {
      product_id: product.id,
      quantity: options?.quantity ?? 1,
      size: options?.size,
      color: options?.color,
    });

    await get().fetchCart();
  },

  removeItem: async (itemId) => {
    try {
      await apiClient.delete(`/carts/items/${itemId}`);
      await get().fetchCart();
    } catch (error) {
      console.error('Lỗi xóa khỏi giỏ:', error);
    }
  },

  updateQuantity: async (itemId, quantity) => {
    if (quantity <= 0) {
      await get().removeItem(itemId);
      return;
    }

    await apiClient.put(`/carts/items/${itemId}?quantity=${quantity}`);
    await get().fetchCart();
  },

  clearCart: () => set({ items: [] }),

  totalCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
  totalAmount: () => get().items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
}));