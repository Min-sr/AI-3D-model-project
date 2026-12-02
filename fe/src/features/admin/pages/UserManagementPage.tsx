//fe/src/features/admin/pages/UserManagementPage.tsx
import { useState, useEffect } from 'react'
import { ChevronLeft, ChevronRight, Download, Users, Search, Loader2, Shield, UserX, UserCheck, RefreshCw } from 'lucide-react'
import apiClient from '@/services/apiClient'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { exportToCsv } from '@/utils/csv'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { AdminButton } from '../components/AdminButton'

const USERS_PAGE_SIZE = 20

function todayCsvDate(): string {
  return new Date().toISOString().slice(0, 10)
}

async function loadAllUsersBatched(): Promise<any[]> {
  const batchSize = 100
  const all: any[] = []
  for (let skip = 0; ; skip += batchSize) {
    const res = await apiClient.get('/users/', { params: { skip, limit: batchSize } })
    const batch = Array.isArray(res.data) ? res.data : []
    all.push(...batch)
    if (batch.length < batchSize) break
  }
  return all
}

export function UserManagementPage() {
  const currentUser = useAuthStore((s) => s.user)
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)
  const showConfirm = useUIStore((s) => s.showConfirm)

  const [users, setUsers] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'LOCKED'>('ALL')
  const [page, setPage] = useState(1)
  const [updatingId, setUpdatingId] = useState<number | null>(null)

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const all = await loadAllUsersBatched()
      setUsers(all)
    } catch (err: any) {
      console.error("Lỗi lấy danh sách users:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    loadAllUsersBatched()
      .then((all) => {
        if (!cancelled) setUsers(all)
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
      showError('Không thể tự khóa tài khoản Quản trị viên đang đăng nhập.')
      return
    }
    try {
      setUpdatingId(user.id)
      const newStatus = !user.is_active
      await apiClient.patch(`/users/${user.id}`, { is_active: newStatus })
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: newStatus } : u))
      showSuccess(
        newStatus
          ? `Đã mở khóa tài khoản ${user.email}.`
          : `Đã khóa tài khoản ${user.email}.`
      )
    } catch {
      // Lỗi API được xử lý qua interceptor toàn cục
    } finally {
      setUpdatingId(null)
    }
  }

  const handleToggleRole = (user: any) => {
    if (currentUser?.id === user.id) {
      showError('Không thể tự hạ quyền Quản trị viên của chính bạn.')
      return
    }
    const newRole = user.role === 'admin' ? 'customer' : 'admin'
    showConfirm({
      title: 'Xác nhận đổi vai trò',
      message: `Bạn có chắc muốn đổi vai trò của ${user.email} thành ${newRole.toUpperCase()}?`,
      actionText: 'Đổi vai trò',
      onConfirm: async () => {
        try {
          setUpdatingId(user.id)
          await apiClient.patch(`/users/${user.id}`, { role: newRole })
          setUsers(prev => prev.map(u => u.id === user.id ? { ...u, role: newRole } : u))
          showSuccess(`Đã đổi vai trò ${user.email} thành ${newRole.toUpperCase()}.`)
        } catch {
          // Lỗi API được xử lý qua interceptor toàn cục
        } finally {
          setUpdatingId(null)
        }
      },
    })
  }

  const filtered = users.filter((u) => {
    if (statusFilter === 'ACTIVE' && !u.is_active) return false
    if (statusFilter === 'LOCKED' && u.is_active) return false

    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      u.email?.toLowerCase().includes(q) ||
      u.fullname?.toLowerCase().includes(q) ||
      u.phone?.includes(search.trim())
    )
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / USERS_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedUsers = filtered.slice(
    (currentPage - 1) * USERS_PAGE_SIZE,
    currentPage * USERS_PAGE_SIZE
  )

  const handleExportCsv = () => {
    exportToCsv(
      `muji_khach_hang_${todayCsvDate()}.csv`,
      ['ID', 'Ho va ten', 'Email', 'So dien thoai', 'Vai tro', 'Trang thai'],
      filtered.map((u) => [
        u.id,
        u.fullname,
        u.email,
        u.phone || '',
        u.role?.toUpperCase(),
        u.is_active ? 'Hoat dong' : 'Da khoa',
      ]),
      [
        ['Khoang thoi gian (ngay)', 'Toan thoi gian'],
        ['Bo loc trang thai', statusFilter],
        ['Tong so tai khoan', filtered.length],
        ['Tai khoan hoat dong', filtered.filter((u) => u.is_active).length],
        ['Tai khoan da khoa', filtered.filter((u) => !u.is_active).length],
      ]
    )
    showSuccess(`Đã xuất ${filtered.length} tài khoản ra file CSV!`)
  }

  return (
    <div className="p-6 md:p-8 w-full max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <span className="text-xs uppercase tracking-wider text-[#7f0019] font-bold">Hệ thống</span>
          <h1 className="text-2xl font-bold text-gray-900 mt-1">Quản Lý Khách Hàng & Tài Khoản</h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Tổng cộng: {users.length} tài khoản thành viên trong hệ thống
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <AdminButton
            variant="outline"
            onClick={handleExportCsv}
            disabled={loading || filtered.length === 0}
          >
            <Download size={15} />
            <span>Xuất báo cáo</span>
          </AdminButton>
          <button
            onClick={fetchUsers}
            disabled={loading}
            className="p-2 border border-gray-300 rounded hover:bg-gray-50 text-gray-600 transition-colors"
            title="Tải lại"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Tìm theo họ tên, email hoặc số điện thoại..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
          />
        </div>
        <CustomSelect
          aria-label="Lọc trạng thái người dùng"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'LOCKED')
            setPage(1)
          }}
          className="px-3 py-2 text-sm bg-white border border-gray-300 rounded focus:outline-none focus:border-gray-900"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="ACTIVE">Đang hoạt động (ACTIVE)</option>
          <option value="LOCKED">Đã khóa (LOCKED)</option>
        </CustomSelect>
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
          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[800px] text-left text-sm">
              <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-500">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Họ và Tên</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Số điện thoại</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4" style={{ textAlign: 'right' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {paginatedUsers.map(user => {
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
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1.5">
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

                        <AdminButton
                          size="icon"
                          variant="ghost"
                          disabled={updatingId === user.id || isSelf}
                          onClick={() => handleToggleStatus(user)}
                          title={
                            isSelf
                              ? 'Không thể tự khóa tài khoản đang đăng nhập'
                              : user.is_active
                                ? 'Khóa tài khoản'
                                : 'Mở khóa tài khoản'
                          }
                        >
                          {user.is_active ? (
                            <UserX size={15} className="text-gray-500 hover:text-gray-900" />
                          ) : (
                            <UserCheck size={15} className="text-gray-700 hover:text-gray-900" />
                          )}
                        </AdminButton>
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 bg-gray-50 text-xs text-gray-600">
            <span>
              Hiển thị {(currentPage - 1) * USERS_PAGE_SIZE + 1}–
              {Math.min(currentPage * USERS_PAGE_SIZE, filtered.length)} / {filtered.length} tài khoản
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} /> Trước
              </button>
              <span className="px-2 font-medium text-gray-900">
                Trang {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Sau <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
