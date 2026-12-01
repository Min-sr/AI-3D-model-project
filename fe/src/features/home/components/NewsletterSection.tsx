import { ArrowRight } from 'lucide-react'
import { useNewsletterForm } from '../hooks/useNewsletterForm'

export function NewsletterSection() {
  const { email, setEmail, submitting, feedback, isError, handleSubmit } = useNewsletterForm()

  return (
    <section className="border-t border-gray-100 bg-gray-50 py-16">
      <div className="max-lg mx-auto px-6 text-center" style={{ maxWidth: '32rem' }}>
        <p className="eyebrow mb-3">Newsletter</p>
        <h2 className="section-heading mb-4">Không bỏ lỡ điều gì</h2>
        <p className="text-sm text-gray-400 mb-8 leading-relaxed">
          Nhận thông báo hàng mới, ưu đãi độc quyền
          <br />
          và tips phối đồ từ AI Stylist.
        </p>
        <form className="flex" onSubmit={handleSubmit}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={submitting}
            placeholder="Email của bạn"
            className="flex-1 px-4 py-3.5 text-sm border border-gray-200 border-r-0
              bg-white outline-none focus:ring-1 focus:ring-[#7f0019]
              placeholder:text-gray-400 rounded-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={submitting}
            aria-label="Đăng ký nhận tin"
            className="btn-primary flex-shrink-0 px-5 disabled:opacity-60"
          >
            <ArrowRight size={15} strokeWidth={2} />
          </button>
        </form>
        {feedback && (
          <p
            className={`text-xs mt-3 ${
              isError ? 'text-[#7f0019]' : 'text-emerald-700'
            }`}
          >
            {feedback}
          </p>
        )}
      </div>
    </section>
  )
}
