import { Link } from 'react-router-dom'
import { ArrowRight, Box, Cpu } from 'lucide-react'
import type { SiteSettingsPayload } from '@/features/admin/services/adminApi'

const DEFAULT_AI_CARD = {
  enabled: true,
  badge: 'AI-Powered',
  title: 'AI Stylist',
  description:
    'Nhập vóc dáng & sở thích, AI tạo outfit hoàn chỉnh và tư vấn size từ bộ sưu tập của chúng tôi.',
  image_url: 'https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=900&q=80',
  cta_text: 'Khám phá ngay',
  cta_link: '/products',
}

const DEFAULT_TRYON_CARD = {
  enabled: true,
  badge: '3D Experience',
  title: '3D Try-On',
  description: 'Upload ảnh của bạn, trải nghiệm mô hình 3D trực quan ngay trên trình duyệt.',
  image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=80',
  cta_text: 'Xem bộ sưu tập',
  cta_link: '/products?filter=new',
}

export function TechPromoSection({
  config,
}: {
  config?: SiteSettingsPayload['appearance_tech_promo']
}) {
  if (config && config.enabled === false) return null

  const eyebrow = config?.eyebrow || 'Công nghệ thời trang'
  const heading = config?.heading || 'Trải nghiệm thế hệ tiếp theo'
  const aiCard = config?.ai_card || DEFAULT_AI_CARD
  const tryonCard = config?.tryon_card || DEFAULT_TRYON_CARD

  if (!aiCard.enabled && !tryonCard.enabled) return null

  return (
    <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-20">
      <div className="text-center mb-12">
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className="section-heading">{heading}</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {aiCard.enabled && (
          <div
            className="relative overflow-hidden bg-gray-900 group"
            style={{ aspectRatio: '3/2' }}
          >
            <img
              src={aiCard.image_url || DEFAULT_AI_CARD.image_url}
              alt={aiCard.title}
              className="absolute inset-0 w-full h-full object-cover opacity-40
                group-hover:opacity-50 transition-all duration-500 group-hover:scale-105"
            />
            <div className="relative z-10 h-full flex flex-col justify-end p-8 md:p-10">
              <div className="inline-flex items-center gap-2 mb-4">
                <Cpu size={14} strokeWidth={1.5} className="text-[#7f0019]" />
                <span className="text-[9px] font-semibold tracking-[0.25em] text-white/50 uppercase">
                  {aiCard.badge}
                </span>
              </div>
              <h3 className="text-2xl font-light text-white tracking-wide mb-2">
                {aiCard.title}
              </h3>
              <p className="text-xs text-white/60 leading-relaxed mb-6 max-w-xs">
                {aiCard.description}
              </p>
              <Link to={aiCard.cta_link || '/products'} className="btn-primary self-start">
                {aiCard.cta_text || 'Thử ngay'} <ArrowRight size={13} strokeWidth={2} />
              </Link>
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#7f0019]" />
          </div>
        )}

        {tryonCard.enabled && (
          <div
            className="relative overflow-hidden bg-gray-950 group"
            style={{ aspectRatio: '3/2' }}
          >
            <img
              src={tryonCard.image_url || DEFAULT_TRYON_CARD.image_url}
              alt={tryonCard.title}
              className="absolute inset-0 w-full h-full object-cover opacity-30
                group-hover:opacity-40 transition-opacity duration-500"
            />
            <div
              className="absolute inset-0 opacity-10"
              style={{
                backgroundImage:
                  'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }}
            />
            <div className="relative z-10 h-full flex flex-col justify-end p-8 md:p-10">
              <div className="inline-flex items-center gap-2 mb-4">
                <Box size={14} strokeWidth={1.5} className="text-white/40" />
                <span className="text-[9px] font-semibold tracking-[0.25em] text-white/50 uppercase">
                  {tryonCard.badge}
                </span>
              </div>
              <h3 className="text-2xl font-light text-white tracking-wide mb-2">
                {tryonCard.title}
              </h3>
              <p className="text-xs text-white/60 leading-relaxed mb-6 max-w-xs">
                {tryonCard.description}
              </p>
              <Link to={tryonCard.cta_link || '/products'} className="btn-ghost-white self-start">
                {tryonCard.cta_text || 'Trải nghiệm'} <ArrowRight size={13} strokeWidth={2} />
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
