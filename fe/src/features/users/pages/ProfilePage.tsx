// src/features/auth/pages/AccountPage.tsx
import React from 'react';
import { Link } from 'react-router-dom';

export const ProfilePage: React.FC = () => {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-[500px] bg-white border border-gray-200 rounded-lg shadow-sm p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Quản Lý Tài Khoản</h1>
        <p className="text-gray-600 mb-8">Chào mừng bạn quay trở lại! Đây là trang thông tin cá nhân của bạn.</p>
        <Link to="/" className="text-[#7f0019] underline font-semibold hover:text-[#5c0013]">
          Quay về Trang chủ
        </Link>
      </div>
    </div>
  );
};