// src/features/cart/components/CartItem.tsx
import { Link } from 'react-router-dom'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { useUIStore } from '@/stores/uiStore'

export type CartItemProps = {
  item: {
    id: number
    product: {
      id: number
      name: string
      price: number
      originalPrice?: number
      image: string
      category: string
    }
    quantity: number
    size?: string
    color?: string
  }
  onUpdateQuantity: (itemId: number, quantity: number) => Promise<void>
  onRemove: (itemId: number) => void
}

export function CartItem({ item, onUpdateQuantity, onRemove }: CartItemProps) {
  const { showModal } = useUIStore()

  // Hàm xử lý khi bấm nút Tăng (+)
  const handleIncrease = async () => {
    try {
      await onUpdateQuantity(item.id, item.quantity + 1)
    } catch (error: any) {
      // Backend sẽ trả về lỗi 400 với câu "Chỉ còn X sản phẩm trong kho."
      const msg = error.response?.data?.detail || 'Không thể tăng số lượng. Có thể sản phẩm đã hết hàng!'
      showModal({
        type: 'error',
        title: 'Không thể thêm',
        message: msg
      })
    }
  }

  // Hàm xử lý khi bấm nút Giảm (-)
  const handleDecrease = async () => {
    if (item.quantity <= 1) {
      onRemove(item.id)
      return
    }
    try {
      await onUpdateQuantity(item.id, item.quantity - 1)
    } catch (error: any) {
      const msg = error.response?.data?.detail || 'Có lỗi xảy ra khi cập nhật số lượng.'
      showModal({
        type: 'error',
        title: 'Lỗi',
        message: msg
      })
    }
  }

  return (
    <li className="py-6 flex gap-4 md:gap-6">
      <Link to={`/product/${item.product.id}`} className="w-24 md:w-28 flex-shrink-0 bg-gray-50">
        <img
          src={item.product.image}
          alt={item.product.name}
          className="w-full aspect-[3/4] object-cover rounded"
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
          {item.color ? ` · ${item.color}` : ''}
        </p>
        <div className="flex items-baseline gap-2 mt-2">
          <p className="text-sm font-medium text-[#7f0019]">{formatVnd(item.product.price)}</p>
          {item.product.originalPrice && (
            <p className="text-xs text-gray-400 line-through">{formatVnd(item.product.originalPrice)}</p>
          )}
        </div>

        <div className="flex items-center gap-4 mt-4">
          <div className="inline-flex items-center border border-gray-200 rounded">
            <button
              type="button"
              className="p-2 text-gray-600 hover:text-gray-900"
              onClick={handleDecrease}
              aria-label="Giảm số lượng"
            >
              <Minus size={14} strokeWidth={1.5} />
            </button>
            <span className="px-3 text-sm tabular-nums">{item.quantity}</span>
            <button
              type="button"
              className="p-2 text-gray-600 hover:text-gray-900"
              onClick={handleIncrease}
              aria-label="Tăng số lượng"
            >
              <Plus size={14} strokeWidth={1.5} />
            </button>
          </div>

          <button
            type="button"
            className="text-gray-400 hover:text-[#7f0019] transition-colors p-1"
            onClick={() => onRemove(item.id)}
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
  )
}