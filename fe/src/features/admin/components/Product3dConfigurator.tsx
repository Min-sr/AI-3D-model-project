import { useEffect, useState } from 'react'
import { Box, Check, Copy, Loader2, Maximize2, RotateCcw, Save, Shirt, Sliders, User, X } from 'lucide-react'
import { TryOnViewer } from '@/features/virtual-try-on/components/TryOnViewer'
import {
  AVATAR_POSE_PRESETS,
  cloneGarmentTransform,
  DEFAULT_GARMENT_TRANSFORM,
  findColorMapEntry,
  type AvatarGender,
  type AvatarPosePayload,
  type Color3dOption,
  type GarmentSlotKey,
  type GlbConfigPayload,
} from '@/features/virtual-try-on/types/tryOn.types'

type EditorTab = 'garment' | 'pose'

interface Product3dConfiguratorProps {
  open: boolean
  onClose: () => void
  colorModels: Color3dOption[]
  productName: string
  categoryLabel?: string
  categoryGender: AvatarGender | null
  glbConfig: GlbConfigPayload
  setGlbConfig: React.Dispatch<React.SetStateAction<GlbConfigPayload>>
  avatarPose: AvatarPosePayload
  setAvatarPose: React.Dispatch<React.SetStateAction<AvatarPosePayload>>
  canQuickSave?: boolean
  saving3d?: boolean
  onQuickSave3d?: () => Promise<void>
}

