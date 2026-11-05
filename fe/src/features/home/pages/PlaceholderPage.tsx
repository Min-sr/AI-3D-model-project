import { Link, useLocation } from 'react-router-dom'

interface PlaceholderPageProps {
  title?: string
  description?: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  const { pathname } = useLocation()
  const heading =
    title ?? (pathname.replace(/^\//, '').replace(/-/g, ' ') || 'Trang')

  return (
    <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-20 min-h-[40vh] text-center">
      <p className="eyebrow mb-3">Sắp ra mắt</p>
      <h1 className="section-title capitalize mb-3">{heading}</h1>
      <p className="text-sm text-gray-400 mb-8 max-w-md mx-auto">
        {description ??
          'Trang này đang được hoàn thiện. Em có thể quay lại trang chủ để tiếp tục mua sắm.'}
      </p>
      <Link to="/" className="btn-primary">
        Về trang chủ
      </Link>
    </div>
  )
}
