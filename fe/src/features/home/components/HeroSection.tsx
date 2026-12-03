import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import {
  adminApi,
  type HeroSlideItem,
  type SiteSettingsPayload,
} from '@/features/admin/services/adminApi'

export type HeroSectionProps = {
  onOpenVideo?: () => void
  config?: SiteSettingsPayload['appearance_hero_slides']
}

const DEFAULT_SLIDE: HeroSlideItem = {
  id: 'default-1',
  enabled: true,
  media_type: 'image',
  media_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=1800&q=85',
  eyebrow: 'Bộ sưu tập — Thu Đông 2026',
  title: 'Mặc đơn giản. Sống ý nghĩa.',
  description: 'Chất liệu tự nhiên. Cắt may tinh tế. Thiết kế cho mọi ngày, mọi người.',
  cta_text: 'Khám phá ngay',
  cta_link: '/products?filter=new',
}

export function HeroSection({ onOpenVideo, config }: HeroSectionProps) {
  const [loadedCfg, setLoadedCfg] = useState<SiteSettingsPayload['appearance_hero_slides'] | null>(
    null
  )
  const [trackIdx, setTrackIdx] = useState(0)
  const [animate, setAnimate] = useState(true)

  useEffect(() => {
    if (config) return
    let cancelled = false
    adminApi
      .getPublicSettings()
      .then((res) => {
        if (cancelled || !res) return
        if (res.appearance_hero_slides?.slides?.length) {
          setLoadedCfg(res.appearance_hero_slides)
        } else if (res.appearance_banner) {
          const b = res.appearance_banner
          setLoadedCfg({
            enabled: b.enabled ?? true,
            autoplay: false,
            interval_seconds: 5,
            slides: [
              {
                id: 'legacy-1',
                enabled: b.enabled ?? true,
                media_type: 'image',
                media_url: b.image_url || DEFAULT_SLIDE.media_url,
                eyebrow: b.eyebrow || DEFAULT_SLIDE.eyebrow,
                title: b.title || DEFAULT_SLIDE.title,
                description: b.description || DEFAULT_SLIDE.description,
                cta_text: b.cta_text || DEFAULT_SLIDE.cta_text,
                cta_link: b.cta_link || DEFAULT_SLIDE.cta_link,
              },
            ],
          })
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [config])

  const effectiveCfg = config ?? loadedCfg
  const enabled = effectiveCfg?.enabled ?? true
  const rawSlides = (effectiveCfg?.slides || []).filter((s) => s.enabled && s.media_url)
  const slides = rawSlides.length > 0 ? rawSlides : [DEFAULT_SLIDE]

  const autoplay = Boolean(effectiveCfg?.autoplay)
  const rawInterval = Number(effectiveCfg?.interval_seconds || 5)
  const intervalSec = Math.min(15, Math.max(3, Number.isFinite(rawInterval) ? rawInterval : 5))
  const hasMultiple = slides.length > 1
  const renderedSlides = hasMultiple ? [...slides, slides[0]] : slides

  const goNext = () => {
    if (!hasMultiple) return
    setAnimate(true)
    setTrackIdx((prev) => (prev >= slides.length ? 1 : prev + 1))
  }

  useEffect(() => {
    if (!autoplay || !hasMultiple) return
    const id = window.setInterval(() => {
      setAnimate(true)
      setTrackIdx((prev) => (prev >= slides.length ? 1 : prev + 1))
    }, intervalSec * 1000)
    return () => window.clearInterval(id)
  }, [autoplay, intervalSec, hasMultiple, slides.length])

  // Khi trượt tới slide clone ở cuối (index = slides.length), reset tức thời về index 0 không animation để lặp 1 chiều mượt mà
  useEffect(() => {
    if (!hasMultiple || trackIdx !== slides.length) return
    const fallbackTimer = window.setTimeout(() => {
      setAnimate(false)
      setTrackIdx(0)
    }, 760)
    return () => window.clearTimeout(fallbackTimer)
  }, [hasMultiple, trackIdx, slides.length])

  useEffect(() => {
    if (animate) return
    let raf1 = 0
    let raf2 = 0
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setAnimate(true)
      })
    })
    return () => {
      window.cancelAnimationFrame(raf1)
      window.cancelAnimationFrame(raf2)
    }
  }, [animate])

  if (!enabled) return null

  const boundedTrackIdx = hasMultiple ? Math.min(trackIdx, slides.length) : 0
  const safeIdx = boundedTrackIdx % slides.length

  return (
    <section
      className="relative w-full overflow-hidden bg-gray-950"
      style={{ height: 'clamp(520px, 82vh, 820px)' }}
    >
      {/* Dải trượt ngang 1 chiều mượt mà (lặp vô hạn qua slide clone ở cuối) */}
      <div
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && hasMultiple && boundedTrackIdx === slides.length) {
            setAnimate(false)
            setTrackIdx(0)
          }
        }}
        className={`flex h-full w-full will-change-transform ${
          animate ? 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]' : 'transition-none'
        }`}
        style={{ transform: `translateX(-${boundedTrackIdx * 100}%)` }}
      >
        {renderedSlides.map((slide, idx) => {
          const isCurrent = idx === boundedTrackIdx
          const isVisualMatch = idx % slides.length === safeIdx
          return (
            <div
              key={`${slide.id}-${idx}`}
              aria-hidden={!isCurrent}
              className="relative w-full h-full shrink-0 overflow-hidden"
            >
              {slide.media_type === 'video' ? (
                <video
                  src={slide.media_url}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className={`absolute inset-0 w-full h-full object-cover opacity-75 ${
                    animate ? 'transition-transform duration-1000 ease-out' : 'transition-none'
                  } ${isVisualMatch ? 'scale-100' : 'scale-105'}`}
                />
              ) : (
                <img
                  src={slide.media_url}
                  alt={slide.title}
                  className={`absolute inset-0 w-full h-full object-cover opacity-75 ${
                    animate ? 'transition-transform duration-1000 ease-out' : 'transition-none'
                  } ${isVisualMatch ? 'scale-100' : 'scale-105'}`}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-r from-gray-950/80 via-gray-950/30 to-transparent" />

              <div
                className={`relative z-10 h-full flex items-end pb-16 md:pb-20 ${
                  animate ? 'transition-all duration-700 ease-out' : 'transition-none'
                } ${isVisualMatch ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
              >
                <div className="max-w-[1440px] w-full mx-auto px-6 md:px-10">
                  <p className="eyebrow text-white/50 mb-4">{slide.eyebrow}</p>
                  <h1 className="text-5xl md:text-7xl font-light text-white leading-[1.05] tracking-tight max-w-xl">
                    {slide.title === 'Mặc đơn giản. Sống ý nghĩa.' ? (
                      <>
                        Mặc
                        <br />
                        <em className="not-italic text-[#7f0019]">đơn giản.</em>
                        <br />
                        Sống ý nghĩa.
                      </>
                    ) : (
                      slide.title
                    )}
                  </h1>
                  <p className="text-sm text-white/60 mt-5 leading-relaxed max-w-sm">
                    {slide.description}
                  </p>
                  <div className="flex flex-wrap gap-3 mt-8">
                    <Link
                      to={slide.cta_link || '/products'}
                      tabIndex={isCurrent ? undefined : -1}
                      className="btn-primary"
                    >
                      {slide.cta_text || 'Khám phá ngay'} <ArrowRight size={14} strokeWidth={2} />
                    </Link>
                    {onOpenVideo && (
                      <button
                        type="button"
                        tabIndex={isCurrent ? undefined : -1}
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
            </div>
          )
        })}
      </div>

      {/* Điều khiển chuyển slide thủ công khi có nhiều hơn 1 slide */}
      {hasMultiple && (
        <>
          <button
            type="button"
            aria-label="Slide trước"
            onClick={() => {
              setAnimate(true)
              setTrackIdx((safeIdx - 1 + slides.length) % slides.length)
            }}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            type="button"
            aria-label="Slide tiếp theo"
            onClick={goNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight size={20} />
          </button>
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Chọn slide ${idx + 1}`}
                onClick={() => {
                  setAnimate(true)
                  setTrackIdx(idx)
                }}
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIdx ? 'w-7 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </>
      )}

      <div className="absolute bottom-6 right-8 hidden md:block text-right z-10">
        <p className="text-[9px] tracking-[0.3em] text-white/30 uppercase">Scroll để khám phá</p>
        <div className="mt-2 w-px h-10 bg-gradient-to-b from-white/30 to-transparent ml-auto" />
      </div>
    </section>
  )
}
