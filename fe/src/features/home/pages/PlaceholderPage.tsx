import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { adminApi, type CmsPageItem } from '@/features/admin/services/adminApi'

interface PlaceholderPageProps {
  title?: string
  description?: string
}

export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  const { pathname } = useLocation()
  const slug = pathname.replace(/^\//, '').trim()
  const heading = title ?? (slug.replace(/-/g, ' ') || 'Trang')

  const [cmsPage, setCmsPage] = useState<CmsPageItem | null>(null)
  const [loadedSlug, setLoadedSlug] = useState<string>('')

  useEffect(() => {
    if (!slug) return
    let cancelled = false
    adminApi
      .getPageBySlug(slug)
      .then((page) => {
        if (!cancelled) {
          setCmsPage(page)
          setLoadedSlug(slug)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCmsPage(null)
          setLoadedSlug(slug)
        }
      })
    return () => {
      cancelled = true
    }
  }, [slug])

  if (cmsPage && loadedSlug === slug) {
    return (
      <div className="max-w-[900px] mx-auto px-6 md:px-10 py-16 min-h-[45vh]">
        <p className="eyebrow mb-3">MUJI Style VN</p>
        <h1 className="section-title mb-6">{cmsPage.title}</h1>
        <div className="text-sm text-gray-600 leading-relaxed whitespace-pre-line mb-10">
          {cmsPage.content}
        </div>
        <Link to="/" className="btn-ghost">
          ← Về trang chủ
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-20 min-h-[40vh] text-center">
      <p className="eyebrow mb-3">Sắp ra mắt</p>
      <h1 className="section-title capitalize mb-3">{heading}</h1>
      <p className="text-sm text-gray-400 mb-8 max-w-md mx-auto">
        {description ??
          'Trang này đang được hoàn thiện. Bạn có thể quay lại trang chủ để tiếp tục mua sắm.'}
      </p>
      <Link to="/" className="btn-primary">
        Về trang chủ
      </Link>
    </div>
  )
}
