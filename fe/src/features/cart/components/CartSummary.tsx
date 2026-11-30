import { Link } from 'react-router-dom'
import { formatVnd } from '@/utils/format'

export type CartSummaryProps = {
  totalAmount: number
  onCheckout?: () => void
}

export function CartSummary({ totalAmount, onCheckout }: CartSummaryProps) {
  return (
    <div className="mt-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-6 border-t border-gray-100">
      <Link to="/" className="text-xs tracking-wider uppercase text-gray-500 hover:text-[#7f0019]">
        ← Tiếp tục mua sắm
      </Link>
      <div className="text-right">
        <p className="text-xs text-gray-400 tracking-wide uppercase mb-1">Tạm tính</p>
        <p className="text-xl font-medium text-gray-900">{formatVnd(totalAmount)}</p>
        <button
          type="button"
          onClick={onCheckout}
          className="btn-primary mt-4 w-full sm:w-auto"
        >
          Tiến hành thanh toán
        </button>
        <p className="text-[10px] text-gray-400 mt-2">
          Hỗ trợ thanh toán khi nhận hàng (COD) hoặc VNPAY.
        </p>
      </div>
    </div>
  )
}
