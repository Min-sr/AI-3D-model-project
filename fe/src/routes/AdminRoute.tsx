import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export const AdminRoute = () => {
  const { isAuthenticated, user } = useAuthStore();

  // 1. Chưa đăng nhập -> Về trang Login
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // 2. Đã đăng nhập nhưng không phải Admin -> Về trang chủ
  if (user?.role !== 'admin') {
    return <Navigate to="/" replace />;
  }

  // 3. Là Admin -> Cho phép đi tiếp
  return <Outlet />;
};
