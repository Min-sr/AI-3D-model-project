// src/App.tsx
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { Modal } from '@/components/ui/Modal' // Gọi Modal của bạn
import { useWishlistStore } from '@/stores/wishlistStore'

function App() {
  const { modal, closeModal } = useWishlistStore()

  return (
    <>
      <RouterProvider router={router} />
      
      {/* Modal Dùng Chung */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
        onConfirm={modal.onConfirm}
        actionText={modal.type === 'confirm' ? 'Đồng ý xóa' : 'Đóng'}
      >
        {modal.message}
      </Modal>
    </>
  )
}

export default App