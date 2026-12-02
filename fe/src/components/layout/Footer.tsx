import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Camera, Share2, PlayCircle } from 'lucide-react'
import { FOOTER_LINKS } from '@/constants/nav'
import { adminApi, type FooterColumnConfig } from '@/features/admin/services/adminApi'
import { useNewsletterForm } from '@/features/home/hooks/useNewsletterForm'

function normalizeExternalUrl(url: string | undefined, fallback: string): string {
  const raw = (url || '').trim()
  if (!raw) return fallback
  if (/^https?:\/\//i.test(raw)) return raw
  return `https://${raw}`
}

export function Footer() {
  const { email, setEmail, submitting, feedback, isError, handleSubmit } = useNewsletterForm()
  const [storeName, setStoreName] = useState('MUJI Style VN')
  const [footerColumns, setFooterColumns] = useState<FooterColumnConfig[] | null>(null)
  const [footerConfig, setFooterConfig] = useState({
    footer_note:
      'Thời trang tối giản chất lượng cao. Được tạo ra từ những chất liệu tự nhiên, thiết kế theo triết lý "Vô danh" – đẹp vì chất, không vì tên.',
    contact_email: 'support@muji.vn',
    contact_phone: '1900 1234',
    address: 'TP. Hồ Chí Minh, Việt Nam',
    facebook: 'https://facebook.com',
    instagram: 'https://instagram.com',
    tiktok: 'https://tiktok.com',
  })

  useEffect(() => {
    let cancelled = false
    adminApi
      .getPublicSettings()
      .then((res) => {
        if (cancelled || !res) return
        if (res.store_info?.store_name) {
          setStoreName(res.store_info.store_name)
        }
        if (res.appearance_footer_columns?.columns?.length) {
          setFooterColumns(res.appearance_footer_columns.columns)
        }
        if (res.appearance_footer) {
          const f = res.appearance_footer
          setFooterConfig((prev) => ({
            footer_note: f.footer_note || prev.footer_note,
            contact_email: f.contact_email ?? res.store_info?.contact_email ?? prev.contact_email,
            contact_phone: f.contact_phone ?? res.store_info?.contact_phone ?? prev.contact_phone,
            address: f.address ?? res.store_info?.store_address ?? prev.address,
            facebook: f.facebook ?? prev.facebook,
            instagram: f.instagram ?? prev.instagram,
            tiktok: f.tiktok ?? prev.tiktok,
          }))
        }
      })
      .catch(() => {
        // Giữ nguyên cấu hình mặc định nếu API chưa sẵn sàng
      })
    return () => {
      cancelled = true
    }
  }, [])

  const socialLinks = [
    { icon: Camera, href: normalizeExternalUrl(footerConfig.instagram, 'https://instagram.com'), label: 'Instagram', raw: footerConfig.instagram },
    { icon: Share2, href: normalizeExternalUrl(footerConfig.facebook, 'https://facebook.com'), label: 'Facebook', raw: footerConfig.facebook },
    { icon: PlayCircle, href: normalizeExternalUrl(footerConfig.tiktok, 'https://tiktok.com'), label: 'TikTok', raw: footerConfig.tiktok },
  ].filter((s) => (s.raw ?? '').trim() !== '')

  const nameParts = storeName.trim().split(/\s+/)
  const brandPrimary = nameParts[0] || 'MUJI'
  const brandSub = nameParts.slice(1).join(' ') || 'STYLE VN'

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
          <div className="w-full md:w-auto">
            <form className="flex gap-0 w-full md:w-auto" onSubmit={handleSubmit}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                placeholder="Địa chỉ email của bạn"
                className="flex-1 md:w-72 px-4 py-3 text-xs border border-gray-200 border-r-0
                  outline-none focus:ring-1 focus:ring-[#7f0019] rounded-none bg-white
                  placeholder:text-gray-400 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={submitting}
                aria-label="Đăng ký nhận tin"
                className="btn-primary flex-shrink-0 disabled:opacity-60"
              >
                <ArrowRight size={14} strokeWidth={1.5} />
              </button>
            </form>
            {feedback && (
              <p
                className={`text-[11px] mt-2 ${
                  isError ? 'text-[#7f0019]' : 'text-emerald-700'
                }`}
              >
                {feedback}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-10">
          <div className="col-span-2 md:col-span-1">
            <div className="mb-4">
              <span className="text-xl font-light tracking-[0.3em] text-gray-900 uppercase">
                {brandPrimary}
              </span>
              <span className="text-[8px] tracking-[0.4em] text-gray-400 block mt-0.5 uppercase">
                {brandSub}
              </span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed max-w-xs">
              {footerConfig.footer_note}
            </p>
            {(footerConfig.contact_email || footerConfig.contact_phone || footerConfig.address) && (
              <div className="mt-4 space-y-1 text-[11px] text-gray-500">
                {footerConfig.contact_phone && <p>Hotline: {footerConfig.contact_phone}</p>}
                {footerConfig.contact_email && <p>Email: {footerConfig.contact_email}</p>}
                {footerConfig.address && <p>Địa chỉ: {footerConfig.address}</p>}
              </div>
            )}
            {socialLinks.length > 0 && (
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
            )}
          </div>

          {(footerColumns && footerColumns.length > 0
            ? [...footerColumns]
                .filter((c) => c.enabled)
                .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                .map((col) => ({
                  title: col.title,
                  links: [...(col.links || [])]
                    .filter((lk) => lk.enabled)
                    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
                }))
            : FOOTER_LINKS
          ).map((col) => (
            <div key={col.title}>
              <h4 className="text-[10px] tracking-widest text-gray-800 uppercase font-medium mb-4">
                {col.title}
              </h4>
              <ul className="space-y-3">
                {col.links.map((link) => (
                  <li key={`${link.label}-${link.href}`}>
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
          <p>© 2026 {storeName}. Mọi quyền được bảo lưu.</p>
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
