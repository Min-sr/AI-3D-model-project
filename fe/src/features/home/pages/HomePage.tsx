import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { ProductGrid } from '@/features/products'
import { fetchFeaturedProducts } from '@/features/products'
import type { Product } from '@/features/products/types/product.types'
import { MARQUEE_ITEMS } from '@/constants/nav'
import { HeroSection } from '../components/HeroSection'
import { CategoriesGridSection } from '../components/CategoriesGridSection'
import { BrandStorySection } from '../components/BrandStorySection'
import { LookbookVideoSection, VideoModal } from '../components/LookbookVideoSection'
import { TechPromoSection } from '../components/TechPromoSection'
import { NewsletterSection } from '../components/NewsletterSection'

export function HomePage() {
  const [products, setProducts] = useState<Product[]>([])
  const [videoOpen, setVideoOpen] = useState(false)

  useEffect(() => {
    void fetchFeaturedProducts().then(setProducts)
  }, [])

  return (
    <div className="overflow-x-hidden">
      {/* Hero */}
      <HeroSection onOpenVideo={() => setVideoOpen(true)} />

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

      {/* Lưới danh mục */}
      <CategoriesGridSection />

      {/* Sản phẩm nổi bật */}
      <section className="bg-gray-50 py-16">
        <div className="max-w-[1440px] mx-auto px-6 md:px-10">
          <div className="flex items-end justify-between mb-10">
            <div>
              <p className="eyebrow mb-2">Nổi bật tuần này</p>
              <h2 className="section-heading">Bán chạy nhất</h2>
            </div>
            <Link
              to="/category/all"
              className="hidden md:inline-flex items-center gap-1.5 text-[11px] font-semibold
                tracking-wider uppercase text-gray-900 hover:text-[#7f0019]
                transition-colors border-b border-gray-300 hover:border-[#7f0019] pb-0.5"
            >
              Tất cả <ArrowRight size={12} strokeWidth={2} />
            </Link>
          </div>

          <ProductGrid products={products} />

          <div className="flex justify-center mt-10 md:hidden">
            <Link to="/category/all" className="btn-ghost">
              Xem tất cả <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </section>

      {/* Câu chuyện thương hiệu */}
      <BrandStorySection />

      {/* Video Lookbook */}
      <LookbookVideoSection onOpenVideo={() => setVideoOpen(true)} />

      {/* AI + 3D promo */}
      <TechPromoSection />

      {/* Newsletter */}
      <NewsletterSection />

      {/* Video Modal */}
      <VideoModal open={videoOpen} onClose={() => setVideoOpen(false)} />
    </div>
  )
}
