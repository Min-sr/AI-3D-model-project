// src/App.tsx
import { useEffect } from 'react'
import { RouterProvider } from 'react-router-dom'
import { router } from '@/routes'
import { Modal } from '@/components/ui/Modal'
import { useUIStore } from '@/stores/uiStore'
import { useAuthStore } from '@/stores/authStore'

function App() {
  const { isOpen, type, title, message, actionText, onConfirm, closeModal } = useUIStore()

  useEffect(() => {
    void useAuthStore.getState().fetchCurrentUser()
  }, [])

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