import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  getAvailable3dColors,
  resolve3dModelForColor,
  resolveGarmentKind,
} from '../src/features/virtual-try-on/types/tryOn.types.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')
const modelsDir = path.resolve(__dirname, '../public/models')
const readSrc = (rel) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

test('Phase 3: Tài nguyên .glb Avatar và Quần/Áo có mặt trong public/models', () => {
  for (const fileName of ['avatar-male.glb', 'avatar-female.glb', 'ao-mau.glb', 'quan-mau.glb']) {
    assert.ok(fs.existsSync(path.join(modelsDir, fileName)), `Thiếu file ${fileName}`)
  }
})

test('Phase 3: ProductDetailPage gắn nút Thử đồ 3D theo Màu sắc & SizeInputModal', () => {
  const productApiSrc = readSrc('features/products/services/productApi.ts')
  assert.match(productApiSrc, /glb_url:\s*p\.glb_url\s*\?\?\s*null/)

  const detailSrc = readSrc('features/products/pages/ProductDetailPage.tsx')
  assert.match(detailSrc, /SizeInputModal/)
  assert.match(detailSrc, /Thử đồ 3D/)
  assert.match(detailSrc, /disabled=\{!canTryOn3d\}/)
  assert.match(detailSrc, /resolve3dModelForColor/)
  assert.match(detailSrc, /Sản phẩm này chưa hỗ trợ thử đồ 3D/)
  assert.match(detailSrc, /chưa hỗ trợ thử đồ 3D/)
  assert.match(detailSrc, /navigate\(`\/3d-tryon\?productId=\$\{product\.id\}`/)

  // Kiểm tra logic lọc màu 3D
  const cfg = {
    target: 'ao',
    models_by_color: { Trắng: '/models/ao-mau.glb' },
  }
  const available = getAvailable3dColors(['Trắng', 'Đen'], cfg, '/models/ao-mau.glb')
  assert.deepEqual(available, [{ color: 'Trắng', glbUrl: '/models/ao-mau.glb' }])
  assert.equal(resolve3dModelForColor('Đen', cfg, '/models/ao-mau.glb'), null)
  assert.deepEqual(resolve3dModelForColor('Trắng', cfg, '/models/ao-mau.glb'), {
    color: 'Trắng',
    glbUrl: '/models/ao-mau.glb',
  })
  assert.deepEqual(resolve3dModelForColor(undefined, cfg, '/models/ao-mau.glb'), {
    color: 'Trắng',
    glbUrl: '/models/ao-mau.glb',
  })
})

test('Phase 3: SizeInputModal nhập chiều cao, cân nặng, 3 vòng & cảnh báo BMI cực đoan', () => {
  const modalSrc = readSrc('features/virtual-try-on/components/SizeInputModal.tsx')
  assert.match(modalSrc, /Chiều cao \(cm\)/)
  assert.match(modalSrc, /Cân nặng \(kg\)/)
  assert.match(modalSrc, /Vòng 1 - Ngực \(cm\)/)
  assert.match(modalSrc, /Vòng 2 - Eo \(cm\)/)
  assert.match(modalSrc, /Vòng 3 - Mông \(cm\)/)
  assert.match(modalSrc, /Gu mặc mong muốn/)
  assert.match(modalSrc, /Vừa vặn/)
  assert.match(modalSrc, /Thoải mái/)
  assert.match(modalSrc, /Rất rộng/)
  assert.match(modalSrc, /Bắt đầu thử đồ/)
  assert.match(modalSrc, /bmi > 35 \|\| bmi < 14/)

  const sizeGuideSrc = readSrc('features/products/components/ProductSizeGuideModal.tsx')
  assert.match(sizeGuideSrc, /Gu mặc/)
  assert.match(sizeGuideSrc, /fit_pref:\s*fitPref/)
})

test('Phase 3: TryOnViewer & TryOnPage dựng Three.js trên bục và đổi badge ngay khi chọn Size', () => {
  const tryOnTypesSrc = readSrc('features/virtual-try-on/types/tryOn.types.ts')
  assert.match(tryOnTypesSrc, /detectGarmentKind/)

  const viewerSrc = readSrc('features/virtual-try-on/components/TryOnViewer.tsx')
  assert.match(viewerSrc, /OrbitControls/)
  assert.match(viewerSrc, /GLTFLoader/)
  assert.match(viewerSrc, /CylinderGeometry/)
  assert.match(viewerSrc, /avatar-female\.glb/)
  assert.match(viewerSrc, /avatar-male\.glb/)
  assert.match(viewerSrc, /applyAvatarJointPose/)
  assert.match(viewerSrc, /measureCoreSlice/)
  assert.match(viewerSrc, /FIXED_AVATAR_HEIGHT/)
  assert.doesNotMatch(viewerSrc, /computeGirthMultiplier/)
  assert.doesNotMatch(viewerSrc, /heightCm/)

  const tryOnPageSrc = readSrc('features/virtual-try-on/pages/TryOnPage.tsx')
  assert.match(tryOnPageSrc, /<TryOnViewer/)
  assert.match(tryOnPageSrc, /tryon-size-select/)
  assert.match(tryOnPageSrc, /tryon-fit-badge/)
  assert.match(tryOnPageSrc, /resolveFitForSelectedSize/)
  assert.match(tryOnPageSrc, /Màu sắc có mẫu 3D/)
  assert.match(tryOnPageSrc, /glbConfig=\{resolvedGlbConfig\}/)
  assert.match(tryOnPageSrc, /avatarPose=\{resolvedAvatarPose\}/)
})

test('Phase 3 Admin & Client: Modal Thêm SP giữ size lg, mở cửa sổ full-screen Căn chỉnh 3D theo Màu (không Size)', () => {
  const routesSrc = readSrc('routes/index.tsx')
  assert.match(routesSrc, /path: '3d-editor', element: <Navigate to="\/admin\/products" replace \/>/)

  const navSrc = readSrc('features/admin/navigation.ts')
  assert.doesNotMatch(navSrc, /path: '\/admin\/3d-editor'/)

  const modalEditorSrc = readSrc('features/admin/components/ProductModalEditor.tsx')
  assert.match(modalEditorSrc, /size="lg"/)
  assert.match(modalEditorSrc, /<Product3dConfigurator/)
  assert.match(modalEditorSrc, /glb_config:/)
  assert.match(modalEditorSrc, /avatar_pose:/)
  assert.match(modalEditorSrc, /handleQuickSave3d/)

  const uploaderSrc = readSrc('features/admin/components/ProductImageUploader.tsx')
  assert.match(uploaderSrc, /Mô hình 3D theo Màu sắc/)
  assert.match(uploaderSrc, /Mở cửa sổ Căn chỉnh 3D/)

  const configuratorSrc = readSrc('features/admin/components/Product3dConfigurator.tsx')
  assert.match(configuratorSrc, /fixed inset-0 z-\[70\]/)
  assert.match(configuratorSrc, /Màu model:/)
  assert.doesNotMatch(configuratorSrc, /Size thử xem trước/)
  assert.match(configuratorSrc, /Chỉnh Trang Phục/)
  assert.match(configuratorSrc, /Chỉnh Tư Thế/)
  assert.match(configuratorSrc, /A-Pose/)
  assert.match(configuratorSrc, /T-Pose/)
  assert.match(configuratorSrc, /Khớp Vai/)
  assert.match(configuratorSrc, /Khớp Khuỷu tay/)
  assert.match(configuratorSrc, /Khớp Hông/)
  assert.match(configuratorSrc, /Lưu cấu hình 3D/)
  assert.match(configuratorSrc, /min=\{0\.1\}/)
  assert.match(configuratorSrc, /max=\{3\.5\}/)
  assert.match(configuratorSrc, /Tự động dùng Avatar Nữ theo danh mục sản phẩm/)

  const adminApiSrc = readSrc('features/admin/services/adminApi.ts')
  assert.match(adminApiSrc, /\/products\/\$\{productId\}\/3d-config/)

  const productApiSrc = readSrc('features/products/services/productApi.ts')
  assert.match(productApiSrc, /glb_config:\s*p\.glb_config\s*\?\?\s*null/)
  assert.match(productApiSrc, /avatar_pose:\s*p\.avatar_pose\s*\?\?\s*null/)
  assert.match(productApiSrc, /category_gender:\s*p\.category_gender\s*\?\?\s*null/)

  const detailSrc = readSrc('features/products/pages/ProductDetailPage.tsx')
  assert.match(detailSrc, /lockedGender=\{product\.category_gender \?\? null\}/)

  const tryOnPageSrc = readSrc('features/virtual-try-on/pages/TryOnPage.tsx')
  assert.match(tryOnPageSrc, /lockedGender/)
  assert.match(tryOnPageSrc, /Tự động theo danh mục/)
})

test('Product detail hides raw stock line, size guide supports optional chest/waist/hip, and TryOn uses real product sizes', () => {
  const detailSrc = readSrc('features/products/pages/ProductDetailPage.tsx')
  assert.doesNotMatch(detailSrc, /Còn\s*\{.*\}\s*sản phẩm/)
  assert.match(detailSrc, /category=\{product\.category\}/)

  const guideSrc = readSrc('features/products/components/ProductSizeGuideModal.tsx')
  assert.match(guideSrc, /Vòng ngực \(cm\)/)
  assert.match(guideSrc, /Vòng eo \(cm\)/)
  assert.match(guideSrc, /Vòng mông \(cm\)/)
  assert.match(guideSrc, /\(tùy chọn\)/)
  assert.match(guideSrc, /chest_cm:\s*chest/)
  assert.match(guideSrc, /recommended_size_exists\s*===\s*false/)

  const tryOnPageSrc = readSrc('features/virtual-try-on/pages/TryOnPage.tsx')
  assert.match(tryOnPageSrc, /const baseSizes = productSizes\.length > 0 \? productSizes : DEFAULT_TRYON_SIZES/)
  assert.doesNotMatch(tryOnPageSrc, /\[\.\.\.DEFAULT_TRYON_SIZES,\s*\.\.\.productSizes\]/)
  assert.match(tryOnPageSrc, /recommended_size_exists\s*===\s*false/)
})

test('Phase 3 Alignment: TryOnViewer cập nhật garmentPivot.matrixWorld và resolveGarmentKind ưu tiên glbConfig.target', () => {
  assert.equal(resolveGarmentKind('Váy', 'Áo kiểu', null, { target: 'quan' }), 'lower')
  assert.equal(resolveGarmentKind('Quần', 'Quần short', null, { target: 'ao' }), 'upper')
  assert.equal(resolveGarmentKind('Đầm', 'Đầm dài', null, { target: 'ao' }), 'dress')
  assert.equal(resolveGarmentKind('Đầm', 'Đầm dài', null, { target: 'quan' }), 'lower')

  const viewerSrc = readSrc('features/virtual-try-on/components/TryOnViewer.tsx')
  assert.match(
    viewerSrc,
    /garmentPivot\.rotation\.set\(0,\s*0,\s*0\)[\s\S]*?garmentPivot\.updateMatrixWorld\(true\)[\s\S]*?garment\.updateMatrixWorld\(true\)/
  )
  assert.match(viewerSrc, /resolveGarmentKind\(category,\s*productName,\s*glbUrl,\s*glbConfig\)/)

  const detailSrc = readSrc('features/products/pages/ProductDetailPage.tsx')
  assert.match(detailSrc, /defaultGender=\{resolvedTryOnPose\?\.gender \?\? null\}/)
})
