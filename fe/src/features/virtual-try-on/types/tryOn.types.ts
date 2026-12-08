import type { FitPref, SizeAdviceResult } from '@/features/ai-assistant/types/ai.types'

export type AvatarGender = 'male' | 'female'
export type GarmentKind = 'upper' | 'lower' | 'dress'
export type GarmentSlotKey = 'ao' | 'quan'
export type AvatarPosePreset = 'a-pose' | 't-pose' | 'custom'

export interface Vector3Tuple {
  x: number
  y: number
  z: number
}

export interface GarmentTransformConfig {
  position: Vector3Tuple
  scale: Vector3Tuple
  rotation: Vector3Tuple
}

export interface AvatarPosePayload {
  preset: AvatarPosePreset
  gender: AvatarGender
  shoulder_angle: number
  elbow_angle: number
  hip_angle: number
}

export interface GlbConfigPayload {
  target: GarmentSlotKey
  ao?: GarmentTransformConfig
  quan?: GarmentTransformConfig
  models_by_color?: Record<string, string>
  configs_by_color?: Record<string, GlbConfigPayload>
  poses_by_color?: Record<string, AvatarPosePayload>
}

export const DEFAULT_GARMENT_TRANSFORM: GarmentTransformConfig = {
  position: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  rotation: { x: 0, y: 0, z: 0 },
}

