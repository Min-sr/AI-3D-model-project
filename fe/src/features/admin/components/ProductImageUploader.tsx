import React from 'react'
import { Box, ImagePlus, Maximize2, Upload, X } from 'lucide-react'
import { AdminButton } from './AdminButton'

export interface ProductImageItem {
  name: string
  url: string
}

interface ProductImageUploaderProps {
  images: ProductImageItem[]
  setImages: React.Dispatch<React.SetStateAction<ProductImageItem[]>>
  colors: string[]
  modelsByColor: Record<string, string>
  onSetColorModel: (color: string, url: string) => void
  onUpload: (files: FileList | null) => void
  onUploadGlbForColor: (color: string, file: File | null) => void
  onOpen3dConfigurator: () => void
  uploading?: boolean
}

export function ProductImageUploader({
  images,
  setImages,
  colors,
  modelsByColor,
  onSetColorModel,
  onUpload,
  onUploadGlbForColor,
  onOpen3dConfigurator,
  uploading = false,
}: ProductImageUploaderProps) {
  const effectiveColors = colors.length > 0 ? colors : ['Mặc định']
  const configuredCount = effectiveColors.filter((c) => {
    const matched = Object.entries(modelsByColor).find(
      ([k, v]) => k.trim().toLowerCase() === c.trim().toLowerCase() && Boolean(v?.trim())
    )
    return Boolean(matched)
  }).length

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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2">
            Mô hình 3D theo Màu sắc <span className="subtle-badge">Tùy chọn</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            {colors.length > 0
              ? 'Gắn tệp .glb tương ứng cho từng màu biến thể. Màu nào không gắn sẽ tự khóa thử đồ 3D.'
              : 'Chưa khai báo màu ở tab Biến thể — tạm gắn model mặc định hoặc qua tab Biến thể thêm màu trước.'}
          </p>
        </div>

        <AdminButton
          type="button"
          size="sm"
          disabled={configuredCount === 0}
          onClick={onOpen3dConfigurator}
        >
          <Maximize2 size={14} /> Mở cửa sổ Căn chỉnh 3D ({configuredCount}/{effectiveColors.length})
        </AdminButton>
      </div>

      <div className="mt-3 space-y-2.5">
        {effectiveColors.map((colorName) => {
          const matchedEntry = Object.entries(modelsByColor).find(
            ([k]) => k.trim().toLowerCase() === colorName.trim().toLowerCase()
          )
          const modelUrl = matchedEntry?.[1]?.trim() || ''

          return (
            <div
              key={colorName}
              className="rounded-lg border border-gray-200 bg-gray-50/70 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-white border border-gray-200 px-2.5 py-1 text-xs font-semibold text-gray-800">
                    <Box size={13} className="text-[#7f0019]" /> Màu: {colorName}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      modelUrl
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {modelUrl ? 'Đã gắn model 3D' : 'Chưa có model 3D'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-[#7f0019] hover:text-[#7f0019]">
                    <Upload size={12} /> {uploading ? 'Đang tải...' : 'Tải .glb'}
                    <input
                      type="file"
                      accept=".glb"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null
                        onUploadGlbForColor(colorName, f)
                        e.target.value = ''
                      }}
                    />
                  </label>

                  {modelUrl ? (
                    <AdminButton
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onSetColorModel(colorName, '')}
                    >
                      <X size={13} /> Gỡ
                    </AdminButton>
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={modelUrl}
                  onChange={(e) => onSetColorModel(colorName, e.target.value)}
                  placeholder="Hoặc dán URL .glb (VD: /models/ao-mau.glb)"
                  className="flex-1 min-w-[200px] rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-[#7f0019]"
                />
                <button
                  type="button"
                  onClick={() => onSetColorModel(colorName, '/models/ao-mau.glb')}
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-600 hover:border-[#7f0019] hover:text-[#7f0019]"
                >
                  Mẫu Áo
                </button>
                <button
                  type="button"
                  onClick={() => onSetColorModel(colorName, '/models/quan-mau.glb')}
                  className="rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-600 hover:border-[#7f0019] hover:text-[#7f0019]"
                >
                  Mẫu Quần
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
