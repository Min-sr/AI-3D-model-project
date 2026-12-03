import { useState } from 'react'
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2, Video } from 'lucide-react'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import { CustomSelect } from '@/components/ui/CustomSelect'
import {
  type CategoryItem,
  type CategoryShowcaseItem,
  type CmsPageItem,
  type CollectionSummaryItem,
  type FooterColumnConfig,
  type HeroSlideItem,
  type HomeBlockConfig,
  type HomeBlockKind,
  type LookbookMediaItem,
  type TechPromoCardConfig,
} from '../services/adminApi'

const BLOCK_KIND_OPTIONS: { value: HomeBlockKind; label: string; defaultLink: string; defaultCta: string }[] = [
  { value: 'best_sellers_30d', label: 'Bán chạy nhất (30 ngày, đơn Hoàn thành)', defaultLink: '/products?filter=best_sellers', defaultCta: 'Tất cả' },
  { value: 'new_arrivals', label: 'Hàng mới về (10 SP mới nhất)', defaultLink: '/products?filter=new', defaultCta: 'Xem thêm' },
  { value: 'top_sales', label: 'Sale (10 SP giảm giá nhiều nhất)', defaultLink: '/products?filter=sale', defaultCta: 'Xem thêm' },
  { value: 'subcategory_best', label: 'Danh mục con bán chạy (Nữ - Áo, Nữ - Quần...)', defaultLink: '/category/nu-ao', defaultCta: 'Xem tất cả' },
  { value: 'collection', label: 'Bộ sưu tập tùy chỉnh (thứ tự 1 → hết)', defaultLink: '/collections/', defaultCta: 'Xem tất cả' },
]

const SYSTEM_ROUTES = [
  { label: 'Tài khoản của tôi (/account)', value: '/account' },
  { label: 'Theo dõi đơn hàng (/orders)', value: '/orders' },
  { label: 'Bán chạy nhất (/products?filter=best_sellers)', value: '/products?filter=best_sellers' },
  { label: 'Hàng mới về (/products?filter=new)', value: '/products?filter=new' },
  { label: 'Ưu đãi Sale (/products?filter=sale)', value: '/products?filter=sale' },
  { label: 'Tất cả sản phẩm (/products)', value: '/products' },
]

function moveInArray<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const next = index + delta
  if (next < 0 || next >= list.length) return list
  const copy = [...list]
  const [item] = copy.splice(index, 1)
  copy.splice(next, 0, item)
  return copy
}

