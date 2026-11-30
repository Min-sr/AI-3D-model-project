// src/features/users/pages/WishlistPage.tsx
import React, { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import apiClient from '@/services/apiClient';
import { ProductCard } from '@/features/products/components/ProductCard';
import { useWishlistStore } from '@/stores/wishlistStore';

export const WishlistPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { wishlistIds } = useWishlistStore();

  useEffect(() => {
    apiClient.get('/wishlists/')
      .then(res => {
        const mappedData = res.data.map((p: any) => {
          let finalPrice = p.price;
          let originalPrice = undefined;
          
          if (p.is_sale && p.discount_percent > 0) {
             originalPrice = p.price;
             finalPrice = p.price - (p.price * p.discount_percent / 100);
          }

          return {
            id: p.id,
            name: p.name,
            category: p.category_name || p.category?.name || 'Sản phẩm',
            price: finalPrice,
            originalPrice: originalPrice,
            // Kiểm tra kỹ mảng images
            image: (p.images && p.images.length > 0) ? p.images[0].image_url : '',
            isNew: p.is_new,
          };
        });
        setProducts(mappedData);
      })
      .catch(err => console.error("Lỗi lấy wishlist", err))
      .finally(() => setLoading(false));
  }, []);

  const displayedProducts = products.filter(p => wishlistIds.includes(p.id));

  if (loading) return <div className="text-center py-10">Đang tải...</div>;

  return (
    <div>
      <h2 className="text-2xl font-bold text-gray-900 mb-6 pb-4 border-b border-gray-200">
        Danh Sách Yêu Thích
      </h2>

      {displayedProducts.length === 0 ? (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded flex items-center gap-3 text-sm">
          <Heart size={20} className="shrink-0 text-red-500" />
          Bạn chưa yêu thích sản phẩm nào.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          {displayedProducts.map(product => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
};