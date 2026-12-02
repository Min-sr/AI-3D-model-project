// fe/src/features/admin/components/ProductModalEditor.tsx
import { useState, useEffect } from 'react'
import { Check, X } from 'lucide-react'
import { AdminModal } from './AdminModal'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import { Modal } from '../../../components/ui/Modal'
import { ProductImageUploader } from './ProductImageUploader'
import type { ProductImageItem } from './ProductImageUploader'
import { VariantEditorSection } from './VariantEditorSection'
import type { VariantItem } from './VariantEditorSection'
import {
  ProductAiContextTab,
  ProductSizeChartTab,
  ProductVariantTagsTab,
} from './ProductAiTabs'
import {
  adminApi,
  type SizeChartRow,
  type StyleTagItem,
} from '../services/adminApi'
import apiClient from '@/services/apiClient'

export type ProductModalEditorProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  editData?: any
}

const formatDateForInput = (dateString: string | null | undefined) => {
  if (!dateString) return ''
  try {
    const d = new Date(dateString)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  } catch {
    return ''
  }
}

const toSlug = (text: string) => {
  const clean = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return `${clean || 'san-pham'}-${Date.now()}`
}

export function ProductModalEditor(props: ProductModalEditorProps) {
  if (!props.open) return null
  return <ProductModalEditorContent key={props.editData?.id ?? 'new'} {...props} />
}

