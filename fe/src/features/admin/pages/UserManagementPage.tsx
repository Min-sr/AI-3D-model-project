//fe/src/features/admin/pages/UserManagementPage.tsx
import { useState, useEffect } from 'react'
import { Users, Search, Loader2, Shield, UserX, UserCheck, RefreshCw } from 'lucide-react'
import apiClient from '@/services/apiClient'
import { useAuthStore } from '@/stores/authStore'

export function UserManagementPage() {
  const currentUser = useAuthStore((s) => s.user)
  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [updatingId, setUpdatingId] = useState<number | null>(null)
  const [actionError, setActionError] = useState('')

  const fetchUsers = async () => {
    try {
      setLoading(true)
      setActionError('')
      const res = await apiClient.get('/users/', { params: { limit: 100 } })
      setUsers(res.data || [])
    } catch (err: any) {
      console.error("Lỗi lấy danh sách users:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    apiClient
      .get('/users/', { params: { limit: 100 } })
      .then((res) => {
        if (!cancelled) setUsers(res.data || [])
      })
      .catch((err: any) => {
        console.error("Lỗi lấy danh sách users:", err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleToggleStatus = async (user: any) => {
    if (currentUser?.id === user.id) {
      setActionError('Không thể tự khóa tài khoản Quản trị viên đang đăng nhập.')
      return
    }
    try {
      setActionError('')
      setUpdatingId(user.id)
      const newStatus = !user.is_active
      await apiClient.patch(`/users/${user.id}`, { is_active: newStatus })
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: newStatus } : u))
    } catch (err: any) {
      setActionError("Lỗi cập nhật trạng thái: " + (err.response?.data?.detail || err.message))
    } finally {
      setUpdatingId(null)
    }
  }

  const handleToggleRole = async (user: any) => {
    if (currentUser?.id === user.id) {
      setActionError('Không thể tự hạ quyền Quản trị viên của chính bạn.')
      return
    }
    const newRole = user.role === 'admin' ? 'customer' : 'admin'
    if (!window.confirm(`Bạn có chắc muốn đổi vai trò của ${user.email} thành ${newRole.toUpperCase()}?`)) return

    try {
      setActionError('')
      setUpdatingId(user.id)
      await apiClient.patch(`/users/${user.id}`, { role: newRole })
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u))
    } catch (err: any) {
      setActionError("Lỗi cập nhật vai trò: " + (err.response?.data?.detail || err.message))
    } finally {
      setUpdatingId(null)
    }
  }

  const filtered = users.filter(u =>
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.fullname?.toLowerCase().includes(search.toLowerCase()) ||
    u.phone?.includes(search)
  )

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-gray-400 font-semibold">Hệ thống</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Khách Hàng & Tài Khoản</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {users.length} tài khoản thành viên trong hệ thống
          </p>
        </div>

        <button
          onClick={fetchUsers}
          disabled={loading}
          className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors self-start sm:self-auto"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 space-y-3">
        <div className="relative w-full sm:w-80">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
          />
        </div>
        {actionError && (
          <div className="px-3 py-2 text-xs bg-red-50 border border-red-200 text-red-700 rounded">
            {actionError}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-gray-500">
            <Loader2 className="animate-spin inline-block mr-2" /> Đang tải danh sách tài khoản...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Users size={40} strokeWidth={1} className="mx-auto mb-3" />
            <p>Không tìm thấy người dùng nào</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Họ và Tên</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Số điện thoại</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(user => {
                  const isSelf = currentUser?.id === user.id
                  return (
                  <tr key={user.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-gray-400">
                      #{user.id}
                    </td>
                    <td className="py-3 px-4 font-semibold text-gray-900">
                      <span>{user.fullname}</span>
                      {isSelf && (
                        <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-900 text-white">
                          Bạn
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-gray-600 font-mono text-xs">
                      {user.email}
                    </td>
                    <td className="py-3 px-4 text-gray-600">
                      {user.phone || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold ${
                        user.role === 'admin'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {user.role === 'admin' && <Shield size={12} />}
                        {user.role?.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                        user.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {user.is_active ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={updatingId === user.id || isSelf}
                          onClick={() => handleToggleRole(user)}
                          className={`text-xs px-2 py-1 border border-gray-300 rounded text-gray-700 transition-colors ${
                            isSelf ? 'opacity-40 cursor-not-allowed' : 'hover:bg-gray-100'
                          }`}
                          title={isSelf ? 'Không thể tự đổi quyền tài khoản đang đăng nhập' : 'Đổi vai trò'}
                        >
                          Đổi quyền
                        </button>

                        <button
                          type="button"
                          disabled={updatingId === user.id || isSelf}
                          onClick={() => handleToggleStatus(user)}
                          className={`p-1.5 rounded transition-colors ${
                            isSelf
                              ? 'text-gray-400 opacity-40 cursor-not-allowed'
                              : user.is_active
                                ? 'text-red-500 hover:bg-red-50 hover:text-red-700'
                                : 'text-green-600 hover:bg-green-50 hover:text-green-800'
                          }`}
                          title={
                            isSelf
                              ? 'Không thể tự khóa tài khoản đang đăng nhập'
                              : user.is_active
                                ? 'Khóa tài khoản'
                                : 'Mở khóa tài khoản'
                          }
                        >
                          {user.is_active ? <UserX size={16} /> : <UserCheck size={16} />}
                        </button>
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
