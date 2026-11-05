import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Cpu, Box, Play, ArrowUpRight, X } from 'lucide-react'
import { ProductGrid } from '@/features/products'
import { fetchFeaturedProducts } from '@/features/products'
import type { Product } from '@/features/products/types/product.types'
import { MARQUEE_ITEMS } from '@/constants/nav'

export function HomePage() {
  const [products, setProducts] = useState<Product[]>([])
  const [videoOpen, setVideoOpen] = useState(false)

  useEffect(() => {
    void fetchFeaturedProducts().then(setProducts)
  }, [])

  return (
    <div className="overflow-x-hidden">
      {/* Hero */}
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
              <button type="button" className="btn-ghost-white" onClick={() => setVideoOpen(true)}>
                <Play size={13} strokeWidth={2} className="fill-current" />
                Xem video
              </button>
            </div>
          </div>
        </div>

        <div className="absolute bottom-6 right-8 hidden md:block text-right z-10">
          <p className="text-[9px] tracking-[0.3em] text-white/30 uppercase">Scroll để khám phá</p>
          <div className="mt-2 w-px h-10 bg-gradient-to-b from-white/30 to-transparent ml-auto" />
        </div>
      </section>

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

      {/* Categories */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-16">
        <div className="flex items-end justify-between mb-8">
          <div>
            <p className="eyebrow mb-2">Danh mục</p>
            <h2 className="section-heading">Phong cách của bạn</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <Link
            to="/category/nu"
            className="group relative col-span-1 overflow-hidden bg-gray-100"
            style={{ aspectRatio: '2/3' }}
          >
            <img
              src="https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=900&q=80"
              alt="Nữ"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
            <div className="absolute bottom-5 left-5">
              <p className="text-[9px] tracking-widest text-white/50 uppercase mb-1">Thanh lịch</p>
              <h3 className="text-2xl font-light text-white tracking-wide">Nữ</h3>
              <span className="inline-flex items-center gap-1 text-[10px] text-white/60 mt-2">
                Xem thêm <ArrowUpRight size={11} strokeWidth={1.5} />
              </span>
            </div>
          </Link>

          <div className="col-span-1 md:col-span-2 grid grid-rows-2 gap-3">
            <Link
              to="/category/nam"
              className="group relative overflow-hidden bg-gray-100"
              style={{ aspectRatio: '16/7' }}
            >
              <img
                src="https://images.unsplash.com/photo-1490578474895-699cd4e2cf59?w=900&q=80"
                alt="Nam"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/50 via-black/10 to-transparent" />
              <div className="absolute bottom-5 left-5">
                <p className="text-[9px] tracking-widest text-white/50 uppercase mb-1">Hiện đại</p>
                <h3 className="text-xl font-light text-white tracking-wide">Nam</h3>
              </div>
            </Link>

            <Link
              to="/category/phu-kien"
              className="group relative overflow-hidden bg-gray-900"
              style={{ aspectRatio: '16/7' }}
            >
              <img
                src="https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=900&q=80"
                alt="Phụ kiện"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-80"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/50 to-transparent" />
              <div className="absolute bottom-5 left-5">
                <p className="text-[9px] tracking-widest text-white/50 uppercase mb-1">
                  Hoàn thiện phong cách
                </p>
                <h3 className="text-xl font-light text-white tracking-wide">Phụ Kiện</h3>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Featured */}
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

      {/* Brand story */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-20">
        <div className="grid md:grid-cols-2 gap-12 md:gap-20 items-center">
          <div className="relative overflow-hidden" style={{ aspectRatio: '4/5' }}>
            <img
              src="https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=900&q=80"
              alt="Về MUJI"
              className="w-full h-full object-cover"
            />
            <div className="absolute bottom-0 left-0 w-1 h-24 bg-[#7f0019]" />
          </div>
          <div className="flex flex-col justify-center">
            <p className="eyebrow mb-4">Về chúng tôi</p>
            <h2 className="text-3xl md:text-4xl font-light text-gray-900 leading-tight tracking-tight">
              Thiết kế từ
              <br />
              <span className="italic">sự tối giản</span>
            </h2>
            <p className="text-sm text-gray-500 mt-6 leading-[1.9]">
              MUJI ra đời từ triết lý &quot;Vô danh phẩm chất&quot; — sản phẩm không cần nhãn hiệu
              phô trương để chứng minh giá trị. Chúng tôi tin rằng vẻ đẹp thật sự nằm ở chất liệu
              tự nhiên, đường may tỉ mỉ và sự thoải mái trong từng khoảnh khắc.
            </p>
            <p className="text-sm text-gray-500 mt-4 leading-[1.9]">
              Mỗi sản phẩm đều được chọn lọc kỹ càng — để bạn mặc ít hơn, nhưng mặc đúng hơn.
            </p>
            <Link to="/about" className="btn-ghost mt-10 self-start">
              Câu chuyện của chúng tôi <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </div>
        </div>
      </section>

      {/* Video showcase */}
      <section className="relative overflow-hidden bg-gray-950 py-0">
        <button
          type="button"
          className="relative w-full cursor-pointer group text-left"
          style={{ aspectRatio: '16/7' }}
          onClick={() => setVideoOpen(true)}
        >
          <img
            src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800&q=85"
            alt="Video lookbook"
            className="w-full h-full object-cover opacity-60 group-hover:opacity-70 transition-opacity duration-500"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-5">
            <span
              className="w-16 h-16 rounded-full border-2 border-white/70 flex items-center justify-center
                bg-white/10 backdrop-blur-sm group-hover:bg-white/20 transition-colors"
            >
              <Play size={22} strokeWidth={0} className="fill-white ml-1" />
            </span>
            <div className="text-center">
              <p className="text-[10px] tracking-[0.3em] text-white/50 uppercase mb-1">Lookbook</p>
              <h3 className="text-2xl md:text-3xl font-light text-white tracking-wide">
                Thu Đông 2026
              </h3>
            </div>
          </div>
        </button>
      </section>

      {/* AI + 3D promo */}
      <section className="max-w-[1440px] mx-auto px-6 md:px-10 py-20">
        <div className="text-center mb-12">
          <p className="eyebrow mb-3">Công nghệ thời trang</p>
          <h2 className="section-heading">Trải nghiệm thế hệ tiếp theo</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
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
              <h3 className="text-2xl font-light text-white tracking-wide mb-2">AI Stylist</h3>
              <p className="text-xs text-white/50 leading-relaxed mb-6 max-w-xs">
                Nhập vóc dáng & sở thích, AI tạo outfit hoàn chỉnh từ bộ sưu tập của chúng tôi.
              </p>
              <Link to="/category/ai-stylist" className="btn-primary self-start">
                Thử ngay <ArrowRight size={13} strokeWidth={2} />
              </Link>
            </div>
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#7f0019]" />
          </div>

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
              <h3 className="text-2xl font-light text-white tracking-wide mb-2">3D Try-On</h3>
              <p className="text-xs text-white/50 leading-relaxed mb-6 max-w-xs">
                Upload ảnh của bạn, thử đồ bằng avatar 3D ngay trên trình duyệt — không cần app.
              </p>
              <Link to="/category/3d-tryon" className="btn-ghost-white self-start">
                Trải nghiệm <ArrowRight size={13} strokeWidth={2} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="border-t border-gray-100 bg-gray-50 py-16">
        <div className="max-w-lg mx-auto px-6 text-center">
          <p className="eyebrow mb-3">Newsletter</p>
          <h2 className="section-heading mb-4">Không bỏ lỡ điều gì</h2>
          <p className="text-sm text-gray-400 mb-8 leading-relaxed">
            Nhận thông báo hàng mới, ưu đãi độc quyền
            <br />
            và tips phối đồ từ AI Stylist.
          </p>
          <form className="flex" onSubmit={(e) => e.preventDefault()}>
            <input
              type="email"
              placeholder="Email của bạn"
              className="flex-1 px-4 py-3.5 text-sm border border-gray-200 border-r-0
                bg-white outline-none focus:ring-1 focus:ring-[#7f0019]
                placeholder:text-gray-400 rounded-none"
            />
            <button type="submit" className="btn-primary flex-shrink-0 px-5">
              <ArrowRight size={15} strokeWidth={2} />
            </button>
          </form>
        </div>
      </section>

      {videoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4"
          onClick={() => setVideoOpen(false)}
          onKeyDown={(e) => e.key === 'Escape' && setVideoOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative w-full max-w-4xl aspect-video bg-black"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full h-full flex items-center justify-center">
              <p className="text-white/30 text-sm">[ Video placeholder ]</p>
            </div>
            <button
              type="button"
              className="absolute -top-10 right-0 text-white/60 hover:text-white transition-colors"
              onClick={() => setVideoOpen(false)}
              aria-label="Đóng"
            >
              <X size={22} strokeWidth={1.5} />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
