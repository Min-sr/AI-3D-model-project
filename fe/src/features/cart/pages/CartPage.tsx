// src/features/cart/pages/CartPage.tsx
import { useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ShoppingBag } from 'lucide-react'
import { useCartStore } from '@/stores/cartStore'
import { useAuthStore } from '@/stores/authStore'
import { useUIStore } from '@/stores/uiStore'
import { CartItem } from '../components/CartItem'
import { CartSummary } from '../components/CartSummary'
import apiClient from '@/services/apiClient'

export function CartPage() {
  const navigate = useNavigate()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const items = useCartStore((s) => s.items)
  const fetchCart = useCartStore((s) => s.fetchCart)
  const updateQuantity = useCartStore((s) => s.updateQuantity)
  const removeItem = useCartStore((s) => s.removeItem)
  const totalAmount = useCartStore((s) => s.totalAmount)
  
  const { showModal, closeModal } = useUIStore()

  // Hàm kiểm tra kho (Đồng bộ Real-time)
  const syncStock = useCallback(async () => {
    if (!useAuthStore.getState().isAuthenticated || !localStorage.getItem('accessToken')) {
      return
    }
    try {
      const res = await apiClient.get('/carts/check-stock')
      if (res.data.has_errors) {
        const errorMessages = res.data.invalid_items.map((i: any) => `- ${i.reason}`).join('\n')
        showModal({ 
          type: 'error', 
          title: 'Cập nhật tồn kho', 
          message: errorMessages
        })
        
        // Nếu có sửa đổi dưới DB (xóa/giảm), phải load lại giỏ hàng trên UI
        if (res.data.updated) {
          await fetchCart()
        }
      }
    } catch (error) {
      console.error("Lỗi đồng bộ kho", error)
    }
  }, [fetchCart, showModal])

  // Khi vào trang, load giỏ hàng và check kho
  useEffect(() => {
    fetchCart().then(() => syncStock());
  }, [fetchCart, syncStock]);

  // Lắng nghe sự kiện quay lại tab (Giả lập Real-time)
  useEffect(() => {
    const onFocus = () => {
      syncStock();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [syncStock]);

  // Hàm xử lý Xóa (Hiện Modal xác nhận)
  const handleRemoveWithConfirm = (itemId: number) => {
    showModal({
      type: 'confirm',
      title: 'Xóa sản phẩm',
      message: 'Bạn có chắc muốn xóa sản phẩm này khỏi giỏ hàng?',
      actionText: 'Xóa',
      onConfirm: async () => {
        closeModal();
        await removeItem(itemId);
        showModal({ type: 'success', title: 'Thành công', message: 'Đã xóa sản phẩm khỏi giỏ hàng!' });
      }
    });
  }

  if (items.length === 0) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 md:px-10 py-12 min-h-[50vh] flex flex-col items-center justify-center text-center">
        <ShoppingBag size={40} strokeWidth={1} className="text-gray-300 mb-4" />
        <h1 className="section-title mb-2">Giỏ Hàng</h1>
        <p className="text-xs text-gray-400 mb-8">Giỏ hàng của bạn đang trống</p>
        <Link to="/" className="btn-primary">Tiếp tục mua sắm</Link>
      </div>
    )
  }

  return (
    <div className="max-w-[960px] mx-auto px-6 md:px-10 py-12">
      <h1 className="section-title mb-8">Giỏ Hàng ({items.length} món)</h1>
      <ul className="divide-y divide-gray-100 border-y border-gray-100">
        {items.map((item) => (
          <CartItem
            key={item.id}
            item={item}
            onUpdateQuantity={updateQuantity}
            onRemove={handleRemoveWithConfirm} 
          />
        ))}
      </ul>
      <CartSummary
        totalAmount={totalAmount()}
        onCheckout={() => {
          if (!isAuthenticated || !localStorage.getItem('accessToken')) {
            showModal({
              type: 'error',
              title: 'Chưa đăng nhập',
              message: 'Vui lòng đăng nhập để tiến hành thanh toán!',
            })
            navigate('/login')
            return
          }
          navigate('/checkout')
        }}
      />
    </div>
  )
}