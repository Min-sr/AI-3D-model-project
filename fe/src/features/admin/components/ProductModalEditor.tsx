// fe/src/features/admin/components/ProductModalEditor.tsx
import { useState, useEffect } from 'react'
import { Check } from 'lucide-react'
import { AdminModal } from './AdminModal'
import { AdminButton } from './AdminButton'
import { FormField } from './FormField'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { CustomDateInput } from '@/components/ui/CustomDateInput'
import { useUIStore } from '@/stores/uiStore'
import { formatVnd } from '@/utils/format'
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
  buildPresetSizeChartRows,
  extractSizeChartDisplaySizes,
  getPresetRowForSize,
  isApparelCategoryRequiringSize,
  isFreesizeValue,
  isOutsideMenOrWomenCategory,
  isStandardClothingSize,
  isWithinMenOrWomenCategory,
  resolveCategoryGender,
  resolveSizeChartMode,
  type CategoryHierarchyMeta,
} from '../utils/productHelpers'
import { Product3dConfigurator } from './Product3dConfigurator'
import {
  cloneGarmentTransform,
  createDefaultAvatarPose,
  detectGarmentKind,
  getAvailable3dColors,
  getNormalizedModelsByColor,
  type AvatarPosePayload,
  type GarmentSlotKey,
  type GlbConfigPayload,
} from '@/features/virtual-try-on/types/tryOn.types'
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

