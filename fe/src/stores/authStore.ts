// src/stores/authStore.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import apiClient from '@/services/apiClient'
import { useWishlistStore } from './wishlistStore';
import { useCartStore } from './cartStore';

export interface User {
  id: string | number
  email: string
  fullname: string
  phone?: string | null
  role?: string
  dob?: string | null
  gender?: string | null
  avatar_url?: string | null
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isCheckingAuth: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: { email: string; password: string; fullname: string; phone?: string; dob?: string; gender?: string }) => Promise<any>
  logout: () => void
  fetchCurrentUser: () => Promise<void>
}

const hasInitialToken = () =>
  typeof window !== 'undefined' && Boolean(localStorage.getItem('accessToken'))

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isCheckingAuth: hasInitialToken(),

      register: async (data) => {
        try {
          const response = await apiClient.post('/auth/register', data, { skipGlobalError: true })
          return response.data; 
        } catch (error: any) {
          let message = 'Đăng ký thất bại!';
          
          // Nếu Backend trả về lỗi 422 (Validation Error)
          if (error.response?.status === 422 && Array.isArray(error.response?.data?.detail)) {
            const errors = error.response.data.detail.map((err: any) => {
              const fieldName = err.loc[err.loc.length - 1];
              const fieldMap: Record<string, string> = {
                email: 'Email',
                password: 'Mật khẩu',
                fullname: 'Họ và tên',
                phone: 'Số điện thoại',
                dob: 'Ngày sinh'
              };
              const label = fieldMap[fieldName] || fieldName;
              return `- ${label}: ${err.msg}`;
            });
            message = `Vui lòng kiểm tra lại:\n${errors.join('\n')}`;
          } 
          // Nếu Backend trả về lỗi 400 (Ví dụ: Email đã tồn tại)
          else if (error.response?.data?.detail) {
            message = error.response.data.detail;
          } else if (error.message) {
            message = error.message;
          }
          
          throw new Error(message);
        }
      },

      login: async (email, password) => {
        try {
          const response = await apiClient.post('/auth/login', { email, password }, { skipGlobalError: true })
          const { access_token, user } = response.data
          if (access_token) {
            localStorage.setItem('accessToken', access_token)
          }
          set({ user, isAuthenticated: true })
          useWishlistStore.getState().fetchWishlist();
          useCartStore.getState().fetchCart();
        } catch (error: any) {
          const message = error.response?.data?.detail || error.message || 'Đăng nhập thất bại!'
          throw new Error(message)
        }
      },

      fetchCurrentUser: async () => {
        const token = localStorage.getItem('accessToken')
        if (!token) {
          set({ user: null, isAuthenticated: false, isCheckingAuth: false })
          useWishlistStore.getState().resetWishlist()
          useCartStore.getState().clearCart()
          return
        }

        set({ isCheckingAuth: true })
        try {
          const response = await apiClient.get('/auth/me')
          set({ user: response.data, isAuthenticated: true })
          await Promise.all([
            useWishlistStore.getState().fetchWishlist(),
            useCartStore.getState().fetchCart(),
          ])
        } catch {
          localStorage.removeItem('accessToken')
          set({ user: null, isAuthenticated: false })
          useWishlistStore.getState().resetWishlist()
          useCartStore.getState().clearCart()
        } finally {
          set({ isCheckingAuth: false })
        }
      },

      logout: () => {
        localStorage.removeItem('accessToken')
        set({ user: null, isAuthenticated: false, isCheckingAuth: false })
        useWishlistStore.getState().resetWishlist()
        useCartStore.getState().clearCart()
      },
    }),
    {
      name: 'fashion-auth',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)
