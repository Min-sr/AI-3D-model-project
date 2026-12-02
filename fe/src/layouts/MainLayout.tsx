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
          className="fixed bottom-5 left-5 z-50 flex items-center gap-2.5 rounded-full bg-gray-900/95 px-4 py-2.5 text-xs sm:text-sm text-white shadow-xl border border-white/15 backdrop-blur-sm"
          role="region"
          aria-label="Thanh điều hướng Admin"
        >
          <Shield size={15} className="text-amber-300 shrink-0" />
          <span className="whitespace-nowrap">Bạn đang xem với tư cách Admin</span>
          <span className="text-white/40">-</span>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2 whitespace-nowrap"
          >
            Quay lại trang quản trị <ArrowRight size={14} />
          </Link>
        </div>
      )}
    </div>
  )
}
