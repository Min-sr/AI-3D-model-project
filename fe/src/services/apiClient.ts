import axios, { type AxiosError } from 'axios'
import { useUIStore } from '@/stores/uiStore'

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipGlobalError?: boolean
  }
}

export function extractApiErrorMessage(
  error: unknown,
  fallback = 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại!'
): string {
  const err = error as AxiosError<{ detail?: unknown; message?: string }>
  if (!err?.response) {
    if (err?.code === 'ECONNABORTED') {
      return 'Kết nối tới máy chủ quá thời gian chờ. Vui lòng thử lại!'
    }
    if (err?.message === 'Network Error' || err?.request) {
      return 'Không thể kết nối đến máy chủ Backend. Vui lòng kiểm tra lại kết nối mạng!'
    }
    return err?.message || fallback
  }

  const detail = err.response.data?.detail
  if (typeof detail === 'string' && detail.trim()) {
    return detail
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item: any) => {
        const loc = Array.isArray(item?.loc) ? item.loc[item.loc.length - 1] : ''
        const msg = item?.msg || 'Dữ liệu không hợp lệ'
        return loc ? `- ${loc}: ${msg}` : `- ${msg}`
      })
      .join('\n')
  }
  if (err.response.data?.message) {
    return err.response.data.message
  }
  return fallback
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// 1. Trạm gác chiều đi: Tự động gắn Token vào mỗi request
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// 2. Trạm gác chiều về: Bắt toàn bộ lỗi 401, API (4xx/5xx) & Network Error
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''
    const isAuthCheck = requestUrl.includes('/auth/me')
    const skipGlobalError = Boolean(error.config?.skipGlobalError)
    const detailText = extractApiErrorMessage(error)
    const isLockedAccountError = status === 403 && detailText.toLowerCase().includes('bị khóa')

    if (status === 401) {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('fashion-auth')

      if (!isAuthCheck && window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
      return Promise.reject(error)
    }

    if (isLockedAccountError && !requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
      localStorage.removeItem('accessToken')
      localStorage.removeItem('fashion-auth')
      const redirectToLogin = () => {
        if (!isAuthCheck && window.location.pathname !== '/login') {
          window.location.href = '/login'
        }
      }
      const ui = useUIStore.getState()
      if (!(ui.isOpen && ui.type === 'error')) {
        ui.showModal({
          type: 'error',
          title: 'Tài khoản bị khóa',
          message: detailText,
          actionText: 'Đăng nhập lại',
          onClose: redirectToLogin,
        })
      }
      return Promise.reject(error)
    }

    if (!skipGlobalError && !isAuthCheck) {
      const ui = useUIStore.getState()
      // Tránh ghi đè nếu đang mở modal lỗi khác
      if (!(ui.isOpen && ui.type === 'error')) {
        const title = !error.response
          ? 'Lỗi kết nối mạng'
          : status === 403
            ? 'Không có quyền truy cập'
            : status === 422
              ? 'Dữ liệu chưa hợp lệ'
              : 'Không thể hoàn tất'
        ui.showError(detailText, title)
      }
    }

    return Promise.reject(error)
  }
)

export default apiClient
