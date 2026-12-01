// src/components/ui/Modal.tsx
import React, { useEffect } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  type?: 'success' | 'error' | 'info' | 'confirm'; // Thêm confirm
  email?: string;
  actionText?: string;
  onConfirm?: () => void; // Thêm onConfirm cho nút Đồng ý
}

export const Modal: React.FC<ModalProps> = ({ 
  isOpen, onClose, title, children, type, email, actionText, onConfirm 
}) => {
  useEffect(() => {
    if (isOpen) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'unset';
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-800 transition-colors">
          <i className="fa-solid fa-xmark text-xl"></i>
        </button>

        {title && <h2 className="text-xl font-bold text-gray-900 mb-4">{title}</h2>}
        {email && <p className="text-sm font-semibold text-gray-800 mb-6">{email}</p>}

        {type && (
          <div className={`mx-auto mb-6 flex items-center justify-center w-16 h-16 rounded-full border-2 
            ${type === 'success' ? 'border-green-500 text-green-500' : 
              type === 'error' ? 'border-red-500 bg-red-50 text-red-500' : 
              type === 'confirm' ? 'border-[#7f0019] bg-red-50 text-[#7f0019]' :
              'border-blue-500 text-blue-500'}`}>
            {type === 'success' && <i className="fa-solid fa-check text-3xl"></i>}
            {type === 'error' && <i className="fa-solid fa-exclamation text-3xl"></i>}
            {type === 'confirm' && <i className="fa-solid fa-triangle-exclamation text-3xl"></i>}
            {type === 'info' && <i className="fa-solid fa-info text-3xl"></i>}
          </div>
        )}

        <div className={type ? "text-center text-sm text-gray-600 leading-relaxed mb-8 whitespace-pre-line" : "text-left"}>
          {children}
        </div>

        {type && (
          type === 'confirm' ? (
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 py-3 rounded font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors duration-200">
                Hủy
              </button>
              <button onClick={onConfirm} className="flex-1 py-3 rounded font-semibold text-white bg-[#7f0019] hover:bg-[#5c0013] transition-colors duration-200">
                {actionText || 'Đồng ý'}
              </button>
            </div>
          ) : (
            <button 
              onClick={onClose}
              className={`w-full py-3 rounded font-semibold text-white transition-colors duration-200 
                ${type === 'success' ? 'bg-[#7f0019] hover:bg-[#5c0013]' : 'bg-gray-800 hover:bg-gray-900'}`}
            >
              {type === 'success' ? 'Đóng' : (actionText || 'Thử lại')}
            </button>
          )
        )}
      </div>
    </div>
  );
};