function resolveCategoryMetaById(
  flatCats: any[],
  idStr: string
): CategoryHierarchyMeta | null {
  if (!idStr) return null
  const idNum = Number(idStr)
  const byId = new Map<number, any>(flatCats.map((c) => [c.id, c]))
  const cat = byId.get(idNum)
  if (!cat) return null
  const parent = cat.parent_id ? byId.get(cat.parent_id) : undefined
  const grandParent = parent?.parent_id ? byId.get(parent.parent_id) : undefined
  return {
    name: cat.name,
    slug: cat.slug,
    parentName: parent?.name,
    parentSlug: parent?.slug,
    grandParentName: grandParent?.name,
    grandParentSlug: grandParent?.slug,
  }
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
  const [glbConfig, setGlbConfig] = useState<GlbConfigPayload>(() => {
    const raw = editData?.glb_config as GlbConfigPayload | null | undefined
    const kind = detectGarmentKind(editData?.category_name || '', editData?.name || '', editData?.glb_url)
    const fallbackTarget: GarmentSlotKey = kind === 'lower' ? 'quan' : 'ao'
    const existingModels = getNormalizedModelsByColor(raw)
    if (Object.keys(existingModels).length === 0 && editData?.glb_url) {
      const firstVarColor =
        Array.isArray(editData?.variants) && editData.variants[0]?.color
          ? String(editData.variants[0].color).trim()
          : 'Mặc định'
      existingModels[firstVarColor || 'Mặc định'] = editData.glb_url
    }
    return {
      target: raw?.target === 'quan' || raw?.target === 'ao' ? raw.target : fallbackTarget,
      ao: cloneGarmentTransform(raw?.ao),
      quan: cloneGarmentTransform(raw?.quan),
      models_by_color: existingModels,
      configs_by_color: raw?.configs_by_color,
      poses_by_color: raw?.poses_by_color,
    }
  })
  const [avatarPose, setAvatarPose] = useState<AvatarPosePayload>(() => {
    const raw = editData?.avatar_pose as AvatarPosePayload | null | undefined
    if (raw) {
      return {
        preset: raw.preset ?? 'custom',
        gender: raw.gender === 'female' || raw.gender === 'male' ? raw.gender : 'male',
        shoulder_angle: Number(raw.shoulder_angle ?? 50),
        elbow_angle: Number(raw.elbow_angle ?? 10),
        hip_angle: Number(raw.hip_angle ?? 0),
      }
    }
    return createDefaultAvatarPose(editData?.category_gender === 'female' ? 'female' : 'male')
  })
  const [is3dEditorOpen, setIs3dEditorOpen] = useState(false)
  const [saving3d, setSaving3d] = useState(false)
  const [loading, setLoading] = useState(false)
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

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
  const [flatCategories, setFlatCategories] = useState<any[]>([])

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
  const [newTagTargetSkus, setNewTagTargetSkus] = useState<string[]>([])
  const [newTagSaving, setNewTagSaving] = useState(false)
  const [newTagError, setNewTagError] = useState('')

  const selectedCategoryMeta = resolveCategoryMetaById(flatCategories, categoryId)
  const categoryGender = resolveCategoryGender(selectedCategoryMeta)

  const sizeChartMode = resolveSizeChartMode(selectedCategoryMeta)
  const shouldForceNoneSize = isOutsideMenOrWomenCategory(selectedCategoryMeta)
  const isApparelSizeRequired = isApparelCategoryRequiringSize(selectedCategoryMeta)
  const categoryLabel = selectedCategoryMeta
    ? [
        selectedCategoryMeta.grandParentName,
        selectedCategoryMeta.parentName,
        selectedCategoryMeta.name,
      ]
        .filter(Boolean)
        .join(' - ')
    : undefined

  const handleCategoryChange = (nextCategoryId: string) => {
    setCategoryId(nextCategoryId)
    const nextMeta = resolveCategoryMetaById(flatCategories, nextCategoryId)
    const nextGender = resolveCategoryGender(nextMeta)
    if (nextGender) {
      setAvatarPose((prev) => ({ ...prev, gender: nextGender }))
    }
    const nextMode = resolveSizeChartMode(nextMeta)
    if (nextMode === 'men_bottom' || nextMode === 'women_bottom') {
      setGlbConfig((prev) => ({ ...prev, target: 'quan' }))
    } else if (nextMode === 'men_top' || nextMode === 'women_top') {
      setGlbConfig((prev) => ({ ...prev, target: 'ao' }))
    }
    let nextVariants = variants
    if (isOutsideMenOrWomenCategory(nextMeta)) {
      nextVariants = variants.map((v) => ({
        ...v,
        size: isFreesizeValue(v.size) ? v.size.trim() : 'None',
      }))
      setVariants(nextVariants)
    } else if (isWithinMenOrWomenCategory(nextMeta)) {
      nextVariants = variants.map((v) =>
        v.size.trim().toLowerCase() === 'none' ? { ...v, size: '' } : v
      )
      setVariants(nextVariants)
    }
    if (nextMode === 'none') {
      setSizeChart([])
    } else {
      // Mặc định nạp sẵn bảng size chuẩn MUJI tương ứng với danh mục vừa chọn
      setSizeChart(buildPresetSizeChartRows(nextMode, nextVariants))
    }
  }

  const displaySizes = extractSizeChartDisplaySizes(variants, sizeChart)
  const syncedSizeChart: SizeChartRow[] = (() => {
    const bySize = new Map(sizeChart.map((r) => [r.size.trim().toLowerCase(), r]))
    return displaySizes.map(
      (sz) => bySize.get(sz.toLowerCase()) || getPresetRowForSize(sizeChartMode, sz)
    )
  })()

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
    let cancelled = false

    const initialCatId = editData?.category_id?.toString() || ''
    const initialVariants: VariantItem[] =
      editData?.variants?.length > 0 ? editData.variants : []

    Promise.all([
      apiClient.get('/categories/', { params: { include_inactive: true } }),
      editData?.id ? adminApi.getProductAiInfo(editData.id) : Promise.resolve(null),
    ])
      .then(([catRes, info]) => {
        if (cancelled) return
        const cats = catRes.data || []
        setFlatCategories(cats)
        const roots = cats.filter((c: any) => !c.parent_id)
        const mapped = roots.map((r: any) => {
          const directChildren = cats.filter((c: any) => c.parent_id === r.id)
          const flatDescendants: any[] = []
          for (const child of directChildren) {
            flatDescendants.push({ ...child, displayName: `${r.name} - ${child.name}` })
            const grandChildren = cats.filter((gc: any) => gc.parent_id === child.id)
            for (const gc of grandChildren) {
              flatDescendants.push({
                ...gc,
                displayName: `${r.name} - ${child.name} - ${gc.name}`,
              })
            }
          }
          return {
            ...r,
            isRoot: true,
            children: flatDescendants,
          }
        })
        setCategories(mapped)

        if (info) {
          setAiContext(info.ai_context || '')
          const loadedChart = info.size_chart || []
          const initMeta = resolveCategoryMetaById(cats, initialCatId)
          const initMode = resolveSizeChartMode(initMeta)
          if (loadedChart.length > 0) {
            setSizeChart(loadedChart)
          } else if (initialCatId && initMode !== 'none') {
            setSizeChart(buildPresetSizeChartRows(initMode, initialVariants))
          } else {
            setSizeChart([])
          }
          setEmbeddingCount(info.embedding_count || 0)
          const map: Record<string, number[]> = {}
          for (const v of info.variants || []) {
            map[v.sku] = v.tag_ids || []
          }
          setVariantTagsBySku(map)
          setAiDataLoaded(true)
        }
      })
      .catch((err) => {
        console.error('Lỗi tải dữ liệu sản phẩm:', err)
      })

    adminApi.getStyleTags().then((tags) => {
      if (!cancelled) setStyleTags(tags)
    }).catch(console.error)

    return () => {
      cancelled = true
    }
  }, [open, editData?.id, editData?.category_id, editData?.variants])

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
      if (newTagTargetSkus.length > 0) {
        setVariantTagsBySku((prev) => {
          const next = { ...prev }
          for (const sku of newTagTargetSkus) {
            next[sku] = Array.from(new Set([...(next[sku] || []), created.id]))
          }
          return next
        })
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
      showError(err?.response?.data?.detail || 'Không thể xóa tag này.', 'Không thể hoàn tất')
    }
  }

  async function upload(files: FileList | null) {
    if (!files) return
    for (const f of Array.from(files)) {
      if (f.size > 5 * 1024 * 1024) {
        showError('Ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn!', 'Ảnh quá dung lượng')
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
      } finally {
        setLoading(false)
      }
    }
  }

  function handleSetColorModel(colorName: string, url: string) {
    const cleanColor = colorName.trim() || 'Mặc định'
    const cleanUrl = url.trim()
    setGlbConfig((prev) => {
      const nextModels = { ...(prev.models_by_color || {}) }
      const existingKey = Object.keys(nextModels).find(
        (k) => k.trim().toLowerCase() === cleanColor.toLowerCase()
      )
      if (existingKey && existingKey !== cleanColor) {
        delete nextModels[existingKey]
      }
      if (cleanUrl) {
        nextModels[cleanColor] = cleanUrl
      } else {
        delete nextModels[cleanColor]
      }
      const firstUrl = Object.values(nextModels).find((u) => Boolean(u?.trim())) || ''
      setGlb(firstUrl)
      return {
        ...prev,
        models_by_color: nextModels,
      }
    })
  }

  async function uploadGlbForColor(colorName: string, file: File | null) {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.glb')) {
      showError('Chỉ hỗ trợ tệp mô hình 3D định dạng .glb!', 'Định dạng không hỗ trợ')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      showError('Tệp .glb vượt quá giới hạn tối đa 25MB!', 'File quá dung lượng')
      return
    }
    try {
      setLoading(true)
      const url = await adminApi.uploadGlb(file)
      handleSetColorModel(colorName, url)
    } catch (err: any) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const declaredColors = Array.from(
    new Set(variants.map((v) => (v.color || '').trim()).filter(Boolean))
  )
  const modelsByColor = getNormalizedModelsByColor(glbConfig)
  const colorModels3d = getAvailable3dColors(declaredColors, glbConfig, glb)
  const primaryGlbUrl =
    Object.values(modelsByColor)[0] || glb.trim() || ''

  async function handleQuickSave3d() {
    if (!editData?.id) return
    try {
      setSaving3d(true)
      const effectivePose: AvatarPosePayload = {
        ...avatarPose,
        gender: categoryGender ?? avatarPose.gender,
      }
      await adminApi.updateProduct3dConfig(editData.id, {
        glb_url: primaryGlbUrl || null,
        glb_config: primaryGlbUrl ? glbConfig : null,
        avatar_pose: primaryGlbUrl ? effectivePose : null,
      })
      if (onSuccess) onSuccess()
      showSuccess('Đã lưu cấu hình 3D cho sản phẩm!')
    } catch (err: any) {
      showError(
        err?.response?.data?.detail || 'Không thể lưu cấu hình 3D lúc này.',
        'Lưu 3D thất bại'
      )
    } finally {
      setSaving3d(false)
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!name.trim()) {
      showError('Vui lòng nhập tên sản phẩm!', 'Thiếu thông tin')
      return
    }
    if (!categoryId) {
      showError('Vui lòng chọn danh mục sản phẩm!', 'Thiếu thông tin')
      return
    }
    if (!price || Number(price) <= 0) {
      setTab('Thông tin chung')
      showError('Vui lòng nhập giá bán hợp lệ!', 'Dữ liệu chưa hợp lệ')
      return
    }
    if (isSale && (Number(discountPercent) < 1 || Number(discountPercent) > 100)) {
      setTab('Thông tin chung')
      showError(
        'Khi bật tag Sale, phần trăm giảm giá phải từ 1% đến 100% để giá Sale nhỏ hơn giá gốc!',
        'Dữ liệu Sale chưa hợp lệ'
      )
      return
    }
    if (images.length === 0) {
      setTab('Hình ảnh & 3D')
      showError('Vui lòng chọn ít nhất 1 ảnh sản phẩm!', 'Thiếu hình ảnh')
      return
    }

    const normalizedVariants = variants.map((v) => ({
      ...v,
      color: v.color.trim(),
      size: shouldForceNoneSize
        ? isFreesizeValue(v.size)
          ? v.size.trim()
          : 'None'
        : v.size.trim(),
      sku: v.sku.trim(),
    }))

    const hasF = normalizedVariants.some((v) => isFreesizeValue(v.size))
    const hasStd = normalizedVariants.some((v) => isStandardClothingSize(v.size))
    if (hasF && hasStd) {
      setTab('Biến thể')
      showError(
        'Sản phẩm đã chọn size F (Freesize) thì không được chọn kèm các size từ XS đến XXXL (và ngược lại)!',
        'Xung đột Size Freesize'
      )
      return
    }

    const seenColorSize = new Set<string>()
    const seenSkus = new Set<string>()
    for (let i = 0; i < normalizedVariants.length; i++) {
      const v = normalizedVariants[i]
      const cleanColor = v.color
      const cleanSize = v.size
      const cleanSku = v.sku
      if (!cleanColor || !cleanSize || !cleanSku) {
        setTab('Biến thể')
        showError(
          `Biến thể dòng ${i + 1} đang thiếu thông tin (Màu, Size hoặc SKU)! Vui lòng bổ sung.`,
          'Thiếu thông tin biến thể'
        )
        return
      }
      if (isApparelSizeRequired && cleanSize.toLowerCase() === 'none') {
        setTab('Biến thể')
        showError(
          `Sản phẩm thuộc danh mục Nam / Nữ (${categoryLabel || 'Thời trang'}) bắt buộc chọn Size cụ thể (XS–XXXL hoặc F), không được chọn None!`,
          'Size không hợp lệ'
        )
        return
      }
      const pairKey = `${cleanColor.toLowerCase()}::${cleanSize.toLowerCase()}`
      if (seenColorSize.has(pairKey)) {
        setTab('Biến thể')
        showError(
          `Biến thể dòng ${i + 1} bị trùng (Màu "${cleanColor}", Size "${cleanSize}")!`,
          'Trùng biến thể'
        )
        return
      }
      seenColorSize.add(pairKey)

      const skuKey = cleanSku.toLowerCase()
      if (seenSkus.has(skuKey)) {
        setTab('Biến thể')
        showError(
          `Mã SKU "${cleanSku}" ở dòng ${i + 1} bị trùng lặp!`,
          'Trùng mã SKU'
        )
        return
      }
      seenSkus.add(skuKey)
    }

    const effectiveSizeRows =
      sizeChartMode === 'none' || displaySizes.length === 0
        ? []
        : syncedSizeChart.filter(
            (r) =>
              r.height_min != null ||
              r.height_max != null ||
              r.weight_min != null ||
              r.weight_max != null ||
              r.chest_min != null ||
              r.chest_max != null ||
              r.waist_min != null ||
              r.waist_max != null ||
              r.hip_min != null ||
              r.hip_max != null
          )

    for (const r of effectiveSizeRows) {
      if (r.weight_min != null && r.weight_max != null && r.weight_max <= r.weight_min) {
        return showError(
          `Bảng Size (${r.size}): Cân nặng tối đa (${r.weight_max}kg) phải lớn hơn cân nặng tối thiểu (${r.weight_min}kg).`
        )
      }
    }
    if (effectiveSizeRows.length >= 2) {
      const wMids = effectiveSizeRows
        .map((r) => {
          if (r.weight_min == null && r.weight_max == null) return null
          const lo = r.weight_min ?? r.weight_max!
          const hi = r.weight_max ?? r.weight_min!
          return (lo + hi) / 2
        })
        .filter((v): v is number => v !== null)
      if (wMids.length >= 2 && wMids[wMids.length - 1] <= wMids[0]) {
        return showError(
          'Bảng Size không hợp lệ: Cân nặng trung bình của size lớn nhất phải lớn hơn size nhỏ nhất.'
        )
      }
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
        glb_url: primaryGlbUrl || null,
        glb_config: primaryGlbUrl ? glbConfig : null,
        avatar_pose: primaryGlbUrl
          ? { ...avatarPose, gender: categoryGender ?? avatarPose.gender }
          : null,
        description: content || 'Đang cập nhật',
        status: status,
        is_new: isNew,
        is_sale: isSale,
        discount_percent: isSale ? Number(discountPercent) : 0,
        new_from: toIsoOrNull(newFrom),
        new_to: toIsoOrNull(newTo),
        sale_from: toIsoOrNull(saleFrom),
        sale_to: toIsoOrNull(saleTo),
        image_urls: images.map((img) => img.url),
        variants: normalizedVariants.map((v) => ({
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
          effectiveSizeRows.length > 0 ||
          Object.values(variantTagsBySku).some((ids) => ids.length > 0))

      if (shouldSyncAi && savedProduct?.id) {
        const savedVariants: { id: number; sku: string; color: string }[] = savedProduct.variants || []
        // Đảm bảo mọi size cùng màu dùng chung danh sách tag trước khi gửi lên backend
        const tagsByColor = new Map<string, number[]>()
        for (const v of variants) {
          const ck = v.color.trim().toLowerCase()
          const skuTags = variantTagsBySku[v.sku.trim()] || []
          if (ck && skuTags.length > 0 && !tagsByColor.has(ck)) {
            tagsByColor.set(ck, skuTags)
          }
        }
        const variantTagsPayload = savedVariants.map((sv) => {
          const ck = (sv.color || '').trim().toLowerCase()
          const tags = variantTagsBySku[sv.sku] || tagsByColor.get(ck) || []
          return {
            variant_id: sv.id,
            tag_ids: tags,
          }
        })
        await adminApi.updateProductAiInfo(savedProduct.id, {
          ai_context: aiContext.trim(),
          size_chart: effectiveSizeRows.map((r) => ({
            ...r,
            size: r.size.trim(),
            note: r.note ?? null,
          })),
          variant_tags: variantTagsPayload,
        })
      }

      if (onSuccess) onSuccess()
      onOpenChange(false)
      showSuccess(editData ? 'Đã cập nhật sản phẩm thành công!' : 'Đã thêm sản phẩm mới thành công!')
    } catch (err: any) {
      console.error('Lỗi API:', err)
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
        size="lg"
        onSubmit={handleFormSubmit}
        disableClose={loading || is3dEditorOpen}
        tabs={
          <div className="flex flex-wrap gap-1">
            {tabs.map((t) => (
              <AdminButton
                key={t}
                type="button"
                variant={tab === t ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setTab(t)}
              >
                {t}
              </AdminButton>
            ))}
          </div>
        }
        footer={
          <>
            <AdminButton
              variant="ghost"
              type="button"
              disabled={loading}
              onClick={() => onOpenChange(false)}
            >
              Hủy
            </AdminButton>
            <AdminButton type="submit" disabled={loading}>
              <Check /> {loading ? 'Đang lưu...' : 'Lưu sản phẩm'}
            </AdminButton>
          </>
        }
      >
        <div className="space-y-4">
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
                  <CustomSelect
                    aria-label="Danh mục sản phẩm"
                    value={categoryId}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                  >
                    <option value="">-- Chọn danh mục --</option>
                    {categories.map((root: any) =>
                      root.children.length > 0 ? (
                        <optgroup key={root.id} label={root.name}>
                          {root.children.map((child: any) => (
                            <option key={child.id} value={child.id}>
                              {child.displayName || `${root.name} - ${child.name}`}
                            </option>
                          ))}
                        </optgroup>
                      ) : (
                        <option key={root.id} value={root.id}>
                          {root.name}
                        </option>
                      )
                    )}
                  </CustomSelect>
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
                  <CustomSelect
                    aria-label="Bật nhãn Hàng Mới"
                    value={isNew ? 'true' : 'false'}
                    onChange={(e) => setIsNew(e.target.value === 'true')}
                  >
                    <option value="true">Có</option>
                    <option value="false">Không</option>
                  </CustomSelect>
                </FormField>
                {isNew && (
                  <div className="col-span-full grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <FormField label="Từ ngày">
                      <CustomDateInput
                        showTime
                        aria-label="Hàng mới từ ngày"
                        value={newFrom}
                        max={newTo || undefined}
                        onChange={setNewFrom}
                        className="w-full px-3 py-[9px] text-[13px] rounded-[6px]"
                      />
                    </FormField>
                    <FormField label="Đến ngày">
                      <CustomDateInput
                        showTime
                        aria-label="Hàng mới đến ngày"
                        value={newTo}
                        min={newFrom || undefined}
                        onChange={setNewTo}
                        className="w-full px-3 py-[9px] text-[13px] rounded-[6px]"
                      />
                    </FormField>
                  </div>
                )}

                {/* === PHẦN LÊN LỊCH SALE === */}
                <FormField label="Bật khuyến mãi (SALE)">
                  <CustomSelect
                    aria-label="Bật khuyến mãi"
                    value={isSale ? 'true' : 'false'}
                    onChange={(e) => {
                      const nextSale = e.target.value === 'true'
                      setIsSale(nextSale)
                      if (nextSale && Number(discountPercent) < 1) {
                        setDiscountPercent(10)
                      }
                    }}
                  >
                    <option value="false">Không</option>
                    <option value="true">Có</option>
                  </CustomSelect>
                </FormField>
                {isSale && (
                  <div className="col-span-full grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <FormField
                      label={`Giảm giá (%) * ${Number(price) > 0 && Number(discountPercent) >= 1 ? `· Giá Sale: ${formatVnd(Math.round(Number(price) * (1 - Number(discountPercent) / 100)))}` : ''}`}
                    >
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={discountPercent}
                        onChange={(e) =>
                          setDiscountPercent(Number(e.target.value))
                        }
                      />
                    </FormField>
                    <FormField label="Từ ngày">
                      <CustomDateInput
                        showTime
                        aria-label="Khuyến mãi từ ngày"
                        value={saleFrom}
                        max={saleTo || undefined}
                        onChange={setSaleFrom}
                        className="w-full px-3 py-[9px] text-[13px] rounded-[6px]"
                      />
                    </FormField>
                    <FormField label="Đến ngày">
                      <CustomDateInput
                        showTime
                        aria-label="Khuyến mãi đến ngày"
                        value={saleTo}
                        min={saleFrom || undefined}
                        onChange={setSaleTo}
                        className="w-full px-3 py-[9px] text-[13px] rounded-[6px]"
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
                colors={declaredColors}
                modelsByColor={modelsByColor}
                onSetColorModel={handleSetColorModel}
                onUpload={upload}
                onUploadGlbForColor={uploadGlbForColor}
                onOpen3dConfigurator={() => setIs3dEditorOpen(true)}
                uploading={loading}
              />
            )}

            {tab === 'Biến thể' && (
              <VariantEditorSection
                variants={variants}
                setVariants={setVariants}
                disallowNone={isApparelSizeRequired}
                forceNoneSize={shouldForceNoneSize}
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
                sizeChart={syncedSizeChart}
                setSizeChart={setSizeChart}
                variants={variants}
                sizeChartMode={sizeChartMode}
                categoryLabel={categoryLabel}
              />
            )}

            {tab === 'Gắn Tag' && (
              <ProductVariantTagsTab
                variants={variants}
                styleTags={styleTags}
                variantTagsBySku={variantTagsBySku}
                setVariantTagsBySku={setVariantTagsBySku}
                onOpenNewTagModal={(targetSkus) => {
                  setNewTagTargetSkus(targetSkus)
                  setNewTagName('')
                  setNewTagError('')
                  setNewTagModalOpen(true)
                }}
                onDeleteCustomTag={handleDeleteCustomTag}
              />
            )}
        </div>
      </AdminModal>

      <AdminModal
        open={newTagModalOpen}
        onClose={() => setNewTagModalOpen(false)}
        title="Thêm Style Tag mới"
        description="Tag mới sẽ được lưu vào hệ thống và tự động gắn cho biến thể đang chọn."
        size="sm"
        disableClose={newTagSaving}
        footer={
          <>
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
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <FormField label="Tên Tag *" wide>
            <input
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="VD: Minimalist, Đi đám cưới, Chống nắng..."
              autoFocus
            />
          </FormField>

          <FormField label="Nhóm Tag *" wide>
            <CustomSelect
              aria-label="Nhóm Tag"
              value={newTagGroup}
              onChange={(e) =>
                setNewTagGroup(e.target.value as 'Phong cách' | 'Bối cảnh')
              }
            >
              <option value="Phong cách">Phong cách</option>
              <option value="Bối cảnh">Bối cảnh</option>
            </CustomSelect>
          </FormField>

          {newTagError && (
            <p className="m-0 text-xs text-[#7f0019]">{newTagError}</p>
          )}
        </div>
      </AdminModal>

      <Product3dConfigurator
        open={is3dEditorOpen}
        onClose={() => setIs3dEditorOpen(false)}
        colorModels={colorModels3d}
        productName={name}
        categoryLabel={categoryLabel}
        categoryGender={categoryGender}
        glbConfig={glbConfig}
        setGlbConfig={setGlbConfig}
        avatarPose={avatarPose}
        setAvatarPose={setAvatarPose}
        canQuickSave={Boolean(editData?.id)}
        saving3d={saving3d}
        onQuickSave3d={handleQuickSave3d}
      />
    </>
  )
}
