import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import apiClient from '@/services/apiClient';
import { Modal } from '@/components/ui/Modal';

export const VerifyEmailPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [modalConfig, setModalConfig] = useState(() =>
    token
      ? {
          isOpen: true,
          type: 'info' as 'success' | 'error' | 'info',
          title: 'Đang xác thực...',
          message: 'Vui lòng đợi trong giây lát.'
        }
      : {
          isOpen: true,
          type: 'error' as 'success' | 'error' | 'info',
          title: 'Lỗi',
          message: 'Không tìm thấy token xác thực!'
        }
  );

  useEffect(() => {
    if (!token) return;

    // Chống gọi API 2 lần trong React StrictMode
    let isMounted = true;

    apiClient.post(`/auth/verify-email?token=${token}`, undefined, { skipGlobalError: true })
      .then((res) => {
        if (!isMounted) return;
        setModalConfig({
          isOpen: true,
          type: 'success',
          title: 'Xác thực thành công',
          message: res.data.message || 'Tài khoản của bạn đã được kích hoạt.'
        });
      })
      .catch((err) => {
        if (!isMounted) return;
        const status = err.response?.status;
        const errorMsg = err.response?.data?.detail || '';

        // Nếu là lỗi 400 báo "Token không hợp lệ hoặc đã được sử dụng"
        // Thì có thể đây là lần gọi thứ 2 (React Strict Mode) -> Thực chất là đã thành công
        if (status === 400 && errorMsg.includes("đã được sử dụng")) {
           setModalConfig({
            isOpen: true,
            type: 'success',
            title: 'Xác thực thành công',
            message: 'Tài khoản của bạn đã được kích hoạt trước đó.'
          });
        } else {
          setModalConfig({
            isOpen: true,
            type: 'error',
            title: 'Xác thực thất bại',
            message: errorMsg || 'Đường dẫn không hợp lệ hoặc đã hết hạn!'
          });
        }
      });

    // Cleanup function chống gọi 2 lần
    return () => {
      isMounted = false;
    };
  }, [token]);

  const handleCloseModal = () => {
    setModalConfig(prev => ({ ...prev, isOpen: false }));
    if (modalConfig.type === 'success') {
      navigate('/login');
    } else {
      navigate('/'); 
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <Modal
        isOpen={modalConfig.isOpen}
        onClose={handleCloseModal}
        title={modalConfig.title}
        type={modalConfig.type}
        actionText={modalConfig.type === 'success' ? 'Đăng nhập ngay' : 'Đóng'}
      >
        {modalConfig.message}
      </Modal>
    </div>
  );
};