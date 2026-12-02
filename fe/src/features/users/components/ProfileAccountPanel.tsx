import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { userApi } from '../services/userApi'

const GENDER_LABELS: Record<string, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
  Nam: 'Nam',
  Nữ: 'Nữ',
  Khác: 'Khác',
}

const normalizeGenderValue = (gender?: string | null): string => {
  if (!gender) return ''
  if (gender === 'Nam') return 'male'
  if (gender === 'Nữ') return 'female'
  if (gender === 'Khác') return 'other'
  return gender
}

const parseApiError = (error: any): string => {
  const detail = error.response?.data?.detail
  if (!detail) return error.message || 'Đã có lỗi xảy ra, vui lòng thử lại!'

  if (Array.isArray(detail)) {
    return detail
      .map((err: any) => {
        const field = err.loc?.[err.loc.length - 1]
        const fieldName: Record<string, string> = {
          new_password: 'Mật khẩu mới',
          current_password: 'Mật khẩu hiện tại',
          fullname: 'Họ và tên',
          phone: 'Số điện thoại',
          dob: 'Ngày sinh',
        }
        const label = fieldName[field] || field

        if (field === 'new_password' && err.type === 'string_too_short') {
          return `- ${label}: Vui lòng nhập tối thiểu 6 ký tự.`
        }
        return `- ${label}: ${err.msg}`
      })
      .join('\n')
  }

  return typeof detail === 'string' ? detail : 'Đã có lỗi xảy ra, vui lòng thử lại!'
}

export interface ProfileAccountPanelProps {
  showLogoutButton?: boolean
  hideTitle?: boolean
}

