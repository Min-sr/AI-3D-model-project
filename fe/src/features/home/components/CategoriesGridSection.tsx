import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export function CategoriesGridSection() {
  return (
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
            <p className="text-[9px] tracking-widest text-white/50 uppercase mb-1">
              Thanh lịch
            </p>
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
              <p className="text-[9px] tracking-widest text-white/50 uppercase mb-1">
                Hiện đại
              </p>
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
              <h3 className="text-xl font-light text-white tracking-wide">
                Phụ Kiện
              </h3>
            </div>
          </Link>
        </div>
      </div>
    </section>
  )
}
