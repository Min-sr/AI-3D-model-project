import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Product } from '@/features/products/types/product.types'

export interface CartItem {
  product: Product
  quantity: number
  size?: string
  color?: string
}

interface CartState {
  items: CartItem[]
  addItem: (product: Product, options?: { size?: string; color?: string }) => void
  removeItem: (productId: number, size?: string) => void
  updateQuantity: (productId: number, quantity: number, size?: string) => void
  clearCart: () => void
  totalCount: () => number
  totalAmount: () => number
}

function sameLine(a: CartItem, productId: number, size?: string) {
  return a.product.id === productId && (a.size ?? '') === (size ?? '')
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, options) => {
        set((state) => {
          const existing = state.items.find((item) =>
            sameLine(item, product.id, options?.size),
          )
          if (existing) {
            return {
              items: state.items.map((item) =>
                sameLine(item, product.id, options?.size)
                  ? { ...item, quantity: item.quantity + 1 }
                  : item,
              ),
            }
          }
          return {
            items: [
              ...state.items,
              {
                product,
                quantity: 1,
                size: options?.size,
                color: options?.color,
              },
            ],
          }
        })
      },

      removeItem: (productId, size) => {
        set((state) => ({
          items: state.items.filter((item) => !sameLine(item, productId, size)),
        }))
      },

      updateQuantity: (productId, quantity, size) => {
        if (quantity <= 0) {
          get().removeItem(productId, size)
          return
        }
        set((state) => ({
          items: state.items.map((item) =>
            sameLine(item, productId, size) ? { ...item, quantity } : item,
          ),
        }))
      },

      clearCart: () => set({ items: [] }),

      totalCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),

      totalAmount: () =>
        get().items.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    }),
    { name: 'muji-cart' },
  ),
)
