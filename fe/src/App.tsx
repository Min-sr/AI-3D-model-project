// src/App.tsx
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { Modal } from '@/components/ui/Modal'
import { useUIStore } from '@/stores/uiStore'

function App() {
  const { isOpen, type, title, message, actionText, onConfirm, closeModal } = useUIStore()

  return (
    <>
      <RouterProvider router={router} />
      
      {/* GỌI FILE MODAL CỦA BẠN */}
      <Modal
        isOpen={isOpen}
        onClose={closeModal}
        type={type}
        title={title}
        actionText={actionText}
        onConfirm={onConfirm}
      >
        {message}
      </Modal>
    </>
  )
}

export default App