import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export const AdminRoute = () => {
  const { isAuthenticated, isCheckingAuth, user } = useAuthStore();
  const hasToken = Boolean(localStorage.getItem('accessToken'));

  if (isCheckingAuth) {
    return <div className="py-20 text-center text-sm text-gray-500">Đang xác thực quyền truy cập...</div>;
  }

  // 1. Chưa đăng nhập hoặc thiếu token -> Về trang Login
  if (!isAuthenticated || !hasToken) {
    return <Navigate to="/login" replace />;
  }

  // 2. Đã đăng nhập nhưng không phải Admin -> Về trang chủ
  if (user?.role?.toLowerCase() !== 'admin') {
    return <Navigate to="/" replace />;
  }

  // 3. Là Admin -> Cho phép đi tiếp
  return <Outlet />;
};
