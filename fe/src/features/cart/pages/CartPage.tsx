import { Link } from 'react-router-dom'
import { ShoppingBag, Minus, Plus, Trash2 } from 'lucide-react'
import { useCartStore } from '@/stores/cartStore'
import { formatVnd } from '@/utils/format'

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
      <h1 className="section-title mb-8">Giỏ Hàng</h1>

      <ul className="divide-y divide-gray-100 border-y border-gray-100">
        {items.map((item) => (
          <li
            key={`${item.product.id}-${item.size ?? ''}`}
            className="py-6 flex gap-4 md:gap-6"
          >
            <Link to={`/product/${item.product.id}`} className="w-24 md:w-28 flex-shrink-0 bg-gray-50">
              <img
                src={item.product.image}
                alt={item.product.name}
                className="w-full aspect-[3/4] object-cover"
              />
            </Link>

            <div className="flex-1 min-w-0">
              <Link
                to={`/product/${item.product.id}`}
                className="text-sm text-gray-900 hover:text-[#7f0019] transition-colors line-clamp-2"
              >
                {item.product.name}
              </Link>
              <p className="text-[10px] tracking-widest text-gray-400 uppercase mt-1">
                {item.product.category}
                {item.size ? ` · Size ${item.size}` : ''}
              </p>
              <p className="text-sm font-medium mt-2">{formatVnd(item.product.price)}</p>

              <div className="flex items-center gap-4 mt-4">
                <div className="inline-flex items-center border border-gray-200">
                  <button
                    type="button"
                    className="p-2 text-gray-600 hover:text-gray-900"
                    onClick={() =>
                      updateQuantity(item.product.id, item.quantity - 1, item.size)
                    }
                    aria-label="Giảm số lượng"
                  >
                    <Minus size={14} strokeWidth={1.5} />
                  </button>
                  <span className="px-3 text-sm tabular-nums">{item.quantity}</span>
                  <button
                    type="button"
                    className="p-2 text-gray-600 hover:text-gray-900"
                    onClick={() =>
                      updateQuantity(item.product.id, item.quantity + 1, item.size)
                    }
                    aria-label="Tăng số lượng"
                  >
                    <Plus size={14} strokeWidth={1.5} />
                  </button>
                </div>

                <button
                  type="button"
                  className="text-gray-400 hover:text-[#7f0019] transition-colors"
                  onClick={() => removeItem(item.product.id, item.size)}
                  aria-label="Xóa"
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <p className="text-sm font-medium text-gray-900 hidden sm:block">
              {formatVnd(item.product.price * item.quantity)}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link to="/" className="text-xs tracking-wider uppercase text-gray-500 hover:text-[#7f0019]">
          ← Tiếp tục mua sắm
        </Link>
        <div className="text-right">
          <p className="text-xs text-gray-400 tracking-wide uppercase mb-1">Tạm tính</p>
          <p className="text-xl font-medium text-gray-900">{formatVnd(totalAmount())}</p>
          <button type="button" className="btn-primary mt-4 w-full sm:w-auto">
            Thanh toán
          </button>
          <p className="text-[10px] text-gray-400 mt-2">
            Checkout sẽ kết nối backend ở giai đoạn sau.
          </p>
        </div>
      </div>
    </div>
  )
}
