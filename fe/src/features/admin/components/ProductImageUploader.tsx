import React from 'react'
import { ImagePlus, Box, X } from 'lucide-react'
import { AdminButton } from './AdminButton'

export interface ProductImageItem {
  name: string
  url: string
}

interface ProductImageUploaderProps {
  images: ProductImageItem[]
  setImages: React.Dispatch<React.SetStateAction<ProductImageItem[]>>
  glb: string
  setGlb: (val: string) => void
  onUpload: (files: FileList | null) => void
  onUploadGlb?: (file: File | null) => void
}

export function ProductImageUploader({
  images,
  setImages,
  glb,
  setGlb,
  onUpload,
  onUploadGlb,
}: ProductImageUploaderProps) {
  return (
    <>
      <h3>Hình ảnh sản phẩm (Bắt buộc)</h3>
      <label className="upload-zone">
        <ImagePlus size={28} />
        <strong>Chọn ảnh sản phẩm</strong>
        <span>JPG, PNG, WebP · tối đa 5 MB</span>
        <input
          type="file"
          multiple
          accept="image/*"
          onChange={(e) => onUpload(e.target.files)}
        />
      </label>

      <div className="image-previews">
        {images.map((im, i) => (
          <div key={i}>
            <img src={im.url} alt="preview" />
            <small>{i === 0 ? 'Ảnh đại diện' : `Ảnh ${i + 1}`}</small>
            <div>
              <AdminButton
                type="button"
                size="icon"
                variant="ghost"
                onClick={() => setImages((old) => old.filter((_, j) => j !== i))}
              >
                <X />
              </AdminButton>
            </div>
          </div>
        ))}
      </div>

      <h3 className="mt-6">
        Mô hình 3D <span className="subtle-badge">Tùy chọn</span>
      </h3>
      <label className="upload-zone compact-upload">
        <Box size={26} />
        <strong>{glb ? 'Đã gắn mô hình .glb (bấm để thay)' : 'Chọn tệp .glb tải lên Cloud'}</strong>
        <span>GLB · tối đa 25 MB</span>
        <input
          type="file"
          accept=".glb"
          onChange={(e) => {
            const f = e.target.files?.[0] || null
            if (onUploadGlb) {
              onUploadGlb(f)
            } else if (f) {
              setGlb(f.name)
            }
          }}
        />
      </label>
      {glb && (
        <div
          style={{
            marginTop: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            fontSize: '12px',
            color: '#4b5563',
          }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            URL: {glb}
          </span>
          <AdminButton type="button" size="sm" variant="ghost" onClick={() => setGlb('')}>
            Xóa
          </AdminButton>
        </div>
      )}
    </>
  )
}
