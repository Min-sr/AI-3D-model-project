import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Search, ShoppingBag, User, Menu, X, Cpu } from 'lucide-react'
import { NAV_LINKS } from '@/constants/nav'
import { useCartStore } from '@/stores/cartStore'

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const navigate = useNavigate()
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0))

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const q = searchQuery.trim()
    if (q) {
      navigate(`/products?q=${encodeURIComponent(q)}`)
    } else {
      navigate('/products')
    }
    setMobileOpen(false)
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  return (
    <>
      <div className="bg-gray-900 text-white/70 text-center py-2 px-3 text-[10px] tracking-[0.2em] uppercase">
        Miễn phí vận chuyển từ 500.000đ &nbsp;·&nbsp; Đổi trả trong 7 ngày
      </div>

      {/* HEADER CỦA BẠN GIỮ NGUYÊN MÀU SẮC VÀ STYLE */}
      <header
        className={`sticky top-0 z-50 bg-white transition-shadow duration-300 ${
          scrolled ? 'shadow-[0_1px_0_0_#e5e7eb]' : 'border-b border-gray-100'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-[60px] flex items-center gap-4 lg:gap-6">
          
          {/* Nút Menu Mobile & Tablet */}
          <button
            type="button"
            className="lg:hidden text-gray-800 hover:text-[#7f0019] transition-colors"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
          >
            {mobileOpen ? <X size={21} strokeWidth={1.5} /> : <Menu size={21} strokeWidth={1.5} />}
          </button>

          {/* Logo */}
          <Link to="/" className="flex-shrink-0 mr-2 lg:mr-4">
            <span className="text-[20px] font-semibold tracking-[0.25em] text-gray-900 select-none">
              MUJI
            </span>
          </Link>

          {/* Menu Điều Hướng */}
          <nav className="hidden lg:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-3 py-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors duration-150 relative group ${
                  'accent' in link && link.accent
                    ? 'text-[#7f0019]'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {link.label}
                <span className="absolute bottom-1 left-3 right-3 h-px bg-gray-900 scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left" />
              </Link>
            ))}
            <Link
              to="/ai-stylist"
              className="ml-2 flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold
                tracking-wider uppercase bg-[#7f0019] text-white hover:bg-[#5c0013] transition-colors duration-200"
            >
              <Cpu size={11} strokeWidth={2} />
              AI Stylist
            </Link>
          </nav>

          {/* THANH TÌM KIẾM MÀU XÁM NHẠT (LUÔN HIỆN) */}
          <form onSubmit={handleSearchSubmit} className="hidden md:flex flex-1 max-w-[350px] ml-auto items-center relative">
            <Search size={16} strokeWidth={2} className="absolute left-3 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm sản phẩm..."
              className="w-full bg-gray-100 text-gray-900 px-4 py-2 pl-9 pr-9 rounded-md outline-none text-sm placeholder:text-gray-500 border border-transparent focus:bg-white focus:border-gray-300 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-gray-400 hover:text-gray-700"
                aria-label="Xóa từ khóa"
              >
                <X size={16} strokeWidth={2} />
              </button>
            )}
          </form>

          {/* Các Icon bên phải (Giữ nguyên) */}
          <div className="flex items-center gap-4 ml-auto lg:ml-4">
            <Link
              to="/account"
              className="hidden md:block text-gray-700 hover:text-[#7f0019] transition-colors"
              aria-label="Tài khoản"
            >
              <User size={19} strokeWidth={1.5} />
            </Link>

            <Link
              to="/cart"
              className="relative text-gray-700 hover:text-[#7f0019] transition-colors"
              aria-label="Giỏ hàng"
            >
              <ShoppingBag size={19} strokeWidth={1.5} />
              {cartCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-1.5 w-[15px] h-[15px] rounded-full
                    bg-[#7f0019] text-white text-[8px] font-bold flex items-center justify-center"
                >
                  {cartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Menu Mobile & Tablet (< lg) */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Đóng menu"
            onClick={() => setMobileOpen(false)}
          />
          <nav className="relative w-72 bg-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
              <span className="text-[11px] font-semibold tracking-widest uppercase text-gray-500">
                Danh mục
              </span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Đóng">
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <form onSubmit={handleSearchSubmit} className="md:hidden px-5 py-3 border-b border-gray-100">
              <div className="relative flex items-center">
                <Search size={15} strokeWidth={2} className="absolute left-3 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm sản phẩm..."
                  className="w-full bg-gray-100 text-gray-900 px-3 py-2 pl-9 rounded-md outline-none text-sm placeholder:text-gray-500"
                />
              </div>
            </form>
            <ul className="flex-1 overflow-y-auto py-3">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className="block px-5 py-3.5 text-[12px] font-medium tracking-wider uppercase text-gray-700 hover:text-[#7f0019] hover:bg-gray-50"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/ai-stylist"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-5 py-3.5 text-[12px] font-semibold tracking-wider uppercase text-[#7f0019] hover:bg-gray-50"
                >
                  <Cpu size={14} strokeWidth={2} />
                  AI Stylist
                </Link>
              </li>
              <li className="border-t border-gray-100 mt-2 pt-2">
                <Link
                  to="/account"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-5 py-3.5 text-[12px] font-medium tracking-wider uppercase text-gray-700 hover:text-[#7f0019] hover:bg-gray-50"
                >
                  <User size={15} strokeWidth={1.6} />
                  Tài khoản của tôi
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </>
  )
}