export function HeroSlidesTab({
  enabled,
  setEnabled,
  autoplay,
  setAutoplay,
  intervalSeconds,
  setIntervalSeconds,
  slides,
  setSlides,
  onUploadMedia,
}: {
  enabled: boolean
  setEnabled: (v: boolean) => void
  autoplay: boolean
  setAutoplay: (v: boolean) => void
  intervalSeconds: number
  setIntervalSeconds: (v: number) => void
  slides: HeroSlideItem[]
  setSlides: (v: HeroSlideItem[]) => void
  onUploadMedia: (file: File, kind: 'image' | 'video') => Promise<string | null>
}) {
  const updateSlide = (idx: number, patch: Partial<HeroSlideItem>) => {
    setSlides(slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  return (
    <div className="space-y-4">
      <div className="panel-heading">
        <h2>Banner trang chủ (Nhiều slide ảnh / video)</h2>
        <label className="checkbox-label">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Hiển thị
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3 bg-gray-50 border border-gray-200 rounded">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={autoplay}
            onChange={(e) => setAutoplay(e.target.checked)}
          />
          Tự động chuyển slide (bỏ tick = khách bấm tay)
        </label>
        <FormField label="Chu kỳ chuyển (3 – 15 giây)">
          <input
            type="number"
            min={3}
            max={15}
            disabled={!autoplay}
            value={intervalSeconds}
            onChange={(e) => setIntervalSeconds(Number(e.target.value))}
          />
        </FormField>
      </div>

      <div className="space-y-4">
        {slides.map((slide, idx) => (
          <div key={slide.id} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm text-gray-900">Slide #{idx + 1}</strong>
              <div className="flex items-center gap-1.5">
                <label className="checkbox-label text-xs mr-2">
                  <input
                    type="checkbox"
                    checked={slide.enabled}
                    onChange={(e) => updateSlide(idx, { enabled: e.target.checked })}
                  />
                  Bật
                </label>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === 0}
                  onClick={() => setSlides(moveInArray(slides, idx, -1))}
                >
                  <ArrowUp size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === slides.length - 1}
                  onClick={() => setSlides(moveInArray(slides, idx, 1))}
                >
                  <ArrowDown size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={slides.length <= 1}
                  onClick={() => setSlides(slides.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} className="text-gray-500 hover:text-gray-900" />
                </AdminButton>
              </div>
            </div>

            <div className="form-grid">
              <FormField label="Loại media">
                <CustomSelect
                  aria-label="Loại media"
                  value={slide.media_type}
                  onChange={(e) =>
                    updateSlide(idx, { media_type: e.target.value as 'image' | 'video' })
                  }
                >
                  <option value="image">Ảnh (tối đa 5MB)</option>
                  <option value="video">Video MP4/WebM (tối đa 50MB)</option>
                </CustomSelect>
              </FormField>

              <FormField label="Nhãn nhỏ (Eyebrow)">
                <input
                  value={slide.eyebrow}
                  onChange={(e) => updateSlide(idx, { eyebrow: e.target.value })}
                />
              </FormField>

              <FormField label="Tiêu đề slide" wide>
                <input
                  value={slide.title}
                  onChange={(e) => updateSlide(idx, { title: e.target.value })}
                />
              </FormField>

              <FormField label="Mô tả ngắn" wide>
                <textarea
                  rows={2}
                  value={slide.description}
                  onChange={(e) => updateSlide(idx, { description: e.target.value })}
                />
              </FormField>

              <FormField label="Chữ nút CTA">
                <input
                  value={slide.cta_text}
                  onChange={(e) => updateSlide(idx, { cta_text: e.target.value })}
                />
              </FormField>

              <FormField label="Đường dẫn CTA">
                <input
                  value={slide.cta_link}
                  onChange={(e) => updateSlide(idx, { cta_link: e.target.value })}
                />
              </FormField>

              <FormField label="URL ảnh / video" wide>
                <input
                  value={slide.media_url}
                  onChange={(e) => updateSlide(idx, { media_url: e.target.value })}
                  placeholder="https://..."
                />
              </FormField>

              <div className="form-field field-wide">
                <label className="inline-flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded text-xs cursor-pointer hover:bg-gray-50">
                  {slide.media_type === 'video' ? <Video size={15} /> : <ImagePlus size={15} />}
                  <span>
                    {slide.media_type === 'video'
                      ? 'Upload Video lên Cloudinary (tối đa 50MB)'
                      : 'Upload Ảnh lên Cloudinary (tối đa 5MB)'}
                  </span>
                  <input
                    type="file"
                    accept={slide.media_type === 'video' ? 'video/*' : 'image/*'}
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      const url = await onUploadMedia(f, slide.media_type)
                      if (url) updateSlide(idx, { media_url: url })
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>

      <AdminButton
        type="button"
        variant="outline"
        onClick={() =>
          setSlides([
            ...slides,
            {
              id: `hero-${Date.now()}`,
              enabled: true,
              media_type: 'image',
              media_url: '',
              eyebrow: 'Bộ sưu tập mới',
              title: 'Phong cách tối giản',
              description: 'Thiết kế tinh tế cho mọi ngày.',
              cta_text: 'Khám phá ngay',
              cta_link: '/products',
            },
          ])
        }
      >
        <Plus size={15} /> Thêm Slide Banner
      </AdminButton>
    </div>
  )
}

export function CategoryShowcaseTab({
  enabled,
  setEnabled,
  eyebrow,
  setEyebrow,
  heading,
  setHeading,
  items,
  setItems,
  categories,
  onUploadMedia,
}: {
  enabled: boolean
  setEnabled: (v: boolean) => void
  eyebrow: string
  setEyebrow: (v: string) => void
  heading: string
  setHeading: (v: string) => void
  items: CategoryShowcaseItem[]
  setItems: (v: CategoryShowcaseItem[]) => void
  categories: CategoryItem[]
  onUploadMedia: (file: File, kind: 'image') => Promise<string | null>
}) {
  const [newImgInputs, setNewImgInputs] = useState<Record<string, string>>({})

  const updateItem = (idx: number, patch: Partial<CategoryShowcaseItem>) => {
    setItems(items.map((it, i) => (i === idx ? { ...it, ...patch } : it)))
  }

  return (
    <div className="space-y-4">
      <div className="panel-heading">
        <h2>Danh mục Phong cách trang chủ</h2>
        <label className="checkbox-label">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Hiển thị
        </label>
      </div>

      <p className="text-xs text-gray-500">
        Khách hàng trên trang chủ sẽ chỉ thấy ảnh cố định (hoặc tự chuyển lướt nhẹ theo chu kỳ 3–15
        giây nếu bật), không có nút tự bấm đổi ảnh.
      </p>

      <div className="form-grid">
        <FormField label="Nhãn nhỏ (Eyebrow)">
          <input value={eyebrow} onChange={(e) => setEyebrow(e.target.value)} />
        </FormField>
        <FormField label="Tiêu đề mục">
          <input value={heading} onChange={(e) => setHeading(e.target.value)} />
        </FormField>
      </div>

      <div className="space-y-4">
        {items.map((item, idx) => (
          <div key={item.id} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm">Ô danh mục #{idx + 1}: {item.title || item.category_slug}</strong>
              <div className="flex items-center gap-1.5">
                <label className="checkbox-label text-xs mr-2">
                  <input
                    type="checkbox"
                    checked={item.enabled}
                    onChange={(e) => updateItem(idx, { enabled: e.target.checked })}
                  />
                  Hiển thị
                </label>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === 0}
                  onClick={() => setItems(moveInArray(items, idx, -1))}
                >
                  <ArrowUp size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === items.length - 1}
                  onClick={() => setItems(moveInArray(items, idx, 1))}
                >
                  <ArrowDown size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setItems(items.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} className="text-gray-500 hover:text-gray-900" />
                </AdminButton>
              </div>
            </div>

            <div className="form-grid">
              <FormField label="Chọn danh mục từ DB">
                <CustomSelect
                  aria-label="Chọn danh mục từ DB"
                  value={item.category_slug}
                  onChange={(e) => {
                    const slug = e.target.value
                    const found = categories.find((c) => c.slug === slug)
                    updateItem(idx, {
                      category_slug: slug,
                      title: found ? found.name : item.title,
                    })
                  }}
                >
                  <option value="">-- Chọn danh mục --</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name} (/{cat.slug})
                    </option>
                  ))}
                </CustomSelect>
              </FormField>

              <FormField label="Nhãn phụ (VD: Thanh lịch)">
                <input
                  value={item.eyebrow_label}
                  onChange={(e) => updateItem(idx, { eyebrow_label: e.target.value })}
                />
              </FormField>

              <FormField label="Tiêu đề hiển thị (VD: Nữ)">
                <input
                  value={item.title}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                />
              </FormField>

              <FormField label="Chữ nút (VD: Xem thêm)">
                <input
                  value={item.cta_text}
                  onChange={(e) => updateItem(idx, { cta_text: e.target.value })}
                />
              </FormField>

              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={item.autoplay}
                  onChange={(e) => updateItem(idx, { autoplay: e.target.checked })}
                />
                Tự chuyển ảnh 2, 3 (tắt = giữ cố định ảnh 1)
              </label>

              <FormField label="Chu kỳ chuyển ảnh (3 – 15s)">
                <input
                  type="number"
                  min={3}
                  max={15}
                  disabled={!item.autoplay}
                  value={item.interval_seconds}
                  onChange={(e) => updateItem(idx, { interval_seconds: Number(e.target.value) })}
                />
              </FormField>
            </div>

            {/* Danh sách ảnh của ô danh mục */}
            <div className="space-y-2 border-t border-gray-100 pt-2">
              <p className="text-xs font-semibold text-gray-700">
                Danh sách ảnh ({item.images.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {item.images.map((url, imgIdx) => (
                  <div
                    key={`${url}-${imgIdx}`}
                    className="relative w-20 h-24 border border-gray-200 rounded overflow-hidden"
                  >
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        updateItem(idx, {
                          images: item.images.filter((_, j) => j !== imgIdx),
                        })
                      }
                      className="absolute top-1 right-1 bg-black/70 text-white rounded p-0.5"
                      title="Xóa ảnh"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  value={newImgInputs[item.id] || ''}
                  onChange={(e) =>
                    setNewImgInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Dán URL ảnh (https://...)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 border border-gray-300 rounded text-xs"
                />
                <AdminButton
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const url = (newImgInputs[item.id] || '').trim()
                    if (!url) return
                    updateItem(idx, { images: [...item.images, url] })
                    setNewImgInputs((prev) => ({ ...prev, [item.id]: '' }))
                  }}
                >
                  Thêm URL
                </AdminButton>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-gray-300 rounded text-xs cursor-pointer hover:bg-gray-50">
                  <ImagePlus size={14} /> Upload ảnh
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const f = e.target.files?.[0]
                      if (!f) return
                      const url = await onUploadMedia(f, 'image')
                      if (url) updateItem(idx, { images: [...item.images, url] })
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>

      <AdminButton
        type="button"
        variant="outline"
        onClick={() =>
          setItems([
            ...items,
            {
              id: `cat-${Date.now()}`,
              category_slug: categories[0]?.slug || 'nu',
              enabled: true,
              eyebrow_label: 'Bộ sưu tập',
              title: categories[0]?.name || 'Danh mục mới',
              cta_text: 'Xem thêm',
              images: [],
              autoplay: false,
              interval_seconds: 5,
            },
          ])
        }
      >
        <Plus size={15} /> Thêm ô danh mục
      </AdminButton>
    </div>
  )
}

export function HomeBlocksTab({
  blocks,
  setBlocks,
  categories,
  collections,
}: {
  blocks: HomeBlockConfig[]
  setBlocks: (v: HomeBlockConfig[]) => void
  categories: CategoryItem[]
  collections: CollectionSummaryItem[]
}) {
  const updateBlock = (idx: number, patch: Partial<HomeBlockConfig>) => {
    setBlocks(blocks.map((b, i) => (i === idx ? { ...b, ...patch } : b)))
  }

  return (
    <div className="space-y-4">
      <div className="panel-heading">
        <h2>Các khối sản phẩm trang chủ (Tối thiểu 3 · Tối đa 10 khối)</h2>
        <span className="text-xs font-semibold text-gray-500">Đang có: {blocks.length} / 10</span>
      </div>

      <div className="space-y-3">
        {blocks.map((blk, idx) => (
          <div key={blk.id} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-white">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-sm">
                Khối #{idx + 1}: {blk.title || blk.kind}
              </strong>
              <div className="flex items-center gap-1.5">
                <label className="checkbox-label text-xs mr-2">
                  <input
                    type="checkbox"
                    checked={blk.enabled}
                    onChange={(e) => updateBlock(idx, { enabled: e.target.checked })}
                  />
                  Hiển thị
                </label>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === 0}
                  onClick={() => setBlocks(moveInArray(blocks, idx, -1))}
                >
                  <ArrowUp size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={idx === blocks.length - 1}
                  onClick={() => setBlocks(moveInArray(blocks, idx, 1))}
                >
                  <ArrowDown size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={blocks.length <= 3}
                  onClick={() => setBlocks(blocks.filter((_, i) => i !== idx))}
                >
                  <Trash2 size={14} className="text-gray-500 hover:text-gray-900" />
                </AdminButton>
              </div>
            </div>

            <div className="form-grid">
              <FormField label="Loại khối hiển thị" wide>
                <CustomSelect
                  aria-label="Loại khối hiển thị"
                  value={blk.kind}
                  onChange={(e) => {
                    const kind = e.target.value as HomeBlockKind
                    const opt = BLOCK_KIND_OPTIONS.find((o) => o.value === kind)
                    updateBlock(idx, {
                      kind,
                      cta_text: blk.cta_text || opt?.defaultCta || 'Xem thêm',
                      cta_link: opt?.defaultLink || '/products',
                    })
                  }}
                >
                  {BLOCK_KIND_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </CustomSelect>
              </FormField>

              <FormField label="Nhãn nhỏ (Eyebrow)">
                <input
                  value={blk.eyebrow}
                  onChange={(e) => updateBlock(idx, { eyebrow: e.target.value })}
                />
              </FormField>

              <FormField label="Tiêu đề chính">
                <input
                  value={blk.title}
                  onChange={(e) => updateBlock(idx, { title: e.target.value })}
                />
              </FormField>

              {(blk.kind === 'subcategory_best' || blk.kind === 'best_sellers_30d') && (
                <FormField
                  label={
                    blk.kind === 'best_sellers_30d'
                      ? 'Lọc theo danh mục (tùy chọn — bỏ trống = toàn cửa hàng)'
                      : 'Chọn danh mục con'
                  }
                  wide
                >
                  <CustomSelect
                    aria-label="Danh mục lọc cho khối"
                    value={blk.category_slug || ''}
                    onChange={(e) => {
                      const slug = e.target.value
                      const cat = categories.find((c) => c.slug === slug)
                      if (blk.kind === 'best_sellers_30d') {
                        updateBlock(idx, {
                          category_slug: slug || undefined,
                          title: cat ? `Bán chạy nhất · ${cat.name}` : 'Bán chạy nhất (30 ngày)',
                          cta_link: slug
                            ? `/category/${slug}?filter=best_sellers`
                            : '/products?filter=best_sellers',
                        })
                      } else {
                        updateBlock(idx, {
                          category_slug: slug,
                          title: cat ? `${cat.name} nổi bật` : blk.title,
                          cta_link: slug ? `/category/${slug}` : '/products',
                        })
                      }
                    }}
                  >
                    <option value="">
                      {blk.kind === 'best_sellers_30d'
                        ? '-- Tất cả danh mục --'
                        : '-- Chọn danh mục --'}
                    </option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.name} (/{cat.slug})
                      </option>
                    ))}
                  </CustomSelect>
                </FormField>
              )}

              {blk.kind === 'collection' && (
                <FormField label="Chọn Bộ sưu tập" wide>
                  <CustomSelect
                    aria-label="Chọn Bộ sưu tập"
                    value={blk.collection_slug || ''}
                    onChange={(e) => {
                      const slug = e.target.value
                      const col = collections.find((c) => c.slug === slug)
                      updateBlock(idx, {
                        collection_slug: slug,
                        eyebrow: col?.eyebrow || 'Bộ sưu tập',
                        title: col?.title || blk.title,
                        cta_link: `/collections/${slug}`,
                      })
                    }}
                  >
                    <option value="">-- Chọn Bộ sưu tập --</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.title} ({c.product_count} SP)
                      </option>
                    ))}
                  </CustomSelect>
                </FormField>
              )}

              <FormField label="Chữ nút Xem tất cả">
                <input
                  value={blk.cta_text || ''}
                  onChange={(e) => updateBlock(idx, { cta_text: e.target.value })}
                />
              </FormField>

              <FormField label="Đường dẫn khi bấm nút">
                <input
                  value={blk.cta_link || ''}
                  onChange={(e) => updateBlock(idx, { cta_link: e.target.value })}
                />
              </FormField>
            </div>
          </div>
        ))}
      </div>

      <AdminButton
        type="button"
        variant="outline"
        disabled={blocks.length >= 10}
        onClick={() =>
          setBlocks([
            ...blocks,
            {
              id: `blk-${Date.now()}`,
              enabled: true,
              kind: 'new_arrivals',
              eyebrow: 'Gợi ý mới',
              title: 'Sản phẩm nổi bật',
              cta_text: 'Xem thêm',
              cta_link: '/products?filter=new',
            },
          ])
        }
      >
        <Plus size={15} /> Thêm Block Trang chủ ({blocks.length}/10)
      </AdminButton>
    </div>
  )
}

