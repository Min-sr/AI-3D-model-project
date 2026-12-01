import { useEffect, useState } from 'react'
import { Eye, Globe, Check, ImagePlus, X, Loader2 } from 'lucide-react'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { FormField } from '../components/FormField'
import { INSPIRATION_IMAGE } from '../types/admin.types'
import { adminApi } from '../services/adminApi'

const TABS = ['Banner trang chủ', 'Các section', 'Footer & liên hệ'] as const

export function AppearancePage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Banner trang chủ')
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [notice, setNotice] = useState('')

  // Banner
  const [eyebrow, setEyebrow] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [ctaText, setCtaText] = useState('')
  const [ctaLink, setCtaLink] = useState('')
  const [image, setImage] = useState('')
  const [bannerEnabled, setBannerEnabled] = useState(true)

  // Section
  const [sectionTitle, setSectionTitle] = useState('')
  const [sectionContent, setSectionContent] = useState('')
  const [displayOrder, setDisplayOrder] = useState(1)
  const [sectionEnabled, setSectionEnabled] = useState(true)

  // Footer
  const [footerNote, setFooterNote] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [address, setAddress] = useState('')
  const [facebook, setFacebook] = useState('')
  const [instagram, setInstagram] = useState('')
  const [tiktok, setTiktok] = useState('')

  useEffect(() => {
    let cancelled = false
    adminApi
      .getAdminSettings()
      .then((res) => {
        if (cancelled) return
        setEyebrow(res.appearance_banner.eyebrow || '')
        setTitle(res.appearance_banner.title || '')
        setDescription(res.appearance_banner.description || '')
        setCtaText(res.appearance_banner.cta_text || '')
        setCtaLink(res.appearance_banner.cta_link || '')
        setImage(res.appearance_banner.image_url || '')
        setBannerEnabled(res.appearance_banner.enabled ?? true)

        setSectionTitle(res.appearance_sections.section_title || '')
        setSectionContent(res.appearance_sections.section_content || '')
        setDisplayOrder(res.appearance_sections.display_order ?? 1)
        setSectionEnabled(res.appearance_sections.enabled ?? true)

        setFooterNote(res.appearance_footer.footer_note || '')
        setContactEmail(res.appearance_footer.contact_email || '')
        setContactPhone(res.appearance_footer.contact_phone || '')
        setAddress(res.appearance_footer.address || '')
        setFacebook(res.appearance_footer.facebook || '')
        setInstagram(res.appearance_footer.instagram || '')
        setTiktok(res.appearance_footer.tiktok || '')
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

  const handleUploadBanner = async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setNotice('Chọn ảnh JPG, PNG hoặc WebP nhỏ hơn 5 MB.')
      return
    }
    setUploading(true)
    try {
      const url = await adminApi.uploadImage(file)
      setImage(url)
      setNotice('Đã upload ảnh banner lên Cloudinary!')
    } catch (err) {
      console.error(err)
      setNotice('Không thể upload ảnh (hãy kiểm tra cấu hình Cloudinary trong backend/.env).')
    } finally {
      setUploading(false)
    }
  }

  const handleSave = async (actionLabel: string) => {
    setSaving(true)
    setNotice('')
    try {
      await adminApi.updateAdminSettings({
        appearance_banner: {
          eyebrow: eyebrow.trim(),
          title: title.trim(),
          description: description.trim(),
          cta_text: ctaText.trim(),
          cta_link: ctaLink.trim(),
          image_url: image.trim(),
          enabled: bannerEnabled,
        },
        appearance_sections: {
          section_title: sectionTitle.trim(),
          section_content: sectionContent.trim(),
          display_order: displayOrder,
          enabled: sectionEnabled,
        },
        appearance_footer: {
          footer_note: footerNote.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          address: address.trim(),
          facebook: facebook.trim(),
          instagram: instagram.trim(),
          tiktok: tiktok.trim(),
        },
      })
      setNotice(`${actionLabel} thành công và đã lưu vào hệ thống!`)
    } catch (err: any) {
      setNotice(err?.response?.data?.detail || 'Lỗi khi lưu cấu hình giao diện.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="DẤU ẤN THƯƠNG HIỆU"
        title="Giao diện website"
        description="Tùy chỉnh Banner trang chủ, nội dung giới thiệu và thông tin Footer."
        actions={
          <>
            <AdminButton variant="outline" onClick={() => setPreview(!preview)}>
              <Eye />
              {preview ? 'Quay lại chỉnh sửa' : 'Xem trước'}
            </AdminButton>
            <AdminButton onClick={() => handleSave('Xuất bản giao diện')} disabled={saving || loading}>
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
        <section className="appearance-preview">
          <span className="eyebrow">{eyebrow || 'BẢN XEM TRƯỚC BANNER'}</span>
          {image && <img src={image} alt="Banner đã chọn" />}
          <h1 className="text-2xl font-light mt-3 mb-2">{title || 'Chưa có tiêu đề'}</h1>
          <p className="text-sm text-gray-500">{description}</p>
        </section>
      ) : (
        <div className="appearance-layout">
          <section className="appearance-form">
            <div className="panel-heading">
              <h2>{tab}</h2>
              {tab !== 'Footer & liên hệ' && (
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={tab === 'Banner trang chủ' ? bannerEnabled : sectionEnabled}
                    onChange={(e) =>
                      tab === 'Banner trang chủ'
                        ? setBannerEnabled(e.target.checked)
                        : setSectionEnabled(e.target.checked)
                    }
                  />
                  Hiển thị
                </label>
              )}
            </div>

            <div className="form-grid">
              {tab === 'Banner trang chủ' && (
                <>
                  <FormField label="Nhãn nhỏ (Eyebrow)" wide>
                    <input
                      value={eyebrow}
                      onChange={(e) => setEyebrow(e.target.value)}
                      placeholder="Bộ sưu tập — Thu Đông 2026"
                    />
                  </FormField>
                  <FormField label="Tiêu đề banner" wide>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Mặc đơn giản. Sống ý nghĩa."
                    />
                  </FormField>
                  <FormField label="Mô tả" wide>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={3}
                      placeholder="Nhập mô tả bộ sưu tập..."
                    />
                  </FormField>
                  <FormField label="Nội dung nút CTA">
                    <input
                      value={ctaText}
                      onChange={(e) => setCtaText(e.target.value)}
                      placeholder="Khám phá ngay"
                    />
                  </FormField>
                  <FormField label="Đường dẫn CTA">
                    <input
                      value={ctaLink}
                      onChange={(e) => setCtaLink(e.target.value)}
                      placeholder="/category/new-arrivals"
                    />
                  </FormField>
                  <FormField label="URL ảnh banner (hoặc upload bên dưới)" wide>
                    <input
                      value={image}
                      onChange={(e) => setImage(e.target.value)}
                      placeholder="https://..."
                    />
                  </FormField>
                  <div className="form-field field-wide">
                    <span>Upload ảnh banner lên Cloudinary</span>
                    <label className="upload-zone">
                      <ImagePlus size={26} />
                      <strong>
                        {uploading ? 'Đang upload...' : image ? 'Thay ảnh banner' : 'Chọn ảnh banner'}
                      </strong>
                      <span>JPG, PNG, WebP · tối đa 5 MB</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={uploading}
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (f) void handleUploadBanner(f)
                        }}
                      />
                    </label>
                    {image && (
                      <div className="banner-upload-preview">
                        <img src={image} alt="Xem trước banner" />
                        <AdminButton variant="ghost" onClick={() => setImage('')}>
                          <X />
                          Gỡ ảnh
                        </AdminButton>
                      </div>
                    )}
                  </div>
                </>
              )}

              {tab === 'Các section' && (
                <>
                  <FormField label="Tiêu đề section" wide>
                    <input
                      value={sectionTitle}
                      onChange={(e) => setSectionTitle(e.target.value)}
                      placeholder="Thiết kế từ sự tối giản"
                    />
                  </FormField>
                  <FormField label="Nội dung" wide>
                    <textarea
                      rows={4}
                      value={sectionContent}
                      onChange={(e) => setSectionContent(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Thứ tự hiển thị">
                    <input
                      type="number"
                      min={1}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(Number(e.target.value) || 1)}
                    />
                  </FormField>
                </>
              )}

              {tab === 'Footer & liên hệ' && (
                <>
                  <FormField label="Nội dung giới thiệu footer" wide>
                    <textarea
                      rows={3}
                      value={footerNote}
                      onChange={(e) => setFooterNote(e.target.value)}
                    />
                  </FormField>
                  <FormField label="Email liên hệ">
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="support@muji.vn"
                    />
                  </FormField>
                  <FormField label="Số điện thoại">
                    <input
                      type="tel"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      placeholder="1900 1234"
                    />
                  </FormField>
                  <FormField label="Địa chỉ" wide>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Địa chỉ cửa hàng"
                    />
                  </FormField>
                  <FormField label="Facebook" wide>
                    <input
                      type="url"
                      value={facebook}
                      onChange={(e) => setFacebook(e.target.value)}
                      placeholder="https://facebook.com"
                    />
                  </FormField>
                  <FormField label="Instagram" wide>
                    <input
                      type="url"
                      value={instagram}
                      onChange={(e) => setInstagram(e.target.value)}
                      placeholder="https://instagram.com"
                    />
                  </FormField>
                  <FormField label="TikTok" wide>
                    <input
                      type="url"
                      value={tiktok}
                      onChange={(e) => setTiktok(e.target.value)}
                      placeholder="https://tiktok.com"
                    />
                  </FormField>
                </>
              )}
            </div>

            <div className="appearance-save">
              <AdminButton variant="outline" onClick={() => handleSave('Lưu cấu hình')} disabled={saving}>
                <Check />
                {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
              </AdminButton>
            </div>
          </section>

          <aside className="appearance-inspiration">
            <img src={image || INSPIRATION_IMAGE} alt="Cảm hứng hình ảnh bộ sưu tập" />
            <span className="eyebrow">XEM NHANH</span>
            <h2>{title || 'Ít hơn, nhưng ý nghĩa hơn.'}</h2>
            <p>{description || 'Cấu hình được lưu trực tiếp lên server và áp dụng cho trang chủ.'}</p>
          </aside>
        </div>
      )}
    </main>
  )
}
