import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  ChevronRight,
  Search,
  Menu,
  X,
  CircleHelp,
  User,
  LogOut,
  Store,
} from 'lucide-react'
import { ADMIN_NAV, getAdminPageTitle } from '@/features/admin/navigation'
import { AdminButton } from '@/features/admin/components/AdminButton'
import { adminApi, type AdminNotificationItem } from '@/features/admin/services/adminApi'
import { useAuthStore } from '@/stores/authStore'

function getInitials(fullname?: string | null): string {
  if (!fullname) return 'AD'
  const parts = fullname.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'AD'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AdminLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [open, setOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false)
  const [notificationsList, setNotificationsList] = useState<AdminNotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [query, setQuery] = useState('')
  const notifRef = useRef<HTMLDivElement | null>(null)
  const avatarRef = useRef<HTMLDivElement | null>(null)
  const title = getAdminPageTitle(location.pathname)
  const initials = getInitials(user?.fullname)

  const filteredNav = ADMIN_NAV.filter((n) =>
    n.label.toLowerCase().includes(query.toLowerCase()),
  )

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await adminApi.getNotifications({ limit: 8, silent: true })
      setNotificationsList(res.items)
      setUnreadCount(res.unread_count)
    } catch {
      // Bỏ qua lỗi mạng nhẹ khi polling
    }
  }, [])

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    let cancelled = false
    adminApi
      .getNotifications({ limit: 8, silent: true })
      .then((res) => {
        if (cancelled) return
        setNotificationsList(res.items)
        setUnreadCount(res.unread_count)
      })
      .catch(() => {
        // Bỏ qua lỗi mạng nhẹ khi polling
      })
    const timer = window.setInterval(() => {
      void fetchNotifications()
    }, 30000)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [fetchNotifications, location.pathname])

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
      if (avatarRef.current && !avatarRef.current.contains(event.target as Node)) {
        setAvatarMenuOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
        setAvatarMenuOpen(false)
      }
    }
    if (notificationsOpen || avatarMenuOpen) {
      document.addEventListener('mousedown', handleOutside)
      window.addEventListener('keydown', handleKey)
    }
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleKey)
    }
  }, [notificationsOpen, avatarMenuOpen])

  const handleLogout = () => {
    setAvatarMenuOpen(false)
    logout()
    navigate('/login')
  }

  const handleToggleNotifications = () => {
    const next = !notificationsOpen
    setNotificationsOpen(next)
    if (next) {
      void fetchNotifications()
    }
  }

  const handleNotificationClick = async (item: AdminNotificationItem) => {
    if (!item.is_read) {
      try {
        await adminApi.markNotificationRead(item.id)
        setNotificationsList((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
        )
        setUnreadCount((c) => Math.max(0, c - 1))
      } catch {
        // Ignore
      }
    }
    setNotificationsOpen(false)
    navigate(item.link || '/admin/notifications')
  }

  const handleMarkAllRead = async () => {
    try {
      await adminApi.markAllNotificationsRead()
      setNotificationsList((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnreadCount(0)
    } catch {
      // Ignore
    }
  }

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${open ? 'is-open' : ''}`}>
        <div className="brand">
          <span className="brand-mark">M</span>
          <span>
            MUJI
            <span className="brand-sub">ADMIN SPACE</span>
          </span>
          <AdminButton
            variant="ghost"
            size="icon"
            className="sidebar-close"
            onClick={() => setOpen(false)}
            aria-label="Đóng menu"
          >
            <X />
          </AdminButton>
        </div>

        <div className="store-switch">
          <span className="store-avatar">M</span>
          <span>
            <strong>Cửa hàng MUJI</strong>
            <small>Không gian quản trị</small>
          </span>
        </div>

        <nav>
          {ADMIN_NAV.map((item, i) => (
            <div key={item.path}>
              {item.group && <div className="nav-group">{item.group}</div>}
              <Link
                to={item.path}
                className={`nav-link ${location.pathname === item.path ? 'active' : ''}`}
                onClick={() => setOpen(false)}
              >
                <item.icon size={18} strokeWidth={1.75} />
                <span>{item.label}</span>
                {i === 0 && <span className="nav-dot" />}
              </Link>
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-title">
            <CircleHelp size={18} /> Bạn cần hỗ trợ?
          </div>
          <a href="mailto:support@muji.vn">
            Liên hệ hỗ trợ <ArrowUpRight size={14} />
          </a>
          <button
            type="button"
            className="sidebar-account w-full text-left"
            onClick={() => {
              navigate('/admin/profile')
              setOpen(false)
            }}
            title="Mở hồ sơ cá nhân"
          >
            <span className="account-avatar">{initials}</span>
            <span className="min-w-0 flex-1">
              <strong className="truncate">{user?.fullname || 'Quản trị viên'}</strong>
              <small className="truncate">{user?.email || 'Administrator'}</small>
            </span>
            <ChevronRight size={15} className="ml-auto shrink-0 text-gray-400" />
          </button>
        </div>
      </aside>

      {open && <div className="mobile-scrim" onClick={() => setOpen(false)} />}

      <div className="admin-workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <AdminButton
              variant="ghost"
              size="icon"
              className="mobile-menu"
              onClick={() => setOpen(true)}
              aria-label="Mở menu"
            >
              <Menu />
            </AdminButton>
            <span>Quản trị</span>
            <span className="breadcrumb-slash">/</span>
            <strong>{title}</strong>
          </div>

          <div className="topbar-tools">
            <div className="global-search">
              <Search size={16} />
              <input
                aria-label="Tìm trang quản trị"
                placeholder="Tìm kiếm nhanh..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd>⌘ K</kbd>
              {query && (
                <div className="search-results">
                  {filteredNav.map((n) => (
                    <Link key={n.path} to={n.path} onClick={() => setQuery('')}>
                      {n.label}
                    </Link>
                  ))}
                  {filteredNav.length === 0 && <p>Không có kết quả</p>}
                </div>
              )}
            </div>

            <div className="notification-wrap" ref={notifRef}>
              <AdminButton
                variant="ghost"
                size="icon"
                aria-label="Thông báo"
                onClick={handleToggleNotifications}
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </AdminButton>
              {notificationsOpen && (
                <div className="notification-panel">
                  <div className="notification-panel-head">
                    <strong>Thông báo ({unreadCount})</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="notification-read-all"
                        onClick={() => void handleMarkAllRead()}
                      >
                        Đọc hết
                      </button>
                    )}
                  </div>

                  {notificationsList.length === 0 ? (
                    <p className="notification-empty">Bạn chưa có thông báo nào.</p>
                  ) : (
                    <div className="notification-list">
                      {notificationsList.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`notification-item ${item.is_read ? '' : 'is-unread'}`}
                          onClick={() => void handleNotificationClick(item)}
                        >
                          <span className="notification-item-title">{item.title}</span>
                          {item.message && (
                            <span className="notification-item-msg">{item.message}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="notification-panel-foot">
                    <Link
                      to="/admin/notifications"
                      onClick={() => setNotificationsOpen(false)}
                    >
                      Mở Trung tâm Thông báo &amp; Bản tin →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <span className="topbar-divider" />
            <div className="relative" ref={avatarRef}>
              <button
                type="button"
                onClick={() => {
                  setAvatarMenuOpen((prev) => !prev)
                  setNotificationsOpen(false)
                }}
                aria-label="Tài khoản quản trị"
                aria-expanded={avatarMenuOpen}
                className="inline-flex items-center gap-1.5 rounded-full focus:outline-none hover:opacity-90 transition-opacity"
              >
                <span className="account-avatar compact">{initials}</span>
                <ChevronDown size={14} className="text-gray-500 hidden sm:inline-block" />
              </button>

              {avatarMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-white border border-gray-200 shadow-lg py-1.5 z-50 text-sm">
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <p className="font-semibold text-gray-900 truncate">
                      {user?.fullname || 'Quản trị viên'}
                    </p>
                    <p className="text-xs text-gray-500 truncate">{user?.email || 'admin'}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setAvatarMenuOpen(false)
                      navigate('/admin/profile')
                    }}
                    className="w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 transition-colors"
                  >
                    <User size={15} className="text-gray-500" />
                    <span>Hồ sơ cá nhân</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAvatarMenuOpen(false)
                      navigate('/')
                    }}
                    className="w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-50 flex items-center gap-2.5 transition-colors"
                  >
                    <Store size={15} className="text-gray-500" />
                    <span>Xem trang cửa hàng</span>
                  </button>

                  <div className="my-1 border-t border-gray-100" />

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left text-gray-700 hover:bg-gray-100 hover:text-gray-900 flex items-center gap-2.5 font-medium transition-colors"
                  >
                    <LogOut size={15} className="text-gray-500" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <Outlet />

        <footer className="workspace-footer">
          <span>© 2026 MUJI. Không gian quản trị.</span>
          <span>
            Được xây dựng với sự tinh tế <span className="footer-dot">✦</span>
          </span>
        </footer>
      </div>
    </div>
  )
}
