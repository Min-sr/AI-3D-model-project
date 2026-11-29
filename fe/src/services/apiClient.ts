import axios from 'axios'

const apiClient = axios.create({
  // baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1',
  baseURL: 'http://localhost:8000/api/v1',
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

// 2. Trạm gác chiều về: Tự động xử lý khi Token hết hạn (Lỗi 401)
apiClient.interceptors.response.use(
  (response) => {
    return response
  },
  (error) => {
    // Nếu Backend báo lỗi 401 (Unauthorized) -> Token hết hạn hoặc không hợp lệ
    if (error.response && error.response.status === 401) {
      console.warn('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!')
      
      // Xóa token cũ
      localStorage.removeItem('accessToken')
      localStorage.removeItem('fashion-auth') // Xóa state của Zustand

      // Đá người dùng về trang đăng nhập (nếu họ đang không ở trang login)
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default apiClient