import { useState } from 'react'
import { Eye, Globe, Check, ImagePlus, X } from 'lucide-react'
import { PageHeading } from '../components/PageHeading'
import { ConnectionNote } from '../components/ConnectionNote'
import { AdminButton } from '../components/AdminButton'
import { FormField } from '../components/FormField'
import { INSPIRATION_IMAGE } from '../types/admin.types'

const TABS = ['Banner trang chủ', 'Các section', 'Footer & liên hệ'] as const

export function AppearancePage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Banner trang chủ')
  const [preview, setPreview] = useState(false)
  const [notice, setNotice] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState('')
  const [enabled, setEnabled] = useState(true)

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="DẤU ẤN THƯƠNG HIỆU"
        title="Giao diện website"
        description="Chăm chút từng chi tiết trong không gian của bạn."
        actions={
          <>
            <AdminButton variant="outline" onClick={() => setPreview(!preview)}>
              <Eye />
              {preview ? 'Quay lại chỉnh sửa' : 'Xem trước'}
            </AdminButton>
            <AdminButton
              onClick={() =>
                setNotice('Chưa kết nối dữ liệu. Thay đổi chưa được lưu hoặc xuất bản.')
              }
            >
              <Globe />
              Xuất bản
            </AdminButton>
          </>
        }
      />

      <ConnectionNote>
        Nội dung chưa được lưu. Cần kết nối dữ liệu để xuất bản lên website.
      </ConnectionNote>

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

      {preview ? (
        <section className="appearance-preview">
          <span className="eyebrow">BẢN XEM TRƯỚC · CHƯA XUẤT BẢN</span>
          {image && <img src={image} alt="Banner đã chọn" />}
          <h1 className="text-2xl font-light mt-3 mb-2">{title || 'Chưa có tiêu đề'}</h1>
          <p className="text-sm text-gray-500">{description}</p>
        </section>
      ) : (
        <div className="appearance-layout">
          <section className="appearance-form">
            <div className="panel-heading">
              <h2>{tab}</h2>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
                Hiển thị
              </label>
            </div>

            <div className="form-grid">
              {tab === 'Banner trang chủ' && (
                <>
                  <FormField label="Tiêu đề banner" wide>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Nhập tiêu đề banner"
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
                    <input placeholder="Khám phá bộ sưu tập" />
                  </FormField>
                  <FormField label="Đường dẫn CTA">
                    <input placeholder="/category/new-arrivals" />
                  </FormField>
                  <div className="form-field field-wide">
                    <span>Hình ảnh banner</span>
                    <label className="upload-zone">
                      <ImagePlus size={26} />
                      <strong>{image ? 'Thay ảnh banner' : 'Chọn ảnh banner'}</strong>
                      <span>JPG, PNG, WebP · tối đa 5 MB</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const f = e.target.files?.[0]
                          if (!f) return
                          if (
                            !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
                            f.size > 5 * 1024 * 1024
                          ) {
                            setNotice('Chọn ảnh JPG, PNG hoặc WebP nhỏ hơn 5 MB.')
                            return
                          }
                          const r = new FileReader()
                          r.onload = () => {
                            if (typeof r.result === 'string') setImage(r.result)
                          }
                          r.readAsDataURL(f)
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
                  <FormField label="Tên section" wide>
                    <input placeholder="Tên section" />
                  </FormField>
                  <FormField label="Nội dung" wide>
                    <textarea rows={4} />
                  </FormField>
                  <FormField label="Thứ tự hiển thị">
                    <input type="number" min={1} defaultValue={1} />
                  </FormField>
                  <FormField label="Bộ sưu tập nổi bật">
                    <select>
                      <option>Chưa có bộ sưu tập</option>
                    </select>
                  </FormField>
                </>
              )}

              {tab === 'Footer & liên hệ' && (
                <>
                  <FormField label="Nội dung footer" wide>
                    <textarea rows={3} />
                  </FormField>
                  <FormField label="Email liên hệ">
                    <input type="email" placeholder="Email cửa hàng" />
                  </FormField>
                  <FormField label="Số điện thoại">
                    <input type="tel" placeholder="Số điện thoại" />
                  </FormField>
                  <FormField label="Địa chỉ" wide>
                    <input placeholder="Địa chỉ cửa hàng" />
                  </FormField>
                  {['Facebook', 'Instagram', 'TikTok'].map((x) => (
                    <FormField label={x} wide key={x}>
                      <input type="url" placeholder="https://" />
                    </FormField>
                  ))}
                </>
              )}
            </div>

            <div className="appearance-save">
              <AdminButton
                variant="outline"
                onClick={() =>
                  setNotice('Chưa kết nối dữ liệu. Bản nháp chưa được lưu.')
                }
              >
                <Check />
                Lưu bản nháp
              </AdminButton>
            </div>
          </section>

          <aside className="appearance-inspiration">
            <img src={INSPIRATION_IMAGE} alt="Cảm hứng hình ảnh bộ sưu tập" />
            <span className="eyebrow">GÓC CẢM HỨNG</span>
            <h2>Ít hơn, nhưng ý nghĩa hơn.</h2>
            <p>Hình ảnh gợi ý, chưa được áp dụng cho website.</p>
          </aside>
        </div>
      )}
    </main>
  )
}
