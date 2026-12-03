import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CreditCard, MapPin, ShoppingBag, Truck } from 'lucide-react'
import { useCartStore } from '@/stores/cartStore'
import { useUIStore } from '@/stores/uiStore'
import { addressApi } from '@/features/users/services/addressApi'
import { formatVnd } from '@/utils/format'
import { orderApi } from '../services/orderApi'
import type { PaymentMethod } from '../types/order.types'

interface SavedAddress {
  id: number
  receiver_name: string
  phone: string
  province: string
  district: string
  ward: string
  detail_address: string
  is_default: boolean
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const items = useCartStore((s) => s.items)
  const fetchCart = useCartStore((s) => s.fetchCart)
  const clearCart = useCartStore((s) => s.clearCart)
  const totalAmount = useCartStore((s) => s.totalAmount)
  const { showModal } = useUIStore()

  const [addresses, setAddresses] = useState<SavedAddress[]>([])
  const [loadingInit, setLoadingInit] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)

  const [useSavedAddress, setUseSavedAddress] = useState(true)
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null)

  const [receiverName, setReceiverName] = useState('')
  const [phone, setPhone] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [note, setNote] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchCart(), addressApi.getAll()])
      .then(([, addrList]) => {
        if (cancelled) return
        const list: SavedAddress[] = addrList || []
        setAddresses(list)
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0]
          setSelectedAddressId(def.id)
          setUseSavedAddress(true)
        } else {
          setUseSavedAddress(false)
        }
      })
      .catch((err) => {
        console.error('Lỗi tải trang thanh toán:', err)
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false)
      })
    return () => {
      cancelled = true
    }
  }, [fetchCart])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submittingRef.current || items.length === 0) return

    if (useSavedAddress && !selectedAddressId) {
      showModal({ type: 'error', title: 'Thiếu địa chỉ', message: 'Vui lòng chọn địa chỉ nhận hàng.' })
      return
    }
    if (!useSavedAddress && (!receiverName.trim() || !phone.trim() || !shippingAddress.trim())) {
      showModal({
        type: 'error',
        title: 'Thiếu thông tin',
        message: 'Vui lòng nhập đầy đủ họ tên, số điện thoại và địa chỉ giao hàng.',
      })
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    try {
      const payload = useSavedAddress
        ? {
            address_id: selectedAddressId ?? undefined,
            note: note.trim() || undefined,
            payment_method: paymentMethod,
          }
        : {
            receiver_name: receiverName.trim(),
            phone: phone.trim(),
            shipping_address: shippingAddress.trim(),
            note: note.trim() || undefined,
            payment_method: paymentMethod,
          }

      const res = await orderApi.createOrder(payload)
      clearCart()

      if (paymentMethod === 'VNPAY' && res.payment_url) {
        if (res.payment_url.startsWith(window.location.origin)) {
          const localPath = res.payment_url.slice(window.location.origin.length)
          navigate(localPath)
        } else {
          window.location.href = res.payment_url
        }
        return
      }

      showModal({
        type: 'success',
        title: 'Đặt hàng thành công',
        message: `Đơn hàng ${res.order.order_code} đã được tạo!`,
      })
      navigate(`/account/orders/${res.order.id}`)
    } catch (err: any) {
      const msg = err?.response?.data?.detail || 'Không thể tạo đơn hàng. Vui lòng thử lại!'
      showModal({ type: 'error', title: 'Đặt hàng thất bại', message: msg })
      void fetchCart()
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  if (loadingInit) {
    return <div className="py-20 text-center text-sm text-gray-500">Đang chuẩn bị đơn hàng...</div>
  }

  if (items.length === 0) {
    return (
      <div className="max-w-[960px] mx-auto px-6 py-16 text-center">
        <ShoppingBag size={40} strokeWidth={1} className="text-gray-300 mx-auto mb-4" />
        <h1 className="section-title mb-2">Thanh Toán</h1>
        <p className="text-sm text-gray-400 mb-6">Giỏ hàng của bạn đang trống.</p>
        <div className="flex justify-center gap-3">
          <Link to="/" className="btn-primary">
            Tiếp tục mua sắm
          </Link>
          <Link to="/account/orders" className="btn-ghost">
            Xem đơn hàng của tôi
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[1160px] mx-auto px-6 md:px-10 py-12">
      <h1 className="section-title mb-8">Thanh Toán Đơn Hàng</h1>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Cột trái: Địa chỉ & Phương thức thanh toán */}
        <div className="lg:col-span-7 space-y-8">
          <section className="border border-gray-200 rounded p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-base">
                <MapPin size={18} className="text-[#7f0019]" />
                Thông Tin Giao Hàng
              </h2>
              <Link to="/account/addresses" className="text-xs text-[#7f0019] hover:underline">
                Quản lý sổ địa chỉ
              </Link>
            </div>

            {addresses.length > 0 && (
              <div className="flex gap-4 mb-5 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={useSavedAddress}
                    onChange={() => setUseSavedAddress(true)}
                    className="accent-[#7f0019]"
                  />
                  Chọn từ sổ địa chỉ
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={!useSavedAddress}
                    onChange={() => setUseSavedAddress(false)}
                    className="accent-[#7f0019]"
                  />
                  Nhập địa chỉ mới
                </label>
              </div>
            )}

            {useSavedAddress && addresses.length > 0 ? (
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <label
                    key={addr.id}
                    className={`block border rounded p-4 cursor-pointer transition-colors ${
                      selectedAddressId === addr.id
                        ? 'border-[#7f0019] bg-red-50/20'
                        : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="savedAddress"
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1 accent-[#7f0019]"
                      />
                      <div className="flex-1 text-sm">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-gray-900">{addr.receiver_name}</span>
                          <span className="text-gray-500">· {addr.phone}</span>
                          {addr.is_default && (
                            <span className="text-[10px] bg-[#7f0019] text-white px-2 py-0.5 rounded uppercase font-semibold">
                              Mặc định
                            </span>
                          )}
                        </div>
                        <p className="text-gray-600 mt-1">
                          {addr.detail_address}, {addr.ward}, {addr.district}, {addr.province}
                        </p>
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Họ tên người nhận <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required={!useSavedAddress}
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">
                    Số điện thoại <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    required={!useSavedAddress}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0912345678"
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs text-gray-600 mb-1">
                    Địa chỉ chi tiết <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required={!useSavedAddress}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành..."
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
                  />
                </div>
              </div>
            )}

            <div className="mt-4">
              <label className="block text-xs text-gray-600 mb-1">Ghi chú đơn hàng (tùy chọn)</label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Giao giờ hành chính, gọi trước khi giao..."
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
              />
            </div>
          </section>

          <section className="border border-gray-200 rounded p-6">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-base mb-4">
              <CreditCard size={18} className="text-[#7f0019]" />
              Phương Thức Thanh Toán
            </h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3 border rounded p-4 cursor-pointer transition-colors ${
                  paymentMethod === 'COD'
                    ? 'border-[#7f0019] bg-red-50/20'
                    : 'border-gray-200 hover:border-gray-400'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="mt-1 accent-[#7f0019]"
                />
                <div>
                  <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    <Truck size={15} /> Thanh toán khi nhận hàng (COD)
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Thanh toán tiền mặt trực tiếp cho nhân viên giao hàng khi nhận kiện hàng.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 border rounded p-4 cursor-pointer transition-colors ${
                  paymentMethod === 'VNPAY'
                    ? 'border-[#7f0019] bg-red-50/20'
                    : 'border-gray-200 hover:border-gray-400'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'VNPAY'}
                  onChange={() => setPaymentMethod('VNPAY')}
                  className="mt-1 accent-[#7f0019]"
                />
                <div>
                  <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    <CreditCard size={15} /> Thanh toán qua VNPAY
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    Chuyển tới cổng thanh toán VNPAY (hỗ trợ QR / ATM / Sandbox test).
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Cột phải: Tóm tắt đơn hàng */}
        <aside className="lg:col-span-5">
          <div className="border border-gray-200 rounded p-6 bg-gray-50/50 sticky top-24">
            <h2 className="font-semibold text-gray-900 text-base mb-4">
              Đơn Hàng ({items.length} sản phẩm)
            </h2>

            <ul className="divide-y divide-gray-200 max-h-80 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="py-3 flex gap-3">
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-14 h-18 object-cover rounded bg-gray-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="font-medium text-gray-900 line-clamp-2">{item.product.name}</p>
                    <p className="text-gray-400 mt-1">
                      {item.color ? `Màu ${item.color}` : ''}
                      {item.size ? ` · Size ${item.size}` : ''} · SL: {item.quantity}
                    </p>
                  </div>
                  <p className="text-xs font-semibold text-gray-900 shrink-0">
                    {formatVnd(item.product.price * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>

            <div className="border-t border-gray-200 mt-4 pt-4 space-y-2 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Tạm tính</span>
                <span>{formatVnd(totalAmount())}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Phí vận chuyển</span>
                <span className="text-green-700">Miễn phí</span>
              </div>
              <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-200">
                <span>Tổng thanh toán</span>
                <span className="text-[#7f0019]">{formatVnd(totalAmount())}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full mt-6 disabled:opacity-50"
            >
              {submitting
                ? 'Đang xử lý...'
                : paymentMethod === 'VNPAY'
                  ? 'Thanh toán qua VNPAY'
                  : 'Đặt Hàng Ngay'}
            </button>
          </div>
        </aside>
      </form>
    </div>
  )
}
