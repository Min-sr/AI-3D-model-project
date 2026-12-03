import { useEffect, useState } from 'react'
import { ArrowRight, Eye, Globe, Loader2 } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { AdminModal } from '../components/AdminModal'
import { HeroSection } from '@/features/home/components/HeroSection'
import { CategoriesGridSection } from '@/features/home/components/CategoriesGridSection'
import { LookbookVideoSection } from '@/features/home/components/LookbookVideoSection'
import { TechPromoSection } from '@/features/home/components/TechPromoSection'
import { MARQUEE_ITEMS } from '@/constants/nav'
import {
  CategoryShowcaseTab,
  FooterEditorTab,
  HeroSlidesTab,
  HomeBlocksTab,
  LookbookAndTechTab,
} from '../components/AppearanceTabs'
import {
  adminApi,
  type CategoryItem,
  type CategoryShowcaseItem,
  type CmsPageItem,
  type CollectionSummaryItem,
  type FooterColumnConfig,
  type HeroSlideItem,
  type HomeBlockConfig,
  type LookbookMediaItem,
  type TechPromoCardConfig,
} from '../services/adminApi'

const TABS = [
  'Banner trang chủ',
  'Danh mục Phong cách',
  'Block Sản phẩm (3–10)',
  'Lookbook & Công nghệ',
  'Footer & Liên kết',
] as const

const DEFAULT_TECH_CARD: TechPromoCardConfig = {
  enabled: true,
  badge: 'AI-Powered',
  title: 'AI Stylist',
  description: 'Gợi ý phối đồ & tư vấn size từ kho hàng thật.',
  image_url: 'https://images.unsplash.com/photo-1506152983158-b4a74a01c721?w=900&q=80',
  cta_text: 'Khám phá ngay',
  cta_link: '/ai-stylist',
}

const DEFAULT_TRYON_CARD: TechPromoCardConfig = {
  enabled: true,
  badge: '3D Experience',
  title: '3D Try-On',
  description: 'Upload ảnh của bạn, trải nghiệm mô hình 3D trực quan ngay trên trình duyệt.',
  image_url: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=80',
  cta_text: 'Trải nghiệm 3D',
  cta_link: '/3d-tryon',
}

