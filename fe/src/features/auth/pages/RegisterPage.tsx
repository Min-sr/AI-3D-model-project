// src/features/auth/pages/RegisterPage.tsx
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import { adminApi } from '@/features/admin/services/adminApi';
import { CustomSelect } from '@/components/ui/CustomSelect';

export const RegisterPage: React.FC = () => {
  const [showPassword, setShowPassword] = useState(false);
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);
  const navigate = useNavigate();
  const register = useAuthStore((state) => state.register);
  const showError = useUIStore((state) => state.showError);
  const showSuccess = useUIStore((state) => state.showSuccess);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Lấy dữ liệu an toàn nhất từ Form
    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const phone = formData.get('phone') as string;
    const fullname = formData.get('fullname') as string;
    const dob = formData.get('dob') as string;
    const gender = formData.get('gender') as string;

    // Kiểm tra xem có ô nào bị bỏ trống không (để tránh lỗi null)
    if (!email) {
      showError('Vui lòng điền email!');
      return;
    }
    if (!password) {
      showError('Vui lòng điền mật khẩu!');
      return;
    }
    if (!phone) {
      showError('Vui lòng điền số điện thoại!');
      return;
    }
    if (!fullname) {
      showError('Vui lòng điền họ và tên!');
      return;
    }
    if (!dob) {
      showError('Vui lòng chọn ngày sinh!');
      return;
    }

    try {
      // Truyền đủ 6 trường lên Backend
      await register({ email, password, phone, fullname, dob, gender });

      if (newsletterOptIn) {
        await adminApi.subscribeNewsletter(email.trim()).catch(() => {});
      }

      // Nếu thành công (vì backend trả về is_active = false, nên không chuyển hướng ngay)
      showSuccess('Đăng ký thành công! Vui lòng kiểm tra email để xác thực tài khoản.');
      navigate('/login');
    } catch (error: any) {
      const errorMsg = error.response?.data?.detail || error.message || 'Có lỗi xảy ra';
      showError(typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg), 'Đăng ký thất bại');
    }
  };



  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 py-12">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-lg shadow-sm p-8 sm:p-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-8">Đăng Ký Tài Khoản</h1>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email Input */}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-900 mb-2">
              Địa Chỉ Email <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="email" 
              id="email" 
              name="email" 
              placeholder="Nhập email" 
              required
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>

          {/* Password Input */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-900 mb-2">
              Mật Khẩu <span className="text-[#7f0019]">*</span>
            </label>
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                id="password" 
                name="password" 
                placeholder="Nhập mật khẩu" 
                required
                className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400 pr-12"
              />
              <button 
                type="button" 
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 hover:text-gray-900 focus:outline-none"
              >
                <i className={`fa-solid ${showPassword ? 'fa-eye' : 'fa-eye-slash'} text-lg`}></i>
              </button>
            </div>
          </div>

          {/* Phone Input */}
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-gray-900 mb-2">
              Số điện thoại <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="tel" 
              id="phone" 
              name="phone" 
              placeholder="Nhập số điện thoại" 
              required
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>

          {/* Full Name Input */}
          <div>
            <label htmlFor="fullname" className="block text-sm font-medium text-gray-900 mb-2">
              Họ và tên <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="text" 
              id="fullname" 
              name="fullname" 
              placeholder="Nhập đầy đủ họ và tên" 
              required
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>

          {/* Date of Birth */}
          <div>
            <label htmlFor="dob" className="block text-sm font-medium text-gray-900 mb-2">
              Ngày sinh <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="date" 
              id="dob" 
              name="dob" 
              required
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 text-gray-500"
            />
          </div>

          {/* Gender Select */}
          <div>
            <label htmlFor="gender" className="block text-sm font-medium text-gray-900 mb-2">
              Giới tính
            </label>
            <CustomSelect 
              id="gender" 
              name="gender"
              defaultValue="other"
              aria-label="Giới tính"
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 text-gray-700 bg-white"
            >
              <option value="other">Khác</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
            </CustomSelect>
          </div>

          {/* Checkboxes */}
          <div className="space-y-3 pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                name="newsletterOptIn"
                checked={newsletterOptIn}
                onChange={(e) => setNewsletterOptIn(e.target.checked)}
                className="mt-1 w-4 h-4 accent-gray-700 rounded border-gray-300"
              />
              <span className="text-sm text-gray-600">Đăng ký nhận thông tin (Tùy chọn)</span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input 
                type="checkbox" 
                required
                className="mt-1 w-4 h-4 accent-gray-700 rounded border-gray-300"
              />
              <span className="text-sm text-gray-600 leading-relaxed">
                Tôi trên 16 tuổi và đồng ý với{' '}
                <Link to="/terms" className="text-blue-600 hover:underline">
                  Điều khoản
                </Link>{' '}
                và{' '}
                <Link to="/privacy" className="text-blue-600 hover:underline">
                  Chính sách bảo mật
                </Link>
              </span>
            </label>
          </div>

          {/* Disclaimer Text */}
          <p className="text-[11px] text-gray-500 leading-relaxed pt-1">
            Bằng việc tiếp tục đăng ký, tôi xác nhận rằng tôi đã đọc và đồng ý với Điều khoản sử dụng và Chính sách bảo mật của MUJI, trong đó quy định cách MUJI thu thập, sử dụng và tiết lộ dữ liệu cá nhân của tôi cũng như các quyền mà tôi có theo luật hiện hành.
          </p>

          {/* Nút Đăng Ký */}
          <button 
            type="submit" 
            className="w-full bg-[#7f0019] text-white text-base font-semibold py-3.5 rounded hover:bg-[#5c0013] transition-colors duration-200 mt-2"
          >
            Tạo Tài Khoản Mới
          </button>

          {/* Đường kẻ ngang */}
          <hr className="border-gray-200 my-8" />

          {/* Phần Đã có tài khoản */}
          <div>
            <h3 className="text-base font-bold text-gray-900 mb-4">Đã có tài khoản</h3>
            <Link 
              to="/login" 
              className="block w-full text-center bg-transparent text-[#7f0019] border border-[#7f0019] text-base font-semibold py-3.5 rounded hover:bg-[#7f0019]/5 transition-colors duration-200"
            >
              Đăng Nhập Ngay
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};