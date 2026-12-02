import { Play, X } from 'lucide-react'
import type { SiteSettingsPayload } from '@/features/admin/services/adminApi'

interface LookbookVideoSectionProps {
  onOpenVideo: () => void
  config?: SiteSettingsPayload['appearance_lookbook']
}

export function LookbookVideoSection({ onOpenVideo, config }: LookbookVideoSectionProps) {
  if (config && config.enabled === false) return null

  const eyebrow = config?.eyebrow || 'Lookbook'
  const title = config?.title || 'Thu Đông 2026'
  const cover =
    config?.cover_image_url ||
    'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800&q=85'

  return (
    <section className="relative overflow-hidden bg-gray-950 py-0">
      <button
        type="button"
        className="relative w-full cursor-pointer group text-left"
        style={{ aspectRatio: '16/7' }}
        onClick={onOpenVideo}
      >
        <img
          src={cover}
          alt={title}
          className="w-full h-full object-cover opacity-60 group-hover:opacity-70 transition-opacity duration-500"
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5">
          <span
            className="w-16 h-16 rounded-full border-2 border-white/70 flex items-center justify-center
              bg-white/10 backdrop-blur-sm group-hover:bg-white/20 transition-colors"
          >
            <Play size={22} strokeWidth={0} className="fill-white ml-1" />
          </span>
          <div className="text-center">
            <p className="text-[10px] tracking-[0.3em] text-white/50 uppercase mb-1">
              {eyebrow}
            </p>
            <h3 className="text-2xl md:text-3xl font-light text-white tracking-wide">
              {title}
            </h3>
          </div>
        </div>
      </button>
    </section>
  )
}

interface VideoModalProps {
  open: boolean
  onClose: () => void
  videoUrl?: string
  coverUrl?: string
  title?: string
}

export function VideoModal({ open, onClose, videoUrl, coverUrl, title }: VideoModalProps) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-4"
      onClick={onClose}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-4xl aspect-video bg-black"
        onClick={(e) => e.stopPropagation()}
      >
        {videoUrl ? (
          <video
            src={videoUrl}
            poster={coverUrl || undefined}
            controls
            autoPlay
            playsInline
            className="w-full h-full object-contain bg-black"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-center px-6">
            {coverUrl && (
              <img
                src={coverUrl}
                alt={title || 'Lookbook'}
                className="max-h-[75%] object-contain opacity-80 mb-2"
              />
            )}
            <p className="text-white/50 text-xs">
              Admin chưa upload video Lookbook trong trang Giao diện website.
            </p>
          </div>
        )}
        <button
          type="button"
          className="absolute -top-10 right-0 text-white/60 hover:text-white transition-colors"
          onClick={onClose}
          aria-label="Đóng"
        >
          <X size={22} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  )
}
