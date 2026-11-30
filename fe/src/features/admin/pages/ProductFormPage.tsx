// import React, { useState, useEffect } from 'react'
// import { useNavigate, useParams, Link } from 'react-router-dom'
// import { ArrowLeft, Save, Plus, Trash2, ImagePlus, Loader2 } from 'lucide-react'
// import apiClient from '@/services/apiClient'
// import { Button } from '@/components/ui/Button'

// export function ProductFormPage() {
//   const { id } = useParams<{ id: string }>()
//   const isEdit = Boolean(id)
//   const navigate = useNavigate()

//   const [activeTab, setActiveTab] = useState<'info' | 'images' | 'variants'>('info')
//   const [loading, setLoading] = useState(false)
//   const [submitting, setSubmitting] = useState(false)
//   const [categories, setCategories] = useState<any[]>([])

//   // Form State
//   const [name, setName] = useState('')
//   const [price, setPrice] = useState('')
//   const [categoryId, setCategoryId] = useState('')
//   const [material, setMaterial] = useState('')
//   const [description, setDescription] = useState('')
//   const [status, setStatus] = useState('ACTIVE')

//   // State cho New / Sale / Thời gian
//   const [isNew, setIsNew] = useState(true)
//   const [newFrom, setNewFrom] = useState('')
//   const [newTo, setNewTo] = useState('')
//   const [isSale, setIsSale] = useState(false)
//   const [discountPercent, setDiscountPercent] = useState(0)
//   const [saleFrom, setSaleFrom] = useState('')
//   const [saleTo, setSaleTo] = useState('')

//   // Images & Variants
//   const [images, setImages] = useState<{ url: string; is_primary?: boolean }[]>([])
//   const [uploadingImage, setUploadingImage] = useState(false)
//   const [variants, setVariants] = useState<any[]>([
//     { color: '', size: '', sku: '', stock: '' }
//   ])

//   // Lấy danh mục
//   useEffect(() => {
//     apiClient.get('/categories/').then(res => {
//       const all = res.data || []
//       const roots = all.filter((c: any) => !c.parent_id)
//       const children = all.filter((c: any) => c.parent_id)
//       const mapped = roots.map((r: any) => ({
//         ...r,
//         children: children.filter((c: any) => c.parent_id === r.id)
//       }))
//       setCategories(mapped)
//     }).catch(err => console.error("Lỗi tải danh mục:", err))
//   }, [])

//   // Load dữ liệu cũ (nếu là Sửa)
//   useEffect(() => {
//     if (isEdit && id) {
//       setLoading(true)
//       apiClient.get(`/products/admin/all`).then(res => {
//         const found = res.data?.find((p: any) => p.id === Number(id))
//         if (found) {
//           setName(found.name || '')
//           setPrice(found.price?.toString() || '')
//           setCategoryId(found.category_id?.toString() || '')
//           setMaterial(found.material || '')
//           setDescription(found.description || '')
//           setStatus(found.status || 'ACTIVE')
          
//           setIsNew(found.is_new ?? true)
//           setNewFrom(found.new_from ? new Date(found.new_from).toISOString().slice(0, 16) : '')
//           setNewTo(found.new_to ? new Date(found.new_to).toISOString().slice(0, 16) : '')
          
//           setIsSale(found.is_sale ?? false)
//           setDiscountPercent(found.discount_percent || 0)
//           setSaleFrom(found.sale_from ? new Date(found.sale_from).toISOString().slice(0, 16) : '')
//           setSaleTo(found.sale_to ? new Date(found.sale_to).toISOString().slice(0, 16) : '')
          
//           setImages(found.images?.map((img: any) => ({ url: img.image_url, is_primary: img.is_primary })) || [])
//           if (found.variants && found.variants.length > 0) {
//             setVariants(found.variants.map((v: any) => ({...v, stock: v.stock.toString()})))
//           }
//         }
//       }).finally(() => setLoading(false))
//     }
//   }, [isEdit, id])

//   const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
//     const file = e.target.files?.[0]
//     if (!file) return
//     try {
//       setUploadingImage(true)
//       const formData = new FormData()
//       formData.append('file', file)
//       const res = await apiClient.post('/products/upload-image', formData, {
//         headers: { 'Content-Type': 'multipart/form-data' }
//       })
//       if (res.data?.image_url) {
//         setImages(prev => [...prev, { url: res.data.image_url, is_primary: prev.length === 0 }])
//       }
//     } catch (err: any) {
//       alert("Lỗi upload ảnh: " + (err.response?.data?.detail || err.message))
//     } finally {
//       setUploadingImage(false)
//     }
//   }

