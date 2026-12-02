import { Link, Outlet } from 'react-router-dom'
import { ArrowRight, Shield } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { ChatWidget } from '@/features/ai-assistant/components/ChatWidget'
import { useAuthStore } from '@/stores/authStore'

export function MainLayout() {
  const user = useAuthStore((s) => s.user)
  const isAdmin = user?.role?.toLowerCase() === 'admin'

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ChatWidget />

      {isAdmin && (
        <div
          className="fixed bottom-5 left-5 z-50 flex items-center gap-3 rounded-full bg-gray-950/95 px-4 py-2 text-xs sm:text-sm text-gray-100 shadow-2xl border border-white/15 backdrop-blur-md"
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
