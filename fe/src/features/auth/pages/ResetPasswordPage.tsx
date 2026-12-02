import React, { useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import apiClient from '@/services/apiClient';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [modalConfig, setModalConfig] = useState({ 
    isOpen: false, 
    type: 'success' as 'success' | 'error', 
    title: '', 
    message: '' 
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setModalConfig({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Mật khẩu xác nhận không khớp!' });
      return;
    }

    const token = searchParams.get('token');
    if (!token) {
       setModalConfig({ isOpen: true, type: 'error', title: 'Lỗi', message: 'Không tìm thấy token trên đường dẫn!' });
       return;
    }

    try {
      const res = await apiClient.post('/auth/reset-password', { token, new_password: password }, { skipGlobalError: true });
      setModalConfig({ 
        isOpen: true, 
        type: 'success', 
        title: 'Thành công', 
        message: res.data.message 
      });
    } catch (error: any) {
      setModalConfig({ 
        isOpen: true, 
        type: 'error', 
        title: 'Thất bại', 
        message: error.response?.data?.detail || 'Có lỗi xảy ra' 
      });
    }
  };

  const handleCloseModal = () => {
    setModalConfig(p => ({...p, isOpen: false}));
    // Nếu thành công thì tự động chuyển về trang đăng nhập
    if (modalConfig.type === 'success') navigate('/login');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 py-12">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-lg shadow-sm p-8 sm:p-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Tạo Mật Khẩu Mới</h1>
        <p className="text-sm text-gray-600 mb-8 leading-relaxed">
          Vui lòng nhập mật khẩu mới cho tài khoản của bạn.
        </p>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-5">
            <label htmlFor="password" className="block text-sm font-medium text-gray-900 mb-2">
              Mật khẩu mới <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="password" 
              id="password" 
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)..." 
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>

          <div className="mb-8">
            <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-900 mb-2">
              Xác nhận mật khẩu <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="password" 
              id="confirmPassword" 
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới..." 
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>
          
          <Button type="submit" variant="primary" fullWidth>
            Đổi Mật Khẩu
          </Button>
        </form>
      </div>

      <Modal 
        isOpen={modalConfig.isOpen} 
        onClose={handleCloseModal} 
        title={modalConfig.title} 
        type={modalConfig.type}
      >
        {modalConfig.message}
      </Modal>
    </div>
  );
};