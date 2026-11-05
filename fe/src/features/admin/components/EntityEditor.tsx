import { useRef, useState } from 'react'
import {
  ImagePlus,
  Box,
  X,
  ArrowUp,
  ArrowDown,
  Bold,
  Italic,
  List,
  Link2,
  Table2,
  Heading2,
  Eye,
  Check,
  Info,
} from 'lucide-react'
import type { ManagementKind } from '../types'
import { AdminModal } from './AdminModal'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'

type EntityEditorProps = {
  kind: ManagementKind
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EntityEditor({ kind, open, onOpenChange }: EntityEditorProps) {
  const product = kind === 'products'
  const page = kind === 'pages'
  const [tab, setTab] = useState(product ? 'Thông tin chung' : 'Nội dung')
  const [images, setImages] = useState<{ name: string; url: string }[]>([])
  const [glb, setGlb] = useState('')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(false)
  const [name, setName] = useState('')
  const [content, setContent] = useState('')
  const [slug, setSlug] = useState('')
  const editor = useRef<HTMLDivElement>(null)

  const tabs = product
    ? ['Thông tin chung', 'Hình ảnh & 3D', 'Biến thể']
    : ['Nội dung', 'SEO & hiển thị']

  function upload(files: FileList | null) {
    if (!files) return
    for (const f of Array.from(files)) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setError('Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.')
        continue
      }
      if (f.size > 5 * 1024 * 1024) {
        setError('Mỗi ảnh không được vượt quá 5 MB.')
        continue
      }
      const reader = new FileReader()
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((old) => [...old, { name: f.name, url: reader.result as string }])
        }
      }
      reader.readAsDataURL(f)
    }
  }

  function move(i: number, d: number) {
    setImages((old) => {
      const next = [...old]
      const target = i + d
      const current = next[i]
      const other = next[target]
      if (!current || !other) return old
      next[i] = other
      next[target] = current
      return next
    })
  }

  function format(command: string, value?: string) {
    editor.current?.focus()
    document.execCommand(command, false, value)
    setContent(editor.current?.innerHTML || '')
  }

  const title = product
    ? 'Thêm sản phẩm'
    : page
      ? 'Thêm trang nội dung'
      : 'Thêm danh mục'

  const description = product
    ? 'Một thiết kế mới, một câu chuyện mới.'
    : page
      ? 'Nội dung rõ ràng tạo nên sự tin tưởng.'
      : 'Tạo không gian riêng cho từng nhóm sản phẩm.'

  return (
    <AdminModal
      open={open}
      onClose={() => onOpenChange(false)}
      title={title}
      description={description}
      className="editor-dialog"
    >
      <div className="editor-tabs">
        {tabs.map((t) => (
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

      <form
        onSubmit={(e) => {
          e.preventDefault()
          setError(
            'Chưa kết nối dữ liệu. Thông tin chưa được lưu; hãy kết nối cửa hàng trước.',
          )
        }}
      >
        <div className="editor-body">
          {preview ? (
            <div className="content-preview">
              <span className="eyebrow">XEM TRƯỚC · CHƯA XUẤT BẢN</span>
              <h1>{name || 'Chưa có tiêu đề'}</h1>
              <div dangerouslySetInnerHTML={{ __html: content }} />
            </div>
          ) : (
            <>
              {(tab === 'Thông tin chung' || tab === 'Nội dung') && (
                <div className="form-grid">
                  <FormField
                    label={`${page ? 'Tiêu đề' : 'Tên ' + (product ? 'sản phẩm' : 'danh mục')} *`}
                    wide
                  >
                    <input
                      required
                      placeholder={product ? 'Nhập tên sản phẩm' : 'Nhập tiêu đề'}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </FormField>
                  <FormField label={product ? 'SKU *' : 'Slug *'}>
                    <input
                      required
                      placeholder={product ? 'MUJI-001' : 'gioi-thieu'}
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                    />
                  </FormField>

                  {product && (
                    <>
                      <FormField label="Danh mục">
                        <select>
                          <option>Chưa có danh mục</option>
                        </select>
                      </FormField>
                      <FormField label="Giá bán (VNĐ) *">
                        <input required type="number" min={0} placeholder="0" />
                      </FormField>
                      <FormField label="Giá gốc (VNĐ)">
                        <input type="number" min={0} placeholder="Không bắt buộc" />
                      </FormField>
                      <FormField label="Mô tả ngắn" wide>
                        <textarea rows={2} placeholder="Giới thiệu ngắn về thiết kế..." />
                      </FormField>
                      <FormField label="Mô tả chi tiết" wide>
                        <textarea rows={4} placeholder="Chi tiết sản phẩm..." />
                      </FormField>
                      <FormField label="Chất liệu">
                        <input placeholder="Ví dụ: Cotton, linen..." />
                      </FormField>
                      <FormField label="Kiểu dáng">
                        <input placeholder="Kiểu dáng sản phẩm" />
                      </FormField>
                      <FormField label="Đặc điểm nổi bật" wide>
                        <textarea rows={2} />
                      </FormField>
                      <FormField label="Hướng dẫn bảo quản" wide>
                        <textarea rows={2} />
                      </FormField>
                    </>
                  )}

                  {page && (
                    <div className="form-field field-wide">
                      <span>Nội dung</span>
                      <div className="rich-toolbar">
                        {(
                          [
                            { icon: Heading2, label: 'Tiêu đề', cmd: 'formatBlock', value: 'h2' },
                            { icon: Bold, label: 'In đậm', cmd: 'bold' },
                            { icon: Italic, label: 'In nghiêng', cmd: 'italic' },
                            {
                              icon: List,
                              label: 'Danh sách',
                              cmd: 'insertUnorderedList',
                            },
                          ] as const
                        ).map((b) => (
                          <AdminButton
                            key={b.cmd}
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={b.label}
                            onClick={() =>
                              format(b.cmd, 'value' in b ? b.value : undefined)
                            }
                          >
                            <b.icon />
                          </AdminButton>
                        ))}
                        <AdminButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Chèn liên kết"
                          onClick={() => {
                            const url = window.prompt('Đường dẫn https://')
                            if (url && /^https:\/\//.test(url)) format('createLink', url)
                          }}
                        >
                          <Link2 />
                        </AdminButton>
                        <AdminButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Chèn bảng"
                          onClick={() =>
                            format(
                              'insertHTML',
                              '<table border="1"><tbody><tr><td>Nội dung</td><td>Nội dung</td></tr><tr><td>Nội dung</td><td>Nội dung</td></tr></tbody></table><p><br></p>',
                            )
                          }
                        >
                          <Table2 />
                        </AdminButton>
                      </div>
                      <div
                        className="rich-editor"
                        contentEditable
                        suppressContentEditableWarning
                        ref={editor}
                        onInput={(e) => setContent(e.currentTarget.innerHTML)}
                        role="textbox"
                        aria-label="Nội dung trang"
                        data-placeholder="Bắt đầu viết câu chuyện của bạn..."
                      />
                    </div>
                  )}

                  {!product && !page && (
                    <FormField label="Mô tả" wide>
                      <textarea rows={4} placeholder="Mô tả danh mục..." />
                    </FormField>
                  )}
                </div>
              )}

              {tab === 'Hình ảnh & 3D' && (
                <>
                  <h3>Hình ảnh sản phẩm</h3>
                  <label className="upload-zone">
                    <ImagePlus size={28} />
                    <strong>Chọn ảnh sản phẩm</strong>
                    <span>JPG, PNG, WebP · tối đa 5 MB mỗi ảnh</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => upload(e.target.files)}
                    />
                  </label>
                  <div className="image-previews">
                    {images.map((im, i) => (
                      <div key={im.url}>
                        <img src={im.url} alt={im.name} />
                        <small>{i === 0 ? 'Ảnh đại diện' : `Ảnh ${i + 1}`}</small>
                        <div>
                          <AdminButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={i === 0}
                            aria-label="Di chuyển ảnh lên"
                            onClick={() => move(i, -1)}
                          >
                            <ArrowUp />
                          </AdminButton>
                          <AdminButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            disabled={i === images.length - 1}
                            aria-label="Di chuyển ảnh xuống"
                            onClick={() => move(i, 1)}
                          >
                            <ArrowDown />
                          </AdminButton>
                          <AdminButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Xóa ảnh"
                            onClick={() =>
                              setImages((old) => old.filter((_, j) => j !== i))
                            }
                          >
                            <X />
                          </AdminButton>
                        </div>
                      </div>
                    ))}
                  </div>

                  <h3 className="mt-6">
                    Mô hình 3D <span className="subtle-badge">Không bắt buộc</span>
                  </h3>
                  <label className="upload-zone compact-upload">
                    <Box size={26} />
                    <strong>{glb || 'Chọn tệp mô hình .glb'}</strong>
                    <span>GLB · tối đa 25 MB · Chỉ quản lý tài nguyên 3D</span>
                    <input
                      type="file"
                      accept=".glb"
                      onChange={async (e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        if (!f.name.toLowerCase().endsWith('.glb') || f.size > 25 * 1024 * 1024) {
                          setError('Chọn file .glb không lớn hơn 25 MB.')
                          return
                        }
                        const bytes = new Uint8Array(await f.slice(0, 4).arrayBuffer())
                        if (String.fromCharCode(...bytes) !== 'glTF') {
                          setError('File không có định dạng GLB hợp lệ.')
                          return
                        }
                        setGlb(f.name)
                        setError('')
                      }}
                    />
                  </label>
                  {glb && (
                    <AdminButton type="button" variant="ghost" onClick={() => setGlb('')}>
                      <X /> Gỡ mô hình
                    </AdminButton>
                  )}
                  <p className="form-hint">
                    Tệp hiện chỉ được chọn để xem trước, chưa tải lên hệ thống lưu trữ.
                  </p>
                </>
              )}

              {tab === 'Biến thể' && (
                <div className="form-grid">
                  <FormField label="Size">
                    <input placeholder="S, M, L, XL" />
                  </FormField>
                  <FormField label="Màu sắc">
                    <input placeholder="Trắng, xanh..." />
                  </FormField>
                  <FormField label="SKU biến thể">
                    <input placeholder="MUJI-001-S" />
                  </FormField>
                  <FormField label="Tồn kho">
                    <input type="number" min={0} defaultValue={0} />
                  </FormField>
                  <FormField label="Trạng thái hiển thị" wide>
                    <select>
                      <option>Bản nháp</option>
                      <option>Đang hiển thị</option>
                      <option>Đã ẩn</option>
                    </select>
                  </FormField>
                </div>
              )}

              {tab === 'SEO & hiển thị' && (
                <div className="form-grid">
                  <FormField label="Tiêu đề SEO" wide>
                    <input placeholder="Tiêu đề hiển thị trên tìm kiếm" />
                  </FormField>
                  <FormField label="Mô tả SEO" wide>
                    <textarea rows={3} />
                  </FormField>
                  <FormField label="Trạng thái" wide>
                    <select>
                      <option>Bản nháp</option>
                      <option>Đã xuất bản</option>
                      <option>Đã ẩn</option>
                    </select>
                  </FormField>
                </div>
              )}
            </>
          )}

          {error && (
            <div className="form-error" role="alert">
              <Info size={16} />
              {error}
            </div>
          )}
        </div>

        <div className="editor-footer">
          <AdminButton variant="ghost" type="button" onClick={() => onOpenChange(false)}>
            Hủy
          </AdminButton>
          <div>
            {page && (
              <AdminButton
                variant="outline"
                type="button"
                onClick={() => setPreview(!preview)}
              >
                <Eye />
                {preview ? 'Quay lại' : 'Xem trước'}
              </AdminButton>
            )}
            <AdminButton type="submit">
              <Check />
              Lưu bản nháp
            </AdminButton>
          </div>
        </div>
      </form>
    </AdminModal>
  )
}
