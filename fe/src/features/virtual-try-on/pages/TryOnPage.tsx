import { Link } from 'react-router-dom'
import { Box, Ruler, ShoppingBag, Sparkles } from 'lucide-react'

export function TryOnPage() {
  return (
    <div className="min-h-[70vh] bg-white px-4 sm:px-6 md:px-10 py-14">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-10">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f0019]">
            <Box size={12} /> 3D Virtual Try-On · Sẵn sàng Phase 3
          </span>
          <h1 className="text-2xl sm:text-3xl font-light text-gray-900 mt-2">
            Phòng Thử Đồ 3D Trực Quan
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-2 max-w-2xl mx-auto leading-relaxed">
            Khu vực hiển thị component <code className="px-1.5 py-0.5 bg-gray-100 rounded text-gray-800">TryOnViewer</code> (Avatar 3D theo BMI + gắn mẫu áo <code>.glb</code> theo bone + xoay 360° + badge tư vấn Size).
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50/70 p-8 sm:p-12 text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-white border border-gray-200 flex items-center justify-center text-[#7f0019] shadow-xs">
            <Box size={28} strokeWidth={1.5} />
          </div>
          <h2 className="text-base sm:text-lg font-medium text-gray-900 mb-2">
            Khung Try-On 3D đang chờ nạp tài nguyên Avatar &amp; Quần áo (.glb)
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 max-w-lg mx-auto mb-6 leading-relaxed">
            Backend đã hỗ trợ upload và trả về <code className="px-1 bg-white border border-gray-200 rounded">glb_url</code> cho từng sản phẩm. Sang Phase 3 sẽ tích hợp Three.js &amp; React Three Fiber ngay tại đây.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto mb-8 text-left">
            <div className="bg-white border border-gray-200 rounded-lg p-3.5">
              <p className="text-xs font-semibold text-gray-900 flex items-center gap-1.5">
                <Ruler size={14} className="text-[#7f0019]" /> Avatar theo BMI
              </p>
              <p className="text-[11px] text-gray-500 mt-1">Tự chọn dáng người slim / normal / plus.</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-3.5">
              <p className="text-xs font-semibold text-gray-900 flex items-center gap-1.5">
                <Box size={14} className="text-[#7f0019]" /> Gắn đồ theo Bone
              </p>
              <p className="text-[11px] text-gray-500 mt-1">Áo <code>.glb</code> gắn vào spine / chest và xoay 360°.</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-3.5">
              <p className="text-xs font-semibold text-gray-900 flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#7f0019]" /> Gợi ý Size tức thì
              </p>
              <p className="text-[11px] text-gray-500 mt-1">Kết nối API Size Advisor hiện badge Chật / Vừa / Rộng.</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              to="/products"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider bg-[#7f0019] text-white hover:bg-[#5c0013] transition-colors"
            >
              <ShoppingBag size={14} /> Xem sản phẩm cửa hàng
            </Link>
            <Link
              to="/ai-stylist"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider border border-gray-300 bg-white text-gray-800 hover:border-gray-900 transition-colors"
            >
              <Sparkles size={14} /> Thử AI Stylist
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