export function LookbookAndTechTab({
  lookbook,
  setLookbook,
  sectionTitle,
  setSectionTitle,
  sectionContent,
  setSectionContent,
  sectionEnabled,
  setSectionEnabled,
  techPromo,
  setTechPromo,
  onUploadMedia,
}: {
  lookbook: {
    enabled: boolean
    eyebrow: string
    title: string
    cover_image_url: string
    video_url: string
    slides: LookbookMediaItem[]
  }
  setLookbook: (v: {
    enabled: boolean
    eyebrow: string
    title: string
    cover_image_url: string
    video_url: string
    slides: LookbookMediaItem[]
  }) => void
  sectionTitle: string
  setSectionTitle: (v: string) => void
  sectionContent: string
  setSectionContent: (v: string) => void
  sectionEnabled: boolean
  setSectionEnabled: (v: boolean) => void
  techPromo: {
    enabled: boolean
    eyebrow: string
    heading: string
    ai_card: TechPromoCardConfig
    tryon_card: TechPromoCardConfig
  }
  setTechPromo: (v: {
    enabled: boolean
    eyebrow: string
    heading: string
    ai_card: TechPromoCardConfig
    tryon_card: TechPromoCardConfig
  }) => void
  onUploadMedia: (file: File, kind: 'image' | 'video') => Promise<string | null>
}) {
  const renderTechCardEditor = (
    label: string,
    card: TechPromoCardConfig,
    onChange: (next: TechPromoCardConfig) => void
  ) => (
    <div className="border border-gray-200 rounded-lg p-3.5 space-y-2.5 bg-gray-50/50">
      <div className="flex items-center justify-between">
        <strong className="text-xs uppercase tracking-wider text-gray-800">{label}</strong>
        <label className="checkbox-label text-xs">
          <input
            type="checkbox"
            checked={card.enabled}
            onChange={(e) => onChange({ ...card, enabled: e.target.checked })}
          />
          Hiển thị
        </label>
      </div>
      <div className="form-grid">
        <FormField label="Badge nhỏ">
          <input value={card.badge} onChange={(e) => onChange({ ...card, badge: e.target.value })} />
        </FormField>
        <FormField label="Tiêu đề">
          <input value={card.title} onChange={(e) => onChange({ ...card, title: e.target.value })} />
        </FormField>
        <FormField label="Mô tả" wide>
          <textarea
            rows={2}
            value={card.description}
            onChange={(e) => onChange({ ...card, description: e.target.value })}
          />
        </FormField>
        <FormField label="Chữ nút">
          <input
            value={card.cta_text}
            onChange={(e) => onChange({ ...card, cta_text: e.target.value })}
          />
        </FormField>
        <FormField label="Link đích">
          <input
            value={card.cta_link}
            onChange={(e) => onChange({ ...card, cta_link: e.target.value })}
          />
        </FormField>
        <FormField label="URL ảnh nền" wide>
          <input
            value={card.image_url}
            onChange={(e) => onChange({ ...card, image_url: e.target.value })}
          />
        </FormField>
        <div className="form-field field-wide">
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-gray-300 rounded text-xs cursor-pointer hover:bg-white">
            <ImagePlus size={14} /> Upload ảnh mới (≤ 5MB)
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const url = await onUploadMedia(f, 'image')
                if (url) onChange({ ...card, image_url: url })
              }}
            />
          </label>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      {/* 1. Lookbook Video & Ảnh */}
      <div className="space-y-3 border-b border-gray-200 pb-5">
        <div className="panel-heading">
          <h2>Lookbook &amp; Video (Tối đa 50MB/video)</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={lookbook.enabled}
              onChange={(e) => setLookbook({ ...lookbook, enabled: e.target.checked })}
            />
            Hiển thị
          </label>
        </div>
        <div className="form-grid">
          <FormField label="Nhãn (Eyebrow)">
            <input
              value={lookbook.eyebrow}
              onChange={(e) => setLookbook({ ...lookbook, eyebrow: e.target.value })}
            />
          </FormField>
          <FormField label="Tiêu đề Lookbook">
            <input
              value={lookbook.title}
              onChange={(e) => setLookbook({ ...lookbook, title: e.target.value })}
            />
          </FormField>
          <FormField label="URL Ảnh bìa Lookbook" wide>
            <input
              value={lookbook.cover_image_url}
              onChange={(e) => setLookbook({ ...lookbook, cover_image_url: e.target.value })}
            />
          </FormField>
          <div className="form-field field-wide">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-gray-300 rounded text-xs cursor-pointer hover:bg-gray-50">
              <ImagePlus size={14} /> Upload ảnh bìa Lookbook (≤ 5MB)
              <input
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  const url = await onUploadMedia(f, 'image')
                  if (url) setLookbook({ ...lookbook, cover_image_url: url })
                }}
              />
            </label>
          </div>
          <FormField label="URL Video Lookbook (MP4/WebM)" wide>
            <input
              value={lookbook.video_url}
              onChange={(e) => setLookbook({ ...lookbook, video_url: e.target.value })}
              placeholder="https://res.cloudinary.com/.../video/upload/..."
            />
          </FormField>
          <div className="form-field field-wide">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-gray-300 rounded text-xs cursor-pointer hover:bg-gray-50">
              <Video size={14} /> Upload Video Lookbook lên Cloudinary (≤ 50MB)
              <input
                type="file"
                accept="video/*"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  const url = await onUploadMedia(f, 'video')
                  if (url) setLookbook({ ...lookbook, video_url: url })
                }}
              />
            </label>
          </div>
        </div>
      </div>

      {/* 2. Câu chuyện thương hiệu */}
      <div className="space-y-3 border-b border-gray-200 pb-5">
        <div className="panel-heading">
          <h2>Câu chuyện thương hiệu</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={sectionEnabled}
              onChange={(e) => setSectionEnabled(e.target.checked)}
            />
            Hiển thị
          </label>
        </div>
        <div className="form-grid">
          <FormField label="Tiêu đề" wide>
            <input value={sectionTitle} onChange={(e) => setSectionTitle(e.target.value)} />
          </FormField>
          <FormField label="Nội dung giới thiệu" wide>
            <textarea
              rows={3}
              value={sectionContent}
              onChange={(e) => setSectionContent(e.target.value)}
            />
          </FormField>
        </div>
      </div>

      {/* 3. Tech Promo (AI Stylist & 3D Try-On) */}
      <div className="space-y-3">
        <div className="panel-heading">
          <h2>Banner Công nghệ (AI Stylist &amp; 3D Try-On)</h2>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={techPromo.enabled}
              onChange={(e) => setTechPromo({ ...techPromo, enabled: e.target.checked })}
            />
            Hiển thị
          </label>
        </div>
        <div className="form-grid">
          <FormField label="Nhãn nhỏ">
            <input
              value={techPromo.eyebrow}
              onChange={(e) => setTechPromo({ ...techPromo, eyebrow: e.target.value })}
            />
          </FormField>
          <FormField label="Tiêu đề chung">
            <input
              value={techPromo.heading}
              onChange={(e) => setTechPromo({ ...techPromo, heading: e.target.value })}
            />
          </FormField>
        </div>
        {renderTechCardEditor('Thẻ AI Stylist', techPromo.ai_card, (ai_card) =>
          setTechPromo({ ...techPromo, ai_card })
        )}
        {renderTechCardEditor('Thẻ 3D Try-On', techPromo.tryon_card, (tryon_card) =>
          setTechPromo({ ...techPromo, tryon_card })
        )}
      </div>
    </div>
  )
}

