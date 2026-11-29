// src/features/users/pages/ProfilePage.tsx
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

export const ProfilePage: React.FC = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-[540px] bg-white border border-gray-200 rounded-lg shadow-sm p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-2 text-center">Quản Lý Tài Khoản</h1>
        <p className="text-gray-500 text-sm mb-6 text-center">Thông tin chi tiết tài khoản của bạn</p>

        {user ? (
          <div className="space-y-4 mb-8 bg-gray-50 p-5 rounded-lg border border-gray-100">
            <div className="flex justify-between items-center py-2 border-b border-gray-200">
              <span className="text-gray-600 text-sm font-medium">Họ và tên:</span>
              <span className="text-gray-900 font-semibold">{user.fullname}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-200">
              <span className="text-gray-600 text-sm font-medium">Email:</span>
              <span className="text-gray-900 font-semibold">{user.email}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-gray-200">
              <span className="text-gray-600 text-sm font-medium">Số điện thoại:</span>
              <span className="text-gray-900 font-semibold">{user.phone || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex justify-between items-center py-2">
              <span className="text-gray-600 text-sm font-medium">Vai trò:</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-[#7f0019] capitalize">
                {user.role || 'customer'}
              </span>
            </div>
          </div>
        ) : (
          <p className="text-center text-gray-500 mb-6">Bạn chưa đăng nhập.</p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link
            to="/"
            className="w-full sm:w-auto text-center px-5 py-2.5 border border-gray-300 rounded text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            Quay về Trang chủ
          </Link>
          {user && (
            <button
              onClick={handleLogout}
              className="w-full sm:w-auto px-5 py-2.5 bg-[#7f0019] hover:bg-[#5c0013] text-white rounded text-sm font-medium transition-colors"
            >
              Đăng Xuất
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