function ProductModalEditorContent({
  open,
  onOpenChange,
  onSuccess,
  editData,
}: ProductModalEditorProps) {
  const [tab, setTab] = useState('Thông tin chung')

  const [images, setImages] = useState<ProductImageItem[]>(() =>
    editData?.images?.map((img: any) => ({ name: 'Ảnh', url: img.image_url })) || []
  )
  const [glb, setGlb] = useState(() => editData?.glb_url || '')
  const [loading, setLoading] = useState(false)

  const [errorMsg, setErrorMsg] = useState('')
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false)

  const [name, setName] = useState(() => editData?.name || '')
  const [price, setPrice] = useState(() => editData?.price?.toString() || '')
  const [categoryId, setCategoryId] = useState(() => editData?.category_id?.toString() || '')
  const [material, setMaterial] = useState(() => editData?.material || '')
  const [content, setContent] = useState(() => editData?.description || '')
  const [status, setStatus] = useState(() => editData?.status || 'ACTIVE')

  const [variants, setVariants] = useState<VariantItem[]>(() =>
    editData?.variants?.length > 0
      ? editData.variants
      : [{ color: '', size: '', sku: '', stock: 0 }]
  )
  const [categories, setCategories] = useState<any[]>([])

  // State cho New / Sale / Thời gian
  const [isNew, setIsNew] = useState(() => (editData?.is_new !== undefined ? editData.is_new : true))
  const [isSale, setIsSale] = useState(() => (editData?.is_sale !== undefined ? editData.is_sale : false))
  const [discountPercent, setDiscountPercent] = useState(() => editData?.discount_percent || 0)
  const [newFrom, setNewFrom] = useState(() => formatDateForInput(editData?.new_from))
  const [newTo, setNewTo] = useState(() => formatDateForInput(editData?.new_to))
  const [saleFrom, setSaleFrom] = useState(() => formatDateForInput(editData?.sale_from))
  const [saleTo, setSaleTo] = useState(() => formatDateForInput(editData?.sale_to))

  // State cho Thông tin AI, Bảng Size & Style Tags
  const [aiContext, setAiContext] = useState('')
  const [sizeChart, setSizeChart] = useState<SizeChartRow[]>([])
  const [embeddingCount, setEmbeddingCount] = useState(0)
  const [styleTags, setStyleTags] = useState<StyleTagItem[]>([])
  const [variantTagsBySku, setVariantTagsBySku] = useState<Record<string, number[]>>({})
  const [aiDataLoaded, setAiDataLoaded] = useState(() => !editData?.id)

  // State mini-modal thêm Tag mới
  const [newTagModalOpen, setNewTagModalOpen] = useState(false)
  const [newTagName, setNewTagName] = useState('')
  const [newTagGroup, setNewTagGroup] = useState<'Phong cách' | 'Bối cảnh'>('Phong cách')
  const [newTagTargetSku, setNewTagTargetSku] = useState('')
  const [newTagSaving, setNewTagSaving] = useState(false)
  const [newTagError, setNewTagError] = useState('')

  const tabs = [
    'Thông tin chung',
    'Hình ảnh & 3D',
    'Biến thể',
    'Thông tin AI',
    'Bảng Size',
    'Gắn Tag',
  ]

  useEffect(() => {
    if (!open) return

    apiClient
      .get('/categories/')
      .then((res) => {
        const cats = res.data || []
        const roots = cats.filter((c: any) => !c.parent_id)
        const children = cats.filter((c: any) => c.parent_id)
        const mapped = roots.map((r: any) => ({
          ...r,
          isRoot: true,
          children: children.filter((c: any) => c.parent_id === r.id),
        }))
        setCategories(mapped)
      })
      .catch(console.error)

    adminApi.getStyleTags().then(setStyleTags).catch(console.error)

    if (editData?.id) {
      adminApi
        .getProductAiInfo(editData.id)
        .then((info) => {
          setAiContext(info.ai_context || '')
          setSizeChart(info.size_chart || [])
          setEmbeddingCount(info.embedding_count || 0)
          const map: Record<string, number[]> = {}
          for (const v of info.variants || []) {
            map[v.sku] = v.tag_ids || []
          }
          setVariantTagsBySku(map)
          setAiDataLoaded(true)
        })
        .catch((err) => {
          console.error('Lỗi tải AI info:', err)
        })
    }
  }, [open, editData?.id])

  async function handleCreateCustomTag() {
    const trimmed = newTagName.trim()
    if (!trimmed) {
      setNewTagError('Vui lòng nhập tên Tag.')
      return
    }
    try {
      setNewTagSaving(true)
      setNewTagError('')
      const created = await adminApi.createStyleTag({
        name: trimmed,
        tag_group: newTagGroup,
      })
      setStyleTags((prev) => [...prev, created])
      if (newTagTargetSku) {
        setVariantTagsBySku((prev) => ({
          ...prev,
          [newTagTargetSku]: [...(prev[newTagTargetSku] || []), created.id],
        }))
      }
      setNewTagName('')
      setNewTagModalOpen(false)
    } catch (err: any) {
      setNewTagError(err?.response?.data?.detail || 'Không thể tạo tag mới.')
    } finally {
      setNewTagSaving(false)
    }
  }

  async function handleDeleteCustomTag(tagId: number) {
    try {
      await adminApi.deleteStyleTag(tagId)
      setStyleTags((prev) => prev.filter((t) => t.id !== tagId))
      setVariantTagsBySku((prev) => {
        const next: Record<string, number[]> = {}
        for (const [sku, ids] of Object.entries(prev)) {
          next[sku] = ids.filter((id) => id !== tagId)
        }
        return next
      })
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.detail || 'Không thể xóa tag này.')
      setIsErrorModalOpen(true)
    }
  }

  async function upload(files: FileList | null) {
    if (!files) return
    for (const f of Array.from(files)) {
      if (f.size > 5 * 1024 * 1024) {
        setErrorMsg('Ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn!')
        setIsErrorModalOpen(true)
        continue
      }
      try {
        setLoading(true)
        const formData = new FormData()
        formData.append('file', f)
        const res = await apiClient.post('/products/upload-image', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setImages((old) => [...old, { name: f.name, url: res.data.image_url }])
      } catch (err) {
        console.error(err)
        setErrorMsg('Lỗi upload ảnh lên Cloudinary!')
        setIsErrorModalOpen(true)
      } finally {
        setLoading(false)
      }
    }
  }

  async function uploadGlbFile(file: File | null) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.glb')) {
      setErrorMsg('Chỉ hỗ trợ tệp mô hình 3D định dạng .glb!')
      setIsErrorModalOpen(true)
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setErrorMsg('Tệp .glb vượt quá giới hạn tối đa 25MB!')
      setIsErrorModalOpen(true)
      return
    }
    try {
      setLoading(true)
      const url = await adminApi.uploadGlb(file)
      setGlb(url)
    } catch (err: any) {
      console.error(err)
      setErrorMsg(err?.response?.data?.detail || 'Lỗi upload mô hình .glb lên Cloudinary!')
      setIsErrorModalOpen(true)
    } finally {
      setLoading(false)
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!name.trim()) {
      setErrorMsg('Vui lòng nhập tên sản phẩm!')
      setIsErrorModalOpen(true)
      return
    }
    if (!categoryId) {
      setErrorMsg('Vui lòng chọn danh mục sản phẩm!')
      setIsErrorModalOpen(true)
      return
    }
    if (!price || Number(price) <= 0) {
      setErrorMsg('Vui lòng nhập giá bán hợp lệ!')
      setIsErrorModalOpen(true)
      return
    }
    if (images.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 ảnh sản phẩm!')
      setTab('Hình ảnh & 3D')
      setIsErrorModalOpen(true)
      return
    }

    let hasVariantError = false
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i]
      if (!v.color.trim() || !v.size.trim() || !v.sku.trim()) {
        setErrorMsg(
          `Biến thể dòng ${i + 1} đang thiếu thông tin (Màu, Size hoặc SKU)! Vui lòng bổ sung.`
        )
        setTab('Biến thể')
        setIsErrorModalOpen(true)
        hasVariantError = true
        break
      }
    }
    if (hasVariantError) return

    const nonBlankSizeRows = sizeChart.filter(
      (r) =>
        r.size.trim() ||
        r.height_min != null ||
        r.height_max != null ||
        r.weight_min != null ||
        r.weight_max != null ||
        r.chest_min != null ||
        r.chest_max != null ||
        (r.note && r.note.trim())
    )
    if (nonBlankSizeRows.some((r) => !r.size.trim())) {
      setErrorMsg('Có dòng trong Bảng Size chưa nhập tên Size (VD: S, M, L)!')
      setTab('Bảng Size')
      setIsErrorModalOpen(true)
      return
    }

    try {
      setLoading(true)
      const toIsoOrNull = (val: string) => (val ? new Date(val).toISOString() : null)

      const payload = {
        category_id: Number(categoryId),
        name: name,
        slug: editData?.slug || toSlug(name),
        price: Number(price),
        material: material,
        glb_url: glb.trim() || null,
        description: content || 'Đang cập nhật',
        status: status,
        is_new: isNew,
        is_sale: isSale,
        discount_percent: isSale ? discountPercent : 0,
        new_from: toIsoOrNull(newFrom),
        new_to: toIsoOrNull(newTo),
        sale_from: toIsoOrNull(saleFrom),
        sale_to: toIsoOrNull(saleTo),
        image_urls: images.map((img) => img.url),
        variants: variants.map((v: any) => ({
          color: v.color,
          size: v.size,
          sku: v.sku,
          stock: Number(v.stock),
        })),
      }

      const savedRes = editData
        ? await apiClient.put(`/products/${editData.id}`, payload)
        : await apiClient.post('/products/', payload)
      const savedProduct = savedRes.data

      const shouldSyncAi =
        aiDataLoaded &&
        (Boolean(editData?.id) ||
          Boolean(aiContext.trim()) ||
          nonBlankSizeRows.length > 0 ||
          Object.values(variantTagsBySku).some((ids) => ids.length > 0))

      if (shouldSyncAi && savedProduct?.id) {
        const savedVariants: { id: number; sku: string }[] = savedProduct.variants || []
        const variantTagsPayload = savedVariants.map((sv) => ({
          variant_id: sv.id,
          tag_ids: variantTagsBySku[sv.sku] || [],
        }))
        await adminApi.updateProductAiInfo(savedProduct.id, {
          ai_context: aiContext.trim(),
          size_chart: nonBlankSizeRows.map((r) => ({
            ...r,
            size: r.size.trim(),
            note: r.note?.trim() || null,
          })),
          variant_tags: variantTagsPayload,
        })
      }

      if (onSuccess) onSuccess()
      onOpenChange(false)
    } catch (err: any) {
      console.error('Lỗi API:', err)
      let msg = 'Lỗi khi lưu sản phẩm. Vui lòng kiểm tra lại!'
      if (err.response && err.response.data && err.response.data.detail) {
        if (typeof err.response.data.detail === 'string') {
          msg = err.response.data.detail
        } else {
          msg = 'Dữ liệu không hợp lệ: ' + JSON.stringify(err.response.data.detail)
        }
      } else if (err.message === 'Network Error') {
        msg = 'Không thể kết nối đến máy chủ Backend!'
      }
      setErrorMsg(msg)
      setIsErrorModalOpen(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <AdminModal
        open={open}
        onClose={() => onOpenChange(false)}
        title={editData ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}
        description="Thông tin sản phẩm"
        className="editor-dialog"
      >
        <style>{`
          .editor-tabs .admin-btn.selected {
            background-color: #7f0019 !important;
            color: #fff !important;
          }
        `}</style>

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

        <form onSubmit={handleFormSubmit}>
          <div
            className="editor-body"
            style={{ maxHeight: '60vh', overflowY: 'auto' }}
          >
            {tab === 'Thông tin chung' && (
              <div className="form-grid">
                <FormField label="Tên sản phẩm *" wide>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Áo sơ mi trắng..."
                  />
                </FormField>

                <FormField label="Danh mục *">
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    <option value="">-- Chọn danh mục --</option>
                    {categories.map((root: any) =>
                      root.children.length > 0 ? (
                        <optgroup key={root.id} label={root.name}>
                          {root.children.map((child: any) => (
                            <option key={child.id} value={child.id}>
                              {root.name} - {child.name}
                            </option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={root.id} value={root.id}>
                          {root.name}
                        </option>
                      )
                    )}
                  </select>
                </FormField>

                <FormField label="Giá bán (VNĐ) *">
                  <input
                    type="number"
                    min={0}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="VD: 250000"
                  />
                </FormField>

                <FormField label="Trạng thái hiển thị">
                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <button
                      type="button"
                      onClick={() => setStatus('ACTIVE')}
                      style={{
                        flex: 1,
                        padding: '8px',
                        border:
                          status === 'ACTIVE'
                            ? '2px solid #7f0019'
                            : '1px solid #ddd',
                        background: status === 'ACTIVE' ? '#fff0f3' : 'white',
                        color: status === 'ACTIVE' ? '#7f0019' : '#666',
                        fontWeight: status === 'ACTIVE' ? 600 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      Hiển thị
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatus('HIDDEN')}
                      style={{
                        flex: 1,
                        padding: '8px',
                        border:
                          status === 'HIDDEN'
                            ? '2px solid #7f0019'
                            : '1px solid #ddd',
                        background: status === 'HIDDEN' ? '#fff0f3' : 'white',
                        color: status === 'HIDDEN' ? '#7f0019' : '#666',
                        fontWeight: status === 'HIDDEN' ? 600 : 400,
                        cursor: 'pointer',
                      }}
                    >
                      Ẩn
                    </button>
                  </div>
                </FormField>

                <FormField label="Chất liệu">
                  <input
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="VD: Cotton, Lụa..."
                  />
                </FormField>

                {/* === PHẦN LÊN LỊCH NEW === */}
                <FormField label="Bật nhãn Hàng Mới (NEW)">
                  <select
                    value={isNew ? 'true' : 'false'}
                    onChange={(e) => setIsNew(e.target.value === 'true')}
                  >
                    <option value="true">Có</option>
                    <option value="false">Không</option>
                  </select>
                </FormField>
                {isNew && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      gridColumn: '1 / -1',
                    }}
                  >
                    <FormField label="Từ ngày">
                      <input
                        type="datetime-local"
                        value={newFrom}
                        onChange={(e) => setNewFrom(e.target.value)}
                      />
                    </FormField>
                    <FormField label="Đến ngày">
                      <input
                        type="datetime-local"
                        value={newTo}
                        onChange={(e) => setNewTo(e.target.value)}
                      />
                    </FormField>
                  </div>
                )}

                {/* === PHẦN LÊN LỊCH SALE === */}
                <FormField label="Bật khuyến mãi (SALE)">
                  <select
                    value={isSale ? 'true' : 'false'}
                    onChange={(e) => setIsSale(e.target.value === 'true')}
                  >
                    <option value="false">Không</option>
                    <option value="true">Có</option>
                  </select>
                </FormField>
                {isSale && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr 1fr',
                      gap: '10px',
                      gridColumn: '1 / -1',
                    }}
                  >
                    <FormField label="Giảm giá (%)">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={discountPercent}
                        onChange={(e) =>
                          setDiscountPercent(Number(e.target.value))
                        }
                      />
                    </FormField>
                    <FormField label="Từ ngày">
                      <input
                        type="datetime-local"
                        value={saleFrom}
                        onChange={(e) => setSaleFrom(e.target.value)}
                      />
                    </FormField>
                    <FormField label="Đến ngày">
                      <input
                        type="datetime-local"
                        value={saleTo}
                        onChange={(e) => setSaleTo(e.target.value)}
                      />
                    </FormField>
                  </div>
                )}

                <FormField label="Mô tả chi tiết" wide>
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Mô tả về sản phẩm..."
                  />
                </FormField>
              </div>
            )}

            {tab === 'Hình ảnh & 3D' && (
              <ProductImageUploader
                images={images}
                setImages={setImages}
                glb={glb}
                setGlb={setGlb}
                onUpload={upload}
                onUploadGlb={uploadGlbFile}
              />
            )}

            {tab === 'Biến thể' && (
              <VariantEditorSection
                variants={variants}
                setVariants={setVariants}
              />
            )}

            {tab === 'Thông tin AI' && (
              <ProductAiContextTab
                aiContext={aiContext}
                setAiContext={setAiContext}
                embeddingCount={embeddingCount}
                isEditing={Boolean(editData?.id)}
              />
            )}

            {tab === 'Bảng Size' && (
              <ProductSizeChartTab
                sizeChart={sizeChart}
                setSizeChart={setSizeChart}
              />
            )}

            {tab === 'Gắn Tag' && (
              <ProductVariantTagsTab
                variants={variants}
                styleTags={styleTags}
                variantTagsBySku={variantTagsBySku}
                setVariantTagsBySku={setVariantTagsBySku}
                onOpenNewTagModal={(targetSku) => {
                  setNewTagTargetSku(targetSku)
                  setNewTagName('')
                  setNewTagError('')
                  setNewTagModalOpen(true)
                }}
                onDeleteCustomTag={handleDeleteCustomTag}
              />
            )}
          </div>

          <div className="editor-footer">
            <AdminButton
              variant="ghost"
              type="button"
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={loading}>
              <Check /> {loading ? 'Đang lưu...' : 'Lưu sản phẩm'}
            </AdminButton>
          </div>
        </form>
      </AdminModal>

      {newTagModalOpen && (
        <div
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !newTagSaving) {
              setNewTagModalOpen(false)
            }
          }}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(17, 24, 39, 0.5)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            style={{
              width: '100%',
              maxWidth: '420px',
              background: '#fff',
              borderRadius: '10px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25)',
              padding: '20px',
              position: 'relative',
            }}
          >
            <button
              type="button"
              onClick={() => setNewTagModalOpen(false)}
              disabled={newTagSaving}
              aria-label="Đóng"
              style={{
                position: 'absolute',
                top: '14px',
                right: '14px',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: '#6b7280',
              }}
            >
              <X size={18} />
            </button>

            <h3 style={{ margin: '0 0 6px', fontSize: '16px' }}>Thêm Style Tag mới</h3>
            <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#6b7280' }}>
              Tag mới sẽ được lưu vào hệ thống và tự động gắn cho biến thể đang chọn.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <FormField label="Tên Tag *" wide>
                <input
                  value={newTagName}
                  onChange={(e) => setNewTagName(e.target.value)}
                  placeholder="VD: Minimalist, Đi đám cưới, Chống nắng..."
                  autoFocus
                />
              </FormField>

              <FormField label="Nhóm Tag *" wide>
                <select
                  value={newTagGroup}
                  onChange={(e) =>
                    setNewTagGroup(e.target.value as 'Phong cách' | 'Bối cảnh')
                  }
                >
                  <option value="Phong cách">Phong cách</option>
                  <option value="Bối cảnh">Bối cảnh</option>
                </select>
              </FormField>

              {newTagError && (
                <p style={{ margin: 0, fontSize: '12px', color: '#dc2626' }}>
                  {newTagError}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
                <AdminButton
                  type="button"
                  variant="ghost"
                  disabled={newTagSaving}
                  onClick={() => setNewTagModalOpen(false)}
                >
                  Hủy
                </AdminButton>
                <AdminButton
                  type="button"
                  disabled={newTagSaving}
                  onClick={handleCreateCustomTag}
                >
                  {newTagSaving ? 'Đang thêm...' : 'Tạo Tag'}
                </AdminButton>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal
        isOpen={isErrorModalOpen}
        onClose={() => setIsErrorModalOpen(false)}
        type="error"
        title="Không thể hoàn tất"
        actionText="Đã hiểu"
      >
        {errorMsg}
      </Modal>
    </>
  )
}
