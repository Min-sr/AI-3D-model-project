// src/features/users/pages/AddressPage.tsx
import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, MapPin } from 'lucide-react';
import { useUIStore } from '@/stores/uiStore';
import { addressApi, type AddressData } from '../services/addressApi';

export const AddressPage: React.FC = () => {
  const showError = useUIStore((s) => s.showError);
  const showSuccess = useUIStore((s) => s.showSuccess);
  const showConfirm = useUIStore((s) => s.showConfirm);

  const [addresses, setAddresses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [currentId, setCurrentId] = useState<number | null>(null);

  const [formData, setFormData] = useState<AddressData>({
    receiver_name: '',
    phone: '',
    province: '',
    district: '',
    ward: '',
    detail_address: '',
    is_default: false,
  });

  const fetchAddresses = async () => {
    try {
      setLoading(true);
      const data = await addressApi.getAll();
      setAddresses(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false
    addressApi
      .getAll()
      .then((data) => {
        if (!cancelled) setAddresses(data)
      })
      .catch((err) => {
        console.error(err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, []);

  const handleOpenAdd = () => {
    setFormData({ receiver_name: '', phone: '', province: '', district: '', ward: '', detail_address: '', is_default: false });
    setCurrentId(null);
    setIsEditing(true);
  };

  const handleOpenEdit = (address: any) => {
    setFormData({
      receiver_name: address.receiver_name,
      phone: address.phone,
      province: address.province,
      district: address.district,
      ward: address.ward,
      detail_address: address.detail_address,
      is_default: address.is_default,
    });
    setCurrentId(address.id);
    setIsEditing(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (currentId) {
        await addressApi.update(currentId, formData);
      } else {
        await addressApi.create(formData);
      }
      await fetchAddresses();
      setIsEditing(false);
      showSuccess(currentId ? 'Đã cập nhật địa chỉ!' : 'Đã thêm địa chỉ mới!');
    } catch (err: any) {
      showError(err?.response?.data?.detail || 'Có lỗi xảy ra, vui lòng kiểm tra lại thông tin.');
    }
  };

  const handleDelete = (id: number) => {
    showConfirm({
      title: 'Xác nhận xóa địa chỉ',
      message: 'Bạn có chắc chắn muốn xóa địa chỉ này?',
      actionText: 'Xóa địa chỉ',
      onConfirm: async () => {
        try {
          await addressApi.delete(id);
          await fetchAddresses();
          showSuccess('Đã xóa địa chỉ thành công!');
        } catch (err) {
          console.error(err);
        }
      },
    });
  };

  if (loading) return <div className="text-center py-10">Đang tải...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6 pb-4 border-b border-gray-200">
        <h2 className="text-2xl font-bold text-gray-900">Danh Sách Địa Chỉ</h2>
        {!isEditing && (
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-2 bg-[#7f0019] text-white px-4 py-2 rounded text-sm font-semibold hover:bg-[#5c0013] transition-colors"
          >
            <Plus size={16} /> Thêm địa chỉ mới
          </button>
        )}
      </div>

      {/* FORM THÊM / SỬA ĐỊA CHỈ */}
      {isEditing && (
        <div className="mb-8 bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-bold text-lg text-gray-900 mb-4">{currentId ? 'Cập Nhật Địa Chỉ' : 'Thêm Địa Chỉ Mới'}</h3>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-700 mb-1">Họ tên người nhận <span className="text-red-500">*</span></label>
              <input type="text" required value={formData.receiver_name} onChange={e => setFormData({...formData, receiver_name: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Số điện thoại <span className="text-red-500">*</span></label>
              <input type="tel" required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Tỉnh / Thành phố <span className="text-red-500">*</span></label>
              <input type="text" required value={formData.province} onChange={e => setFormData({...formData, province: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Quận / Huyện <span className="text-red-500">*</span></label>
              <input type="text" required value={formData.district} onChange={e => setFormData({...formData, district: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Phường / Xã <span className="text-red-500">*</span></label>
              <input type="text" required value={formData.ward} onChange={e => setFormData({...formData, ward: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            <div>
              <label className="block text-sm text-gray-700 mb-1">Địa chỉ chi tiết (Số nhà, đường) <span className="text-red-500">*</span></label>
              <input type="text" required value={formData.detail_address} onChange={e => setFormData({...formData, detail_address: e.target.value})} className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900" />
            </div>
            
            <div className="md:col-span-2 mt-2">
              <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                <input type="checkbox" checked={formData.is_default} onChange={e => setFormData({...formData, is_default: e.target.checked})} className="w-4 h-4 accent-[#7f0019]" />
                Đặt làm địa chỉ mặc định
              </label>
            </div>

            <div className="md:col-span-2 flex gap-3 mt-4">
              <button type="submit" className="bg-[#7f0019] text-white px-6 py-2 rounded text-sm font-semibold hover:bg-[#5c0013] transition-colors">Lưu Địa Chỉ</button>
              <button type="button" onClick={() => setIsEditing(false)} className="bg-gray-100 text-gray-700 px-6 py-2 rounded text-sm font-semibold hover:bg-gray-200 transition-colors">Hủy</button>
            </div>
          </form>
        </div>
      )}

      {/* DANH SÁCH ĐỊA CHỈ / THÔNG BÁO TRỐNG */}
      {!isEditing && addresses.length === 0 && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded flex items-center gap-3 text-sm">
          <MapPin size={20} className="shrink-0 text-red-500" />
          Bạn chưa có địa chỉ giao hàng nào. Vui lòng thêm địa chỉ mới.
        </div>
      )}

      {!isEditing && addresses.length > 0 && (
        <div className="grid grid-cols-1 gap-4">
          {addresses.map(addr => (
            <div key={addr.id} className={`border rounded-lg p-5 relative ${addr.is_default ? 'border-[#7f0019] bg-red-50/20' : 'border-gray-200'}`}>
              {addr.is_default && (
                <span className="absolute top-4 right-4 bg-[#7f0019] text-white text-[10px] font-bold px-2 py-0.5 rounded uppercase">Mặc định</span>
              )}
              
              <div className="mb-2">
                <span className="font-bold text-gray-900 mr-3">{addr.receiver_name}</span>
                <span className="text-gray-500 text-sm">{addr.phone}</span>
              </div>
              <p className="text-sm text-gray-700 mb-4">
                {addr.detail_address}, {addr.ward}, {addr.district}, {addr.province}
              </p>
              
              <div className="flex gap-4 text-sm font-semibold pt-3 border-t border-gray-100">
                <button onClick={() => handleOpenEdit(addr)} className="flex items-center gap-1 text-blue-600 hover:text-blue-800">
                  <Edit2 size={14} /> Sửa
                </button>
                <button onClick={() => handleDelete(addr.id)} className="flex items-center gap-1 text-red-600 hover:text-red-800">
                  <Trash2 size={14} /> Xóa
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};