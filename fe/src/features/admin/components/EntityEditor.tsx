//fe/src/features/admin/components/EntityEditor.tsx
import { useState, useEffect } from 'react'
import {
  ImagePlus, Box, X, Check, Plus, Trash2
} from 'lucide-react'
import type { ManagementKind } from '../types/admin.types'
import { AdminModal } from './AdminModal'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import { Modal } from '../../../components/ui/Modal'
import axios from 'axios'

const api = axios.create({ baseURL: 'http://127.0.0.1:8000/api/v1' });

type EntityEditorProps = {
  kind: ManagementKind
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  editData?: any
}

export function EntityEditor({ kind, open, onOpenChange, onSuccess, editData }: EntityEditorProps) {
  const product = kind === 'products'
  const [tab, setTab] = useState('Thông tin chung')
  
  const [images, setImages] = useState<{ name: string; url: string }[]>([])
  const [glb, setGlb] = useState('')
  const [loading, setLoading] = useState(false)
  
  const [errorMsg, setErrorMsg] = useState('')
  const [isErrorModalOpen, setIsErrorModalOpen] = useState(false)

  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [material, setMaterial] = useState('')
  const [content, setContent] = useState('')
  const [status, setStatus] = useState('ACTIVE')
  
  const [variants, setVariants] = useState<any[]>([{ color: '', size: '', sku: '', stock: 0 }])
  const [categories, setCategories] = useState<any[]>([])
  
  // State cho New / Sale / Thời gian
  const [isNew, setIsNew] = useState(true);
  const [isSale, setIsSale] = useState(false);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [newFrom, setNewFrom] = useState('');
  const [newTo, setNewTo] = useState('');
  const [saleFrom, setSaleFrom] = useState('');
  const [saleTo, setSaleTo] = useState('');

  const tabs = product
    ? ['Thông tin chung', 'Hình ảnh & 3D', 'Biến thể']
    : ['Nội dung', 'SEO & hiển thị']

  // Hàm format ngày giờ cho input datetime-local
  const formatDateForInput = (dateString: string | null) => {
    if (!dateString) return '';
    try {
      return new Date(dateString).toISOString().slice(0, 16);
    } catch {
      return '';
    }
  };

  useEffect(() => {
    if (open) {
      api.get('/categories/').then(res => {
        const cats = res.data;
        const roots = cats.filter((c: any) => !c.parent_id);
        const children = cats.filter((c: any) => c.parent_id);
        const mapped = roots.map((r: any) => ({
          ...r, isRoot: true,
          children: children.filter((c: any) => c.parent_id === r.id)
        }));
        setCategories(mapped);
      }).catch(console.error)
    }
  }, [open])

  useEffect(() => {
    if (editData && open) {
      setName(editData.name || '')
      setPrice(editData.price?.toString() || '')
      setCategoryId(editData.category_id?.toString() || '')
      setMaterial(editData.material || '')
      setContent(editData.description || '')
      setStatus(editData.status || 'ACTIVE')
      setImages(editData.images?.map((img: any) => ({ name: 'Ảnh', url: img.image_url })) || [])
      setVariants(editData.variants?.length > 0 ? editData.variants : [{ color: '', size: '', sku: '', stock: 0 }])
      
      setIsNew(editData.is_new !== undefined ? editData.is_new : true);
      setIsSale(editData.is_sale !== undefined ? editData.is_sale : false);
      setDiscountPercent(editData.discount_percent || 0);
      
      setNewFrom(formatDateForInput(editData.new_from));
      setNewTo(formatDateForInput(editData.new_to));
      setSaleFrom(formatDateForInput(editData.sale_from));
      setSaleTo(formatDateForInput(editData.sale_to));
    } else {
      setName(''); setPrice(''); setMaterial(''); setContent(''); setImages([]); setStatus('ACTIVE'); setCategoryId('');
      setVariants([{ color: '', size: '', sku: '', stock: 0 }]);
      setIsNew(true);
      setIsSale(false);
      setDiscountPercent(0);
      setNewFrom(''); setNewTo(''); setSaleFrom(''); setSaleTo('');
    }
  }, [editData, open])

  async function upload(files: FileList | null) {
    if (!files) return
    for (const f of Array.from(files)) {
      if (f.size > 5 * 1024 * 1024) { 
        setErrorMsg('Ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn!'); 
        setIsErrorModalOpen(true); continue; 
      }
      try {
        setLoading(true);
        const formData = new FormData();
        formData.append('file', f);
        const res = await api.post('/products/upload-image', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        setImages((old) => [...old, { name: f.name, url: res.data.image_url }])
      } catch (err) { 
        setErrorMsg('Lỗi upload ảnh lên Cloudinary!'); 
        setIsErrorModalOpen(true);
      } finally { setLoading(false); }
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!product) return;
    
    if (!name.trim()) {
      setErrorMsg('Vui lòng nhập tên sản phẩm!'); setIsErrorModalOpen(true); return;
    }
    if (!categoryId) {
      setErrorMsg('Vui lòng chọn danh mục sản phẩm!'); setIsErrorModalOpen(true); return;
    }
    if (!price || Number(price) <= 0) {
      setErrorMsg('Vui lòng nhập giá bán hợp lệ!'); setIsErrorModalOpen(true); return;
    }
    if (images.length === 0) {
      setErrorMsg('Vui lòng chọn ít nhất 1 ảnh sản phẩm!'); 
      setTab('Hình ảnh & 3D'); setIsErrorModalOpen(true); return;
    }

    let hasVariantError = false;
    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      if (!v.color.trim() || !v.size.trim() || !v.sku.trim()) {
        setErrorMsg(`Biến thể dòng ${i + 1} đang thiếu thông tin (Màu, Size hoặc SKU)! Vui lòng bổ sung.`); 
        setTab('Biến thể'); 
        setIsErrorModalOpen(true); 
        hasVariantError = true;
        break;
      }
    }
    if (hasVariantError) return;

    try {
      setLoading(true);
      const payload = {
        category_id: Number(categoryId),
        name: name,
        slug: name.toLowerCase().replace(/ /g, '-') + '-' + Date.now(),
        price: Number(price),
        material: material,
        description: content || "Đang cập nhật",
        status: status,
        is_new: isNew,
        is_sale: isSale,
        discount_percent: isSale ? discountPercent : 0,
        new_from: newFrom || null,   // <-- Gửi ngày giờ
        new_to: newTo || null,       // <-- Gửi ngày giờ
        sale_from: saleFrom || null, // <-- Gửi ngày giờ
        sale_to: saleTo || null,     // <-- Gửi ngày giờ
        image_urls: images.map(img => img.url),
        variants: variants.map((v:any) => ({
          color: v.color, size: v.size, sku: v.sku, stock: Number(v.stock)
        }))
      };

      if (editData) {
        await api.put(`/products/${editData.id}`, payload);
      } else {
        await api.post('/products/', payload);
      }
      
      if (onSuccess) onSuccess();
      onOpenChange(false);

    } catch (err: any) {
      console.error("Lỗi API:", err);
      let msg = 'Lỗi khi lưu sản phẩm. Vui lòng kiểm tra lại!';
      if (err.response && err.response.data && err.response.data.detail) {
        if (typeof err.response.data.detail === 'string') {
            msg = err.response.data.detail; 
        } else {
            msg = "Dữ liệu không hợp lệ: " + JSON.stringify(err.response.data.detail);
        }
      } else if (err.message === 'Network Error') {
        msg = 'Không thể kết nối đến máy chủ Backend!';
      }
      setErrorMsg(msg); 
      setIsErrorModalOpen(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <AdminModal open={open} onClose={() => onOpenChange(false)} title={editData ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} description="Thông tin sản phẩm" className="editor-dialog">
        
        <style>{`
          .editor-tabs .admin-btn.selected {
            background-color: #7f0019 !important;
            color: #fff !important;
          }
        `}</style>

        <div className="editor-tabs">
          {tabs.map((t) => (
            <AdminButton key={t} variant="ghost" className={tab === t ? 'selected' : ''} onClick={() => setTab(t)}>{t}</AdminButton>
          ))}
        </div>

        <form onSubmit={handleFormSubmit}>
          <div className="editor-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
            
            {tab === 'Thông tin chung' && (
              <div className="form-grid">
                <FormField label="Tên sản phẩm *" wide>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Áo sơ mi trắng..." />
                </FormField>
                
                <FormField label="Danh mục *">
                  <select value={categoryId} onChange={e => setCategoryId(e.target.value)}>
                    <option value="">-- Chọn danh mục --</option>
                    {categories.map((root: any) => (
                      root.children.length > 0 ? (
                        <optgroup key={root.id} label={root.name}>
                          {root.children.map((child: any) => (
                            <option key={child.id} value={child.id}>{root.name} - {child.name}</option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={root.id} value={root.id}>{root.name}</option>
                      )
                    ))}
                  </select>
                </FormField>
                
                <FormField label="Giá bán (VNĐ) *">
                  <input type="number" min={0} value={price} onChange={e => setPrice(e.target.value)} placeholder="VD: 250000" />
                </FormField>
                
                <FormField label="Trạng thái hiển thị">
                  <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                    <button 
                      type="button" 
                      onClick={() => setStatus('ACTIVE')}
                      style={{ flex: 1, padding: '8px', border: status === 'ACTIVE' ? '2px solid #7f0019' : '1px solid #ddd', background: status === 'ACTIVE' ? '#fff0f3' : 'white', color: status === 'ACTIVE' ? '#7f0019' : '#666', fontWeight: status === 'ACTIVE' ? 600 : 400, cursor: 'pointer' }}
                    >
                      Hiển thị
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setStatus('HIDDEN')}
                      style={{ flex: 1, padding: '8px', border: status === 'HIDDEN' ? '2px solid #7f0019' : '1px solid #ddd', background: status === 'HIDDEN' ? '#fff0f3' : 'white', color: status === 'HIDDEN' ? '#7f0019' : '#666', fontWeight: status === 'HIDDEN' ? 600 : 400, cursor: 'pointer' }}
                    >
                      Ẩn
                    </button>
                  </div>
                </FormField>

                <FormField label="Chất liệu">
                  <input value={material} onChange={e => setMaterial(e.target.value)} placeholder="VD: Cotton, Lụa..." />
                </FormField>

                {/* === PHẦN LÊN LỊCH NEW === */}
                <FormField label="Bật nhãn Hàng Mới (NEW)">
                  <select value={isNew ? 'true' : 'false'} onChange={e => setIsNew(e.target.value === 'true')}>
                    <option value="true">Có</option>
                    <option value="false">Không</option>
                  </select>
                </FormField>
                {isNew && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', gridColumn: '1 / -1' }}>
                    <FormField label="Từ ngày">
                      <input type="datetime-local" value={newFrom} onChange={e => setNewFrom(e.target.value)} />
                    </FormField>
                    <FormField label="Đến ngày">
                      <input type="datetime-local" value={newTo} onChange={e => setNewTo(e.target.value)} />
                    </FormField>
                  </div>
                )}

                {/* === PHẦN LÊN LỊCH SALE === */}
                <FormField label="Bật khuyến mãi (SALE)">
                  <select value={isSale ? 'true' : 'false'} onChange={e => setIsSale(e.target.value === 'true')}>
                    <option value="false">Không</option>
                    <option value="true">Có</option>
                  </select>
                </FormField>
                {isSale && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px', gridColumn: '1 / -1' }}>
                    <FormField label="Giảm giá (%)">
                      <input type="number" min={0} max={100} value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} />
                    </FormField>
                    <FormField label="Từ ngày">
                      <input type="datetime-local" value={saleFrom} onChange={e => setSaleFrom(e.target.value)} />
                    </FormField>
                    <FormField label="Đến ngày">
                      <input type="datetime-local" value={saleTo} onChange={e => setSaleTo(e.target.value)} />
                    </FormField>
                  </div>
                )}
                
                <FormField label="Mô tả chi tiết" wide>
                  <textarea rows={4} value={content} onChange={e => setContent(e.target.value)} placeholder="Mô tả về sản phẩm..." />
                </FormField>
              </div>
            )}

            {tab === 'Hình ảnh & 3D' && (
              <>
                <h3>Hình ảnh sản phẩm (Bắt buộc)</h3>
                <label className="upload-zone">
                  <ImagePlus size={28} />
                  <strong>Chọn ảnh sản phẩm</strong>
                  <span>JPG, PNG, WebP · tối đa 5 MB</span>
                  <input type="file" multiple accept="image/*" onChange={(e) => upload(e.target.files)} />
                </label>
                <div className="image-previews">
                  {images.map((im, i) => (
                    <div key={i}>
                      <img src={im.url} alt="preview" />
                      <small>{i === 0 ? 'Ảnh đại diện' : `Ảnh ${i + 1}`}</small>
                      <div>
                        <AdminButton type="button" size="icon" variant="ghost" onClick={() => setImages(old => old.filter((_, j) => j !== i))}><X /></AdminButton>
                      </div>
                    </div>
                  ))}
                </div>

                <h3 className="mt-6">Mô hình 3D <span className="subtle-badge">Tùy chọn</span></h3>
                <label className="upload-zone compact-upload">
                  <Box size={26} />
                  <strong>{glb || 'Chọn tệp .glb'}</strong>
                  <span>GLB · tối đa 25 MB</span>
                  <input type="file" accept=".glb" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setGlb(f.name);
                  }} />
                </label>
              </>
            )}

            {tab === 'Biến thể' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                  <h3>Danh sách biến thể (Màu, Size, Tồn kho)</h3>
                  <AdminButton type="button" size="sm" onClick={() => setVariants([...variants, { color: '', size: '', sku: '', stock: 0 }])}>
                    <Plus size={14} /> Thêm dòng
                  </AdminButton>
                </div>
                
                {variants.map((v, index) => (
                  <div key={index} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr auto', gap: '10px', marginBottom: '10px', alignItems: 'end' }}>
                    <FormField label="Màu sắc">
                      <input placeholder="Đỏ..." value={v.color} onChange={e => {
                        const newV = [...variants]; newV[index].color = e.target.value; setVariants(newV);
                      }} />
                    </FormField>
                    <FormField label="Size">
                      <input placeholder="M..." value={v.size} onChange={e => {
                        const newV = [...variants]; newV[index].size = e.target.value; setVariants(newV);
                      }} />
                    </FormField>
                    <FormField label="Mã SKU">
                      <input placeholder="SP-M" value={v.sku} onChange={e => {
                        const newV = [...variants]; newV[index].sku = e.target.value; setVariants(newV);
                      }} />
                    </FormField>
                    <FormField label="Tồn kho">
                      <input type="number" min={0} value={v.stock} onChange={e => {
                        const newV = [...variants]; newV[index].stock = Number(e.target.value); setVariants(newV);
                      }} />
                    </FormField>
                    <AdminButton type="button" variant="ghost" size="icon" onClick={() => setVariants(variants.filter((_, i) => i !== index))}>
                      <Trash2 size={16} color="red" />
                    </AdminButton>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="editor-footer">
            <AdminButton variant="ghost" type="button" onClick={() => onOpenChange(false)}>Hủy</AdminButton>
            <AdminButton type="submit" disabled={loading}><Check /> {loading ? 'Đang lưu...' : 'Lưu sản phẩm'}</AdminButton>
          </div>
        </form>
      </AdminModal>

      <Modal isOpen={isErrorModalOpen} onClose={() => setIsErrorModalOpen(false)} type="error" title="Không thể hoàn tất" actionText="Đã hiểu">
        {errorMsg}
      </Modal>
    </>
  )
}