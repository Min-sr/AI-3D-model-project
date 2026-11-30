// src/features/users/pages/ProfilePage.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { userApi } from '../services/userApi';

// Hàm phụ trợ: Dịch lỗi từ Backend sang Tiếng Việt dễ hiểu (Chống sập trang)
const parseApiError = (error: any): string => {
  const detail = error.response?.data?.detail;
  if (!detail) return error.message || 'Đã có lỗi xảy ra, vui lòng thử lại!';
  
  // Nếu là mảng (Lỗi Validation 422 của FastAPI)
  if (Array.isArray(detail)) {
    return detail.map((err: any) => {
      const field = err.loc[err.loc.length - 1];
      const fieldName: Record<string, string> = {
        new_password: 'Mật khẩu mới',
        current_password: 'Mật khẩu hiện tại',
        fullname: 'Họ và tên',
        phone: 'Số điện thoại',
        dob: 'Ngày sinh'
      };
      const label = fieldName[field] || field;
      
      if (field === 'new_password' && err.type === 'string_too_short') {
         return `- ${label}: Vui lòng nhập tối thiểu 6 ký tự.`;
      }
      return `- ${label}: ${err.msg}`;
    }).join('\n');
  }
  
  return detail;
};

export const ProfilePage: React.FC = () => {
  const { user, fetchCurrentUser, logout } = useAuthStore();
  const navigate = useNavigate();
  
  // Trạng thái hiển thị form
  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  // State Form Thông tin
  const [formData, setFormData] = useState({
    fullname: '',
    phone: '',
    dob: '',
    gender: '',
  });

  // State Form Mật khẩu
  const [pwdData, setPwdData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  const [showPwd, setShowPwd] = useState({ current: false, new: false, confirm: false });

  // State trạng thái (Loading)
  const [loading, setLoading] = useState(false);
  
  // STATE QUẢN LÝ MODAL THÔNG BÁO LỖI / THÀNH CÔNG
  const [modal, setModal] = useState<{ isOpen: boolean; type: 'error' | 'success'; message: string }>({
    isOpen: false,
    type: 'error',
    message: '',
  });

  // Đồng bộ data từ store vào form khi mở form
  useEffect(() => {
    if (user && isEditing) {
      setFormData({
        fullname: user.fullname || '',
        phone: user.phone || '',
        dob: (user as any).dob ? (user as any).dob.split('T')[0] : '', // Format YYYY-MM-DD
        gender: (user as any).gender || '',
      });
    }
  }, [user, isEditing]);

  // Xử lý lưu thông tin
  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await userApi.updateProfile({
        fullname: formData.fullname,
        phone: formData.phone,
        dob: formData.dob || null,
        gender: formData.gender,
      });
      
      await fetchCurrentUser(); // Load lại thông tin mới vào Store
      setModal({ isOpen: true, type: 'success', message: 'Cập nhật thông tin thành công!' });
      setIsEditing(false);
    } catch (err: any) {
      setModal({ isOpen: true, type: 'error', message: parseApiError(err) });
    } finally {
      setLoading(false);
    }
  };

  // Xử lý đổi mật khẩu
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Kiểm tra xác nhận mật khẩu ở Client
    if (pwdData.new_password !== pwdData.confirm_password) {
      setModal({ isOpen: true, type: 'error', message: 'Mật khẩu xác nhận không khớp!' });
      return;
    }
    
    setLoading(true);

    try {
      const res = await userApi.changePassword({
        current_password: pwdData.current_password,
        new_password: pwdData.new_password,
      });
      
      setModal({ isOpen: true, type: 'success', message: res.message });
      setPwdData({ current_password: '', new_password: '', confirm_password: '' });
      setShowPasswordForm(false);
    } catch (err: any) {
      setModal({ isOpen: true, type: 'error', message: parseApiError(err) });
    } finally {
      setLoading(false);
    }
  };

  // Xử lý đăng xuất
  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  // GIAO DIỆN
  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-200">
        Thông Tin Tài Khoản
      </h2>

      {/* ==========================================
          TRẠNG THÁI 1: CHỈ XEM
          ========================================== */}
      {!isEditing && !showPasswordForm && (
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12 mb-8">
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Họ và Tên</span>
              <span className="text-gray-700 font-medium text-sm">{user.fullname || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Email</span>
              <span className="text-gray-700 text-sm">{user.email}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Ngày sinh</span>
              <span className="text-gray-400 text-sm">{(user as any).dob ? (user as any).dob.split('T')[0] : 'Chưa cập nhật'}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Số Điện Thoại</span>
              <span className="text-gray-400 text-sm">{user.phone || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Giới Tính</span>
              <span className="text-gray-400 text-sm">{(user as any).gender || 'Chưa cập nhật'}</span>
            </div>
          </div>

          {/* KHU VỰC 2 NÚT: CHỈNH SỬA & ĐĂNG XUẤT (Đã giữ đúng màu bạn muốn) */}
          <div className="flex flex-col sm:flex-row gap-4 w-full md:w-auto">
            <button
              onClick={() => { setIsEditing(true); setShowPasswordForm(false); }}
              className="w-full sm:w-64 bg-[#7f0019] text-white font-semibold py-3 rounded-sm hover:bg-[#5c0013] transition-colors"
            >
              Chỉnh Sửa Thông Tin
            </button>
            <button
              onClick={handleLogout}
              className="w-full sm:w-64 bg-gray-100 text-gray-800 font-semibold py-3 rounded-sm hover:bg-gray-200 transition-colors"
            >
              Đăng Xuất
            </button>
          </div>
        </div>
      )}

      {/* ==========================================
          TRẠNG THÁI 2: FORM CHỈNH SỬA
          ========================================== */}
      {(isEditing || showPasswordForm) && (
        <form onSubmit={isEditing && !showPasswordForm ? handleUpdateInfo : handleChangePassword}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* CỘT TRÁI: THÔNG TIN CÁ NHÂN */}
            {isEditing && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-gray-900 mb-2">Thông Tin Tài Khoản</h3>
                
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Email <span className="text-red-500">*</span></label>
                  <input type="email" value={user.email} disabled className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded text-sm text-gray-500 cursor-not-allowed" />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Họ và Tên <span className="text-red-500">*</span></label>
                  <input 
                    type="text" 
                    value={formData.fullname} 
                    onChange={(e) => setFormData({...formData, fullname: e.target.value})}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none" 
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Ngày sinh <span className="text-red-500">*</span></label>
                  <input 
                    type="date" 
                    value={formData.dob} 
                    onChange={(e) => setFormData({...formData, dob: e.target.value})}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none text-gray-700" 
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Số điện thoại <span className="text-red-500">*</span></label>
                  <input 
                    type="tel" 
                    value={formData.phone} 
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none" 
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Giới Tính</label>
                  <select 
                    value={formData.gender} 
                    onChange={(e) => setFormData({...formData, gender: e.target.value})}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none"
                  >
                    <option value="">Chọn giới tính</option>
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                    <option value="Khác">Khác</option>
                  </select>
                </div>
              </div>
            )}

            {/* CỘT PHẢI: ĐỔI MẬT KHẨU */}
            {showPasswordForm && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-gray-900 mb-2">Thông Tin Mật Khẩu</h3>
                
                <div>
                  <label className="block text-sm text-gray-700 mb-1">Mật Khẩu Hiện Tại <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input 
                      type={showPwd.current ? "text" : "password"} 
                      value={pwdData.current_password}
                      onChange={(e) => setPwdData({...pwdData, current_password: e.target.value})}
                      required
                      placeholder="Nhập mật khẩu hiện tại"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10" 
                    />
                    <button type="button" onClick={() => setShowPwd({...showPwd, current: !showPwd.current})} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
                      <i className={`fa-solid ${showPwd.current ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Mật Khẩu Mới <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input 
                      type={showPwd.new ? "text" : "password"} 
                      value={pwdData.new_password}
                      onChange={(e) => setPwdData({...pwdData, new_password: e.target.value})}
                      required
                      placeholder="Nhập mật khẩu mới"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10" 
                    />
                    <button type="button" onClick={() => setShowPwd({...showPwd, new: !showPwd.new})} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
                      <i className={`fa-solid ${showPwd.new ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Xác Nhận Mật Khẩu Mới <span className="text-red-500">*</span></label>
                  <div className="relative">
                    <input 
                      type={showPwd.confirm ? "text" : "password"} 
                      value={pwdData.confirm_password}
                      onChange={(e) => setPwdData({...pwdData, confirm_password: e.target.value})}
                      required
                      placeholder="Xác nhận mật khẩu mới"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10" 
                    />
                    <button type="button" onClick={() => setShowPwd({...showPwd, confirm: !showPwd.confirm})} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">
                      <i className={`fa-solid ${showPwd.confirm ? 'fa-eye' : 'fa-eye-slash'}`}></i>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* CHECKBOX KHU VỰC */}
          <div className="mt-8 space-y-2">
            {isEditing && (
              <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                <input 
                  type="checkbox" 
                  checked={showPasswordForm} 
                  onChange={(e) => setShowPasswordForm(e.target.checked)}
                  className="w-4 h-4 accent-[#7f0019]" 
                />
                Thay Đổi Mật Khẩu
              </label>
            )}
          </div>

          {/* NÚT LƯU / HỦY */}
          <div className="mt-8 flex flex-col gap-3 max-w-md">
            <button 
              type="submit" 
              disabled={loading}
              className="w-full bg-[#7f0019] text-white font-semibold py-3 rounded-sm hover:bg-[#5c0013] transition-colors disabled:opacity-70"
            >
              {loading ? 'Đang Lưu...' : 'Lưu'}
            </button>
            <button 
              type="button" 
              onClick={() => { setIsEditing(false); setShowPasswordForm(false); }}
              className="w-full bg-gray-100 text-gray-800 font-semibold py-3 rounded-sm hover:bg-gray-200 transition-colors"
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {/* ==========================================
          MODAL THÔNG BÁO (LỖI / THÀNH CÔNG)
          ========================================== */}
      {modal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-sm p-6 text-center animate-in fade-in zoom-in duration-200">
            {modal.type === 'error' ? (
              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-4">
                <i className="fa-solid fa-xmark text-xl"></i>
              </div>
            ) : (
              <div className="w-12 h-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center mx-auto mb-4">
                <i className="fa-solid fa-check text-xl"></i>
              </div>
            )}
            
            <h3 className={`text-lg font-bold mb-2 ${modal.type === 'error' ? 'text-red-700' : 'text-green-700'}`}>
              {modal.type === 'error' ? 'Thông báo lỗi' : 'Thành công'}
            </h3>
            
            <p className="text-sm text-gray-600 mb-6 whitespace-pre-line text-left">
              {modal.message}
            </p>
            
            <button
              onClick={() => setModal({ ...modal, isOpen: false })}
              className="w-full bg-[#7f0019] text-white font-semibold py-2.5 rounded hover:bg-[#5c0013] transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
};