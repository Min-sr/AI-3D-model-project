import { Link } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { useCartStore } from '@/stores/cartStore'
import { CartItem } from '../components/CartItem'
import { CartSummary } from '../components/CartSummary'

export function CartPage() {
  const items = useCartStore((s) => s.items)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const totalAmount = useCartStore((s) => s.totalAmount)

  if (items.length === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12 min-h-[50vh] flex flex-col items-center justify-center text-center">
        <ShoppingBag size={40} strokeWidth={1} className="text-gray-300 mb-4" />
        <h1 className="section-title mb-2">Giỏ Hàng</h1>
        <p className="text-xs text-gray-400 mb-8">Giỏ hàng của bạn đang trống</p>
        <Link to="/" className="btn-primary">
          Tiếp tục mua sắm
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-[960px] mx-auto px-6 md:px-10 py-12">
      <h1 className="section-title mb-8">Giỏ Hàng ({items.length} món)</h1>

      <ul className="divide-y divide-gray-100 border-y border-gray-100">
        {items.map((item) => (
          <CartItem
            key={`${item.product.id}-${item.size ?? ''}`}
            item={item}
            onUpdateQuantity={updateQuantity}
            onRemove={removeItem}
          />
        ))}
      </ul>

      <CartSummary
        totalAmount={totalAmount()}
        onCheckout={() => alert("Tính năng Checkout đang kết nối với cổng thanh toán!")}
      />
    </div>
  )
}
