import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { adminApi } from '@/features/admin/services/adminApi'

const DEFAULT_TITLE = 'Thiết kế từ sự tối giản'
const DEFAULT_CONTENT =
  'MUJI ra đời từ triết lý "Vô danh phẩm chất" — sản phẩm không cần nhãn hiệu phô trương để chứng minh giá trị. Chúng tôi tin rằng vẻ đẹp thật sự nằm ở chất liệu tự nhiên, đường may tỉ mỉ và sự thoải mái trong từng khoảnh khắc.'

export function BrandStorySection() {
  const [section, setSection] = useState({
    section_title: DEFAULT_TITLE,
    section_content: DEFAULT_CONTENT,
    enabled: true,
  })

  useEffect(() => {
    let cancelled = false
    adminApi
      .getPublicSettings()
      .then((res) => {
        if (cancelled || !res?.appearance_sections) return
        const s = res.appearance_sections
        setSection((prev) => ({
          section_title: s.section_title || prev.section_title,
          section_content: s.section_content || prev.section_content,
          enabled: s.enabled ?? prev.enabled,
        }))
      })
      .catch(() => {
        // Giữ nội dung mặc định nếu API chưa sẵn sàng
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (!section.enabled) return null

  return (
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
            {section.section_title === DEFAULT_TITLE ? (
              <>
                Thiết kế từ
                <br />
                <span className="italic">sự tối giản</span>
              </>
            ) : (
              section.section_title
            )}
          </h2>
          <p className="text-sm text-gray-500 mt-6 leading-[1.9] whitespace-pre-line">
            {section.section_content}
          </p>
          {section.section_content === DEFAULT_CONTENT && (
            <p className="text-sm text-gray-500 mt-4 leading-[1.9]">
              Mỗi sản phẩm đều được chọn lọc kỹ càng — để bạn mặc ít hơn, nhưng mặc
              đúng hơn.
            </p>
          )}
          <Link to="/about" className="btn-ghost mt-10 self-start">
            Câu chuyện của chúng tôi <ArrowRight size={14} strokeWidth={2} />
          </Link>
        </div>
      </div>
    </section>
  )
}
