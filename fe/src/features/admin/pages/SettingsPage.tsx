import { PageHeading } from '../components/PageHeading'
import { FormField } from '../components/FormField'

export function SettingsPage() {
  return (
    <main className="page-content">
      <PageHeading
        eyebrow="HỆ THỐNG"
        title="Cài đặt cửa hàng"
        description="Thông tin và kết nối của cửa hàng."
      />

      <section className="settings-section">
        <h2>Kết nối dữ liệu</h2>
        <div className="connection-state">
          <span className="status-light" />
          Chưa kết nối
        </div>
        <p>
          Trang quản trị hiện chưa kết nối dữ liệu cửa hàng. Số liệu, sản phẩm và đơn
          hàng chưa thể tải về.
        </p>
        <p>
          Việc lưu, tải tệp và xuất bản sẽ được kích hoạt khi kết nối API backend.
        </p>
      </section>

      <section className="settings-section">
        <h2>Thông tin cửa hàng</h2>
        <div className="form-grid">
          <FormField label="Tên cửa hàng">
            <input placeholder="MUJI Fashion Store" defaultValue="MUJI" />
          </FormField>
          <FormField label="Email liên hệ">
            <input type="email" placeholder="Email cửa hàng" />
          </FormField>
        </div>
        <p className="form-hint">
          Thông tin chưa được lưu khi chưa có kết nối dữ liệu.
        </p>
      </section>
    </main>
  )
}
