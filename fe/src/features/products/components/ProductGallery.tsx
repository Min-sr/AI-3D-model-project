import { useState } from 'react'

interface ProductGalleryProps {
  images: string[]
  name: string
  isNew?: boolean
  discount?: number | null
}

export function ProductGallery({ images, name, isNew, discount }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const safeImages = images.filter(Boolean)
  const currentImage = safeImages[activeIndex] || safeImages[0]

  return (
    <div className="space-y-3">
      <div className="aspect-[3/4] bg-gray-50 overflow-hidden relative">
        {currentImage ? (
          <img src={currentImage} alt={name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-gray-400">
            Chưa có hình ảnh
          </div>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {isNew && (
            <span className="text-[10px] tracking-widest px-2.5 py-1 bg-gray-900 text-white uppercase font-semibold">
              New
            </span>
          )}
          {discount !== null && discount !== undefined && (
            <span className="text-[10px] tracking-widest px-2.5 py-1 bg-[#7f0019] text-white uppercase font-semibold">
              -{discount}%
            </span>
          )}
        </div>
      </div>

      {safeImages.length > 1 && (
        <div className="grid grid-cols-5 gap-2">
          {safeImages.map((url, idx) => (
            <button
              key={`${url}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[3/4] overflow-hidden border transition-colors bg-gray-50 ${
                idx === activeIndex
                  ? 'border-[#7f0019] ring-1 ring-[#7f0019]'
                  : 'border-gray-200 hover:border-gray-400'
              }`}
              aria-label={`Xem ảnh ${idx + 1}`}
            >
              <img src={url} alt={`${name} - ${idx + 1}`} className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
