import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import {
  adminApi,
  type CategoryShowcaseItem,
  type SiteSettingsPayload,
} from '@/features/admin/services/adminApi'

const FALLBACK_ITEMS: CategoryShowcaseItem[] = [
  {
    id: 'cat-nu',
    category_slug: 'nu',
    enabled: true,
    eyebrow_label: 'Thanh lịch',
    title: 'Nữ',
    cta_text: 'Xem thêm',
    images: ['https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=900&q=80'],
    autoplay: false,
    interval_seconds: 5,
  },
  {
    id: 'cat-nam',
    category_slug: 'nam',
    enabled: true,
    eyebrow_label: 'Hiện đại',
    title: 'Nam',
    cta_text: 'Xem thêm',
    images: ['https://images.unsplash.com/photo-1490578474895-699cd4e2cf59?w=900&q=80'],
    autoplay: false,
    interval_seconds: 5,
  },
  {
    id: 'cat-phu-kien',
    category_slug: 'phu-kien',
    enabled: true,
    eyebrow_label: 'Hoàn thiện phong cách',
    title: 'Phụ Kiện',
    cta_text: 'Xem thêm',
    images: ['https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80'],
    autoplay: false,
    interval_seconds: 5,
  },
]

function ShowcaseTile({
  item,
  aspectRatio,
  className = '',
  largeTitle = false,
}: {
  item: CategoryShowcaseItem
  aspectRatio: string
  className?: string
  largeTitle?: boolean
}) {
  const images = item.images.filter(Boolean)
  const [imgIdx, setImgIdx] = useState(0)
  const [animate, setAnimate] = useState(true)
  const hasMultiple = images.length > 1
  const renderedImages = hasMultiple ? [...images, images[0]] : images

  useEffect(() => {
    if (!item.autoplay || !hasMultiple) return
    const rawSec = Number(item.interval_seconds || 5)
    const sec = Math.min(15, Math.max(3, Number.isFinite(rawSec) ? rawSec : 5))
    const timer = window.setInterval(() => {
      setAnimate(true)
      setImgIdx((prev) => (prev >= images.length ? 1 : prev + 1))
    }, sec * 1000)
    return () => window.clearInterval(timer)
  }, [item.autoplay, item.interval_seconds, hasMultiple, images.length])

  useEffect(() => {
    if (!hasMultiple || imgIdx !== images.length) return
    const fallbackTimer = window.setTimeout(() => {
      setAnimate(false)
      setImgIdx(0)
    }, 760)
    return () => window.clearTimeout(fallbackTimer)
  }, [hasMultiple, imgIdx, images.length])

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

  const boundedIdx = hasMultiple ? Math.min(imgIdx, images.length) : 0

  return (
    <Link
      to={`/category/${item.category_slug}`}
      className={`group relative overflow-hidden bg-gray-100 block ${className}`}
      style={{ aspectRatio }}
    >
      {renderedImages.length > 0 && (
        <div
          onTransitionEnd={(e) => {
            if (e.target === e.currentTarget && hasMultiple && boundedIdx === images.length) {
              setAnimate(false)
              setImgIdx(0)
            }
          }}
          className={`flex w-full h-full will-change-transform ${
            animate ? 'transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]' : 'transition-none'
          }`}
          style={{ transform: `translateX(-${boundedIdx * 100}%)` }}
        >
          {renderedImages.map((src, idx) => (
            <img
              key={`${src}-${idx}`}
              src={src}
              alt={item.title}
              className="w-full h-full shrink-0 object-cover group-hover:scale-105 transition-transform duration-700"
            />
          ))}
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
      <div className="absolute bottom-5 left-5">
        {item.eyebrow_label && (
          <p className="text-[9px] tracking-widest text-white/60 uppercase mb-1">
            {item.eyebrow_label}
          </p>
        )}
        <h3
          className={`${
            largeTitle ? 'text-2xl' : 'text-xl'
          } font-light text-white tracking-wide`}
        >
          {item.title}
        </h3>
        {item.cta_text && (
          <span className="inline-flex items-center gap-1 text-[10px] text-white/75 mt-2">
            {item.cta_text} <ArrowUpRight size={11} strokeWidth={1.5} />
          </span>
        )}
      </div>
    </Link>
  )
}

export function CategoriesGridSection({
  config,
}: {
  config?: SiteSettingsPayload['appearance_category_showcase']
}) {
  const [loadedCfg, setLoadedCfg] = useState<
    SiteSettingsPayload['appearance_category_showcase'] | null
  >(null)

  useEffect(() => {
    if (config) return
    let cancelled = false
    adminApi
      .getPublicSettings()
      .then((res) => {
        if (!cancelled && res?.appearance_category_showcase) {
          setLoadedCfg(res.appearance_category_showcase)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [config])

  const effective = config ?? loadedCfg
  if (effective && effective.enabled === false) return null

  const items = (effective?.items?.length ? effective.items : FALLBACK_ITEMS).filter(
    (it) => it.enabled
  )
  if (items.length === 0) return null

  const eyebrow = effective?.eyebrow || 'Danh mục'
  const heading = effective?.heading || 'Phong cách của bạn'

  return (
    <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-16">
      <div className="flex items-end justify-between mb-8">
        <div>
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h2 className="section-heading">{heading}</h2>
        </div>
      </div>

      {items.length === 3 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <ShowcaseTile
            item={items[0]}
            aspectRatio="2/3"
            className="col-span-1"
            largeTitle
          />
          <div className="col-span-1 md:col-span-2 grid grid-rows-2 gap-3">
            <ShowcaseTile item={items[1]} aspectRatio="16/7" />
            <ShowcaseTile item={items[2]} aspectRatio="16/7" />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {items.map((it) => (
            <ShowcaseTile key={it.id} item={it} aspectRatio="4/5" largeTitle />
          ))}
        </div>
      )}
    </section>
  )
}
