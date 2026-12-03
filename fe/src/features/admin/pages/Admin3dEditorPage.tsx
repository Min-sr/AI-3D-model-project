import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Box, Loader2, RotateCcw, Save, Shirt, Sliders, User } from 'lucide-react'
import { useUIStore } from '@/stores/uiStore'
import { TryOnViewer } from '@/features/virtual-try-on/components/TryOnViewer'
import {
  AVATAR_POSE_PRESETS,
  createDefaultAvatarPose,
  DEFAULT_GARMENT_TRANSFORM,
  detectGarmentKind,
  type AvatarGender,
  type AvatarPosePayload,
  type GarmentSlotKey,
  type GarmentTransformConfig,
  type GlbConfigPayload,
} from '@/features/virtual-try-on/types/tryOn.types'
import { PageHeading } from '../components/PageHeading'
import { AdminButton } from '../components/AdminButton'
import { adminApi } from '../services/adminApi'

type EditorTab = 'garment' | 'pose'

interface Admin3dProductItem {
  id: number
  name: string
  category_name?: string | null
  glb_url?: string | null
  glb_config?: GlbConfigPayload | null
  avatar_pose?: AvatarPosePayload | null
  variants?: Array<{ size?: string | null }>
}

function cloneDefaultTransform(src?: Partial<GarmentTransformConfig> | null): GarmentTransformConfig {
  return {
    position: {
      x: Number(src?.position?.x ?? DEFAULT_GARMENT_TRANSFORM.position.x),
      y: Number(src?.position?.y ?? DEFAULT_GARMENT_TRANSFORM.position.y),
      z: Number(src?.position?.z ?? DEFAULT_GARMENT_TRANSFORM.position.z),
    },
    scale: {
      x: Number(src?.scale?.x ?? DEFAULT_GARMENT_TRANSFORM.scale.x),
      y: Number(src?.scale?.y ?? DEFAULT_GARMENT_TRANSFORM.scale.y),
      z: Number(src?.scale?.z ?? DEFAULT_GARMENT_TRANSFORM.scale.z),
    },
    rotation: {
      x: Number(src?.rotation?.x ?? DEFAULT_GARMENT_TRANSFORM.rotation.x),
      y: Number(src?.rotation?.y ?? DEFAULT_GARMENT_TRANSFORM.rotation.y),
      z: Number(src?.rotation?.z ?? DEFAULT_GARMENT_TRANSFORM.rotation.z),
    },
  }
}

function normalizeGlbConfig(
  raw: GlbConfigPayload | null | undefined,
  fallbackTarget: GarmentSlotKey
): GlbConfigPayload {
  return {
    target: raw?.target === 'quan' || raw?.target === 'ao' ? raw.target : fallbackTarget,
    ao: cloneDefaultTransform(raw?.ao),
    quan: cloneDefaultTransform(raw?.quan),
  }
}

function normalizeAvatarPose(
  raw: AvatarPosePayload | null | undefined,
  fallbackGender: AvatarGender
): AvatarPosePayload {
  if (!raw) return createDefaultAvatarPose(fallbackGender)
  return {
    preset: raw.preset ?? 'custom',
    gender: raw.gender === 'female' || raw.gender === 'male' ? raw.gender : fallbackGender,
    shoulder_angle: Number(raw.shoulder_angle ?? 50),
    elbow_angle: Number(raw.elbow_angle ?? 10),
    hip_angle: Number(raw.hip_angle ?? 0),
  }
}

function inferGender(category?: string | null, name?: string): AvatarGender {
  const txt = `${category || ''} ${name || ''}`.toLowerCase()
  return /(nữ|váy|đầm|female|woman)/.test(txt) ? 'female' : 'male'
}

