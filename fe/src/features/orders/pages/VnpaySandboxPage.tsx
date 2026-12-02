import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, CreditCard, XCircle } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { useUIStore } from '@/stores/uiStore'
import { orderApi } from '../services/orderApi'

export function VnpaySandboxPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { showModal } = useUIStore()

  const orderIdParam = Number(searchParams.get('order_id') || 0)
  const txnRef = searchParams.get('txn_ref') || searchParams.get('vnp_TxnRef') || ''
  const amount = Number(searchParams.get('amount') || 0)
  const vnpResponseCode = searchParams.get('vnp_ResponseCode')

  const [processing, setProcessing] = useState(false)

  // Nếu là redirect thật từ VNPAY ReturnURL (có vnp_ResponseCode)
  useEffect(() => {
    if (!vnpResponseCode || !txnRef || !orderIdParam) return

    let cancelled = false
    const allParams: Record<string, string> = {}
    searchParams.forEach((value, key) => {
      allParams[key] = value
    })

    orderApi
      .vnpayCallback({
        order_id: orderIdParam,
        txn_ref: txnRef,
        success: vnpResponseCode === '00',
        vnp_params: allParams,
      })
      .then((order) => {
        if (cancelled) return
        showModal({
          type: order.payment_status === 'PAID' ? 'success' : 'error',
          title: order.payment_status === 'PAID' ? 'Thanh toán thành công' : 'Thanh toán thất bại',
          message:
            order.payment_status === 'PAID'
              ? `Đơn hàng ${order.order_code} đã được thanh toán qua VNPAY.`
              : `Giao dịch VNPAY cho đơn ${order.order_code} không thành công. Đơn đã được hủy và hoàn lại tồn kho.`,
        })
        navigate(`/account/orders/${order.id}`, { replace: true })
      })
      .catch((err) => {
        if (cancelled) return
        showModal({
          type: 'error',
          title: 'Lỗi xác thực thanh toán',
          message: err?.response?.data?.detail || 'Không thể xác thực giao dịch VNPAY.',
        })
        navigate('/account/orders', { replace: true })
      })

    return () => {
      cancelled = true
    }
  }, [vnpResponseCode, txnRef, orderIdParam, searchParams, navigate, showModal])

  const handleSandboxAction = async (success: boolean) => {
    if (!orderIdParam || !txnRef) return
    setProcessing(true)
    try {
      const order = await orderApi.vnpayCallback({
        order_id: orderIdParam,
        txn_ref: txnRef,
        success,
      })
      showModal({
        type: success ? 'success' : 'error',
        title: success ? 'Thanh toán thành công' : 'Thanh toán bị hủy',
        message: success
          ? `Đơn hàng ${order.order_code} đã chuyển sang trạng thái Đã thanh toán.`
          : `Giao dịch VNPAY cho đơn ${order.order_code} thất bại. Đơn đã tự động hủy và hoàn lại tồn kho.`,
      })
      navigate(`/account/orders/${order.id}`, { replace: true })
    } catch (err: any) {
      showModal({
        type: 'error',
        title: 'Lỗi giao dịch',
        message: err?.response?.data?.detail || 'Không thể xử lý callback VNPAY.',
      })
    } finally {
      setProcessing(false)
    }
  }

  if (vnpResponseCode) {
    return (
      <div className="py-24 text-center text-sm text-gray-500">
        Đang xác thực kết quả thanh toán VNPAY...
      </div>
    )
  }

  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md bg-white border border-gray-200 rounded-lg p-8 shadow-sm text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
          <CreditCard size={26} />
        </div>

        <span className="text-[10px] tracking-widest uppercase text-blue-600 font-semibold">
          VNPAY Sandbox Simulator
        </span>
        <h1 className="text-xl font-bold text-gray-900 mt-1 mb-2">Cổng Thanh Toán VNPAY</h1>
        <p className="text-xs text-gray-500 mb-6">
          Chế độ giả lập thanh toán nội bộ (sẽ tự chuyển sang cổng VNPAY thật khi cấu hình TMN Code & Hash Secret).
        </p>

        <div className="bg-gray-50 border border-gray-200 rounded p-4 text-left text-sm space-y-2 mb-6">
          <div className="flex justify-between">
            <span className="text-gray-500">Mã giao dịch:</span>
            <span className="font-mono font-semibold text-gray-900">{txnRef || '—'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">Số tiền thanh toán:</span>
            <span className="font-bold text-[#7f0019]">{formatVnd(amount)}</span>
          </div>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={processing || !orderIdParam || !txnRef}
            onClick={() => handleSandboxAction(true)}
            className="w-full py-3 bg-[#7f0019] hover:bg-[#5c0013] text-white rounded text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <CheckCircle2 size={17} />
            {processing ? 'Đang xử lý...' : 'Xác nhận thanh toán thành công'}
          </button>

          <button
            type="button"
            disabled={processing || !orderIdParam || !txnRef}
            onClick={() => handleSandboxAction(false)}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <XCircle size={17} />
            Giả lập thanh toán thất bại / Hủy
          </button>
        </div>
      </div>
    </div>
  )
}
