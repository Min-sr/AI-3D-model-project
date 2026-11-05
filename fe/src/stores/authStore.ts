// src/stores/authStore.ts
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Định nghĩa kiểu dữ liệu cho User (bỏ password ra khỏi state để bảo mật)
export interface User {
  id: string
  email: string
  fullname: string
  phone: string
}

// Kiểu dữ liệu lưu trong localStorage (bao gồm cả password để giả lập DB)
interface StoredUser extends User {
  password?: string
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<void>
  register: (data: Omit<User, 'id'> & { password: string }) => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,

      register: async (data) => {
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            const storedUsers = localStorage.getItem('muji_users_db')
            const users: StoredUser[] = storedUsers ? JSON.parse(storedUsers) : []

            if (users.find((u) => u.email === data.email)) {
              reject(new Error('Email này đã được đăng ký!'))
              return
            }

            const newUser: StoredUser = { ...data, id: Date.now().toString() }
            localStorage.setItem('muji_users_db', JSON.stringify([...users, newUser]))
            
            // Tự động đăng nhập sau khi đăng ký (ẩn password đi)
            const { password, ...userInfo } = newUser
            set({ user: userInfo, isAuthenticated: true })
            resolve()
          }, 800)
        })
      },

      login: async (email, password) => {
        return new Promise((resolve, reject) => {
          setTimeout(() => {
            const storedUsers = localStorage.getItem('muji_users_db')
            const users: StoredUser[] = storedUsers ? JSON.parse(storedUsers) : []

            const user = users.find(
              (u) => u.email === email && u.password === password
            )

            if (!user) {
              reject(new Error('Email hoặc mật khẩu không đúng!'))
              return
            }

            // Đăng nhập thành công (ẩn password đi)
            const { password: _, ...userInfo } = user
            set({ user: userInfo, isAuthenticated: true })
            resolve()
          }, 800)
        })
      },

      logout: () => {
        set({ user: null, isAuthenticated: false })
      },
    }),
    { name: 'muji-auth' }
  )
)