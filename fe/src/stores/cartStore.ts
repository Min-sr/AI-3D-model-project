// src/stores/cartStore.ts
import { create } from 'zustand'
import apiClient from '@/services/apiClient'
import type { Product } from '@/features/products/types/product.types'
import { useAuthStore } from './authStore'

export interface CartItem {
  id?: number // ID của dòng trong DB
  product: Product
  quantity: number
  size?: string
  color?: string
}

interface CartState {
  items: CartItem[]
  loading: boolean
  fetchCart: () => Promise<void>
  addItem: (product: Product, options?: { size?: string; color?: string }) => Promise<void>
  removeItem: (productId: number, size?: string) => Promise<void>
  updateQuantity: (productId: number, quantity: number, size?: string) => Promise<void>
  clearCart: () => void
  totalCount: () => number
  totalAmount: () => number
}

export const useCartStore = create<CartState>((set, get) => ({
  items: [],
  loading: false,

  // 1. Lấy giỏ hàng từ DB (Chỉ chạy khi đã đăng nhập)
  fetchCart: async () => {
    const isAuth = useAuthStore.getState().isAuthenticated;
    if (!isAuth) return;

    set({ loading: true });
    try {
      const res = await apiClient.get('/carts/');
      
      // Map dữ liệu từ DB sang định dạng FE
      const mappedItems = res.data.items.map((i: any) => {
        // Xử lý logic tính giá khuyến mãi (nếu có)
        let finalPrice = i.product.price;
        let originalPrice = undefined;
        if (i.product.is_sale && i.product.discount_percent > 0) {
           originalPrice = i.product.price;
           finalPrice = i.product.price - (i.product.price * i.product.discount_percent / 100);
        }

        return {
          id: i.id,
          product: {
            id: i.product.id,
            name: i.product.name,
            category: i.product.category_name || 'Sản phẩm',
            price: finalPrice,
            originalPrice: originalPrice,
            image: i.product.images?.[0]?.image_url || '',
          },
          quantity: i.quantity,
          size: i.size,
          color: i.color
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
    if (!isAuth) {
      alert('Vui lòng đăng nhập để thêm vào giỏ hàng!');
      return;
    }

    
    await apiClient.post('/carts/items', {
      product_id: product.id,
      quantity: 1,
      size: options?.size,
      color: options?.color
    });
    
    await get().fetchCart();
    
  },

  // 3. Xóa khỏi giỏ
  removeItem: async (productId, size) => {
    const item = get().items.find(i => i.product.id === productId && i.size === size);
    if (!item?.id) return;

    try {
      await apiClient.delete(`/carts/items/${item.id}`);
      await get().fetchCart(); // Load lại giỏ hàng
    } catch (error) {
      console.error('Lỗi xóa khỏi giỏ:', error);
    }
  },

  // 4. Cập nhật số lượng
  updateQuantity: async (productId, quantity, size) => {
    if (quantity <= 0) {
      get().removeItem(productId, size);
      return;
    }
    const item = get().items.find(i => i.product.id === productId && i.size === size);
    if (!item?.id) return;

    // Ném lỗi nếu cập nhật quá số lượng
    await apiClient.put(`/carts/items/${item.id}?quantity=${quantity}`);
    await get().fetchCart();
  },

  // 5. Xóa sạch giỏ (Dùng khi logout)
  clearCart: () => set({ items: [] }),

  totalCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
  totalAmount: () => get().items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
}));