export const ProfileAccountPanel: React.FC<ProfileAccountPanelProps> = ({
  showLogoutButton = true,
  hideTitle = false,
}) => {
  const { user, fetchCurrentUser, logout } = useAuthStore()
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)
  const navigate = useNavigate()

  const [isEditing, setIsEditing] = useState(false)
  const [showPasswordForm, setShowPasswordForm] = useState(false)

  const [formData, setFormData] = useState({ fullname: '', phone: '', dob: '', gender: '' })
  const [pwdData, setPwdData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  })
  const [showPwd, setShowPwd] = useState({ current: false, new: false, confirm: false })
  const [loading, setLoading] = useState(false)

  const handleStartEdit = () => {
    if (user) {
      setFormData({
        fullname: user.fullname || '',
        phone: user.phone || '',
        dob: user.dob ? user.dob.split('T')[0] : '',
        gender: normalizeGenderValue(user.gender),
      })
    }
    setIsEditing(true)
    setShowPasswordForm(false)
  }

  const handleStartPasswordOnly = () => {
    setIsEditing(false)
    setShowPasswordForm(true)
    setPwdData({ current_password: '', new_password: '', confirm_password: '' })
  }

  const handleUpdateInfo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.fullname.trim()) {
      showError('Vui lòng nhập họ và tên.')
      return
    }
    setLoading(true)

    try {
      await userApi.updateProfile({
        fullname: formData.fullname.trim(),
        phone: formData.phone.trim(),
        dob: formData.dob || null,
        gender: formData.gender || null,
      })

      if (showPasswordForm) {
        if (pwdData.new_password !== pwdData.confirm_password) {
          showError('Mật khẩu xác nhận không khớp!')
          setLoading(false)
          return
        }
        await userApi.changePassword({
          current_password: pwdData.current_password,
          new_password: pwdData.new_password,
        })
        setPwdData({ current_password: '', new_password: '', confirm_password: '' })
      }

      await fetchCurrentUser()
      showSuccess('Cập nhật thông tin thành công!')
      setIsEditing(false)
      setShowPasswordForm(false)
    } catch (err: any) {
      showError(parseApiError(err))
    } finally {
      setLoading(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()

    if (pwdData.new_password.length < 6) {
      showError('Mật khẩu mới phải có tối thiểu 6 ký tự.')
      return
    }

    if (pwdData.new_password !== pwdData.confirm_password) {
      showError('Mật khẩu xác nhận không khớp!')
      return
    }

    setLoading(true)

    try {
      const res = await userApi.changePassword({
        current_password: pwdData.current_password,
        new_password: pwdData.new_password,
      })

      showSuccess(res.message || 'Đổi mật khẩu thành công!')
      setPwdData({ current_password: '', new_password: '', confirm_password: '' })
      setShowPasswordForm(false)
    } catch (err: any) {
      showError(parseApiError(err))
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  if (!user) return null

  return (
    <div>
      {!hideTitle && (
        <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-200">
          Thông Tin Tài Khoản
        </h2>
      )}

      {!isEditing && !showPasswordForm && (
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-12 mb-8">
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Họ và Tên</span>
              <span className="text-gray-700 font-medium text-sm">
                {user.fullname || 'Chưa cập nhật'}
              </span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Email</span>
              <span className="text-gray-700 text-sm">{user.email}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Ngày sinh</span>
              <span className="text-gray-700 text-sm">
                {user.dob ? user.dob.split('T')[0] : 'Chưa cập nhật'}
              </span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Số Điện Thoại</span>
              <span className="text-gray-700 text-sm">{user.phone || 'Chưa cập nhật'}</span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Giới Tính</span>
              <span className="text-gray-700 text-sm">
                {user.gender ? GENDER_LABELS[user.gender] || user.gender : 'Chưa cập nhật'}
              </span>
            </div>
            <div className="flex">
              <span className="w-32 text-gray-500 text-sm shrink-0">Vai trò</span>
              <span className="text-gray-700 text-sm uppercase font-medium">
                {user.role || 'customer'}
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={handleStartEdit}
              className="w-full sm:w-56 bg-[#7f0019] text-white font-semibold py-3 px-4 rounded-sm hover:bg-[#5c0013] transition-colors"
            >
              Chỉnh Sửa Thông Tin
            </button>
            <button
              type="button"
              onClick={handleStartPasswordOnly}
              className="w-full sm:w-48 bg-white border border-gray-300 text-gray-800 font-semibold py-3 px-4 rounded-sm hover:bg-gray-50 transition-colors"
            >
              Đổi Mật Khẩu
            </button>
            {showLogoutButton && (
              <button
                type="button"
                onClick={handleLogout}
                className="w-full sm:w-44 bg-gray-100 text-gray-800 font-semibold py-3 px-4 rounded-sm hover:bg-gray-200 transition-colors"
              >
                Đăng Xuất
              </button>
            )}
          </div>
        </div>
      )}

      {(isEditing || showPasswordForm) && (
        <form onSubmit={isEditing ? handleUpdateInfo : handleChangePassword}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {isEditing && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-gray-900 mb-2">Thông Tin Tài Khoản</h3>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-300 rounded text-sm text-gray-500 cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Họ và Tên <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.fullname}
                    onChange={(e) => setFormData({ ...formData, fullname: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Ngày sinh</label>
                  <input
                    type="date"
                    value={formData.dob}
                    onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none text-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Số điện thoại <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">Giới Tính</label>
                  <CustomSelect
                    aria-label="Giới tính"
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm bg-white focus:border-gray-900 outline-none"
                  >
                    <option value="">Chọn giới tính</option>
                    <option value="male">Nam</option>
                    <option value="female">Nữ</option>
                    <option value="other">Khác</option>
                  </CustomSelect>
                </div>
              </div>
            )}

            {showPasswordForm && (
              <div className="space-y-4">
                <h3 className="font-bold text-lg text-gray-900 mb-2">Thông Tin Mật Khẩu</h3>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Mật Khẩu Hiện Tại <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPwd.current ? 'text' : 'password'}
                      value={pwdData.current_password}
                      onChange={(e) =>
                        setPwdData({ ...pwdData, current_password: e.target.value })
                      }
                      required
                      placeholder="Nhập mật khẩu hiện tại"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, current: !showPwd.current })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                    >
                      {showPwd.current ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Mật Khẩu Mới <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPwd.new ? 'text' : 'password'}
                      value={pwdData.new_password}
                      onChange={(e) => setPwdData({ ...pwdData, new_password: e.target.value })}
                      required
                      placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, new: !showPwd.new })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                    >
                      {showPwd.new ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-gray-700 mb-1">
                    Xác Nhận Mật Khẩu Mới <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPwd.confirm ? 'text' : 'password'}
                      value={pwdData.confirm_password}
                      onChange={(e) =>
                        setPwdData({ ...pwdData, confirm_password: e.target.value })
                      }
                      required
                      placeholder="Xác nhận mật khẩu mới"
                      className="w-full px-4 py-2.5 border border-gray-300 rounded text-sm focus:border-gray-900 outline-none pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPwd({ ...showPwd, confirm: !showPwd.confirm })}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500"
                    >
                      {showPwd.confirm ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {isEditing && (
            <div className="mt-6">
              <label className="inline-flex items-center gap-2 cursor-pointer text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={showPasswordForm}
                  onChange={(e) => setShowPasswordForm(e.target.checked)}
                  className="w-4 h-4 accent-[#7f0019]"
                />
                Thay Đổi Mật Khẩu
              </label>
            </div>
          )}

          <div className="mt-8 flex flex-col sm:flex-row gap-3 max-w-md">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-[#7f0019] text-white font-semibold py-3 px-4 rounded-sm hover:bg-[#5c0013] transition-colors disabled:opacity-70"
            >
              {loading ? 'Đang Lưu...' : 'Lưu Thay Đổi'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditing(false)
                setShowPasswordForm(false)
              }}
              className="flex-1 bg-gray-100 text-gray-800 font-semibold py-3 px-4 rounded-sm hover:bg-gray-200 transition-colors"
            >
              Hủy
            </button>
          </div>
        </form>
      )}
    </div>
  )
}