//   const handleAddVariant = () => {
//     setVariants(prev => [...prev, { color: '', size: '', sku: '', stock: '' }])
//   }

//   const handleRemoveVariant = (idx: number) => {
//     setVariants(prev => prev.filter((_, i) => i !== idx))
//   }

//   const handleVariantChange = (index: number, field: string, val: any) => {
//     setVariants(prev => {
//       const copy = [...prev]
//       copy[index] = { ...copy[index], [field]: val }
//       return copy
//     })
//   }

//   const handleSubmit = async (e: React.FormEvent) => {
//     e.preventDefault()
    
//     // Validate
//     if (!name.trim()) return alert("Vui lòng nhập tên sản phẩm!")
//     if (!price || Number(price) <= 0) return alert("Vui lòng nhập giá hợp lệ!")
//     if (!categoryId) return alert("Vui lòng chọn danh mục!")
//     if (images.length === 0) return alert("Vui lòng chọn ít nhất 1 ảnh sản phẩm!")

//     for (let i = 0; i < variants.length; i++) {
//       const v = variants[i]
//       if (!v.color || !v.size || !v.sku || v.stock === '') {
//         setActiveTab('variants')
//         return alert(`Vui lòng nhập đầy đủ Màu, Size, SKU và Số lượng cho Biến thể ${i + 1}!`)
//       }
//     }

//     const payload = {
//       name: name.trim(),
//       slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') + '-' + Date.now().toString().slice(-4),
//       category_id: Number(categoryId),
//       price: Number(price),
//       description,
//       material,
//       status,
//       is_new: isNew,
//       new_from: newFrom || null,
//       new_to: newTo || null,
//       is_sale: isSale,
//       discount_percent: isSale ? Number(discountPercent) : 0,
//       sale_from: saleFrom || null,
//       sale_to: saleTo || null,
//       image_urls: images.map(img => img.url),
//       variants: variants.map(v => ({
//         color: v.color,
//         size: v.size,
//         sku: v.sku,
//         stock: Number(v.stock),
//         price: Number(price)
//       }))
//     }

//     try {
//       setSubmitting(true)
//       if (isEdit) {
//         await apiClient.put(`/products/${id}`, payload)
//         alert("Cập nhật thành công!")
//       } else {
//         await apiClient.post('/products/', payload)
//         alert("Tạo sản phẩm thành công!")
//       }
//       navigate('/admin/products')
//     } catch (err: any) {
//       alert("Lỗi khi lưu: " + (err.response?.data?.detail || err.message))
//     } finally {
//       setSubmitting(false)
//     }
//   }

//   if (loading) return <div className="p-10 text-center"><Loader2 className="animate-spin inline-block mr-2" /> Đang tải...</div>

//   return (
//     <div className="max-w-5xl mx-auto p-6 md:p-8">
      
//       {/* HEADER - Căn chỉnh lại khoảng cách để không bị che nút */}
//       <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-4 border-b border-gray-200">
//         <div className="flex items-center gap-4">
//           <Link to="/admin/products" className="p-2 border border-gray-300 hover:bg-gray-50 transition-colors">
//             <ArrowLeft size={18} />
//           </Link>
//           <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Chỉnh Sửa Sản Phẩm' : 'Thêm Sản Phẩm Mới'}</h1>
//         </div>
//         <Button variant="primary" onClick={handleSubmit} disabled={submitting} isLoading={submitting}>
//           <Save size={16} /> Lưu Sản Phẩm
//         </Button>
//       </div>

//       {/* TABS */}
//       <div className="flex gap-2 border-b border-gray-200 mb-6">
//         <button type="button" onClick={() => setActiveTab('info')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'info' ? 'border-[#7f0019] text-[#7f0019]' : 'border-transparent text-gray-500'}`}>1. Thông Tin</button>
//         <button type="button" onClick={() => setActiveTab('images')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'images' ? 'border-[#7f0019] text-[#7f0019]' : 'border-transparent text-gray-500'}`}>2. Hình Ảnh ({images.length})</button>
//         <button type="button" onClick={() => setActiveTab('variants')} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors ${activeTab === 'variants' ? 'border-[#7f0019] text-[#7f0019]' : 'border-transparent text-gray-500'}`}>3. Biến Thể ({variants.length})</button>
//       </div>

//       {/* FORM CONTENT - Dùng class form-grid chuẩn */}
//       <form onSubmit={handleSubmit} className="management-panel" style={{ padding: '24px' }}>
        
//         {activeTab === 'info' && (
//           <div className="form-grid">
//             <div className="form-field field-wide">
//               <span>Tên sản phẩm *</span>
//               <input value={name} onChange={e => setName(e.target.value)} placeholder="VD: Áo Thun Cotton" />
//             </div>

