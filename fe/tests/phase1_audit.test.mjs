import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { checkProductStatus } from '../src/utils/format.ts'
import {
  isFreesizeValue,
  isOutsideMenOrWomenCategory,
  resolveSizeChartMode,
} from '../src/features/admin/utils/productHelpers.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(__dirname, '../src')
const readSrc = (rel) => fs.readFileSync(path.join(srcDir, rel), 'utf8')

test('A1: checkProductStatus tính giá sale đang hiệu lực, hết hạn sale và không sale', () => {
  const now = Date.now()
  const activeSale = checkProductStatus({
    price: 400000,
    is_sale: true,
    discount_percent: 25,
    sale_from: new Date(now - 3600_000).toISOString(),
    sale_to: new Date(now + 3600_000).toISOString(),
  })
  assert.equal(activeSale.isSaleActive, true)
  assert.equal(activeSale.finalPrice, 300000)

  const expiredSale = checkProductStatus({
    price: 400000,
    is_sale: true,
    discount_percent: 50,
    sale_from: new Date(now - 7200_000).toISOString(),
    sale_to: new Date(now - 3600_000).toISOString(),
  })
  assert.equal(expiredSale.isSaleActive, false)
  assert.equal(expiredSale.finalPrice, 400000)

  const noSale = checkProductStatus({
    price: 350000,
    is_sale: false,
    discount_percent: 30,
  })
  assert.equal(noSale.isSaleActive, false)
  assert.equal(noSale.finalPrice, 350000)
})

test('A6: ChatMessage render Markdown (**đậm**, *nghiêng*, xuống dòng)', () => {
  const chatMsg = readSrc('features/ai-assistant/components/ChatMessage.tsx')
  assert.match(chatMsg, /renderInlineMarkdown/)
  assert.match(chatMsg, /renderFormattedReply/)
  assert.match(chatMsg, /<strong>|<strong /)
})

test('D1-D3: Freesize giữ nguyên cho danh mục ngoài Nam/Nữ & Modal giữ note + include_inactive', () => {
  assert.equal(isFreesizeValue('F'), true)
  assert.equal(isFreesizeValue('FreeSize'), true)
  assert.equal(isFreesizeValue('free size'), true)
  assert.equal(isFreesizeValue('M'), false)

  const accCat = { name: 'Túi vải', slug: 'tui-vai', parentName: 'Phụ kiện', parentSlug: 'phu-kien' }
  assert.equal(isOutsideMenOrWomenCategory(accCat), true)
  assert.equal(resolveSizeChartMode(accCat), 'none')

  const modalSrc = readSrc('features/admin/components/ProductModalEditor.tsx')
  assert.match(modalSrc, /include_inactive:\s*true/)
  assert.match(modalSrc, /note:\s*r\.note\s*\?\?\s*null/)
  assert.match(modalSrc, /isFreesizeValue\(v\.size\)/)
})

test('E1 & E3: Header responsive (<lg) + skipGlobalError + 403 đợi đóng Modal', () => {
  const headerSrc = readSrc('components/layout/Header.tsx')
  assert.match(headerSrc, /className="lg:hidden/)
  assert.match(headerSrc, /to="\/ai-stylist"/)
  assert.match(headerSrc, /to="\/account"/)

  const apiClientSrc = readSrc('services/apiClient.ts')
  assert.match(apiClientSrc, /onClose:\s*redirectToLogin/)

  for (const rel of [
    'features/auth/pages/ForgotPasswordPage.tsx',
    'features/auth/pages/ResetPasswordPage.tsx',
    'features/auth/pages/VerifyEmailPage.tsx',
    'features/ai-assistant/services/aiApi.ts',
    'features/orders/services/orderApi.ts',
  ]) {
    assert.match(readSrc(rel), /skipGlobalError:\s*true/, `Thiếu skipGlobalError: true trong ${rel}`)
  }
})