export function Product3dConfigurator({
  open,
  onClose,
  colorModels,
  productName,
  categoryLabel,
  categoryGender,
  glbConfig,
  setGlbConfig,
  avatarPose,
  setAvatarPose,
  canQuickSave = false,
  saving3d = false,
  onQuickSave3d,
}: Product3dConfiguratorProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('garment')
  const [selectedColor, setSelectedColor] = useState<string>(() => colorModels[0]?.color || '')

  const activeColorOption =
    colorModels.find((c) => c.color.toLowerCase() === selectedColor.toLowerCase()) ||
    colorModels[0] ||
    null
  const currentColor = activeColorOption?.color || ''

  // Ngăn phím Escape đóng nhầm modal Thêm/Sửa sản phẩm bên dưới
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [open, onClose])

  if (!open || !activeColorOption) return null

  const colorCfgMatch = findColorMapEntry(glbConfig.configs_by_color, currentColor)
  const effectiveColorConfig: GlbConfigPayload = colorCfgMatch?.value ?? glbConfig
  const colorPoseMatch = findColorMapEntry(glbConfig.poses_by_color, currentColor)
  const rawPose = colorPoseMatch?.value ?? avatarPose
  const effectiveGender: AvatarGender = categoryGender ?? rawPose.gender
  const effectivePose: AvatarPosePayload = { ...rawPose, gender: effectiveGender }

  const currentSlot: GarmentSlotKey = effectiveColorConfig.target
  const currentTransform = cloneGarmentTransform(effectiveColorConfig[currentSlot])

  const updateCurrentColorConfig = (updater: (cfg: GlbConfigPayload) => GlbConfigPayload) => {
    setGlbConfig((prev) => {
      const matched = findColorMapEntry(prev.configs_by_color, currentColor)
      const existing = matched?.value ?? {
        target: prev.target,
        ao: cloneGarmentTransform(prev.ao),
        quan: cloneGarmentTransform(prev.quan),
      }
      const nextColorCfg = updater(existing)
      const nextConfigs = { ...(prev.configs_by_color || {}) }
      if (matched && matched.key !== currentColor) {
        delete nextConfigs[matched.key]
      }
      nextConfigs[currentColor] = nextColorCfg
      return {
        ...prev,
        target: nextColorCfg.target,
        ao: nextColorCfg.ao,
        quan: nextColorCfg.quan,
        configs_by_color: nextConfigs,
      }
    })
  }

  const updateCurrentColorPose = (updater: (pose: AvatarPosePayload) => AvatarPosePayload) => {
    const matched = findColorMapEntry(glbConfig.poses_by_color, currentColor)
    const basePose: AvatarPosePayload = {
      ...(matched?.value ?? avatarPose),
      gender: effectiveGender,
    }
    const nextPose = updater(basePose)
    setAvatarPose(nextPose)
    setGlbConfig((prev) => {
      const prevMatch = findColorMapEntry(prev.poses_by_color, currentColor)
      const nextPoses = { ...(prev.poses_by_color || {}) }
      if (prevMatch && prevMatch.key !== currentColor) {
        delete nextPoses[prevMatch.key]
      }
      nextPoses[currentColor] = nextPose
      return {
        ...prev,
        poses_by_color: nextPoses,
      }
    })
  }

  const updateVector = (
    group: 'position' | 'scale' | 'rotation',
    axis: 'x' | 'y' | 'z',
    value: number
  ) => {
    updateCurrentColorConfig((cfg) => {
      const slotCfg = cloneGarmentTransform(cfg[cfg.target])
      return {
        ...cfg,
        [cfg.target]: {
          ...slotCfg,
          [group]: {
            ...slotCfg[group],
            [axis]: value,
          },
        },
      }
    })
  }

  const handleResetSlot = () => {
    updateCurrentColorConfig((cfg) => ({
      ...cfg,
      [cfg.target]: cloneGarmentTransform(DEFAULT_GARMENT_TRANSFORM),
    }))
  }

  const handleCopyConfigToAllColors = () => {
    setGlbConfig((prev) => {
      const nextConfigs: Record<string, GlbConfigPayload> = { ...(prev.configs_by_color || {}) }
      const nextPoses: Record<string, AvatarPosePayload> = { ...(prev.poses_by_color || {}) }
      const snapshotCfg: GlbConfigPayload = {
        target: effectiveColorConfig.target,
        ao: cloneGarmentTransform(effectiveColorConfig.ao),
        quan: cloneGarmentTransform(effectiveColorConfig.quan),
      }
      for (const item of colorModels) {
        nextConfigs[item.color] = snapshotCfg
        nextPoses[item.color] = effectivePose
      }
      return {
        ...prev,
        target: snapshotCfg.target,
        ao: snapshotCfg.ao,
        quan: snapshotCfg.quan,
        configs_by_color: nextConfigs,
        poses_by_color: nextPoses,
      }
    })
  }

  const handleApplyPreset = (presetKey: 'a-pose' | 't-pose') => {
    updateCurrentColorPose((prev) => ({
      ...prev,
      ...AVATAR_POSE_PRESETS[presetKey],
      gender: effectiveGender,
    }))
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cửa sổ Căn chỉnh 3D toàn màn hình"
        className="flex h-full w-full max-w-[1600px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        {/* Header full-screen */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-5 py-3.5 bg-white">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#7f0019]/10 text-[#7f0019]">
              <Maximize2 size={16} />
            </span>
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                Căn chỉnh 3D: {productName || 'Sản phẩm mới'}
              </h3>
              <p className="text-[11px] text-gray-500">
                {categoryGender === 'female'
                  ? 'Tự động dùng Avatar Nữ theo danh mục sản phẩm'
                  : categoryGender === 'male'
                    ? 'Tự động dùng Avatar Nam theo danh mục sản phẩm'
                    : 'Chọn dáng Avatar và căn chỉnh từng model theo màu sắc'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Chọn Màu có model 3D (Bỏ Size) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-gray-500 mr-1">Màu model:</span>
              {colorModels.map((cm) => (
                <button
                  key={cm.color}
                  type="button"
                  onClick={() => setSelectedColor(cm.color)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    cm.color === currentColor
                      ? 'border-[#7f0019] bg-[#7f0019] text-white'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {cm.color}
                </button>
              ))}
            </div>

            {categoryGender ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#7f0019]/30 bg-[#7f0019]/10 px-3 py-1 text-xs font-semibold text-[#7f0019]">
                <User size={13} />
                {categoryGender === 'female' ? 'Avatar Nữ' : 'Avatar Nam'}
              </span>
            ) : (
              <div className="flex items-center gap-1">
                {(['male', 'female'] as AvatarGender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => updateCurrentColorPose((prev) => ({ ...prev, gender: g }))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      effectiveGender === g
                        ? 'border-[#7f0019] bg-[#7f0019] text-white'
                        : 'border-gray-200 bg-white text-gray-600'
                    }`}
                  >
                    {g === 'male' ? 'Nam' : 'Nữ'}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ căn chỉnh 3D"
              className="rounded-lg border border-gray-200 p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Body 2 cột full height */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 h-[380px] lg:h-full p-3 sm:p-4 bg-gray-50/70">
            <TryOnViewer
              gender={effectiveGender}
              glbUrl={activeColorOption.glbUrl}
              productName={productName || 'Sản phẩm 3D'}
              category={currentSlot === 'quan' ? 'Quần' : categoryLabel || 'Áo'}
              activeColor={currentColor}
              hideSizeBadge
              glbConfig={effectiveColorConfig}
              avatarPose={effectivePose}
              initialAutoRotate={false}
              viewerHeightClass="h-full min-h-[340px]"
            />
          </div>

          <aside className="lg:col-span-4 h-full overflow-y-auto border-t lg:border-t-0 lg:border-l border-gray-200 bg-white p-4 sm:p-5 space-y-4">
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
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['ao', 'quan'] as const).map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => updateCurrentColorConfig((cfg) => ({ ...cfg, target: slot }))}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                          currentSlot === slot
                            ? 'border-[#7f0019] bg-[#7f0019] text-white'
                            : 'border-gray-200 text-gray-600'
                        }`}
                      >
                        {slot === 'ao' ? 'Áo' : 'Quần'}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleResetSlot}
                    className="inline-flex items-center gap-1 text-xs text-gray-500 hover:text-[#7f0019]"
                  >
                    <RotateCcw size={12} /> Đặt lại
                  </button>
                </div>

                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <Sliders size={12} /> Position (m)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`pos-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-5 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={-1.0}
                        max={1.0}
                        step={0.01}
                        value={Math.min(1, Math.max(-1, currentTransform.position[axis]))}
                        onChange={(e) => updateVector('position', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <input
                        type="number"
                        step={0.01}
                        value={currentTransform.position[axis]}
                        onChange={(e) => {
                          const v = Number(e.target.value)
                          if (!Number.isNaN(v)) updateVector('position', axis, v)
                        }}
                        className="w-16 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-right font-mono text-[11px] text-gray-700 outline-none focus:border-[#7f0019]"
                      />
                    </label>
                  ))}
                </div>

                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <Box size={12} /> Scale (x · 0.10 – 3.50)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`scale-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-5 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={0.1}
                        max={3.5}
                        step={0.01}
                        value={Math.min(3.5, Math.max(0.1, currentTransform.scale[axis]))}
                        onChange={(e) => updateVector('scale', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <input
                        type="number"
                        min={0.05}
                        max={5}
                        step={0.01}
                        value={currentTransform.scale[axis]}
                        onChange={(e) => {
                          const v = Number(e.target.value)
                          if (!Number.isNaN(v) && v > 0) updateVector('scale', axis, v)
                        }}
                        className="w-16 rounded border border-gray-200 bg-white px-1.5 py-0.5 text-right font-mono text-[11px] text-gray-700 outline-none focus:border-[#7f0019]"
                      />
                    </label>
                  ))}
                </div>

                <div className="space-y-2 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-600">
                    <RotateCcw size={12} /> Rotation (°)
                  </p>
                  {(['x', 'y', 'z'] as const).map((axis) => (
                    <label key={`rot-${axis}`} className="flex items-center gap-2 text-xs">
                      <span className="w-5 font-mono font-semibold uppercase text-gray-600">{axis}</span>
                      <input
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={currentTransform.rotation[axis]}
                        onChange={(e) => updateVector('rotation', axis, Number(e.target.value))}
                        className="flex-1 accent-[#7f0019]"
                      />
                      <span className="w-12 text-right font-mono text-[11px] text-gray-700">
                        {Math.round(currentTransform.rotation[axis])}°
                      </span>
                    </label>
                  ))}
                </div>

                {colorModels.length > 1 && (
                  <button
                    type="button"
                    onClick={handleCopyConfigToAllColors}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:border-[#7f0019] hover:text-[#7f0019]"
                  >
                    <Copy size={13} /> Áp dụng vị trí &amp; tư thế này cho tất cả màu
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('a-pose')}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      effectivePose.preset === 'a-pose'
                        ? 'border-[#7f0019] bg-[#7f0019] text-white'
                        : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    A-Pose (Xuôi tay)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyPreset('t-pose')}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      effectivePose.preset === 't-pose'
                        ? 'border-[#7f0019] bg-[#7f0019] text-white'
                        : 'border-gray-200 text-gray-700'
                    }`}
                  >
                    T-Pose (Dang tay)
                  </button>
                </div>

                <div className="space-y-3 rounded-lg border border-gray-100 bg-gray-50/70 p-3">
                  <label className="block space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="font-medium text-gray-700">Khớp Vai</span>
                      <span className="font-mono text-[#7f0019]">{effectivePose.shoulder_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={85}
                      step={1}
                      value={effectivePose.shoulder_angle}
                      onChange={(e) =>
                        updateCurrentColorPose((prev) => ({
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
                      <span className="font-medium text-gray-700">Khớp Khuỷu tay</span>
                      <span className="font-mono text-[#7f0019]">{effectivePose.elbow_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-20}
                      max={75}
                      step={1}
                      value={effectivePose.elbow_angle}
                      onChange={(e) =>
                        updateCurrentColorPose((prev) => ({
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
                      <span className="font-medium text-gray-700">Khớp Hông</span>
                      <span className="font-mono text-[#7f0019]">{effectivePose.hip_angle}°</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={30}
                      step={1}
                      value={effectivePose.hip_angle}
                      onChange={(e) =>
                        updateCurrentColorPose((prev) => ({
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

            <div className="border-t border-gray-100 pt-3 space-y-2">
              {canQuickSave && onQuickSave3d ? (
                <button
                  type="button"
                  disabled={saving3d}
                  onClick={() => void onQuickSave3d()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#7f0019] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition-colors hover:bg-[#5c0013] disabled:opacity-50"
                >
                  {saving3d ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Lưu cấu hình 3D
                </button>
              ) : null}

              <button
                type="button"
                onClick={onClose}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-xs font-semibold text-gray-800 hover:border-gray-900"
              >
                <Check size={14} /> {canQuickSave ? 'Hoàn tất & Đóng' : 'Xong (Lưu cùng sản phẩm)'}
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
