import React, { type ButtonHTMLAttributes } from 'react';
import { Link } from 'react-router-dom';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  // Chỉ giữ lại các biến thể phù hợp với tone đỏ-trắng của em
  variant?: 'primary' | 'outline' | 'secondary';
  size?: 'sm' | 'md' | 'lg';
  to?: string; 
  fullWidth?: boolean; 
  isLoading?: boolean; 
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  to,
  fullWidth = false,
  isLoading = false,
  className = '', 
  disabled,
  ...props 
}) => {
  // 1. Style cơ bản
  const baseClass = `inline-flex items-center justify-center gap-2 font-semibold rounded transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${fullWidth ? 'w-full' : ''}`;
  
  // 2. Style theo Kích thước
  const sizeClass = {
    sm: 'px-4 py-2 text-sm',       // Nhỏ (Cho Admin: Sửa, Xóa)
    md: 'px-5 py-2.5 text-base',   // Vừa
    lg: 'px-6 py-3.5 text-base'    // To (Cho Login/Register)
  }[size];

  // 3. Style theo Màu sắc (Theo đúng yêu cầu của em)
  const variantClass = {
    // Đỏ đặc: Thêm mới, Lưu, Đăng nhập
    primary: 'bg-[#7f0019] text-white hover:bg-[#5c0013]', 
    
    // Viền đỏ: Sửa, Đăng ký mới
    outline: 'border border-[#7f0019] text-[#7f0019] bg-transparent hover:bg-[#7f0019]/5',
    
    // Xám: Xóa, Hủy
    secondary: 'bg-gray-500 text-white hover:bg-gray-600',
  }[variant];

  const finalClass = `${baseClass} ${sizeClass} ${variantClass} ${className}`;

  const content = (
    <>
      {isLoading && <i className="fa-solid fa-spinner fa-spin"></i>}
      {children}
    </>
  );

  if (to) {
    return <Link to={to} className={finalClass}>{content}</Link>;
  }

  return (
    <button className={finalClass} disabled={disabled || isLoading} {...props}>
      {content}
    </button>
  );
};