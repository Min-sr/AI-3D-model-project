import { useEffect, useState } from 'react'
import { Eye, Globe, Loader2 } from 'lucide-react'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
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
  cta_link: '/products',
}

export function AppearancePage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Banner trang chủ')
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  const [categories, setCategories] = useState<CategoryItem[]>([])
  const [collections, setCollections] = useState<CollectionSummaryItem[]>([])
  const [cmsPages, setCmsPages] = useState<CmsPageItem[]>([])

  // 1. Hero slides
  const [heroEnabled, setHeroEnabled] = useState(true)
  const [heroAutoplay, setHeroAutoplay] = useState(false)
  const [heroInterval, setHeroInterval] = useState(35)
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
        setHeroInterval(Math.max(30, h?.interval_seconds ?? 35))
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
        setShowcaseItems(sc?.items || [])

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
          tryon_card: tp?.tryon_card || DEFAULT_TECH_CARD,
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
        if (!cancelled) setNotice('Không thể tải cấu hình giao diện.')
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
      setNotice(
        kind === 'video'
          ? 'Video vượt quá giới hạn tối đa 50 MB.'
          : 'Ảnh vượt quá giới hạn tối đa 5 MB.'
      )
      return null
    }
    try {
      setNotice(`Đang upload ${kind === 'video' ? 'video' : 'ảnh'} lên Cloudinary...`)
      const url =
        kind === 'video'
          ? await adminApi.uploadVideo(file)
          : await adminApi.uploadImage(file)
      setNotice('Upload thành công!')
      return url
    } catch (err: any) {
      setNotice(
        err?.response?.data?.detail ||
          'Lỗi upload file (kiểm tra cấu hình Cloudinary trong backend/.env).'
      )
      return null
    }
  }

  const handleSave = async () => {
    setNotice('')
    if (heroAutoplay && heroInterval < 30) {
      setNotice('Thời gian tự động chuyển slide Banner tối thiểu phải từ 30 giây trở lên.')
      setTab('Banner trang chủ')
      return
    }
    for (let i = 0; i < showcaseItems.length; i++) {
      if (showcaseItems[i].autoplay && showcaseItems[i].interval_seconds < 30) {
        setNotice(
          `Thời gian tự chuyển ảnh ở danh mục "${showcaseItems[i].title}" tối thiểu phải từ 30 giây.`
        )
        setTab('Danh mục Phong cách')
        return
      }
    }
    if (homeBlocks.length < 3 || homeBlocks.length > 10) {
      setNotice('Block sản phẩm trang chủ phải có tối thiểu 3 và tối đa 10 mục.')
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
          interval_seconds: Math.max(30, heroInterval),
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
      setNotice('Đã lưu và xuất bản toàn bộ cấu hình giao diện trang chủ & footer!')
    } catch (err: any) {
      const detail = err?.response?.data?.detail
      setNotice(
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map((d: any) => d.msg).join(' · ')
            : 'Lỗi khi lưu cấu hình giao diện.'
      )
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

      {notice && (
        <div className="inline-notice" role="status">
          {notice}
        </div>
      )}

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
      ) : preview ? (
        <section className="appearance-preview space-y-4">
          <span className="eyebrow">BẢN XEM TRƯỚC TỔNG QUAN</span>
          <p className="text-sm text-gray-600">
            Banner: <strong>{heroSlides.filter((s) => s.enabled).length} slide</strong> (Autoplay:{' '}
            {heroAutoplay ? `${heroInterval}s` : 'Bấm tay'}) · Danh mục Phong cách:{' '}
            <strong>{showcaseItems.filter((i) => i.enabled).length} mục</strong> · Block trang chủ:{' '}
            <strong>{homeBlocks.filter((b) => b.enabled).length} block</strong> · Cột Footer:{' '}
            <strong>{footerColumns.filter((c) => c.enabled).length} cột</strong>.
          </p>
          {heroSlides[0]?.media_url && heroSlides[0].media_type === 'image' && (
            <img src={heroSlides[0].media_url} alt="Slide 1 preview" />
          )}
        </section>
      ) : (
        <section className="appearance-form" style={{ maxWidth: '960px' }}>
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
    </main>
  )
}
