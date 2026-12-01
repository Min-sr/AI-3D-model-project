import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Play } from 'lucide-react'
import { adminApi } from '@/features/admin/services/adminApi'

export type HeroSectionProps = {
  onOpenVideo?: () => void
}

export function HeroSection({ onOpenVideo }: HeroSectionProps) {
  const [banner, setBanner] = useState({
    eyebrow: 'Bộ sưu tập — Thu Đông 2026',
    title: 'Mặc đơn giản. Sống ý nghĩa.',
    description: 'Chất liệu tự nhiên. Cắt may tinh tế. Thiết kế cho mọi ngày, mọi người.',
    cta_text: 'Khám phá ngay',
    cta_link: '/category/new-arrivals',
    image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=85',
    enabled: true,
  })

  useEffect(() => {
    let cancelled = false
    adminApi
      .getPublicSettings()
      .then((res) => {
        if (cancelled || !res?.appearance_banner) return
        const b = res.appearance_banner
        setBanner((prev) => ({
          eyebrow: b.eyebrow || prev.eyebrow,
          title: b.title || prev.title,
          description: b.description || prev.description,
          cta_text: b.cta_text || prev.cta_text,
          cta_link: b.cta_link || prev.cta_link,
          image_url: b.image_url || prev.image_url,
          enabled: b.enabled ?? prev.enabled,
        }))
      })
      .catch(() => {
        // Giữ nguyên banner mặc định nếu API chưa sẵn sàng
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!banner.enabled) return null

  return (
    <section
      className="relative w-full overflow-hidden bg-gray-950"
      style={{ height: 'clamp(520px, 82vh, 820px)' }}
    >
      <img
        src={banner.image_url}
        alt={banner.title}
        className="absolute inset-0 w-full h-full object-cover opacity-75"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-gray-950/80 via-gray-950/30 to-transparent" />

      <div className="relative z-10 h-full flex items-end pb-16 md:pb-20">
        <div className="max-w-[1440px] w-full mx-auto px-6 md:px-10">
          <p className="eyebrow text-white/50 mb-4">{banner.eyebrow}</p>
          <h1 className="text-5xl md:text-7xl font-light text-white leading-[1.05] tracking-tight max-w-xl">
            {banner.title === 'Mặc đơn giản. Sống ý nghĩa.' ? (
              <>
                Mặc
                <br />
                <em className="not-italic text-[#7f0019]">đơn giản.</em>
                <br />
                Sống ý nghĩa.
              </>
            ) : (
              banner.title
            )}
          </h1>
          <p className="text-sm text-white/50 mt-5 leading-relaxed max-w-xs">
            {banner.description}
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link to={banner.cta_link} className="btn-primary">
              {banner.cta_text} <ArrowRight size={14} strokeWidth={2} />
            </Link>
            {onOpenVideo && (
              <button
                type="button"
                className="btn-ghost-white"
                onClick={onOpenVideo}
              >
                <Play size={13} strokeWidth={2} className="fill-current" />
                Xem video
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="absolute bottom-6 right-8 hidden md:block text-right z-10">
        <p className="text-[9px] tracking-[0.3em] text-white/30 uppercase">Scroll để khám phá</p>
        <div className="mt-2 w-px h-10 bg-gradient-to-b from-white/30 to-transparent ml-auto" />
      </div>
    </section>
  )
}
