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

export function slugToTitle(slug: string): string {
  return slug.replace(/-/g, ' ')
}
// === THÊM HÀM NÀY VÀO CUỐI FILE ===
export const checkProductStatus = (product: any) => {
  const now = new Date();
  
  // Kiểm tra Sale
  let isSaleActive = product.is_sale;
  if (product.sale_from && new Date(product.sale_from) > now) isSaleActive = false;
  if (product.sale_to && new Date(product.sale_to) < now) isSaleActive = false;
  
  // Kiểm tra New
  let isNewActive = product.is_new;
  if (product.new_from && new Date(product.new_from) > now) isNewActive = false;
  if (product.new_to && new Date(product.new_to) < now) isNewActive = false;

  // Tính giá sau khi giảm (Làm tròn)
  const finalPrice = isSaleActive 
    ? Math.round(Number(product.price) * (1 - product.discount_percent / 100))
    : Number(product.price);

  return { isSaleActive, isNewActive, finalPrice };
};