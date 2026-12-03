import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { ArrowRight, Shield } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { ChatWidget } from '@/features/ai-assistant/components/ChatWidget'
import { useAuthStore } from '@/stores/authStore'

export function MainLayout() {
  const location = useLocation()
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role?.toLowerCase() === 'admin'
  const isAiStylistPage = location.pathname === '/ai-stylist'

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
  }, [location.pathname, location.search])

  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-clip">
      <Header />
      <main className={isAiStylistPage ? 'flex-1 min-w-0 flex flex-col' : 'flex-1 min-w-0'}>
        <Outlet />
      </main>
      {!isAiStylistPage && <Footer />}
      {!isAiStylistPage && <ChatWidget />}

      {isAdmin && (
        <div
          className="fixed bottom-4 left-4 right-4 sm:right-auto sm:bottom-5 sm:left-5 z-40 flex flex-wrap items-center gap-2 sm:gap-3 rounded-2xl sm:rounded-full bg-gray-950/95 px-4 py-2 text-xs sm:text-sm text-gray-100 shadow-2xl border border-white/15 backdrop-blur-md max-w-[calc(100vw-2rem)]"
          role="region"
          aria-label="Thanh điều hướng Admin"
        >
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/10 text-gray-200 shrink-0">
            <Shield size={13} />
          </span>
          <span className="whitespace-nowrap font-medium text-gray-200">
            Bạn đang xem với tư cách Admin
          </span>
          <span className="text-white/25">-</span>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 font-semibold text-white bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full transition-colors whitespace-nowrap"
          >
            Quay lại trang quản trị <ArrowRight size={13} />
          </Link>
        </div>
      )}
    </div>
  )
}
