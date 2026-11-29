import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '@/services/apiClient';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [modalConfig, setModalConfig] = useState({ 
    isOpen: false, 
    type: 'success' as 'success' | 'error', 
    title: '', 
    message: '' 
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiClient.post('/auth/forgot-password', { email });
      setModalConfig({ 
        isOpen: true, 
        type: 'success', 
        title: 'Đã gửi email', 
        message: res.data.message 
      });
    } catch (error: any) {
      setModalConfig({ 
        isOpen: true, 
        type: 'error', 
        title: 'Lỗi', 
        message: error.response?.data?.detail || 'Có lỗi xảy ra' 
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 py-12">
      <div className="w-full max-w-[420px] bg-white border border-gray-200 rounded-lg shadow-sm p-8 sm:p-10">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Quên Mật Khẩu</h1>
        <p className="text-sm text-gray-600 mb-8 leading-relaxed">
          Nhập email đăng ký của bạn, chúng tôi sẽ gửi một liên kết để bạn tạo lại mật khẩu.
        </p>
        
        <form onSubmit={handleSubmit}>
          <div className="mb-6">
            <label htmlFor="email" className="block text-sm font-medium text-gray-900 mb-2">
              Địa chỉ Email <span className="text-[#7f0019]">*</span>
            </label>
            <input 
              type="email" 
              id="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Nhập địa chỉ email..." 
              className="w-full px-4 py-3 text-sm border border-gray-300 rounded outline-none transition-colors focus:border-gray-900 placeholder:text-gray-400"
            />
          </div>
          
          <Button type="submit" variant="primary" fullWidth >
            Đặt lại mật khẩu
          </Button>
          
          <div className="mt-4">
            <Button 
              to="/login" 
              variant="outline" 
              fullWidth
            >
              Quay lại đăng nhập
            </Button>
          </div>
        </form>
      </div>

      {/* Gọi Modal hiển thị thông báo */}
      <Modal 
        isOpen={modalConfig.isOpen} 
        onClose={() => setModalConfig(p => ({...p, isOpen: false}))} 
        title={modalConfig.title} 
        type={modalConfig.type}
      >
        {modalConfig.message}
      </Modal>
    </div>
  );
};