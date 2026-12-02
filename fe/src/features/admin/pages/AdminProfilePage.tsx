import { PageHeading } from '../components/PageHeading'
import { ProfileAccountPanel } from '@/features/users/components/ProfileAccountPanel'

export function AdminProfilePage() {
  return (
    <main className="page-content">
      <PageHeading
        eyebrow="TÀI KHOẢN"
        title="Hồ sơ Quản trị viên"
        description="Cập nhật họ tên, số điện thoại cá nhân và đổi mật khẩu quản trị (xác thực mật khẩu hiện tại)."
      />

      <section className="settings-section">
        <ProfileAccountPanel showLogoutButton={false} hideTitle />
      </section>
    </main>
  )
}