export function Admin3dEditorPage() {
  const [searchParams] = useSearchParams()
  const showSuccess = useUIStore((s) => s.showSuccess)
  const showModal = useUIStore((s) => s.showModal)

  const [products, setProducts] = useState<Admin3dProductItem[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [selectedProductId, setSelectedProductId] = useState<number | null>(null)
  const [activeTab, setActiveTab] = useState<EditorTab>('garment')
  const [glbUrl, setGlbUrl] = useState('/models/ao-mau.glb')
  const [previewSize, setPreviewSize] = useState('M')

  const [glbConfig, setGlbConfig] = useState<GlbConfigPayload>(() =>
    normalizeGlbConfig(null, 'ao')
  )
  const [avatarPose, setAvatarPose] = useState<AvatarPosePayload>(() =>
    createDefaultAvatarPose('male')
  )

  const applyProductToEditor = (item: Admin3dProductItem) => {
    setSelectedProductId(item.id)
    const kind = detectGarmentKind(item.category_name || '', item.name, item.glb_url)
    const defaultTarget: GarmentSlotKey = kind === 'lower' ? 'quan' : 'ao'
    const fallbackGlb = item.glb_url || (defaultTarget === 'quan' ? '/models/quan-mau.glb' : '/models/ao-mau.glb')
    setGlbUrl(fallbackGlb)
    setGlbConfig(normalizeGlbConfig(item.glb_config, defaultTarget))
    setAvatarPose(normalizeAvatarPose(item.avatar_pose, inferGender(item.category_name, item.name)))
    const sizes = (item.variants || []).map((v) => v.size).filter(Boolean) as string[]
    setPreviewSize(sizes.includes('M') ? 'M' : sizes[0] || 'M')
  }

  useEffect(() => {
    let cancelled = false
    const paramId = Number(searchParams.get('productId')) || null
    adminApi
      .getAdminProductsFor3d()
      .then((list) => {
        if (cancelled) return
        setProducts(list)
        if (list.length === 0) return
        const initial =
          (paramId ? list.find((p) => p.id === paramId) : undefined) ||
          list.find((p) => Boolean(p.glb_url)) ||
          list[0]
        if (initial) {
          applyProductToEditor(initial)
        }
      })
      .catch(() => {
        showModal({
          type: 'error',
          title: 'Lỗi tải sản phẩm',
          message: 'Không thể tải danh sách sản phẩm cho công cụ 3D Configurator.',
        })
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [searchParams, showModal])

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  )

  const currentSlot: GarmentSlotKey = glbConfig.target
  const currentTransform = useMemo(
    () => cloneDefaultTransform(glbConfig[currentSlot]),
    [glbConfig, currentSlot]
  )

  const handleSelectProduct = (productIdStr: string) => {
    const found = products.find((p) => p.id === Number(productIdStr))
    if (found) applyProductToEditor(found)
  }

  const updateVector = (
    group: 'position' | 'scale' | 'rotation',
    axis: 'x' | 'y' | 'z',
    value: number
  ) => {
    setGlbConfig((prev) => {
      const slotCfg = cloneDefaultTransform(prev[prev.target])
      return {
        ...prev,
        [prev.target]: {
          ...slotCfg,
          [group]: {
            ...slotCfg[group],
            [axis]: value,
          },
        },
      }
    })
  }

  const handleSwitchTarget = (nextTarget: GarmentSlotKey) => {
    setGlbConfig((prev) => ({ ...prev, target: nextTarget }))
    if (!selectedProduct?.glb_url) {
      setGlbUrl(nextTarget === 'quan' ? '/models/quan-mau.glb' : '/models/ao-mau.glb')
    }
  }

  const handleResetSlot = () => {
    setGlbConfig((prev) => ({
      ...prev,
      [prev.target]: cloneDefaultTransform(DEFAULT_GARMENT_TRANSFORM),
    }))
  }

  const handleApplyPreset = (presetKey: 'a-pose' | 't-pose') => {
    setAvatarPose((prev) => ({
      ...prev,
      ...AVATAR_POSE_PRESETS[presetKey],
    }))
  }

  const handleSave = async () => {
    if (!selectedProduct) return
    try {
      setSaving(true)
      const updated = await adminApi.updateProduct3dConfig(selectedProduct.id, {
        glb_url: glbUrl.trim() || null,
        glb_config: glbConfig,
        avatar_pose: avatarPose,
      })
      setProducts((prev) =>
        prev.map((item) => (item.id === updated.id ? { ...item, ...updated } : item))
      )
      showSuccess(`Đã lưu cấu hình 3D cho "${selectedProduct.name}"!`)
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Lưu cấu hình thất bại',
        message: err?.response?.data?.detail || 'Không thể lưu cấu hình 3D lên máy chủ.',
      })
    } finally {
      setSaving(false)
    }
  }

  const availableSizes = useMemo(() => {
    const raw = (selectedProduct?.variants || []).map((v) => v.size).filter(Boolean) as string[]
    return raw.length > 0 ? Array.from(new Set(raw)) : ['XS', 'S', 'M', 'L', 'XL']
  }, [selectedProduct])

  return (
    <div className="space-y-4">
      <PageHeading
        eyebrow="3D STUDIO"
        title="3D Asset Configurator"
        description="Căn chỉnh tư thế Avatar (A-Pose / T-Pose, khớp cơ thể) và vị trí, tỷ lệ, góc xoay Áo/Quần (.glb) khớp chuẩn trước khi hiển thị cho khách."
        actions={
          <AdminButton
            onClick={handleSave}
            disabled={saving || !selectedProduct}
            className="gap-2"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Lưu Cấu Hình
          </AdminButton>
        }
      />

      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-gray-200 bg-white text-sm text-gray-500">
          <Loader2 size={20} className="mr-2 animate-spin text-[#7f0019]" /> Đang tải dữ liệu sản phẩm 3D...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
          Chưa có sản phẩm nào trong cửa hàng để cấu hình 3D.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Cột trái: Khung 3D */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-gray-500">Dáng mẫu:</span>
                {(['male', 'female'] as AvatarGender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setAvatarPose((prev) => ({ ...prev, gender: g }))}
                    className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                      avatarPose.gender === g
                        ? 'border-[#7f0019] bg-[#7f0019]/10 text-[#7f0019]'
                        : 'border-gray-200 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {g === 'male' ? 'Avatar Nam' : 'Avatar Nữ'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-500">Size test:</span>
                <select
                  value={previewSize}
                  onChange={(e) => setPreviewSize(e.target.value)}
                  className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 outline-none focus:border-[#7f0019]"
                >
                  {availableSizes.map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <TryOnViewer
              gender={avatarPose.gender}
              glbUrl={glbUrl}
              productName={selectedProduct?.name}
              category={currentSlot === 'quan' ? 'Quần' : selectedProduct?.category_name || 'Áo'}
              selectedSize={previewSize}
              glbConfig={glbConfig}
              avatarPose={avatarPose}
              initialAutoRotate={false}
              viewerHeightClass="h-[460px] lg:h-[620px]"
            />
          </div>

          {/* Cột phải: Bảng điều khiển */}
          <aside className="lg:col-span-5 xl:col-span-4 rounded-xl border border-gray-200 bg-white p-4 space-y-4">
            {/* Chọn sản phẩm & file GLB */}
            <div className="space-y-3 border-b border-gray-100 pb-4">
              <div>
                <label htmlFor="editor-product-select" className="mb-1 block text-xs font-semibold text-gray-700">
                  Sản phẩm cần căn chỉnh
                </label>
                <select
                  id="editor-product-select"
                  value={selectedProduct?.id ?? ''}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-900 outline-none focus:border-[#7f0019]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.id} · {p.name} {p.glb_url ? '✓ 3D' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="editor-glb-url" className="mb-1 block text-xs font-semibold text-gray-700">
                  Đường dẫn mô hình 3D (.glb)
                </label>
                <input
                  id="editor-glb-url"
                  type="text"
                  value={glbUrl}
                  onChange={(e) => setGlbUrl(e.target.value)}
                  placeholder="/models/ao-mau.glb hoặc URL Cloudinary"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-xs text-gray-800 outline-none focus:border-[#7f0019]"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setGlbUrl('/models/ao-mau.glb')
                      setGlbConfig((prev) => ({ ...prev, target: 'ao' }))
                    }}
                    className="rounded border border-gray-200 px-2 py-0.5 text-[11px] text-gray-600 hover:border-[#7f0019] hover:text-[#7f0019]"
                  >
                    Dùng /models/ao-mau.glb
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGlbUrl('/models/quan-mau.glb')
                      setGlbConfig((prev) => ({ ...prev, target: 'quan' }))
                    }}
                    className="rounded border border-gray-200 px-2 py-0.5 text-[11px] text-gray-600 hover:border-[#7f0019] hover:text-[#7f0019]"
                  >
                    Dùng /models/quan-mau.glb
                  </button>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('garment')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                  activeTab === 'garment'
                    ? 'bg-white text-[#7f0019] shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Shirt size={14} /> Chỉnh Trang Phục
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('pose')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors ${
                  activeTab === 'pose'
                    ? 'bg-white text-[#7f0019] shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <User size={14} /> Chỉnh Tư Thế
              </button>
            </div>

            {activeTab === 'garment' ? (
              <div className="space-y-4">
                {/* Chọn Áo / Quần */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        { id: 'ao', label: 'Áo' },
                        { id: 'quan', label: 'Quần' },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSwitchTarget(t.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          currentSlot === t.id
                            ? 'border-[#7f0019] bg-[#7f0019] text-white'
                            : 'border-gray-200 text-gray-600 hover:border-gray-400'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleResetSlot}
                    className="inline-flex items-center gap-1 text-[11px] text-gray-500 hover:text-[#7f0019]"
                  >
                    <RotateCcw size={12} /> Đặt lại mặc định
                  </button>
                </div>

                {/* Position */}
                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <Sliders size={12} /> Position (m)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`pos-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-6 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={-0.6}
                        max={0.6}
                        step={0.01}
                        value={currentTransform.position[axis]}
                        onChange={(e) => updateVector('position', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <span className="w-14 text-right font-mono text-[11px] text-gray-700">
                        {currentTransform.position[axis].toFixed(2)}
                      </span>
                    </label>
                  ))}
                </div>

                {/* Scale */}
                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <Box size={12} /> Scale (x)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`scale-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-6 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={0.5}
                        max={1.6}
                        step={0.01}
                        value={currentTransform.scale[axis]}
                        onChange={(e) => updateVector('scale', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <span className="w-14 text-right font-mono text-[11px] text-gray-700">
                        {currentTransform.scale[axis].toFixed(2)}x
                      </span>
                    </label>
                  ))}
                </div>

                {/* Rotation */}
                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <RotateCcw size={12} /> Rotation (°)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`rot-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-6 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={currentTransform.rotation[axis]}
                        onChange={(e) => updateVector('rotation', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <span className="w-14 text-right font-mono text-[11px] text-gray-700">
                        {Math.round(currentTransform.rotation[axis])}°
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                    Preset Tư Thế Nhanh
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('a-pose')}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        avatarPose.preset === 'a-pose'
                          ? 'border-[#7f0019] bg-[#7f0019] text-white'
                          : 'border-gray-200 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      A-Pose (Xuôi tay)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('t-pose')}
                      className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
                        avatarPose.preset === 't-pose'
                          ? 'border-[#7f0019] bg-[#7f0019] text-white'
                          : 'border-gray-200 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      T-Pose (Dang tay)
                    </button>
                  </div>
                </div>

                <div className="space-y-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">Khớp Vai (Hạ / Dang tay)</span>
                      <span className="font-mono text-[#7f0019]">{avatarPose.shoulder_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={80}
                      step={1}
                      value={avatarPose.shoulder_angle}
                      onChange={(e) =>
                        setAvatarPose((prev) => ({
                          ...prev,
                          preset: 'custom',
                          shoulder_angle: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#7f0019]"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">Khớp Khuỷu tay (Gập cẳng tay)</span>
                      <span className="font-mono text-[#7f0019]">{avatarPose.elbow_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={75}
                      step={1}
                      value={avatarPose.elbow_angle}
                      onChange={(e) =>
                        setAvatarPose((prev) => ({
                          ...prev,
                          preset: 'custom',
                          elbow_angle: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#7f0019]"
                    />
                  </label>

                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">Khớp Hông (Thế đứng chân)</span>
                      <span className="font-mono text-[#7f0019]">{avatarPose.hip_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={30}
                      step={1}
                      value={avatarPose.hip_angle}
                      onChange={(e) =>
                        setAvatarPose((prev) => ({
                          ...prev,
                          preset: 'custom',
                          hip_angle: Number(e.target.value),
                        }))
                      }
                      className="w-full accent-[#7f0019]"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={handleSave}
                disabled={saving || !selectedProduct}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7f0019] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#5c0013] disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                Lưu Cấu Hình
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
