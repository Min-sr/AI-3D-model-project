import { useEffect, useState, type FormEvent } from 'react'
import { Check, Loader2 } from 'lucide-react'
import { PageHeading } from '../components/PageHeading'
import { FormField } from '../components/FormField'
import { AdminButton } from '../components/AdminButton'
import { adminApi } from '../services/adminApi'

export function SettingsPage() {
  const [storeName, setStoreName] = useState('MUJI Style VN')
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [storeAddress, setStoreAddress] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let cancelled = false
    adminApi
      .getAdminSettings()
      .then((res) => {
        if (cancelled) return
        setStoreName(res.store_info.store_name || 'MUJI Style VN')
        setContactEmail(res.store_info.contact_email || '')
        setContactPhone(res.store_info.contact_phone || '')
        setStoreAddress(res.store_info.store_address || '')
      })
      .catch((err) => {
        console.error('Lỗi tải cài đặt:', err)
        if (!cancelled) setNotice('Không thể tải cài đặt từ Backend.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setNotice('')
    try {
      await adminApi.updateAdminSettings({
        store_info: {
          store_name: storeName.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          store_address: storeAddress.trim(),
        },
      })
      setNotice('Đã lưu thông tin cửa hàng thành công!')
    } catch (err: any) {
      setNotice(err?.response?.data?.detail || 'Lỗi khi lưu cài đặt.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="page-content">
      <PageHeading
        eyebrow="HỆ THỐNG"
        title="Cài đặt cửa hàng"
        description="Quản lý thông tin chung và cấu hình kết nối Backend."
      />

      <section className="settings-section">
        <h2>Trạng thái kết nối dữ liệu</h2>
        <div className="connection-state">
          <span
            className="status-light"
            style={{ backgroundColor: '#16a34a', boxShadow: '0 0 0 3px rgba(22, 163, 74, 0.2)' }}
          />
          Đã kết nối FastAPI Backend
        </div>
        <p>Dữ liệu cửa hàng, đơn hàng, sản phẩm và cấu hình giao diện được đồng bộ trực tiếp với PostgreSQL.</p>
      </section>

      {notice && (
        <div className="inline-notice" role="status">
          {notice}
        </div>
      )}

      <section className="settings-section">
        <h2>Thông tin cửa hàng</h2>
        {loading ? (
          <div className="py-6 text-sm text-gray-500">
            <Loader2 className="animate-spin inline-block mr-2" /> Đang tải...
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="form-grid">
              <FormField label="Tên cửa hàng">
                <input
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="MUJI Style VN"
                />
              </FormField>
              <FormField label="Email liên hệ">
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="support@muji.vn"
                />
              </FormField>
              <FormField label="Số điện thoại">
                <input
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="1900 1234"
                />
              </FormField>
              <FormField label="Địa chỉ cửa hàng">
                <input
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="TP. Hồ Chí Minh, Việt Nam"
                />
              </FormField>
            </div>
            <div>
              <AdminButton type="submit" disabled={saving}>
                <Check /> {saving ? 'Đang lưu...' : 'Lưu cài đặt'}
              </AdminButton>
            </div>
          </form>
        )}
      </section>
    </main>
  )
}
