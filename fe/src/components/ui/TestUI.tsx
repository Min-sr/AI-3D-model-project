import React from 'react';
import { Button } from '@/components/ui/Button';

export const TestUI: React.FC = () => {
  return (
    <div className="p-10 space-y-10 bg-gray-50 min-h-screen">
      <h1 className="text-2xl font-bold mb-6">Bãi Test Giao Diện Nút Bấm</h1>

      <div className="bg-white p-6 rounded shadow-sm">
        <h2 className="font-semibold mb-4 text-gray-700">1. Nút To (Dành cho Đăng nhập/Đăng ký)</h2>
        <div className="flex gap-4">
          <Button variant="primary" size="lg">Đăng Nhập</Button>
          <Button variant="outline" size="lg">Đăng ký thành viên</Button>
        </div>
      </div>

      <div className="bg-white p-6 rounded shadow-sm">
        <h2 className="font-semibold mb-4 text-gray-700">2. Nút Nhỏ (Dành cho trang Admin)</h2>
        <div className="flex gap-4 items-center">
          {/* Nút Thêm (Đỏ đặc) */}
          <Button variant="primary" size="sm">
            <i className="fa-solid fa-plus"></i> Thêm mới
          </Button>
          
          {/* Nút Sửa (Viền đỏ) */}
          <Button variant="outline" size="sm">
            <i className="fa-solid fa-pen"></i> Sửa
          </Button>
          
          {/* Nút Xóa (Xám) */}
          <Button variant="secondary" size="sm">
            <i className="fa-solid fa-trash"></i> Xóa
          </Button>
        </div>
      </div>

      <div className="bg-white p-6 rounded shadow-sm">
        <h2 className="font-semibold mb-4 text-gray-700">3. Trạng thái Loading (Đang tải)</h2>
        <div className="flex gap-4">
          <Button variant="primary" isLoading>Đang lưu...</Button>
          <Button variant="outline" isLoading>Sửa</Button>
        </div>
      </div>
    </div>
  );
};