import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  Search,
  Menu,
  X,
  CircleHelp,
  ChevronsUpDown,
} from 'lucide-react'
import { ADMIN_NAV, getAdminPageTitle } from '@/features/admin/navigation'
import { AdminButton } from '@/features/admin/components/AdminButton'

export function AdminLayout() {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState(false)
  const [query, setQuery] = useState('')
  const title = getAdminPageTitle(location.pathname)

  const filteredNav = ADMIN_NAV.filter((n) =>
    n.label.toLowerCase().includes(query.toLowerCase()),
  )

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
          <ChevronsUpDown size={15} />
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
          <div className="sidebar-account">
            <span className="account-avatar">AD</span>
            <span>
              <strong>Quản trị viên</strong>
              <small>Administrator</small>
            </span>
            <ChevronDown size={15} />
          </div>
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

            <div className="notification-wrap">
              <AdminButton
                variant="ghost"
                size="icon"
                aria-label="Thông báo"
                onClick={() => setNotifications(!notifications)}
              >
                <Bell size={18} />
              </AdminButton>
              {notifications && (
                <div className="notification-panel">
                  <strong>Thông báo</strong>
                  <p>Bạn chưa có thông báo mới.</p>
                </div>
              )}
            </div>

            <span className="topbar-divider" />
            <span className="account-avatar compact">AD</span>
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