export function AppearancePage() {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

  const [tab, setTab] = useState<(typeof TABS)[number]>('Banner trang chủ')
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [collections, setCollections] = useState<CollectionSummaryItem[]>([])
  const [cmsPages, setCmsPages] = useState<CmsPageItem[]>([])

  // 1. Hero slides
  const [heroEnabled, setHeroEnabled] = useState(true)
  const [heroAutoplay, setHeroAutoplay] = useState(false)
  const [heroInterval, setHeroInterval] = useState(5)
  const [heroSlides, setHeroSlides] = useState<HeroSlideItem[]>([])

  // 2. Category showcase
  const [showcaseEnabled, setShowcaseEnabled] = useState(true)
  const [showcaseEyebrow, setShowcaseEyebrow] = useState('Danh mục')
  const [showcaseHeading, setShowcaseHeading] = useState('Phong cách của bạn')
  const [showcaseItems, setShowcaseItems] = useState<CategoryShowcaseItem[]>([])

  // 3. Home blocks (3-10)
  const [homeBlocks, setHomeBlocks] = useState<HomeBlockConfig[]>([])

  // 4. Lookbook, Brand Story & Tech Promo
  const [lookbook, setLookbook] = useState<{
    enabled: boolean
    eyebrow: string
    title: string
    cover_image_url: string
    video_url: string
    slides: LookbookMediaItem[]
  }>({
    enabled: true,
    eyebrow: 'Lookbook',
    title: 'Thu Đông 2026',
    cover_image_url: '',
    video_url: '',
    slides: [],
  })
  const [sectionTitle, setSectionTitle] = useState('')
  const [sectionContent, setSectionContent] = useState('')
  const [sectionEnabled, setSectionEnabled] = useState(true)
  const [techPromo, setTechPromo] = useState<{
    enabled: boolean
    eyebrow: string
    heading: string
    ai_card: TechPromoCardConfig
    tryon_card: TechPromoCardConfig
  }>({
    enabled: true,
    eyebrow: 'Công nghệ thời trang',
    heading: 'Trải nghiệm thế hệ tiếp theo',
    ai_card: DEFAULT_TECH_CARD,
    tryon_card: { ...DEFAULT_TECH_CARD, badge: '3D Experience', title: '3D Try-On' },
  })

  // 5. Footer & columns
  const [footerNote, setFooterNote] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [address, setAddress] = useState('')
  const [facebook, setFacebook] = useState('')
  const [instagram, setInstagram] = useState('')
  const [tiktok, setTiktok] = useState('')
  const [footerColumns, setFooterColumns] = useState<FooterColumnConfig[]>([])

  useEffect(() => {
    let cancelled = false
    Promise.all([
      adminApi.getAdminSettings(),
      adminApi.getCategories(false),
      adminApi.getCollections(),
      adminApi.getPages(true),
    ])
      .then(([res, cats, cols, pages]) => {
        if (cancelled) return
        setCategories(cats)
        setCollections(cols)
        setCmsPages(pages)

        const h = res.appearance_hero_slides
        setHeroEnabled(h?.enabled ?? res.appearance_banner?.enabled ?? true)
        setHeroAutoplay(h?.autoplay ?? false)
        setHeroInterval(Math.min(15, Math.max(3, Number(h?.interval_seconds ?? 5))))
        setHeroSlides(
          h?.slides?.length
            ? h.slides
            : [
                {
                  id: 'hero-1',
                  enabled: true,
                  media_type: 'image',
                  media_url: res.appearance_banner?.image_url || '',
                  eyebrow: res.appearance_banner?.eyebrow || '',
                  title: res.appearance_banner?.title || '',
                  description: res.appearance_banner?.description || '',
                  cta_text: res.appearance_banner?.cta_text || '',
                  cta_link: res.appearance_banner?.cta_link || '',
                },
              ]
        )

        const sc = res.appearance_category_showcase
        setShowcaseEnabled(sc?.enabled ?? true)
        setShowcaseEyebrow(sc?.eyebrow || 'Danh mục')
        setShowcaseHeading(sc?.heading || 'Phong cách của bạn')
        setShowcaseItems(
          (sc?.items || []).map((item) => ({
            ...item,
            interval_seconds: Math.min(15, Math.max(3, Number(item.interval_seconds ?? 5))),
          }))
        )

        setHomeBlocks(res.appearance_home_blocks?.blocks || [])

        const lb = res.appearance_lookbook
        setLookbook({
          enabled: lb?.enabled ?? true,
          eyebrow: lb?.eyebrow || 'Lookbook',
          title: lb?.title || 'Thu Đông 2026',
          cover_image_url: lb?.cover_image_url || '',
          video_url: lb?.video_url || '',
          slides: lb?.slides || [],
        })

        setSectionTitle(res.appearance_sections?.section_title || '')
        setSectionContent(res.appearance_sections?.section_content || '')
        setSectionEnabled(res.appearance_sections?.enabled ?? true)

        const tp = res.appearance_tech_promo
        setTechPromo({
          enabled: tp?.enabled ?? true,
          eyebrow: tp?.eyebrow || 'Công nghệ thời trang',
          heading: tp?.heading || 'Trải nghiệm thế hệ tiếp theo',
          ai_card: tp?.ai_card || DEFAULT_TECH_CARD,
          tryon_card: tp?.tryon_card || DEFAULT_TRYON_CARD,
        })

        setFooterNote(res.appearance_footer?.footer_note || '')
        setContactEmail(res.appearance_footer?.contact_email || '')
        setContactPhone(res.appearance_footer?.contact_phone || '')
        setAddress(res.appearance_footer?.address || '')
        setFacebook(res.appearance_footer?.facebook || '')
        setInstagram(res.appearance_footer?.instagram || '')
        setTiktok(res.appearance_footer?.tiktok || '')
        setFooterColumns(res.appearance_footer_columns?.columns || [])
      })
      .catch((err) => {
        console.error('Lỗi tải cấu hình giao diện:', err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleUploadMedia = async (
    file: File,
    kind: 'image' | 'video'
  ): Promise<string | null> => {
    const maxBytes = kind === 'video' ? 50 * 1024 * 1024 : 5 * 1024 * 1024
    if (file.size > maxBytes) {
      showError(
        kind === 'video'
          ? 'Video vượt quá giới hạn tối đa 50 MB.'
          : 'Ảnh vượt quá giới hạn tối đa 5 MB.'
      )
      return null
    }
    try {
      const url =
        kind === 'video'
          ? await adminApi.uploadVideo(file)
          : await adminApi.uploadImage(file)
      showSuccess(`Đã upload ${kind === 'video' ? 'video' : 'ảnh'} thành công!`)
      return url
    } catch {
      return null
    }
  }

  const handleSave = async () => {
    if (heroAutoplay && (heroInterval < 3 || heroInterval > 15)) {
      showError('Thời gian tự động chuyển slide Banner phải từ 3 đến 15 giây.')
      setTab('Banner trang chủ')
      return
    }
    for (let i = 0; i < showcaseItems.length; i++) {
      const sec = showcaseItems[i].interval_seconds
      if (showcaseItems[i].autoplay && (sec < 3 || sec > 15)) {
        showError(
          `Thời gian tự chuyển ảnh ở danh mục "${showcaseItems[i].title}" phải từ 3 đến 15 giây.`
        )
        setTab('Danh mục Phong cách')
        return
      }
    }
    if (homeBlocks.length < 3 || homeBlocks.length > 10) {
      showError('Block sản phẩm trang chủ phải có tối thiểu 3 và tối đa 10 mục.')
      setTab('Block Sản phẩm (3–10)')
      return
    }

    const firstSlide = heroSlides.find((s) => s.enabled) || heroSlides[0]

    setSaving(true)
    try {
      await adminApi.updateAdminSettings({
        appearance_banner: {
          eyebrow: firstSlide?.eyebrow || '',
          title: firstSlide?.title || '',
          description: firstSlide?.description || '',
          cta_text: firstSlide?.cta_text || '',
          cta_link: firstSlide?.cta_link || '',
          image_url: firstSlide?.media_url || '',
          enabled: heroEnabled,
        },
        appearance_hero_slides: {
          enabled: heroEnabled,
          autoplay: heroAutoplay,
          interval_seconds: Math.min(15, Math.max(3, heroInterval)),
          slides: heroSlides,
        },
        appearance_category_showcase: {
          enabled: showcaseEnabled,
          eyebrow: showcaseEyebrow.trim(),
          heading: showcaseHeading.trim(),
          items: showcaseItems,
        },
        appearance_home_blocks: {
          blocks: homeBlocks,
        },
        appearance_lookbook: {
          ...lookbook,
          max_video_mb: 50,
        },
        appearance_sections: {
          section_title: sectionTitle.trim(),
          section_content: sectionContent.trim(),
          display_order: 1,
          enabled: sectionEnabled,
        },
        appearance_tech_promo: techPromo,
        appearance_footer: {
          footer_note: footerNote.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          address: address.trim(),
          facebook: facebook.trim(),
          instagram: instagram.trim(),
          tiktok: tiktok.trim(),
        },
        appearance_footer_columns: {
          columns: footerColumns.map((c, idx) => ({
            ...c,
            sort_order: idx + 1,
            links: c.links.map((lk, j) => ({ ...lk, sort_order: j + 1 })),
          })),
        },
      })
      showSuccess('Đã lưu và xuất bản toàn bộ cấu hình giao diện trang chủ & footer!')
    } catch {
      // Lỗi API được xử lý qua interceptor toàn cục
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="DẤU ẤN THƯƠNG HIỆU"
        title="Giao diện website"
        description="Quản lý toàn diện Banner Slider/Video, Danh mục Phong cách, Block sản phẩm (3–10), Lookbook, Tech Promo và Footer."
        actions={
          <>
            <AdminButton variant="outline" onClick={() => setPreview(!preview)}>
              <Eye />
              {preview ? 'Quay lại chỉnh sửa' : 'Xem trước'}
            </AdminButton>
            <AdminButton onClick={handleSave} disabled={saving || loading}>
              <Globe />
              {saving ? 'Đang lưu...' : 'Xuất bản'}
            </AdminButton>
          </>
        }
      />

      <div className="appearance-tabs">
        {TABS.map((t) => (
          <AdminButton
            key={t}
            variant="ghost"
            className={tab === t ? 'selected' : ''}
            onClick={() => setTab(t)}
          >
            {t}
          </AdminButton>
        ))}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-gray-500">
          <Loader2 className="animate-spin inline-block mr-2" /> Đang tải cấu hình giao diện...
        </div>
      ) : (
        <section className="appearance-form w-full max-w-full">
          {tab === 'Banner trang chủ' && (
            <HeroSlidesTab
              enabled={heroEnabled}
              setEnabled={setHeroEnabled}
              autoplay={heroAutoplay}
              setAutoplay={setHeroAutoplay}
              intervalSeconds={heroInterval}
              setIntervalSeconds={setHeroInterval}
              slides={heroSlides}
              setSlides={setHeroSlides}
              onUploadMedia={handleUploadMedia}
            />
          )}

          {tab === 'Danh mục Phong cách' && (
            <CategoryShowcaseTab
              enabled={showcaseEnabled}
              setEnabled={setShowcaseEnabled}
              eyebrow={showcaseEyebrow}
              setEyebrow={setShowcaseEyebrow}
              heading={showcaseHeading}
              setHeading={setShowcaseHeading}
              items={showcaseItems}
              setItems={setShowcaseItems}
              categories={categories}
              onUploadMedia={(f, k) => handleUploadMedia(f, k)}
            />
          )}

          {tab === 'Block Sản phẩm (3–10)' && (
            <HomeBlocksTab
              blocks={homeBlocks}
              setBlocks={setHomeBlocks}
              categories={categories}
              collections={collections}
            />
          )}

          {tab === 'Lookbook & Công nghệ' && (
            <LookbookAndTechTab
              lookbook={lookbook}
              setLookbook={setLookbook}
              sectionTitle={sectionTitle}
              setSectionTitle={setSectionTitle}
              sectionContent={sectionContent}
              setSectionContent={setSectionContent}
              sectionEnabled={sectionEnabled}
              setSectionEnabled={setSectionEnabled}
              techPromo={techPromo}
              setTechPromo={setTechPromo}
              onUploadMedia={handleUploadMedia}
            />
          )}

          {tab === 'Footer & Liên kết' && (
            <FooterEditorTab
              footerNote={footerNote}
              setFooterNote={setFooterNote}
              contactEmail={contactEmail}
              setContactEmail={setContactEmail}
              contactPhone={contactPhone}
              setContactPhone={setContactPhone}
              address={address}
              setAddress={setAddress}
              facebook={facebook}
              setFacebook={setFacebook}
              instagram={instagram}
              setInstagram={setInstagram}
              tiktok={tiktok}
              setTiktok={setTiktok}
              columns={footerColumns}
              setColumns={setFooterColumns}
              cmsPages={cmsPages}
            />
          )}
        </section>
      )}

      {/* Modal Xem trước trực tiếp toàn bộ Trang chủ & Footer với cấu hình vừa nhập */}
      <AdminModal
        open={preview}
        onClose={() => setPreview(false)}
        size="xl"
        className="max-w-6xl"
        bodyClassName="p-0"
        title="Xem trước giao diện Trang chủ & Footer"
        description="Hiển thị trực tiếp bố cục và nội dung theo thông số bạn đang chỉnh sửa (chưa lưu sẽ vẫn thấy tại đây)."
        footer={
          <>
            <AdminButton variant="outline" onClick={() => setPreview(false)}>
              Đóng xem trước
            </AdminButton>
            <AdminButton
              onClick={() => {
                setPreview(false)
                void handleSave()
              }}
              disabled={saving || loading}
            >
              <Globe size={15} /> Xuất bản cấu hình này
            </AdminButton>
          </>
        }
      >
        <div className="bg-white overflow-x-hidden">
          <HeroSection
            config={{
              enabled: heroEnabled,
              autoplay: heroAutoplay,
              interval_seconds: Math.min(15, Math.max(3, heroInterval)),
              slides: heroSlides,
            }}
          />

          <div className="bg-[#7f0019] py-2.5 overflow-hidden select-none">
            <div className="flex whitespace-nowrap">
              {MARQUEE_ITEMS.slice(0, 6).map((item, i) => (
                <span
                  key={`${item}-${i}`}
                  className="inline-flex items-center gap-3 mx-5 text-[10px] font-semibold tracking-[0.2em] uppercase text-white/85"
                >
                  {item}
                  <span className="w-1 h-1 rounded-full bg-white/40 inline-block" />
                </span>
              ))}
            </div>
          </div>

          <CategoriesGridSection
            config={{
              enabled: showcaseEnabled,
              eyebrow: showcaseEyebrow,
              heading: showcaseHeading,
              items: showcaseItems,
            }}
          />

          {/* Xem trước thứ tự các Block Sản phẩm */}
          <div className="divide-y divide-gray-100">
            {homeBlocks
              .filter((b) => b.enabled)
              .map((blk, idx) => (
                <section
                  key={blk.id}
                  className={`${idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'} px-6 md:px-10 py-10`}
                >
                  <div className="flex items-end justify-between gap-4 mb-5">
                    <div>
                      {blk.eyebrow && <p className="eyebrow mb-1">{blk.eyebrow}</p>}
                      <h2 className="text-xl font-light text-gray-900">{blk.title || blk.kind}</h2>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        Loại: {blk.kind}
                        {blk.category_slug ? ` · Danh mục: /${blk.category_slug}` : ''}
                        {blk.collection_slug ? ` · Bộ sưu tập: /${blk.collection_slug}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700 border border-gray-300 px-3 py-1.5 bg-white">
                      {blk.cta_text || 'Xem thêm'} <ArrowRight size={13} />
                    </span>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((slot) => (
                      <div key={slot} className="bg-white border border-gray-200 p-3 space-y-2">
                        <div className="aspect-[3/4] bg-neutral-100 flex items-center justify-center text-[11px] text-gray-400 uppercase tracking-widest">
                          Sản phẩm #{slot}
                        </div>
                        <div className="h-3 w-3/4 bg-gray-200 rounded" />
                        <div className="h-2.5 w-1/3 bg-[#7f0019]/20 rounded" />
                      </div>
                    ))}
                  </div>
                </section>
              ))}
          </div>

          {sectionEnabled && (
            <section className="px-6 md:px-10 py-12 bg-white border-t border-gray-100">
              <div className="max-w-3xl">
                <p className="eyebrow mb-2">TRIẾT LÝ THƯƠNG HIỆU</p>
                <h2 className="text-2xl font-light text-gray-900 mb-3">
                  {sectionTitle || 'Thiết kế từ sự tối giản'}
                </h2>
                <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                  {sectionContent}
                </p>
              </div>
            </section>
          )}

          <LookbookVideoSection onOpenVideo={() => {}} config={lookbook} />
          <TechPromoSection config={techPromo} />

          {/* Preview Footer */}
          <footer className="bg-[#1c1917] text-stone-300 px-6 md:px-10 py-10">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div>
                <p className="text-white font-semibold tracking-[0.2em] uppercase text-sm mb-3">
                  MUJI
                </p>
                <p className="text-xs text-stone-400 leading-relaxed mb-3">{footerNote}</p>
                <p className="text-xs text-stone-400">
                  {contactEmail} · {contactPhone}
                </p>
                <p className="text-xs text-stone-500 mt-1">{address}</p>
              </div>
              {footerColumns
                .filter((c) => c.enabled)
                .map((col) => (
                  <div key={col.id}>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-white mb-3">
                      {col.title}
                    </h4>
                    <ul className="space-y-1.5 text-xs text-stone-400">
                      {col.links
                        .filter((lk) => lk.enabled)
                        .map((lk) => (
                          <li key={lk.id}>
                            {lk.label} <span className="text-stone-600 font-mono">({lk.href})</span>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
            </div>
          </footer>
        </div>
      </AdminModal>
    </main>
  )
}
