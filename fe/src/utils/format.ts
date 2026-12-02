export function formatVnd(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
  }).format(amount)
}

export function discountPercent(price: number, originalPrice?: number): number | null {
  if (!originalPrice || originalPrice <= price) return null
  return Math.round((1 - price / originalPrice) * 100)
}

export function getPrimaryImageUrl(
  images?: Array<{ image_url?: string | null; is_primary?: boolean | null; sort_order?: number | null }> | null
): string {
  if (!Array.isArray(images) || images.length === 0) return ''
  const valid = images.filter((img) => Boolean(img?.image_url))
  if (valid.length === 0) return ''
  valid.sort((a, b) => {
    const pa = a.is_primary ? 1 : 0
    const pb = b.is_primary ? 1 : 0
    if (pa !== pb) return pb - pa
    return (a.sort_order ?? 0) - (b.sort_order ?? 0)
  })
  return valid[0].image_url || ''
}

export function slugToTitle(slug: string): string {
  return slug.replace(/-/g, ' ')
}
// === THÊM HÀM NÀY VÀO CUỐI FILE ===
export const checkProductStatus = (product: any) => {
  const now = new Date();
  const discount = Number(product.discount_percent ?? 0);

  // Kiểm tra Sale (chỉ tính giảm giá khi nằm trong khung giờ và discount > 0)
  let isSaleActive = Boolean(product.is_sale) && discount > 0;
  if (product.sale_from && new Date(product.sale_from) > now) isSaleActive = false;
  if (product.sale_to && new Date(product.sale_to) < now) isSaleActive = false;

  // Kiểm tra New
  let isNewActive = Boolean(product.is_new);
  if (product.new_from && new Date(product.new_from) > now) isNewActive = false;
  if (product.new_to && new Date(product.new_to) < now) isNewActive = false;

  // Tính giá sau khi giảm (Làm tròn)
  const clampedDiscount = Math.min(100, Math.max(0, discount));
  const finalPrice = isSaleActive
    ? Math.round(Number(product.price) * (1 - clampedDiscount / 100))
    : Number(product.price);

  return { isSaleActive, isNewActive, finalPrice };
};