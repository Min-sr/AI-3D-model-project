import React, { useEffect } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  type?: 'success' | 'error' | 'info'; // Nếu có type này -> Hiện Icon và nút bấm mặc định
  email?: string;
  actionText?: string;
}

export const Modal: React.FC<ModalProps> = ({ 
  isOpen, onClose, title, children, type, email, actionText 
}) => {
  // 1. Khóa cuộn trang khi mở Modal (Tránh bị lăn chuột làm trôi trang phía sau)
  useEffect(() => {
    if (isOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  // 2. Nếu không mở thì không render gì cả
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      {/* Ngăn sự kiện click bên trong khung trắng bị lan ra ngoài (gây đóng modal) */}
      <div 
        className="modal-content" 
        onClick={(e) => e.stopPropagation()} 
      >
        {/* Nút X đóng Modal */}
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 transition-colors">
          <i className="fa-solid fa-xmark text-xl"></i>
        </button>

        {title && <h2 className="text-xl font-bold text-gray-900 mb-4">{title}</h2>}
        
        {/* Hiển thị email (thường dùng cho thông báo Đăng ký) */}
        {email && <p className="text-sm font-semibold text-gray-800 mb-6">{email}</p>}

        {/* Nếu truyền prop 'type' thì sẽ hiện Icon tương ứng */}
        {type && (
          <div className={`mx-auto mb-6 flex items-center justify-center w-16 h-16 rounded-full border-2 
            ${type === 'success' ? 'border-green-500 text-green-500' : 
              type === 'error' ? 'border-red-500 bg-red-50 text-red-500' : 
              'border-blue-500 text-blue-500'}`}>
            {type === 'success' && <i className="fa-solid fa-check text-3xl"></i>}
            {type === 'error' && <i className="fa-solid fa-exclamation text-3xl"></i>}
            {type === 'info' && <i className="fa-solid fa-info text-3xl"></i>}
          </div>
        )}

        {/* Nội dung chính (Text thông báo hoặc Form nhập liệu) */}
        <div className={type ? "text-center text-sm text-gray-600 leading-relaxed mb-8 whitespace-pre-line" : "text-left"}>
          {children}
        </div>

        {/* Nếu có 'type', tự động hiển thị nút Đóng/Thử lại ở dưới cùng */}
        {type && (
          <button 
            onClick={onClose}
            className={`w-full py-3 rounded font-semibold text-white transition-colors duration-200 
              ${type === 'success' ? 'bg-[#7f0019] hover:bg-[#5c0013]' : 'bg-gray-800 hover:bg-gray-900'}`}
          >
            {actionText || (type === 'success' ? 'Đóng' : 'Thử lại')}
          </button>
        )}
      </div>
    </div>
  );
};