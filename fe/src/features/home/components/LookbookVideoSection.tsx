import { Play, X } from 'lucide-react'

interface LookbookVideoSectionProps {
  onOpenVideo: () => void
}

export function LookbookVideoSection({ onOpenVideo }: LookbookVideoSectionProps) {
  return (
    <section className="relative overflow-hidden bg-gray-950 py-0">
      <button
        type="button"
        className="relative w-full cursor-pointer group text-left"
        style={{ aspectRatio: '16/7' }}
        onClick={onOpenVideo}
      >
        <img
          src="https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1800&q=85"
          alt="Video lookbook"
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
              Lookbook
            </p>
            <h3 className="text-2xl md:text-3xl font-light text-white tracking-wide">
              Thu Đông 2026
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
}

export function VideoModal({ open, onClose }: VideoModalProps) {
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
        <div className="w-full h-full flex items-center justify-center">
          <p className="text-white/30 text-sm">[ Video placeholder ]</p>
        </div>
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
