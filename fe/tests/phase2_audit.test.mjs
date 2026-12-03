import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getPrimaryImageUrl } from '../src/utils/format.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')
const readSrc = (rel) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

test('8g: getPrimaryImageUrl ưu tiên ảnh is_primary rồi mới tới sort_order', () => {
  assert.equal(getPrimaryImageUrl([]), '')
  assert.equal(
    getPrimaryImageUrl([
      { image_url: 'https://cdn.test/sort0.jpg', is_primary: false, sort_order: 0 },
      { image_url: 'https://cdn.test/primary.jpg', is_primary: true, sort_order: 5 },
      { image_url: 'https://cdn.test/sort1.jpg', is_primary: false, sort_order: 1 },
    ]),
    'https://cdn.test/primary.jpg'
  )
  assert.equal(
    getPrimaryImageUrl([
      { image_url: 'https://cdn.test/sort2.jpg', is_primary: false, sort_order: 2 },
      { image_url: 'https://cdn.test/sort1.jpg', is_primary: false, sort_order: 1 },
    ]),
    'https://cdn.test/sort1.jpg'
  )
})

test('7: Trạng thái CONFIRMED được đồng bộ trên toàn bộ FE Orders/Admin', () => {
  assert.match(readSrc('features/orders/types/order.types.ts'), /'CONFIRMED'/)
  assert.match(readSrc('features/admin/pages/OrderManagementPage.tsx'), /<option value="CONFIRMED">/)
  assert.match(readSrc('features/orders/pages/OrderDetailPage.tsx'), /CONFIRMED:\s*\{/)
  assert.match(readSrc('features/orders/pages/OrderHistoryPage.tsx'), /CONFIRMED:\s*\{/)
  assert.match(readSrc('features/admin/pages/DashboardPage.tsx'), /CONFIRMED:\s*'Đã xác nhận'/)
  assert.match(readSrc('features/admin/pages/ReportsPage.tsx'), /CONFIRMED:\s*'Đã xác nhận'/)
})

test('8b-8f: RegisterPage newsletter/terms, Quantity picker, SizeGuide reset, TryOn default, User pagination', () => {
  const regSrc = readSrc('features/auth/pages/RegisterPage.tsx')
  assert.match(regSrc, /subscribeNewsletter/)
  assert.match(regSrc, /to="\/terms"/)
  assert.match(regSrc, /to="\/privacy"/)

  const detailSrc = readSrc('features/products/pages/ProductDetailPage.tsx')
  assert.match(detailSrc, /aria-label="Giảm số lượng"/)
  assert.match(detailSrc, /aria-label="Tăng số lượng"/)
  assert.match(detailSrc, /\[&::-webkit-inner-spin-button\]:appearance-none/)
  assert.match(detailSrc, /quantity:\s*effectiveQty/)

  const sizeModalSrc = readSrc('features/products/components/ProductSizeGuideModal.tsx')
  assert.match(sizeModalSrc, /adviceState\?\.productId === productId/)
  assert.match(sizeModalSrc, /adviceErrorState\?\.productId === productId/)

  const appSrc = readSrc('features/admin/pages/AppearancePage.tsx')
  assert.match(appSrc, /DEFAULT_TRYON_CARD/)
  assert.match(appSrc, /tryon_card:\s*tp\?\.tryon_card \|\| DEFAULT_TRYON_CARD/)

  const usersSrc = readSrc('features/admin/pages/UserManagementPage.tsx')
  assert.match(usersSrc, /loadAllUsersBatched/)
  assert.match(usersSrc, /USERS_PAGE_SIZE/)
  assert.match(usersSrc, /Trang \{currentPage\} \/ \{totalPages\}/)
})

test('Phase 2.5: Responsive Admin/Chat/Modals, 7 ngày đổi trả, BrandStory dedupe và Routes mới', () => {
  const dashSrc = readSrc('features/admin/pages/DashboardPage.tsx')
  assert.match(dashSrc, /grid grid-cols-1 xl:grid-cols-3/)
  assert.match(dashSrc, /xl:col-span-2 min-w-0/)
  assert.match(dashSrc, /<div className="table-scroll">/)
  assert.doesNotMatch(dashSrc, /min-w-\[800px\]/)
  assert.doesNotMatch(dashSrc, /series\.length \* 44/)

  const baseModalSrc = readSrc('components/ui/BaseModal.tsx')
  assert.match(baseModalSrc, /flex-col-reverse sm:flex-row/)
  assert.match(baseModalSrc, /\[&>\*\]:w-full sm:\[&>\*\]:w-auto/)

  const chatSrc = readSrc('features/ai-assistant/components/ChatWidget.tsx')
  assert.match(chatSrc, /max-sm:fixed max-sm:inset-3/)
  assert.match(chatSrc, /mode = 'floating'/)

  const headerSrc = readSrc('components/layout/Header.tsx')
  assert.match(headerSrc, /Đổi trả trong 7 ngày/)
  assert.doesNotMatch(headerSrc, /\/category\/ai-stylist/)

  const navSrc = readSrc('constants/nav.ts')
  assert.match(navSrc, /href: '\/ai-stylist'/)
  assert.match(navSrc, /href: '\/3d-tryon'/)

  const routesSrc = readSrc('routes/index.tsx')
  assert.match(routesSrc, /path: 'ai-stylist'/)
  assert.match(routesSrc, /path: '3d-tryon'/)
  assert.match(routesSrc, /path: '\*', element: <NotFoundPage \/>/)

  const homeSrc = readSrc('features/home/pages/HomePage.tsx')
  assert.match(homeSrc, /<BrandStorySection config=\{settings\?\.appearance_sections\} skipFetch \/>/)

  const mainLayoutSrc = readSrc('layouts/MainLayout.tsx')
  assert.match(mainLayoutSrc, /overflow-x-clip/)
  assert.doesNotMatch(mainLayoutSrc, /overflow-x-hidden/)
  assert.match(mainLayoutSrc, /window\.scrollTo/)

  const adminCss = readSrc('styles/admin.css')
  assert.match(adminCss, /\.admin-sidebar\s*\{[\s\S]*?position:\s*fixed;/)
  assert.match(adminCss, /margin-left:\s*260px;/)
  assert.match(adminCss, /overflow-x:\s*clip;/)

  const filterSidebarSrc = readSrc('features/products/components/ProductFilterSidebar.tsx')
  assert.match(filterSidebarSrc, /md:sticky md:top-20/)
})

test('Admin OrderManagementPage enforces strict forward-only status transitions', () => {
  const orderMgmtSrc = readSrc('features/admin/pages/OrderManagementPage.tsx')
  assert.match(orderMgmtSrc, /ALLOWED_ADMIN_NEXT_STATUSES/)
  assert.match(orderMgmtSrc, /CONFIRMED:\s*\['SHIPPING',\s*'COMPLETED',\s*'CANCELLED'\]/)
  assert.match(orderMgmtSrc, /SHIPPING:\s*\['COMPLETED',\s*'CANCELLED'\]/)
  assert.match(orderMgmtSrc, /isOrderStatusOptionVisible\(order\.status,\s*'PENDING'\)/)
})

test('OrderReturnSection prevents 422 empty pickup_date and uiStore normalizes validation error arrays', () => {
  const uiStoreSrc = readSrc('stores/uiStore.ts')
  assert.match(uiStoreSrc, /function normalizeModalText/)
  assert.match(uiStoreSrc, /normalizeModalText\(options\.message/)

  const returnSecSrc = readSrc('features/orders/components/OrderReturnSection.tsx')
  assert.match(returnSecSrc, /extractApiErrorMessage/)
  assert.match(returnSecSrc, /computeDefaultSchedule/)
  assert.doesNotMatch(returnSecSrc, /message:\s*\n?\s*err\?\.response\?\.data\?\.detail/)
})

test('Home best_sellers_30d block links to filter=best_sellers and ProductListPage handles best_sellers', () => {
  const tabsSrc = readSrc('features/admin/components/AppearanceTabs.tsx')
  assert.match(tabsSrc, /value:\s*'best_sellers_30d'.*defaultLink:\s*'\/products\?filter=best_sellers'/)
  assert.match(tabsSrc, /\/products\?filter=best_sellers/)

  const listSrc = readSrc('features/products/pages/ProductListPage.tsx')
  assert.match(listSrc, /filterType === 'best_sellers'/)
  assert.match(listSrc, /'best_sellers'/)
  assert.match(listSrc, /BÁN CHẠY NHẤT \(30 NGÀY\)/)
})

test('AiStylistPage renders full ChatGPT-style workspace with conversation history sidebar', () => {
  const stylistSrc = readSrc('features/ai-assistant/pages/AiStylistPage.tsx')
  assert.match(stylistSrc, /Lịch sử trò chuyện AI Stylist/)
  assert.match(stylistSrc, /Cuộc trò chuyện mới/)
  assert.doesNotMatch(stylistSrc, /Đoạn chat mới/)
  assert.match(stylistSrc, /variant="workspace"/)
  assert.match(stylistSrc, /loadStylistThreads/)
  assert.doesNotMatch(stylistSrc, /<ChatWidget mode="page" \/>/)

  const layoutSrc = readSrc('layouts/MainLayout.tsx')
  assert.match(layoutSrc, /\{!isAiStylistPage && <Footer \/>\}/)
})

test('Banner & Danh mục phong cách trang chủ dùng chu kỳ 3-15s và hiệu ứng lướt nhẹ', () => {
  const heroSrc = readSrc('features/home/components/HeroSection.tsx')
  assert.match(heroSrc, /Math\.min\(15,\s*Math\.max\(3,/)
  assert.match(heroSrc, /translateX\(-\$\{boundedTrackIdx \* 100\}%\)/)
  assert.match(heroSrc, /\[\.\.\.slides,\s*slides\[0\]\]/)
  assert.match(heroSrc, /transition-transform duration-700/)

  const catSrc = readSrc('features/home/components/CategoriesGridSection.tsx')
  assert.match(catSrc, /Math\.min\(15,\s*Math\.max\(3,/)
  assert.match(catSrc, /translateX\(-\$\{boundedIdx \* 100\}%\)/)
  assert.match(catSrc, /\[\.\.\.images,\s*images\[0\]\]/)
  assert.match(catSrc, /transition-transform duration-700/)

  const tabsSrc = readSrc('features/admin/components/AppearanceTabs.tsx')
  assert.match(tabsSrc, /min=\{3\}[\s\S]*max=\{15\}/)

  const appSrc = readSrc('features/admin/pages/AppearancePage.tsx')
  assert.match(appSrc, /heroInterval < 3 \|\| heroInterval > 15/)
})
