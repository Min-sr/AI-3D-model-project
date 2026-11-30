import { Link } from 'react-router-dom'
import { ArrowRight, Cpu, Box } from 'lucide-react'

export function TechPromoSection() {
  return (
    <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-20">
      <div className="text-center mb-12">
        <p className="eyebrow mb-3">Công nghệ thời trang</p>
        <h2 className="section-heading">Trải nghiệm thế hệ tiếp theo</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* AI Stylist */}
        <div
          className="relative overflow-hidden bg-gray-900 group"
          style={{ aspectRatio: '3/2' }}
        >
          <img
            src="https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=900&q=80"
            alt="AI Stylist"
            className="absolute inset-0 w-full h-full object-cover opacity-40
              group-hover:opacity-50 transition-all duration-500 group-hover:scale-105"
          />
          <div className="relative z-10 h-full flex flex-col justify-end p-8 md:p-10">
            <div className="inline-flex items-center gap-2 mb-4">
              <Cpu size={14} strokeWidth={1.5} className="text-[#7f0019]" />
              <span className="text-[9px] font-semibold tracking-[0.25em] text-white/50 uppercase">
                AI-Powered
              </span>
            </div>
            <h3 className="text-2xl font-light text-white tracking-wide mb-2">
              AI Stylist
            </h3>
            <p className="text-xs text-white/50 leading-relaxed mb-6 max-w-xs">
              Nhập vóc dáng &amp; sở thích, AI tạo outfit hoàn chỉnh từ bộ sưu tập
              của chúng tôi.
            </p>
            <Link to="/category/ai-stylist" className="btn-primary self-start">
              Thử ngay <ArrowRight size={13} strokeWidth={2} />
            </Link>
          </div>
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#7f0019]" />
        </div>

        {/* 3D Try-On */}
        <div
          className="relative overflow-hidden bg-gray-950 group"
          style={{ aspectRatio: '3/2' }}
        >
          <img
            src="https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=80"
            alt="3D Try-On"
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
                3D Experience
              </span>
            </div>
            <h3 className="text-2xl font-light text-white tracking-wide mb-2">
              3D Try-On
            </h3>
            <p className="text-xs text-white/50 leading-relaxed mb-6 max-w-xs">
              Upload ảnh của bạn, thử đồ bằng avatar 3D ngay trên trình duyệt —
              không cần app.
            </p>
            <Link to="/category/3d-tryon" className="btn-ghost-white self-start">
              Trải nghiệm <ArrowRight size={13} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