//             <div className="form-field">
//               <span>Danh mục *</span>
//               <select value={categoryId} onChange={e => setCategoryId(e.target.value)}>
//                 <option value="">-- Chọn danh mục --</option>
//                 {categories.map((root: any) => (
//                   <optgroup key={root.id} label={root.name}>
//                     {/* XÓA DÒNG "Nữ (Chung)" ĐI, CHỈ HIỂN THỊ CON */}
//                     {root.children?.map((sub: any) => (
//                       <option key={sub.id} value={sub.id}>{root.name} - {sub.name}</option>
//                     ))}
//                     {root.children.length === 0 && (
//                       <option key={root.id} value={root.id}>{root.name}</option>
//                     )}
//                   </optgroup>
//                 ))}
//               </select>
//             </div>

//             <div className="form-field">
//               <span>Giá bán (VNĐ) *</span>
//               <input type="number" min={0} value={price} onChange={e => setPrice(e.target.value)} placeholder="VD: 250000" />
//             </div>

//             <div className="form-field">
//               <span>Trạng thái hiển thị</span>
//               <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
//                 <button type="button" onClick={() => setStatus('ACTIVE')} style={{ flex: 1, padding: '8px', border: status === 'ACTIVE' ? '2px solid #7f0019' : '1px solid #ddd', background: status === 'ACTIVE' ? '#fff0f3' : 'white', color: status === 'ACTIVE' ? '#7f0019' : '#666', fontWeight: status === 'ACTIVE' ? 600 : 400, cursor: 'pointer' }}>Hiển thị</button>
//                 <button type="button" onClick={() => setStatus('HIDDEN')} style={{ flex: 1, padding: '8px', border: status === 'HIDDEN' ? '2px solid #7f0019' : '1px solid #ddd', background: status === 'HIDDEN' ? '#fff0f3' : 'white', color: status === 'HIDDEN' ? '#7f0019' : '#666', fontWeight: status === 'HIDDEN' ? 600 : 400, cursor: 'pointer' }}>Ẩn</button>
//               </div>
//             </div>

//             <div className="form-field">
//               <span>Chất liệu</span>
//               <input value={material} onChange={e => setMaterial(e.target.value)} placeholder="VD: Cotton" />
//             </div>

//             <div className="form-field field-wide">
//               <span>Mô tả chi tiết</span>
//               <textarea rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Mô tả sản phẩm..." />
//             </div>

//             {/* PHẦN LÊN LỊCH NEW / SALE */}
//             <div className="form-field field-wide" style={{ borderTop: '1px solid #eee', paddingTop: '15px' }}>
//               <span>Thiết lập Nhãn (Tag)</span>
              
//               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '10px' }}>
//                 {/* NEW */}
//                 <div style={{ border: '1px solid #eee', padding: '12px' }}>
//                   <label className="flex items-center gap-2 cursor-pointer text-sm mb-3 font-medium">
//                     <input type="checkbox" checked={isNew} onChange={e => setIsNew(e.target.checked)} className="w-4 h-4 text-[#7f0019]" />
//                     <span>Hàng Mới Về (NEW)</span>
//                   </label>
//                   {isNew && (
//                     <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                       <div className="form-field">
//                         <span style={{ fontSize: '10px' }}>Từ ngày</span>
//                         <input type="datetime-local" value={newFrom} onChange={e => setNewFrom(e.target.value)} style={{ padding: '6px', fontSize: '12px' }} />
//                       </div>
//                       <div className="form-field">
//                         <span style={{ fontSize: '10px' }}>Đến ngày</span>
//                         <input type="datetime-local" value={newTo} onChange={e => setNewTo(e.target.value)} style={{ padding: '6px', fontSize: '12px' }} />
//                       </div>
//                     </div>
//                   )}
//                 </div>

//                 {/* SALE */}
//                 <div style={{ border: '1px solid #eee', padding: '12px' }}>
//                   <label className="flex items-center gap-2 cursor-pointer text-sm mb-3 font-medium">
//                     <input type="checkbox" checked={isSale} onChange={e => setIsSale(e.target.checked)} className="w-4 h-4 text-[#7f0019]" />
//                     <span>Đang Giảm Giá (SALE)</span>
//                   </label>
//                   {isSale && (
//                     <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
//                       <div className="form-field">
//                         <span style={{ fontSize: '10px' }}>Giảm giá (%)</span>
//                         <input type="number" min={1} max={99} value={discountPercent} onChange={e => setDiscountPercent(Number(e.target.value))} style={{ padding: '6px', fontSize: '12px' }} />
//                       </div>
//                       <div className="form-field">
//                         <span style={{ fontSize: '10px' }}>Từ ngày</span>
//                         <input type="datetime-local" value={saleFrom} onChange={e => setSaleFrom(e.target.value)} style={{ padding: '6px', fontSize: '12px' }} />
//                       </div>
//                       <div className="form-field">
//                         <span style={{ fontSize: '10px' }}>Đến ngày</span>
//                         <input type="datetime-local" value={saleTo} onChange={e => setSaleTo(e.target.value)} style={{ padding: '6px', fontSize: '12px' }} />
//                       </div>
//                     </div>
//                   )}
//                 </div>
//               </div>
//             </div>
//           </div>
//         )}

