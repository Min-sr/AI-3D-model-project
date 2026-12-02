// src/features/auth/pages/LoginPage.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';

export const LoginPage: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  
  // Lấy hàm login từ Zustand
  const login = useAuthStore((state) => state.login);
  const showError = useUIStore((state) => state.showError);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    const form = e.currentTarget;
    const email = (form.elements.namedItem('email') as HTMLInputElement).value;
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;

    try {
      await login(email, password);
      
      // Lấy thông tin user mới nhất từ Zustand
      const currentUser = useAuthStore.getState().user;

      // Phân luồng chuyển hướng
      if (currentUser?.role?.toLowerCase() === 'admin') {
        navigate('/admin'); // Admin -> Vào Dashboard
      } else {
        navigate('/');      // Khách hàng -> Về Trang chủ
      }
      
    } catch (error: any) {
      showError(error?.message || 'Đăng nhập thất bại!', 'Đăng nhập thất bại');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-lg shadow-sm p-8 sm:p-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-8">Thành Viên Đăng Nhập</h1>
        
        <form onSubmit={handleSubmit}>
          {/* Email Input */}
          <div className="mb-5">
            <label htmlFor="email" className="block text-sm font-medium text-gray-900 mb-2">
              Địa chỉ Email <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="email" 
              id="email" 
              name="email" 
              placeholder="Nhập địa chỉ email..." 
              required
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>

          {/* Password Input */}
          <div className="mb-6">
            <label htmlFor="password" className="block text-sm font-medium text-gray-900 mb-2">
              Mật khẩu <span className="text-[#7f0019]">*</span>
            </label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                id="password" 
                name="password" 
                placeholder="Nhập mật khẩu..." 
                required
                className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400 pr-12"
              />
              
              {/* Nút ẩn/hiện mật khẩu */}
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-900 focus:outline-none"
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye' : 'fa-eye-slash'} text-lg`}></i>
              </button>
            </div>
          </div>

          {/* Nút Login */}
          <button 
            type="submit" 
            className="w-full bg-[#7f0019] text-white text-base font-semibold py-3.5 rounded hover:bg-[#5c0013] transition-colors duration-200 mb-6"
          >
            Đăng Nhập
          </button>

          {/* Link Quên mật khẩu */}
          <div className="text-center mb-8">
            <Link to="/forgot-password" className="text-sm font-semibold text-gray-900 underline underline-offset-2 hover:text-[#7f0019] transition-colors">
              Quên mật khẩu?
            </Link>
          </div>

          {/* Đường kẻ ngang */}
          <hr className="border-gray-200 mb-8" />

          {/* Phần Đăng ký mới */}
          <div>
            <h3 className="text-base font-bold text-gray-900 mb-2">Thành viên mới tại MUJI?</h3>
            <p className="text-sm text-gray-600 leading-relaxed mb-5">
              Hãy tham gia cùng chúng tôi để nhận được thông báo về ưu đãi mới và mã giảm giá hấp dẫn.
            </p>
            
            {/* Nút Register */}
            <Link 
              to="/register" 
              className="block w-full text-center bg-transparent text-[#7f0019] border border-[#7f0019] text-base font-semibold py-3.5 rounded hover:bg-[#7f0019]/5 transition-colors duration-200"
            >
              Đăng ký thành viên mới
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};