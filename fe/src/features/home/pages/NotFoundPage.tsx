import { Link } from 'react-router-dom'
import { ArrowLeft, SearchX, ShoppingBag } from 'lucide-react'

export function NotFoundPage() {
  return (
    <div className="min-h-[65vh] flex items-center justify-center px-6 py-20 bg-white">
      <div className="max-w-md w-full text-center">
        <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-gray-100 text-[#7f0019] flex items-center justify-center">
          <SearchX size={28} strokeWidth={1.5} />
        </div>
        <p className="text-[11px] font-semibold tracking-[0.25em] uppercase text-[#7f0019] mb-2">
          Lỗi 404
        </p>
        <h1 className="text-2xl sm:text-3xl font-light text-gray-900 mb-3">
          Không tìm thấy trang
        </h1>
        <p className="text-sm text-gray-500 leading-relaxed mb-8">
          Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi. Vui lòng quay lại trang chủ hoặc tiếp tục khám phá sản phẩm MUJI.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold uppercase tracking-wider bg-[#7f0019] text-white hover:bg-[#5c0013] transition-colors"
          >
            <ArrowLeft size={14} /> Về trang chủ
          </Link>
          <Link
            to="/products"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 text-xs font-semibold uppercase tracking-wider border border-gray-300 text-gray-800 hover:border-gray-900 transition-colors"
          >
            <ShoppingBag size={14} /> Xem sản phẩm
          </Link>
        </div>
      </div>
    </div>
  )
}