//         {/* TAB 2, 3 GIỮ NGUYÊN NHƯ CŨ */}
//         {activeTab === 'images' && (
//           <div>
//             <h3 className="text-sm font-semibold mb-4 uppercase">Hình ảnh sản phẩm (Bắt buộc)</h3>
//             <div className="flex flex-wrap gap-4 items-center mb-6">
//               {images.map((img, i) => (
//                 <div key={i} className="relative w-28 h-32 border border-gray-200 rounded overflow-hidden group">
//                   <img src={img.url} alt="product" className="w-full h-full object-cover" />
//                   <button type="button" onClick={() => setImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
//                     <Trash2 size={12} />
//                   </button>
//                   {i === 0 && <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] text-center py-0.5">Ảnh bìa</span>}
//                 </div>
//               ))}
//               <label className="upload-zone" style={{ width: '112px', height: '128px', margin: 0, padding: 0 }}>
//                 {uploadingImage ? <Loader2 size={20} className="animate-spin text-gray-500" /> : (
//                   <>
//                     <ImagePlus size={22} className="text-gray-400 mb-1" />
//                     <span className="text-[11px] text-gray-500">Tải ảnh lên</span>
//                   </>
//                 )}
//                 <input type="file" accept="image/*" onChange={handleImageUpload} disabled={uploadingImage} className="hidden" />
//               </label>
//             </div>
//           </div>
//         )}

//         {activeTab === 'variants' && (
//           <div>
//             <div className="flex justify-between items-center mb-4">
//               <h3 className="text-sm font-semibold uppercase">Danh sách biến thể (Bắt buộc nhập)</h3>
//               <Button variant="outline" size="sm" onClick={handleAddVariant} type="button">
//                 <Plus size={14} /> Thêm Biến Thể
//               </Button>
//             </div>

//             <div className="overflow-x-auto">
//               <table className="w-full text-left text-sm">
//                 <thead className="bg-gray-50 text-gray-600 text-xs uppercase">
//                   <tr>
//                     <th className="py-2.5 px-3">Màu sắc *</th>
//                     <th className="py-2.5 px-3">Size *</th>
//                     <th className="py-2.5 px-3">Mã SKU *</th>
//                     <th className="py-2.5 px-3">Tồn kho *</th>
//                     <th className="py-2.5 px-3 text-right">Thao tác</th>
//                   </tr>
//                 </thead>
//                 <tbody className="divide-y divide-gray-100">
//                   {variants.map((v, idx) => (
//                     <tr key={idx}>
//                       <td className="py-2 px-3">
//                         <input type="text" placeholder="Đỏ..." value={v.color} onChange={e => handleVariantChange(idx, 'color', e.target.value)} className="w-28 px-2 py-1 border border-gray-300 rounded text-xs" />
//                       </td>
//                       <td className="py-2 px-3">
//                         <input type="text" placeholder="M..." value={v.size} onChange={e => handleVariantChange(idx, 'size', e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded text-xs" />
//                       </td>
//                       <td className="py-2 px-3">
//                         <input type="text" placeholder="SP-01-M" value={v.sku} onChange={e => handleVariantChange(idx, 'sku', e.target.value)} className="w-36 px-2 py-1 border border-gray-300 rounded text-xs font-mono" />
//                       </td>
//                       <td className="py-2 px-3">
//                         <input type="number" placeholder="0" min={0} value={v.stock} onChange={e => handleVariantChange(idx, 'stock', e.target.value)} className="w-20 px-2 py-1 border border-gray-300 rounded text-xs" />
//                       </td>
//                       <td className="py-2 px-3 text-right">
//                         {variants.length > 1 && (
//                           <button type="button" onClick={() => handleRemoveVariant(idx)} className="text-red-500 hover:text-red-700 p-1">
//                             <Trash2 size={14} />
//                           </button>
//                         )}
//                       </td>
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>
//           </div>
//         )}
//       </form>
//     </div>
//   )
// }