import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, Clock, RotateCcw, Truck, XCircle } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import { extractApiErrorMessage } from '@/services/apiClient'
import { useUIStore } from '@/stores/uiStore'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { CustomDateInput } from '@/components/ui/CustomDateInput'
import { orderApi } from '../services/orderApi'
import { RETURN_STATUS_META, type Order, type OrderReturn } from '../types/order.types'

interface OrderReturnSectionProps {
  order: Order
  onReloadOrder: () => Promise<void>
}

const TIME_SLOTS = [
  '08:00 - 12:00 (Sáng)',
  '13:30 - 17:30 (Chiều)',
  '18:00 - 20:30 (Tối)',
]

function toLocalDateStr(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function formatCountdown(deadlineIso: string, nowMs: number): string {
  const diff = new Date(deadlineIso).getTime() - nowMs
  if (diff <= 0) return 'Đã hết hạn 168 giờ'
  const totalSec = Math.floor(diff / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  return `${days} ngày ${String(hours).padStart(2, '0')} giờ ${String(mins).padStart(2, '0')} phút ${String(secs).padStart(2, '0')} giây`
}

export function OrderReturnSection(props: OrderReturnSectionProps) {
  const ret = props.order.return_request
  const resetKey = `${props.order.id}-${ret?.id ?? 'none'}-${ret?.updated_at ?? ''}`
  return <OrderReturnSectionInner key={resetKey} {...props} />
}

function computeDefaultSchedule(
  approvedAt?: string | null,
  deadlineAt?: string | null
): { date: string; slot: string } {
  const now = new Date()
  const today = toLocalDateStr(now.toISOString())
  const approvedDate = toLocalDateStr(approvedAt)
  let base = approvedDate && approvedDate > today ? approvedDate : today
  let slot = TIME_SLOTS[0]

  if (base === today) {
    const mins = now.getHours() * 60 + now.getMinutes()
    if (mins < 12 * 60) {
      slot = TIME_SLOTS[0]
    } else if (mins < 17 * 60 + 30) {
      slot = TIME_SLOTS[1]
    } else if (mins < 20 * 60 + 30) {
      slot = TIME_SLOTS[2]
    } else {
      const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
      const tomorrowStr = toLocalDateStr(tomorrow.toISOString())
      const maxStr = toLocalDateStr(deadlineAt)
      if (!maxStr || tomorrowStr <= maxStr) {
        base = tomorrowStr
      }
      slot = TIME_SLOTS[0]
    }
  }
  return { date: base, slot }
}

function OrderReturnSectionInner({ order, onReloadOrder }: OrderReturnSectionProps) {
  const { showModal, closeModal } = useUIStore()
  const ret: OrderReturn | null = order.return_request ?? null
  const defaultSchedule = computeDefaultSchedule(ret?.approved_at, ret?.pickup_deadline_at)

  const [requestOpen, setRequestOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [bankName, setBankName] = useState(() => ret?.bank_name || '')
  const [bankAccountNumber, setBankAccountNumber] = useState(() => ret?.bank_account_number || '')
  const [bankAccountHolder, setBankAccountHolder] = useState(() => ret?.bank_account_holder || '')
  const [pickupAddress, setPickupAddress] = useState(
    () => ret?.pickup_address || order.shipping_address || ''
  )
  const [pickupDate, setPickupDate] = useState(() => ret?.pickup_date || defaultSchedule.date)
  const [pickupTimeSlot, setPickupTimeSlot] = useState(
    () => ret?.pickup_time_slot || defaultSchedule.slot
  )
  const [submitting, setSubmitting] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!ret?.pickup_deadline_at) return
    if (ret.return_status !== 'APPROVED' && ret.return_status !== 'PICKUP_SCHEDULED') return
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [ret?.pickup_deadline_at, ret?.return_status])

  if (order.status !== 'COMPLETED' && !ret) {
    return null
  }

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault()
    if (reason.trim().length < 5) {
      showModal({
        type: 'error',
        title: 'Thiếu thông tin',
        message: 'Vui lòng nhập lý do hoàn hàng (tối thiểu 5 ký tự).',
      })
      return
    }
    setSubmitting(true)
    try {
      await orderApi.requestReturn(order.id, {
        reason: reason.trim(),
        bank_name: bankName.trim() || undefined,
        bank_account_number: bankAccountNumber.trim() || undefined,
        bank_account_holder: bankAccountHolder.trim() || undefined,
      })
      setRequestOpen(false)
      setReason('')
      await onReloadOrder()
      showModal({
        type: 'success',
        title: 'Đã gửi yêu cầu',
        message: 'Yêu cầu hoàn hàng của bạn đã được gửi đến cửa hàng để xét duyệt.',
      })
    } catch (err: unknown) {
      showModal({
        type: 'error',
        title: 'Không thể gửi yêu cầu',
        message: extractApiErrorMessage(err, 'Lỗi khi gửi yêu cầu hoàn hàng.'),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleScheduleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ret) return

    const trimmedAddress = pickupAddress.trim()
    const trimmedBankName = bankName.trim()
    const trimmedBankAccount = bankAccountNumber.trim()
    const trimmedBankHolder = bankAccountHolder.trim()

    if (trimmedAddress.length < 5) {
      showModal({
        type: 'error',
        title: 'Thiếu địa chỉ lấy hàng',
        message: 'Vui lòng nhập địa chỉ shipper đến lấy hàng đầy đủ (tối thiểu 5 ký tự).',
      })
      return
    }
    if (!pickupDate || !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) {
      showModal({
        type: 'error',
        title: 'Chưa chọn ngày lấy hàng',
        message: 'Vui lòng chọn ngày shipper đến lấy hàng hợp lệ trong hạn 168 giờ.',
      })
      return
    }
    if (!pickupTimeSlot.trim()) {
      showModal({
        type: 'error',
        title: 'Chưa chọn khung giờ',
        message: 'Vui lòng chọn khung giờ shipper đến lấy hàng.',
      })
      return
    }
    if (trimmedBankName.length < 2) {
      showModal({
        type: 'error',
        title: 'Thiếu tên ngân hàng',
        message: 'Vui lòng nhập tên ngân hàng nhận hoàn tiền (tối thiểu 2 ký tự).',
      })
      return
    }
    if (trimmedBankAccount.length < 4) {
      showModal({
        type: 'error',
        title: 'Số tài khoản chưa hợp lệ',
        message: 'Vui lòng nhập số tài khoản nhận hoàn tiền (tối thiểu 4 ký tự).',
      })
      return
    }
    if (trimmedBankHolder.length < 2) {
      showModal({
        type: 'error',
        title: 'Thiếu tên chủ tài khoản',
        message: 'Vui lòng nhập tên chủ tài khoản ngân hàng (tối thiểu 2 ký tự).',
      })
      return
    }

    setSubmitting(true)
    try {
      await orderApi.scheduleReturnPickup(ret.id, {
        pickup_address: trimmedAddress,
        pickup_date: pickupDate,
        pickup_time_slot: pickupTimeSlot,
        bank_name: trimmedBankName,
        bank_account_number: trimmedBankAccount,
        bank_account_holder: trimmedBankHolder,
      })
      await onReloadOrder()
      showModal({
        type: 'success',
        title: 'Đã cập nhật lịch lấy hàng',
        message: 'Thông tin địa chỉ lấy hàng và tài khoản nhận hoàn tiền đã được lưu.',
      })
    } catch (err: unknown) {
      showModal({
        type: 'error',
        title: 'Không thể lưu lịch lấy hàng',
        message: extractApiErrorMessage(
          err,
          'Vui lòng kiểm tra lại ngày giờ lấy hàng trong hạn 168 giờ.'
        ),
      })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelReturn = () => {
    if (!ret) return
    showModal({
      type: 'confirm',
      title: 'Hủy yêu cầu hoàn hàng',
      message:
        'Bạn có chắc chắn muốn hủy yêu cầu hoàn hàng cho đơn này? Sau khi hủy sẽ không gửi lại được.',
      actionText: 'Xác nhận hủy',
      onConfirm: async () => {
        closeModal()
        try {
          await orderApi.cancelReturn(ret.id)
          await onReloadOrder()
          showModal({
            type: 'success',
            title: 'Đã hủy yêu cầu',
            message: 'Yêu cầu hoàn hàng đã được hủy theo yêu cầu của bạn.',
          })
        } catch (err: unknown) {
          showModal({
            type: 'error',
            title: 'Không thể hủy',
            message: extractApiErrorMessage(err, 'Không thể hủy yêu cầu hoàn hàng.'),
          })
        }
      },
    })
  }

  const canCancelReturn =
    ret != null &&
    (ret.return_status === 'REQUESTED' ||
      ret.return_status === 'APPROVED' ||
      ret.return_status === 'PICKUP_SCHEDULED')

  const canSchedulePickup =
    ret != null &&
    (ret.return_status === 'APPROVED' || ret.return_status === 'PICKUP_SCHEDULED') &&
    (!ret.pickup_deadline_at || nowMs <= new Date(ret.pickup_deadline_at).getTime())

  const todayDate = toLocalDateStr(new Date(nowMs).toISOString())
  const approvedDate = toLocalDateStr(ret?.approved_at)
  const minDate = approvedDate && approvedDate > todayDate ? approvedDate : todayDate
  const maxDate = toLocalDateStr(ret?.pickup_deadline_at)
  const meta = ret ? RETURN_STATUS_META[ret.return_status] : null

  return (
    <div className="border border-gray-200 rounded-lg p-5 space-y-4 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <RotateCcw size={18} className="text-[#7f0019]" />
          <h3 className="font-bold text-gray-900 text-base">Hoàn hàng / Trả tiền</h3>
          {meta && (
            <span className={`text-xs px-2.5 py-0.5 rounded font-semibold ${meta.cls}`}>
              {meta.label}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!ret && order.status === 'COMPLETED' && !requestOpen && (
            <button
              type="button"
              onClick={() => setRequestOpen(true)}
              className="px-4 py-2 text-xs font-semibold border border-[#7f0019] text-[#7f0019] rounded hover:bg-[#7f0019] hover:text-white transition-colors"
            >
              Yêu cầu hoàn hàng / trả tiền
            </button>
          )}
          {canCancelReturn && (
            <button
              type="button"
              onClick={handleCancelReturn}
              className="px-3 py-1.5 text-xs font-semibold border border-red-200 text-red-600 rounded hover:bg-red-50 flex items-center gap-1"
            >
              <XCircle size={14} /> Hủy yêu cầu hoàn hàng
            </button>
          )}
        </div>
      </div>

      {/* Form gửi yêu cầu lần đầu */}
      {!ret && requestOpen && (
        <form onSubmit={handleSubmitRequest} className="space-y-4 border-t border-gray-100 pt-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Lý do hoàn hàng *
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Sản phẩm không đúng size, lỗi đường may, muốn hoàn trả..."
              className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Ngân hàng nhận hoàn tiền
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="VD: Vietcombank, MB..."
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Số tài khoản
              </label>
              <input
                type="text"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                placeholder="Nhập số tài khoản..."
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Tên chủ tài khoản
              </label>
              <input
                type="text"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                placeholder="VIẾT HOA KHÔNG DẤU"
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm outline-none focus:border-gray-900"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="px-4 py-2 text-xs font-semibold bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold bg-[#7f0019] text-white rounded hover:bg-[#5c0013] disabled:opacity-50"
            >
              {submitting ? 'Đang gửi...' : 'Gửi yêu cầu hoàn hàng'}
            </button>
          </div>
        </form>
      )}

      {/* Chi tiết yêu cầu hoàn hàng đã tạo */}
      {ret && (
        <div className="space-y-4 border-t border-gray-100 pt-4 text-sm">
          <div className="bg-gray-50 rounded p-3.5 space-y-1.5">
            <p>
              <span className="text-gray-500">Lý do hoàn hàng:</span>{' '}
              <span className="text-gray-900">{ret.reason}</span>
            </p>
            {ret.reject_reason && (
              <p className="text-red-700">
                <strong>Lý do từ chối:</strong> {ret.reject_reason}
              </p>
            )}
            {ret.bank_account_number && (
              <p>
                <span className="text-gray-500">Tài khoản hoàn tiền:</span>{' '}
                <span className="font-medium text-gray-900">
                  {ret.bank_name} · {ret.bank_account_number} · {ret.bank_account_holder}
                </span>
              </p>
            )}
            {ret.pickup_address && ret.pickup_date && (
              <p>
                <span className="text-gray-500">Lịch shipper lấy hàng:</span>{' '}
                <span className="font-medium text-gray-900">
                  {ret.pickup_date} ({ret.pickup_time_slot}) tại {ret.pickup_address}
                </span>
              </p>
            )}
            {ret.return_status === 'REFUNDED' && ret.refund_amount != null && (
              <p className="text-emerald-700 font-semibold">
                Đã hoàn tiền: {formatVnd(ret.refund_amount)}
                {ret.refund_note ? ` (${ret.refund_note})` : ''}
              </p>
            )}
          </div>

          {/* Đồng hồ đếm ngược 168 giờ */}
          {ret.pickup_deadline_at &&
            (ret.return_status === 'APPROVED' || ret.return_status === 'PICKUP_SCHEDULED') && (
              <div className="flex items-start gap-2.5 p-3 rounded border border-amber-200 bg-amber-50 text-amber-900 text-xs">
                <Clock size={16} className="shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <p className="font-semibold">
                    Thời hạn cập nhật &amp; bàn giao shipper (168 giờ): còn{' '}
                    <span className="font-mono text-[#7f0019]">
                      {formatCountdown(ret.pickup_deadline_at, nowMs)}
                    </span>
                  </p>
                  <p className="text-amber-800/90 mt-0.5">
                    Hạn chót: {new Date(ret.pickup_deadline_at).toLocaleString('vi-VN')}. Quá thời
                    hạn này hệ thống sẽ tự đóng yêu cầu (trả hàng thất bại).
                  </p>
                </div>
              </div>
            )}

          {ret.return_status === 'EXPIRED' && (
            <div className="flex items-center gap-2 p-3 rounded border border-red-200 bg-red-50 text-red-700 text-xs">
              <AlertTriangle size={16} className="shrink-0" />
              <span>
                Đã quá 168 giờ kể từ thời điểm được duyệt mà chưa hoàn tất hẹn hoặc bàn giao hàng
                cho shipper. Yêu cầu trả hàng đã hết hạn thất bại.
              </span>
            </div>
          )}

          {/* Form cập nhật địa chỉ + ngày giờ shipper lấy hàng (trong vòng 168h) */}
          {canSchedulePickup && (
            <form
              onSubmit={handleScheduleSubmit}
              className="border border-blue-200 bg-blue-50/40 rounded-lg p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-blue-900 font-semibold text-sm">
                <Truck size={16} />
                <span>
                  {ret.return_status === 'PICKUP_SCHEDULED'
                    ? 'Cập nhật lại lịch shipper lấy hàng & tài khoản nhận tiền'
                    : 'Cập nhật địa chỉ, lịch shipper đến lấy hàng & tài khoản nhận hoàn tiền'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Địa chỉ shipper đến lấy hàng *
                  </label>
                  <input
                    type="text"
                    required
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Ngày lấy hàng (trong vòng 7 ngày / 168h) *
                  </label>
                  <CustomDateInput
                    aria-label="Ngày lấy hàng"
                    min={minDate}
                    max={maxDate}
                    value={pickupDate}
                    onChange={setPickupDate}
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Khung giờ shipper lấy hàng *
                  </label>
                  <CustomSelect
                    aria-label="Khung giờ shipper lấy hàng"
                    value={pickupTimeSlot}
                    onChange={(e) => setPickupTimeSlot(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </CustomSelect>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Ngân hàng nhận hoàn tiền *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    placeholder="VD: Vietcombank"
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Số tài khoản *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value)}
                    placeholder="Nhập số tài khoản nhận tiền"
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Tên chủ tài khoản *
                  </label>
                  <input
                    type="text"
                    required
                    value={bankAccountHolder}
                    onChange={(e) => setBankAccountHolder(e.target.value)}
                    placeholder="NGUYEN VAN A"
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm bg-white outline-none focus:border-gray-900"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold bg-[#7f0019] text-white rounded hover:bg-[#5c0013] disabled:opacity-50"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu lịch lấy hàng & TK hoàn tiền'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
