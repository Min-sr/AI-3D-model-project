import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, ShoppingBag, User, Menu, X, Cpu } from 'lucide-react'
import { NAV_LINKS } from '@/constants/nav'
import { useCartStore } from '@/stores/cartStore'

export function Header() {
  const [scrolled, setScrolled] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const cartCount = useCartStore((s) => s.items.reduce((n, i) => n + i.quantity, 0))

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
      <div className="bg-gray-900 text-white/70 text-center py-2 text-[10px] tracking-[0.2em] uppercase">
        Miễn phí vận chuyển từ 500.000đ &nbsp;·&nbsp; Đổi trả trong 30 ngày
      </div>

      <header
        className={`sticky top-0 z-50 bg-white transition-shadow duration-300 ${
          scrolled ? 'shadow-[0_1px_0_0_#e5e7eb]' : 'border-b border-gray-100'
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-[60px] flex items-center gap-6">
          <button
            type="button"
            className="md:hidden text-gray-800 hover:text-[#7f0019] transition-colors"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Menu"
          >
            {mobileOpen ? <X size={21} strokeWidth={1.5} /> : <Menu size={21} strokeWidth={1.5} />}
          </button>

          <Link to="/" className="flex-shrink-0 mr-4">
            <span className="text-[20px] font-semibold tracking-[0.25em] text-gray-900 select-none">
              MUJI
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-1 flex-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-3.5 py-2 text-[11px] font-medium tracking-[0.12em] uppercase transition-colors duration-150 relative group ${
                  'accent' in link && link.accent
                    ? 'text-[#7f0019]'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {link.label}
                <span className="absolute bottom-1 left-3.5 right-3.5 h-px bg-gray-900 scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-left" />
              </Link>
            ))}

            <Link
              to="/category/ai-stylist"
              className="ml-2 flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold
                tracking-wider uppercase bg-[#7f0019] text-white hover:bg-[#5c0013] transition-colors duration-200"
            >
              <Cpu size={11} strokeWidth={2} />
              AI Stylist
            </Link>
          </nav>

          <div className="flex items-center gap-4 ml-auto">
            <button
              type="button"
              className="text-gray-700 hover:text-[#7f0019] transition-colors"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Tìm kiếm"
            >
              <Search size={19} strokeWidth={1.5} />
            </button>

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

        {searchOpen && (
          <div className="border-t border-gray-100 animate-[fadeIn_0.2s_ease]">
            <div className="max-w-[1440px] mx-auto px-5 md:px-10 py-3 flex items-center gap-3">
              <Search size={14} strokeWidth={1.5} className="text-gray-400 flex-shrink-0" />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm kiếm sản phẩm, bộ sưu tập..."
                className="flex-1 text-sm outline-none placeholder:text-gray-400 bg-transparent"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-gray-400 hover:text-gray-700"
                aria-label="Đóng tìm kiếm"
              >
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Đóng menu"
            onClick={() => setMobileOpen(false)}
          />
          <nav className="relative w-64 bg-white h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
              <span className="text-[11px] font-semibold tracking-widest uppercase text-gray-500">
                Danh mục
              </span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Đóng">
                <X size={18} strokeWidth={1.5} />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto py-3">
              {NAV_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    onClick={() => setMobileOpen(false)}
                    className={`block px-5 py-3.5 text-[12px] font-medium tracking-wider uppercase
                      text-gray-700 hover:text-[#7f0019] hover:bg-gray-50 transition-colors ${
                        'accent' in link && link.accent ? 'text-[#7f0019]' : ''
                      }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  to="/category/ai-stylist"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 px-5 py-3.5 text-[12px] font-semibold
                    tracking-wider uppercase text-[#7f0019]"
                >
                  <Cpu size={13} strokeWidth={1.5} /> AI Stylist
                </Link>
              </li>
            </ul>
          </nav>
        </div>
      )}
    </>
  )
}