export function cloneGarmentTransform(
  src?: Partial<GarmentTransformConfig> | null
): GarmentTransformConfig {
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

export const AVATAR_POSE_PRESETS: Record<'a-pose' | 't-pose', Omit<AvatarPosePayload, 'gender'>> = {
  'a-pose': {
    preset: 'a-pose',
    shoulder_angle: 50,
    elbow_angle: 10,
    hip_angle: 0,
  },
  't-pose': {
    preset: 't-pose',
    shoulder_angle: 0,
    elbow_angle: 0,
    hip_angle: 0,
  },
}

export function createDefaultAvatarPose(gender: AvatarGender = 'male'): AvatarPosePayload {
  return {
    gender,
    ...AVATAR_POSE_PRESETS['a-pose'],
  }
}

export function detectGarmentKind(
  category?: string,
  productName?: string,
  glbUrl?: string | null
): GarmentKind {
  const text = `${category || ''} ${productName || ''} ${glbUrl || ''}`.toLowerCase()
  if (/(đầm|dress|jumpsuit)/.test(text)) return 'dress'
  if (/(quần|quan|pants|jeans|trousers|shorts|chân váy|skirt)/.test(text)) return 'lower'
  return 'upper'
}

/**
 * Xác định loại trang phục (upper/lower/dress) ưu tiên theo `glbConfig.target` đã cấu hình bên Admin
 * để tránh Admin và Khách hàng chọn khác slot (`ao` vs `quan`) hay khác điểm neo.
 */
export function resolveGarmentKind(
  category?: string,
  productName?: string,
  glbUrl?: string | null,
  glbConfig?: GlbConfigPayload | null
): GarmentKind {
  const detected = detectGarmentKind(category, productName, glbUrl)
  if (glbConfig?.target === 'quan') return 'lower'
  if (glbConfig?.target === 'ao') return detected === 'dress' ? 'dress' : 'upper'
  return detected
}

export function inferCategoryGenderFromText(
  category?: string | null,
  productName?: string | null
): AvatarGender | null {
  const raw = `${category || ''} ${productName || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
  if (/\b(nu|women|woman|female)\b/.test(raw)) return 'female'
  if (/\b(nam|men|man|male)\b/.test(raw)) return 'male'
  return null
}

export interface Color3dOption {
  color: string
  glbUrl: string
}

export function getNormalizedModelsByColor(
  glbConfig?: GlbConfigPayload | null
): Record<string, string> {
  const raw = glbConfig?.models_by_color
  if (!raw || typeof raw !== 'object') return {}
  const clean: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    const ck = k.trim()
    const cv = typeof v === 'string' ? v.trim() : ''
    if (ck && cv) clean[ck] = cv
  }
  return clean
}

export function findColorMapEntry<T>(
  mapObj: Record<string, T> | undefined,
  color?: string | null
): { key: string; value: T } | null {
  if (!mapObj || !color) return null
  const target = color.trim().toLowerCase()
  for (const [k, v] of Object.entries(mapObj)) {
    if (k.trim().toLowerCase() === target) {
      return { key: k, value: v }
    }
  }
  return null
}

/**
 * Lấy danh sách các màu có model 3D hợp lệ cho sản phẩm.
 */
export function getAvailable3dColors(
  productColors: string[],
  glbConfig?: GlbConfigPayload | null,
  fallbackGlbUrl?: string | null
): Color3dOption[] {
  const modelsMap = getNormalizedModelsByColor(glbConfig)
  const mapEntries = Object.entries(modelsMap)
  if (mapEntries.length > 0) {
    const result: Color3dOption[] = []
    const usedKeys = new Set<string>()
    for (const c of productColors) {
      const matched = findColorMapEntry(modelsMap, c)
      if (matched) {
        result.push({ color: c, glbUrl: matched.value })
        usedKeys.add(matched.key)
      }
    }
    for (const [k, v] of mapEntries) {
      if (!usedKeys.has(k)) {
        result.push({ color: k, glbUrl: v })
      }
    }
    return result
  }

  const cleanFallback = (fallbackGlbUrl || '').trim()
  if (!cleanFallback) return []
  if (productColors.length > 0) {
    return productColors.map((c) => ({ color: c, glbUrl: cleanFallback }))
  }
  return [{ color: 'Mặc định', glbUrl: cleanFallback }]
}

/**
 * Xác định model 3D theo màu đã chọn (hoặc lấy model màu đầu tiên nếu chưa chọn màu).
 * Trả về null nếu sản phẩm không có 3D hoặc màu đang chọn không có model 3D tương ứng.
 */
export function resolve3dModelForColor(
  selectedColor: string | undefined,
  glbConfig?: GlbConfigPayload | null,
  fallbackGlbUrl?: string | null
): Color3dOption | null {
  const modelsMap = getNormalizedModelsByColor(glbConfig)
  const mapEntries = Object.entries(modelsMap)

  if (mapEntries.length > 0) {
    if (selectedColor && selectedColor.trim()) {
      const matched = findColorMapEntry(modelsMap, selectedColor)
      return matched ? { color: selectedColor, glbUrl: matched.value } : null
    }
    const [firstColor, firstUrl] = mapEntries[0]
    return { color: firstColor, glbUrl: firstUrl }
  }

  const cleanFallback = (fallbackGlbUrl || '').trim()
  if (!cleanFallback) return null
  return { color: selectedColor || 'Mặc định', glbUrl: cleanFallback }
}

export function resolveEffectiveConfigAndPoseForColor(
  color: string | undefined,
  glbConfig?: GlbConfigPayload | null,
  avatarPose?: AvatarPosePayload | null
): { glbConfig: GlbConfigPayload | null; avatarPose: AvatarPosePayload | null } {
  const colorCfgMatch = findColorMapEntry(glbConfig?.configs_by_color, color)
  const colorPoseMatch = findColorMapEntry(glbConfig?.poses_by_color, color)
  return {
    glbConfig: colorCfgMatch?.value ?? glbConfig ?? null,
    avatarPose: colorPoseMatch?.value ?? avatarPose ?? null,
  }
}

export interface BodyMeasurements {
  height_cm: number
  weight_kg: number
  chest_cm?: number
  waist_cm?: number
  hip_cm?: number
  fit_pref?: FitPref
  gender: AvatarGender
}

export interface TryOnNavigationState {
  productId?: number
  productName?: string
  category?: string
  glbUrl?: string | null
  glbConfig?: GlbConfigPayload | null
  avatarPose?: AvatarPosePayload | null
  categoryGender?: AvatarGender | null
  availableColors?: string[]
  selectedColor?: string
  availableSizes?: string[]
  selectedSize?: string
  measurements?: BodyMeasurements
  initialAdvice?: SizeAdviceResult | null
}
