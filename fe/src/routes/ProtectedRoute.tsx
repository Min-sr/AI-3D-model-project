import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'

export const ProtectedRoute = () => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isCheckingAuth = useAuthStore((state) => state.isCheckingAuth)
  const hasToken = Boolean(localStorage.getItem('accessToken'))

  if (isCheckingAuth) {
    return <div className="py-20 text-center text-sm text-gray-500">Đang kiểm tra phiên đăng nhập...</div>
  }

  if (!isAuthenticated || !hasToken) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}