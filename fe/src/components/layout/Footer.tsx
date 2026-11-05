import { Link } from 'react-router-dom'
import { ArrowRight, Camera, Share2, PlayCircle } from 'lucide-react'
import { FOOTER_LINKS } from '@/constants/nav'

const socialLinks = [
  { icon: Camera, href: 'https://instagram.com', label: 'Instagram' },
  { icon: Share2, href: 'https://facebook.com', label: 'Facebook' },
  { icon: PlayCircle, href: 'https://youtube.com', label: 'YouTube' },
]

export function Footer() {
  return (
    <footer className="bg-gray-50 border-t border-gray-100 mt-20">
      <div className="border-b border-gray-200">
        <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <p className="text-xs tracking-widest uppercase text-gray-800 font-medium">
              Đăng ký nhận tin
            </p>
            <p className="text-xs text-gray-400 mt-1">
              Nhận thông báo hàng mới & ưu đãi độc quyền
            </p>
          </div>
          <form
            className="flex gap-0 w-full md:w-auto"
            onSubmit={(e) => e.preventDefault()}
          >
            <input
              type="email"
              placeholder="Địa chỉ email của bạn"
              className="flex-1 md:w-72 px-4 py-3 text-xs border border-gray-200 border-r-0
                outline-none focus:ring-1 focus:ring-[#7f0019] rounded-none bg-white
                placeholder:text-gray-400"
            />
            <button type="submit" className="btn-primary flex-shrink-0">
              <ArrowRight size={14} strokeWidth={1.5} />
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10">
          <div className="col-span-2 md:col-span-1">
            <div className="mb-4">
              <span className="text-xl font-light tracking-[0.3em] text-gray-900">MUJI</span>
              <span className="text-[8px] tracking-[0.4em] text-gray-400 block mt-0.5">
                STYLE VN
              </span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              Thời trang tối giản chất lượng cao. Được tạo ra từ những chất liệu tự nhiên,
              thiết kế theo triết lý &quot;Vô danh&quot; – đẹp vì chất, không vì tên.
            </p>
            <div className="flex gap-4 mt-6">
              {socialLinks.map((s) => {
                const Icon = s.icon
                return (
                  <a
                    key={s.label}
                    href={s.href}
                    aria-label={s.label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-400 hover:text-[#7f0019] transition-colors"
                  >
                    <Icon size={17} strokeWidth={1.5} />
                  </a>
                )
              })}
            </div>
          </div>

          {FOOTER_LINKS.map((col) => (
            <div key={col.title}>
              <h4 className="text-[10px] tracking-widest text-gray-800 uppercase font-medium mb-4">
                {col.title}
              </h4>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.href}
                      className="text-xs text-gray-400 hover:text-[#7f0019] transition-colors"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-gray-200">
        <div
          className="max-w-[1440px] mx-auto px-6 md:px-10 py-5 flex flex-col md:flex-row
            items-center justify-between gap-3 text-[10px] text-gray-400 tracking-wide"
        >
          <p>© 2026 MUJI Style VN. Mọi quyền được bảo lưu.</p>
          <div className="flex gap-6">
            <Link to="/privacy" className="hover:text-[#7f0019] transition-colors">
              Chính sách bảo mật
            </Link>
            <Link to="/terms" className="hover:text-[#7f0019] transition-colors">
              Điều khoản sử dụng
            </Link>
            <Link to="/cookies" className="hover:text-[#7f0019] transition-colors">
              Cookie
            </Link>
          </div>
        </div>
      </div>
    </footer>
  )
}
