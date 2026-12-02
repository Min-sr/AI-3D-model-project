import { useEffect, useState } from 'react'
import { MARQUEE_ITEMS } from '@/constants/nav'
import { adminApi, type HomeFeedResponse } from '@/features/admin/services/adminApi'
import { mapApiProduct } from '@/features/products/services/productApi'
import { BrandStorySection } from '../components/BrandStorySection'
import { CategoriesGridSection } from '../components/CategoriesGridSection'
import { HeroSection } from '../components/HeroSection'
import { HomeProductCarousel } from '../components/HomeProductCarousel'
import { LookbookVideoSection, VideoModal } from '../components/LookbookVideoSection'
import { NewsletterSection } from '../components/NewsletterSection'
import { TechPromoSection } from '../components/TechPromoSection'

export function HomePage() {
  const [feed, setFeed] = useState<HomeFeedResponse | null>(null)
  const [videoOpen, setVideoOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    adminApi
      .getHomeFeed()
      .then((res) => {
        if (!cancelled) setFeed(res)
      })
      .catch((err) => {
        console.error('Lỗi tải dữ liệu trang chủ:', err)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const settings = feed?.settings
  const blocks = feed?.blocks || []
  const lookbook = settings?.appearance_lookbook

  return (
    <div className="overflow-x-clip">
      {/* Hero Slider */}
      <HeroSection
        onOpenVideo={() => setVideoOpen(true)}
        config={settings?.appearance_hero_slides}
      />

      {/* Marquee */}
      <div className="bg-[#7f0019] py-3 overflow-hidden select-none">
        <div className="flex whitespace-nowrap marquee-track">
          {MARQUEE_ITEMS.map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="inline-flex items-center gap-4 mx-6 text-[10px] font-semibold
                tracking-[0.2em] uppercase text-white/80"
            >
              {item}
              <span className="w-1 h-1 rounded-full bg-white/40 inline-block" />
            </span>
          ))}
        </div>
      </div>

      {/* Lưới danh mục Phong cách */}
      <CategoriesGridSection config={settings?.appearance_category_showcase} />

      {/* Các Block sản phẩm cấu hình động từ Admin (3–10 blocks) */}
      {blocks.map((block, idx) => (
        <HomeProductCarousel
          key={block.id || `${block.kind}-${idx}`}
          eyebrow={block.eyebrow}
          title={block.title}
          products={(block.products || []).map(mapApiProduct)}
          ctaText={block.cta_text || 'Xem thêm'}
          ctaLink={block.cta_link || '/products'}
          alternateBg={idx % 2 === 0}
        />
      ))}

      {/* Câu chuyện thương hiệu */}
      <BrandStorySection config={settings?.appearance_sections} skipFetch />

      {/* Video Lookbook */}
      <LookbookVideoSection
        onOpenVideo={() => setVideoOpen(true)}
        config={lookbook}
      />

      {/* AI + 3D promo */}
      <TechPromoSection config={settings?.appearance_tech_promo} />

      {/* Newsletter */}
      <NewsletterSection />

      {/* Video Modal */}
      <VideoModal
        open={videoOpen}
        onClose={() => setVideoOpen(false)}
        videoUrl={lookbook?.video_url}
        coverUrl={lookbook?.cover_image_url}
        title={lookbook?.title}
      />
    </div>
  )
}
