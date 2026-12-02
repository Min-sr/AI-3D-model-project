import { Sparkles } from 'lucide-react'
import { ChatWidget } from '../components/ChatWidget'

export function AiStylistPage() {
  return (
    <div className="bg-[#f9f9f8] min-h-[calc(100vh-140px)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 text-center">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-[#7f0019]">
          <Sparkles size={12} /> AI-Powered Stylist
        </span>
        <h1 className="text-2xl sm:text-3xl font-light text-gray-900 mt-1.5">
          Trợ lý Phối đồ &amp; Tư vấn Size MUJI
        </h1>
        <p className="text-xs sm:text-sm text-gray-500 mt-2 max-w-xl mx-auto">
          Mô tả bối cảnh mặc, chất liệu mong muốn, ngân sách hoặc số đo cơ thể để AI gợi ý đúng sản phẩm đang còn hàng.
        </p>
      </div>

      <ChatWidget mode="page" />
    </div>
  )
}
