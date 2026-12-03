import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bell,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
} from 'lucide-react'
import { AdminButton } from '../components/AdminButton'
import { FormField } from '../components/FormField'
import { PageHeading } from '../components/PageHeading'
import { useUIStore } from '@/stores/uiStore'
import { exportToCsv } from '@/utils/csv'
import {
  adminApi,
  type AdminNotificationItem,
  type NewsletterCampaignItem,
  type NewsletterSendMode,
  type NewsletterSubscriberItem,
} from '../services/adminApi'

const EVENT_LABELS: Record<string, { label: string; colorClass: string }> = {
  NEW_ORDER: { label: 'Đơn mới', colorClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  RETURN_REQUEST: { label: 'Yêu cầu trả hàng', colorClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  RETURN_SCHEDULED: { label: 'Lịch lấy hàng hoàn', colorClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  LOW_STOCK: { label: 'Tồn kho thấp', colorClass: 'bg-rose-50 text-rose-700 border-rose-200' },
  ORDER_CANCELLED: { label: 'Hủy đơn', colorClass: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  NEWSLETTER_SENT: { label: 'Bản tin', colorClass: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
}

const MODE_LABELS: Record<string, string> = {
  all: 'Tất cả người đăng ký',
  only: 'Chỉ người được chọn',
  except: 'Tất cả trừ người được chọn',
}

const CAMPAIGN_STATUS_MAP: Record<string, { label: string; cls: string }> = {
  QUEUED: { label: 'Trong hàng đợi', cls: 'bg-neutral-100 text-neutral-700' },
  SENDING: { label: 'Đang gửi...', cls: 'bg-sky-50 text-sky-700' },
  COMPLETED: { label: 'Hoàn tất', cls: 'bg-emerald-50 text-emerald-700' },
  PARTIAL_FAILED: { label: 'Hoàn tất một phần', cls: 'bg-amber-50 text-amber-800' },
  FAILED: { label: 'Thất bại', cls: 'bg-rose-50 text-rose-700' },
}

function formatDateTime(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

export function NotificationsPage() {
  const showError = useUIStore((s) => s.showError)
  const showSuccess = useUIStore((s) => s.showSuccess)

  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'newsletter' ? 'newsletter' : 'notifications'
  const [activeTab, setActiveTab] = useState<'notifications' | 'newsletter'>(initialTab)

  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [onlyUnread, setOnlyUnread] = useState(false)
  const [loadingNotif, setLoadingNotif] = useState(true)

  const [subscribers, setSubscribers] = useState<NewsletterSubscriberItem[]>([])
  const [campaigns, setCampaigns] = useState<NewsletterCampaignItem[]>([])
  const [loadingNews, setLoadingNews] = useState(false)
  const [searchEmail, setSearchEmail] = useState('')
  const [mode, setMode] = useState<NewsletterSendMode>('all')
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [subject, setSubject] = useState('')
  const [content, setContent] = useState('')
  const [sending, setSending] = useState(false)

  const loadNotifications = useCallback(async (unreadFlag: boolean) => {
    setLoadingNotif(true)
    try {
      const res = await adminApi.getNotifications({ unread_only: unreadFlag, limit: 80 })
      setNotifications(res.items)
      setUnreadCount(res.unread_count)
    } catch {
    } finally {
      setLoadingNotif(false)
    }
  }, [])

  const loadNewsletterData = useCallback(async () => {
    setLoadingNews(true)
    try {
      const [subs, camp] = await Promise.all([
        adminApi.getNewsletterSubscribers(),
        adminApi.getNewsletterCampaigns(),
      ])
      setSubscribers(subs)
      setCampaigns(camp)
    } catch {
    } finally {
      setLoadingNews(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    adminApi
      .getNotifications({ unread_only: onlyUnread, limit: 80 })
      .then((res) => {
        if (cancelled) return
        setNotifications(res.items)
        setUnreadCount(res.unread_count)
      })
      .catch(() => {
      })
      .finally(() => {
        if (!cancelled) setLoadingNotif(false)
      })
    return () => {
      cancelled = true
    }
  }, [onlyUnread])

  useEffect(() => {
    if (activeTab !== 'newsletter') return
    let cancelled = false
    Promise.all([
      adminApi.getNewsletterSubscribers(),
      adminApi.getNewsletterCampaigns(),
    ])
      .then(([subs, camp]) => {
        if (cancelled) return
        setSubscribers(subs)
        setCampaigns(camp)
      })
      .catch(() => {
      })
      .finally(() => {
        if (!cancelled) setLoadingNews(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeTab])

  const switchTab = (tab: 'notifications' | 'newsletter') => {
    setActiveTab(tab)
    setSearchParams(tab === 'newsletter' ? { tab: 'newsletter' } : {})
  }

  const handleMarkRead = async (item: AdminNotificationItem, goLink = false) => {
    if (!item.is_read) {
      try {
        await adminApi.markNotificationRead(item.id)
        setNotifications((prev) =>
          onlyUnread
            ? prev.filter((n) => n.id !== item.id)
            : prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)),
        )
        setUnreadCount((c) => Math.max(0, c - 1))
      } catch {
        return
      }
    }
    if (goLink && item.link) {
      navigate(item.link)
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await adminApi.markAllNotificationsRead()
      setNotifications((prev) =>
        onlyUnread ? [] : prev.map((n) => ({ ...n, is_read: true })),
      )
      setUnreadCount(0)
      showSuccess('Đã đánh dấu toàn bộ thông báo là đã đọc.')
    } catch {
    }
  }

  const filteredSubscribers = useMemo(() => {
    const q = searchEmail.trim().toLowerCase()
    if (!q) return subscribers
    return subscribers.filter((s) => s.email.toLowerCase().includes(q))
  }, [subscribers, searchEmail])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const targetCount = useMemo(() => {
    if (mode === 'all') return subscribers.length
    if (mode === 'only') return subscribers.filter((s) => selectedSet.has(s.id)).length
    return subscribers.filter((s) => !selectedSet.has(s.id)).length
  }, [mode, subscribers, selectedSet])

  const toggleSubscriber = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const toggleSelectFiltered = () => {
    const visibleIds = filteredSubscribers.map((s) => s.id)
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id))
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)))
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])))
    }
  }

  const handleExportSubscribersCsv = () => {
    const today = new Date().toISOString().slice(0, 10)
    exportToCsv(
      `muji_newsletter_subscribers_${today}.csv`,
      ['ID', 'Email', 'Ngay dang ky'],
      filteredSubscribers.map((sub) => [
        sub.id,
        sub.email,
        sub.created_at ? new Date(sub.created_at).toLocaleString('vi-VN') : '',
      ]),
      [
        ['Tong so nguoi dang ky', subscribers.length],
        ['So ban ghi theo bo loc', filteredSubscribers.length],
      ]
    )
    showSuccess(`Đã xuất ${filteredSubscribers.length} email đăng ký ra file CSV!`)
  }

  const handleSendNewsletter = async (e: FormEvent) => {
    e.preventDefault()
    if (targetCount === 0) {
      showError('Không có người nhận phù hợp. Vui lòng kiểm tra lại chế độ chọn.')
      return
    }
    setSending(true)
    try {
      const res = await adminApi.sendNewsletter({
        subject: subject.trim(),
        content: content.trim(),
        mode,
        subscriber_ids: selectedIds,
      })
      showSuccess(res.message)
      setSubject('')
      setContent('')
      setCampaigns((prev) => [res.campaign, ...prev])
    } catch {
    } finally {
      setSending(false)
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="HỆ THỐNG"
        title="Thông báo & Bản tin"
        description="Theo dõi sự kiện vận hành theo thời gian thực và gửi email bản tin chọn lọc tới khách hàng đã đăng ký."
      />

      <div className="flex flex-wrap gap-2 mb-6 border-b border-neutral-200 pb-3">
        <AdminButton
          variant={activeTab === 'notifications' ? 'primary' : 'outline'}
          onClick={() => switchTab('notifications')}
        >
          <Bell size={15} /> Thông báo hệ thống ({unreadCount} chưa đọc)
        </AdminButton>
        <AdminButton
          variant={activeTab === 'newsletter' ? 'primary' : 'outline'}
          onClick={() => switchTab('newsletter')}
        >
          <Mail size={15} /> Gửi Email Bản tin
        </AdminButton>
      </div>

      {activeTab === 'notifications' ? (
        <section className="settings-section">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <AdminButton
                variant={!onlyUnread ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setOnlyUnread(false)}
              >
                Tất cả
              </AdminButton>
              <AdminButton
                variant={onlyUnread ? 'primary' : 'outline'}
                size="sm"
                onClick={() => setOnlyUnread(true)}
              >
                Chưa đọc ({unreadCount})
              </AdminButton>
            </div>
            <div className="flex items-center gap-2">
              <AdminButton
                variant="outline"
                size="sm"
                onClick={() => void loadNotifications(onlyUnread)}
              >
                <RefreshCw size={14} /> Làm mới
              </AdminButton>
              <AdminButton
                variant="outline"
                size="sm"
                disabled={unreadCount === 0}
                onClick={() => void handleMarkAllRead()}
              >
                <CheckCheck size={14} /> Đánh dấu tất cả đã đọc
              </AdminButton>
            </div>
          </div>

          {loadingNotif ? (
            <div className="py-10 text-center text-sm text-neutral-500">
              <Loader2 className="animate-spin inline-block mr-2" size={16} /> Đang tải thông báo...
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-10 text-center text-sm text-neutral-500 border border-dashed border-neutral-200 rounded">
              {onlyUnread ? 'Không còn thông báo chưa đọc nào.' : 'Chưa có thông báo hệ thống nào.'}
            </div>
          ) : (
            <div className="divide-y divide-neutral-200 border border-neutral-200 bg-white">
              {notifications.map((item) => {
                const badge = EVENT_LABELS[item.event_type] ?? {
                  label: item.event_type,
                  colorClass: 'bg-neutral-100 text-neutral-700 border-neutral-200',
                }
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-start justify-between gap-3 p-4 transition-colors ${
                      item.is_read ? 'bg-white' : 'bg-rose-50/35'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {!item.is_read && (
                          <span
                            className="inline-block w-2 h-2 rounded-full bg-[#7f0019]"
                            title="Chưa đọc"
                          />
                        )}
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 border ${badge.colorClass}`}
                        >
                          {badge.label}
                        </span>
                        <span className="text-xs text-neutral-400">
                          {formatDateTime(item.created_at)}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-neutral-900 m-0">{item.title}</p>
                      {item.message && (
                        <p className="text-sm text-neutral-600 m-0">{item.message}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!item.is_read && (
                        <AdminButton
                          variant="outline"
                          size="sm"
                          onClick={() => void handleMarkRead(item, false)}
                        >
                          <Check size={14} /> Đã đọc
                        </AdminButton>
                      )}
                      {item.link && item.link !== '/admin/notifications' && (
                        <AdminButton
                          variant="outline"
                          size="sm"
                          onClick={() => void handleMarkRead(item, true)}
                        >
                          Xem <ExternalLink size={13} />
                        </AdminButton>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Danh sách Subscriber & Chế độ chọn lọc */}
            <section className="settings-section lg:col-span-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="m-0">Người đăng ký ({subscribers.length})</h2>
                <div className="flex items-center gap-1.5">
                  <AdminButton
                    variant="outline"
                    size="sm"
                    disabled={loadingNews || filteredSubscribers.length === 0}
                    onClick={handleExportSubscribersCsv}
                  >
                    <Download size={13} /> Xuất CSV
                  </AdminButton>
                  <AdminButton variant="outline" size="sm" onClick={() => void loadNewsletterData()}>
                    <RefreshCw size={13} /> Tải lại
                  </AdminButton>
                </div>
              </div>

              <div className="space-y-2 mb-4 p-3 border border-neutral-200 bg-neutral-50">
                <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                  Chế độ gửi
                </div>
                {(['all', 'only', 'except'] as NewsletterSendMode[]).map((m) => (
                  <label
                    key={m}
                    className="flex items-center gap-2 text-sm text-neutral-800 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="newsletter-mode"
                      checked={mode === m}
                      onChange={() => setMode(m)}
                    />
                    <span>{MODE_LABELS[m]}</span>
                  </label>
                ))}
                <div className="pt-1 text-xs text-neutral-600">
                  Sẽ gửi tới: <strong className="text-[#7f0019]">{targetCount}</strong> người nhận
                  {mode !== 'all' && ` (đã tick ${selectedIds.length})`}
                </div>
              </div>

              <div className="relative mb-3">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
                />
                <input
                  value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  placeholder="Tìm kiếm email đăng ký..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 bg-white"
                />
              </div>

              {mode !== 'all' && filteredSubscribers.length > 0 && (
                <div className="mb-2 flex justify-between items-center text-xs text-neutral-600">
                  <span>Hiển thị {filteredSubscribers.length} email</span>
                  <button
                    type="button"
                    onClick={toggleSelectFiltered}
                    className="text-[#7f0019] hover:underline font-medium"
                  >
                    {filteredSubscribers.every((s) => selectedSet.has(s.id))
                      ? 'Bỏ chọn tất cả đang lọc'
                      : 'Chọn tất cả đang lọc'}
                  </button>
                </div>
              )}

              {loadingNews ? (
                <div className="py-8 text-center text-sm text-neutral-500">
                  <Loader2 className="animate-spin inline-block mr-2" size={15} /> Đang tải...
                </div>
              ) : filteredSubscribers.length === 0 ? (
                <p className="text-sm text-neutral-500 py-4">Không tìm thấy email đăng ký nào.</p>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-neutral-200 border border-neutral-200 bg-white">
                  {filteredSubscribers.map((sub) => {
                    const checked = selectedSet.has(sub.id)
                    return (
                      <label
                        key={sub.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm hover:bg-neutral-50 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {mode !== 'all' && (
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSubscriber(sub.id)}
                            />
                          )}
                          <span className="truncate text-neutral-800">{sub.email}</span>
                        </span>
                        <span className="text-[11px] text-neutral-400 shrink-0">
                          {new Date(sub.created_at).toLocaleDateString('vi-VN')}
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Soạn Email Bản tin */}
            <section className="settings-section lg:col-span-7">
              <h2>Soạn &amp; Gửi Email Bản tin</h2>
              <form onSubmit={handleSendNewsletter} className="space-y-4">
                <FormField label="Tiêu đề Email *">
                  <input
                    required
                    minLength={2}
                    maxLength={255}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="VD: MUJI Thu Đông 2026 — Ưu đãi đặc biệt dành cho thành viên"
                  />
                </FormField>

                <FormField label="Nội dung bản tin *">
                  <textarea
                    required
                    minLength={5}
                    rows={9}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Nhập nội dung thông báo, bộ sưu tập mới hoặc mã khuyến mãi gửi tới khách hàng..."
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="text-xs text-neutral-500">
                    Hệ thống tự động chia batch gửi nền và áp dụng giới hạn an toàn SMTP.
                  </span>
                  <AdminButton
                    type="submit"
                    variant="primary"
                    disabled={sending || targetCount === 0}
                  >
                    {sending ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Send size={15} />
                    )}
                    {sending ? 'Đang tạo chiến dịch...' : `Gửi tới ${targetCount} người nhận`}
                  </AdminButton>
                </div>
              </form>
            </section>
          </div>

          {/* Lịch sử chiến dịch */}
          <section className="settings-section">
            <div className="flex items-center justify-between mb-3">
              <h2 className="m-0">Lịch sử đợt gửi bản tin</h2>
              <AdminButton variant="outline" size="sm" onClick={() => void loadNewsletterData()}>
                <RefreshCw size={13} /> Cập nhật trạng thái
              </AdminButton>
            </div>
            {campaigns.length === 0 ? (
              <p className="text-sm text-neutral-500 m-0">Chưa có đợt gửi bản tin nào.</p>
            ) : (
              <div className="w-full overflow-x-auto border border-neutral-200 bg-white">
                <table className="w-full min-w-[800px] text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 border-b border-neutral-200 text-xs uppercase text-neutral-500">
                      <th className="py-2.5 px-3">Tiêu đề</th>
                      <th className="py-2.5 px-3">Chế độ</th>
                      <th className="py-2.5 px-3">Tiến độ</th>
                      <th className="py-2.5 px-3">Trạng thái</th>
                      <th className="py-2.5 px-3">Thời gian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {campaigns.map((camp) => {
                      const st = CAMPAIGN_STATUS_MAP[camp.status] ?? {
                        label: camp.status,
                        cls: 'bg-neutral-100 text-neutral-700',
                      }
                      return (
                        <tr key={camp.id}>
                          <td className="py-2.5 px-3 font-medium text-neutral-900">
                            {camp.subject}
                          </td>
                          <td className="py-2.5 px-3 text-neutral-600">
                            {MODE_LABELS[camp.mode] ?? camp.mode}
                          </td>
                          <td className="py-2.5 px-3 text-neutral-700">
                            {camp.sent_count}/{camp.recipient_count} thành công
                            {camp.failed_count > 0 && (
                              <span className="text-rose-600 ml-1">({camp.failed_count} lỗi)</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`inline-block text-xs px-2 py-0.5 font-medium ${st.cls}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-xs text-neutral-500">
                            {formatDateTime(camp.created_at)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
