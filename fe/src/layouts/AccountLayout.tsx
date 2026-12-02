// src/layouts/AccountLayout.tsx
import React from 'react';
import { NavLink, Outlet } from 'react-router-dom';

export const AccountLayout: React.FC = () => {
  const menuItems = [
    { path: '/account', label: 'Thông tin tài khoản', icon: 'fa-regular fa-user' },
    { path: '/account/orders', label: 'Đơn hàng', icon: 'fa-solid fa-box-open' },
    { path: '/account/addresses', label: 'Danh sách địa chỉ', icon: 'fa-regular fa-address-book' },
    { path: '/account/wishlist', label: 'Danh sách yêu thích', icon: 'fa-regular fa-heart' },
    { path: '/account/reviews', label: 'Đánh giá', icon: 'fa-regular fa-star' },
  ];

  return (
    <div className="bg-white min-h-screen py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row gap-8">
          
          {/* Sidebar */}
          <aside className="w-full md:w-64 shrink-0 md:sticky md:top-20 md:self-start">
            <div className="border border-gray-200 rounded-sm overflow-hidden">
              {menuItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/account'} // Chỉ active chính xác đường dẫn
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 text-sm transition-colors border-l-2 ${
                      isActive
                        ? 'border-[#7f0019] text-[#7f0019] font-medium bg-gray-50'
                        : 'border-transparent text-gray-700 hover:bg-gray-50 hover:text-[#7f0019]'
                    }`
                  }
                >
                  <i className={`${item.icon} w-5 text-center`}></i>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </aside>

          {/* Nội dung thay đổi theo Route */}
          <main className="flex-1 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
};