export function FooterEditorTab({
  footerNote,
  setFooterNote,
  contactEmail,
  setContactEmail,
  contactPhone,
  setContactPhone,
  address,
  setAddress,
  facebook,
  setFacebook,
  instagram,
  setInstagram,
  tiktok,
  setTiktok,
  columns,
  setColumns,
  cmsPages,
}: {
  footerNote: string
  setFooterNote: (v: string) => void
  contactEmail: string
  setContactEmail: (v: string) => void
  contactPhone: string
  setContactPhone: (v: string) => void
  address: string
  setAddress: (v: string) => void
  facebook: string
  setFacebook: (v: string) => void
  instagram: string
  setInstagram: (v: string) => void
  tiktok: string
  setTiktok: (v: string) => void
  columns: FooterColumnConfig[]
  setColumns: (v: FooterColumnConfig[]) => void
  cmsPages: CmsPageItem[]
}) {
  const updateCol = (idx: number, patch: Partial<FooterColumnConfig>) => {
    setColumns(columns.map((c, i) => (i === idx ? { ...c, ...patch } : c)))
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3 border-b border-gray-200 pb-5">
        <h2 className="text-base font-bold text-gray-900">Thông tin liên hệ &amp; Mạng xã hội</h2>
        <div className="form-grid">
          <FormField label="Ghi chú chân trang" wide>
            <textarea
              rows={2}
              value={footerNote}
              onChange={(e) => setFooterNote(e.target.value)}
            />
          </FormField>
          <FormField label="Email liên hệ">
            <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
          </FormField>
          <FormField label="Hotline">
            <input value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
          </FormField>
          <FormField label="Địa chỉ cửa hàng" wide>
            <input value={address} onChange={(e) => setAddress(e.target.value)} />
          </FormField>
          <FormField label="Facebook">
            <input value={facebook} onChange={(e) => setFacebook(e.target.value)} />
          </FormField>
          <FormField label="Instagram">
            <input value={instagram} onChange={(e) => setInstagram(e.target.value)} />
          </FormField>
          <FormField label="TikTok">
            <input value={tiktok} onChange={(e) => setTiktok(e.target.value)} />
          </FormField>
        </div>
      </div>

      <div className="space-y-3">
        <div className="panel-heading">
          <h2>Các cột liên kết Footer (Thứ tự · Ẩn/Hiện · Gắn trang CMS)</h2>
          <AdminButton
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setColumns([
                ...columns,
                {
                  id: `col-${Date.now()}`,
                  title: 'Cột mới',
                  enabled: true,
                  sort_order: columns.length + 1,
                  links: [],
                },
              ])
            }
          >
            <Plus size={14} /> Thêm cột
          </AdminButton>
        </div>

        {columns.map((col, cIdx) => (
          <div key={col.id} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="text"
                value={col.title}
                onChange={(e) => updateCol(cIdx, { title: e.target.value })}
                placeholder="Tên cột (VD: Khách hàng)"
                className="px-2.5 py-1 border border-gray-300 rounded text-sm font-semibold"
              />
              <div className="flex items-center gap-1.5">
                <label className="checkbox-label text-xs mr-2">
                  <input
                    type="checkbox"
                    checked={col.enabled}
                    onChange={(e) => updateCol(cIdx, { enabled: e.target.checked })}
                  />
                  Hiển thị cột
                </label>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={cIdx === 0}
                  onClick={() => setColumns(moveInArray(columns, cIdx, -1))}
                >
                  <ArrowUp size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={cIdx === columns.length - 1}
                  onClick={() => setColumns(moveInArray(columns, cIdx, 1))}
                >
                  <ArrowDown size={14} />
                </AdminButton>
                <AdminButton
                  type="button"
                  size="icon"
                  variant="ghost"
                  onClick={() => setColumns(columns.filter((_, i) => i !== cIdx))}
                >
                  <Trash2 size={14} className="text-gray-500 hover:text-gray-900" />
                </AdminButton>
              </div>
            </div>

            <div className="space-y-2 border-t border-gray-100 pt-2">
              {col.links.map((lk, lIdx) => (
                <div
                  key={lk.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-gray-50 p-2 rounded"
                >
                  <input
                    type="text"
                    value={lk.label}
                    onChange={(e) => {
                      const nextLinks = col.links.map((item, j) =>
                        j === lIdx ? { ...item, label: e.target.value } : item
                      )
                      updateCol(cIdx, { links: nextLinks })
                    }}
                    placeholder="Tên mục"
                    className="md:col-span-3 px-2 py-1 border border-gray-300 rounded text-xs bg-white"
                  />
                  <CustomSelect
                    aria-label="Chọn trang CMS hoặc đường dẫn hệ thống"
                    value={
                      cmsPages.some((p) => `/${p.slug.replace(/^\/+/, '')}` === lk.href) ||
                      SYSTEM_ROUTES.some((r) => r.value === lk.href)
                        ? lk.href
                        : ''
                    }
                    onChange={(e) => {
                      if (!e.target.value) return
                      const chosenHref = e.target.value
                      const pageMatch = cmsPages.find(
                        (p) => `/${p.slug.replace(/^\/+/, '')}` === chosenHref
                      )
                      const sysMatch = SYSTEM_ROUTES.find((r) => r.value === chosenHref)
                      const cleanSysLabel = sysMatch
                        ? sysMatch.label.replace(/\s*\([^)]*\)$/, '').trim()
                        : ''
                      const resolvedTitle = pageMatch?.title || cleanSysLabel || lk.label
                      const nextLinks = col.links.map((item, j) =>
                        j === lIdx
                          ? {
                              ...item,
                              href: chosenHref,
                              label: resolvedTitle,
                            }
                          : item
                      )
                      updateCol(cIdx, { links: nextLinks })
                    }}
                    className="md:col-span-4 px-2 py-1 border border-gray-300 rounded text-xs bg-white focus:border-gray-900"
                  >
                    <option value="">-- Chọn trang CMS / hệ thống --</option>
                    <optgroup label="Trang nội dung CMS">
                      {cmsPages.map((p) => {
                        const normalizedPath = `/${p.slug.replace(/^\/+/, '')}`
                        return (
                          <option key={p.id} value={normalizedPath}>
                            {p.title} ({normalizedPath})
                          </option>
                        )
                      })}
                    </optgroup>
                    <optgroup label="Đường dẫn hệ thống">
                      {SYSTEM_ROUTES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </optgroup>
                  </CustomSelect>
                  <input
                    type="text"
                    value={lk.href}
                    onChange={(e) => {
                      const nextLinks = col.links.map((item, j) =>
                        j === lIdx ? { ...item, href: e.target.value } : item
                      )
                      updateCol(cIdx, { links: nextLinks })
                    }}
                    placeholder="/duong-dan"
                    className="md:col-span-3 px-2 py-1 border border-gray-300 rounded text-xs bg-white font-mono"
                  />
                  <div className="md:col-span-2 flex items-center justify-end gap-1">
                    <input
                      type="checkbox"
                      checked={lk.enabled}
                      title="Ẩn/hiện mục này"
                      onChange={(e) => {
                        const nextLinks = col.links.map((item, j) =>
                          j === lIdx ? { ...item, enabled: e.target.checked } : item
                        )
                        updateCol(cIdx, { links: nextLinks })
                      }}
                    />
                    <button
                      type="button"
                      disabled={lIdx === 0}
                      onClick={() => updateCol(cIdx, { links: moveInArray(col.links, lIdx, -1) })}
                      className="p-1 text-gray-500 disabled:opacity-30"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={lIdx === col.links.length - 1}
                      onClick={() => updateCol(cIdx, { links: moveInArray(col.links, lIdx, 1) })}
                      className="p-1 text-gray-500 disabled:opacity-30"
                    >
                      <ArrowDown size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateCol(cIdx, { links: col.links.filter((_, j) => j !== lIdx) })
                      }
                      className="p-1 text-gray-500 hover:text-gray-900"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))}

              <AdminButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  updateCol(cIdx, {
                    links: [
                      ...col.links,
                      {
                        id: `lk-${Date.now()}`,
                        label: 'Liên kết mới',
                        href: '/',
                        enabled: true,
                        sort_order: col.links.length + 1,
                      },
                    ],
                  })
                }
              >
                <Plus size={13} /> Thêm mục con
              </AdminButton>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
