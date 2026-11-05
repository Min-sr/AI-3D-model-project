// src/components/ProtectedRoute.tsx
import { Navigate, Outlet } from 'react-router-dom';

export const ProtectedRoute = () => {
  // TẠM THỜI giả lập logic kiểm tra đăng nhập bằng localStorage.
  // Thực tế, bạn sẽ lấy token từ API hoặc từ Zustand/Redux store.
  // Ví dụ: const isAuthenticated = localStorage.getItem('token') !== null;
  
  // Bây giờ tôi đang để mặc định là false (chưa đăng nhập) để bạn test thử.
  const isAuthenticated = false; 

  // Nếu chưa đăng nhập, tự động chuyển hướng về trang /login
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Nếu đã đăng nhập, cho phép hiển thị các trang con (Outlet)
  return <Outlet />;
};