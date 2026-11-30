import { Link } from 'react-router-dom'
import { ArrowRight, Play } from 'lucide-react'

export type HeroSectionProps = {
  onOpenVideo?: () => void
}

export function HeroSection({ onOpenVideo }: HeroSectionProps) {
  return (
    <section
      className="relative w-full overflow-hidden bg-gray-950"
      style={{ height: 'clamp(520px, 82vh, 820px)' }}
    >
      <img
        src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=85"
        alt="MUJI Thu Đông 2026"
        className="absolute inset-0 w-full h-full object-cover opacity-75"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-gray-950/80 via-gray-950/30 to-transparent" />

      <div className="relative z-10 h-full flex items-end pb-16 md:pb-20">
        <div className="max-w-[1440px] w-full mx-auto px-6 md:px-10">
          <p className="eyebrow text-white/50 mb-4">Bộ sưu tập — Thu Đông 2026</p>
          <h1 className="text-5xl md:text-7xl font-light text-white leading-[1.05] tracking-tight max-w-xl">
            Mặc
            <br />
            <em className="not-italic text-[#7f0019]">đơn giản.</em>
            <br />
            Sống ý nghĩa.
          </h1>
          <p className="text-sm text-white/50 mt-5 leading-relaxed max-w-xs">
            Chất liệu tự nhiên. Cắt may tinh tế.
            <br />
            Thiết kế cho mọi ngày, mọi người.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link to="/category/new-arrivals" className="btn-primary">
              Khám phá ngay <ArrowRight size={14} strokeWidth={2} />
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
