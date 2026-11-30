// src/features/products/pages/ProductListPage.tsx
import { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { checkProductStatus } from '@/utils/format';
import { ProductFilterSidebar } from '../components/ProductFilterSidebar';
import { useWishlistStore } from '@/stores/wishlistStore';

const api = axios.create({ baseURL: 'http://127.0.0.1:8000/api/v1' });

export function ProductListPage() {
  const { slug } = useParams(); 
  const [searchParams] = useSearchParams();
  const filterType = searchParams.get('filter'); 
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [priceRange, setPriceRange] = useState({ min: 0, max: 10000000 });
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [currentCategoryId, setCurrentCategoryId] = useState<number | null>(null);

  // Lấy Store ra để quản lý trạng thái trái tim
  const { wishlistIds, toggleWishlist } = useWishlistStore();

  useEffect(() => {
    api.get('/categories/').then(res => {
      const all = res.data;
      const currentRoot = all.find((c: any) => c.slug === slug);
      if (currentRoot) {
        setCurrentCategoryId(currentRoot.id);
        const children = all.filter((c: any) => c.parent_id === currentRoot.id);
        setCategories(children);
      } else {
        setCurrentCategoryId(null); 
      }
    });

    api.get('/products/').then(res => {
      setProducts(res.data);
      setLoading(false);
    });
  }, [slug]);

  const filteredProducts = products.filter(p => {
    if (currentCategoryId) {
      const validCategoryIds = [currentCategoryId, ...categories.map((c: any) => c.id)];
      if (!validCategoryIds.includes(p.category_id)) return false;
    }
    if (selectedCategory && p.category_id !== selectedCategory) return false;
    if (p.price < priceRange.min || p.price > priceRange.max) return false;
    if (selectedSizes.length > 0) {
      const hasSize = p.variants?.some((v: any) => selectedSizes.includes(v.size));
      if (!hasSize) return false;
    }
    if (filterType === 'new' && !p.is_new) return false;
    if (filterType === 'sale' && !p.is_sale) return false;

    return true;
  });

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px 20px', display: 'flex', gap: '40px' }}>
      
      <ProductFilterSidebar
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        priceRange={priceRange}
        setPriceRange={setPriceRange}
        selectedSizes={selectedSizes}
        setSelectedSizes={setSelectedSizes}
      />

      <main style={{ flex: 1 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h1 style={{ fontSize: '24px', fontWeight: 300 }}>
            {filterType === 'new' ? 'HÀNG MỚI VỀ' : 
             filterType === 'sale' ? 'KHUYẾN MÃI' : 
            slug ? slug.toUpperCase() : 'TẤT CẢ SẢN PHẨM'} <span style={{ fontSize: '14px', color: '#888' }}>{filteredProducts.length} mặt hàng</span>
          </h1>
        </div>

        {loading ? (
          <p>Đang tải...</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px' }}>
            {filteredProducts.map(p => {
              const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(p);
              const isLiked = wishlistIds.includes(p.id);

              return (
                <div key={p.id} style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>
                  
                  {/* NÚT TRÁI TIM ĐẶT NGOÀI THẺ LINK ĐỂ KHÔNG BỊ NHẢY TRANG */}
                  <button 
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleWishlist(p.id);
                    }}
                    style={{ 
                      position: 'absolute', top: '10px', right: '10px', zIndex: 20,
                      background: 'white', borderRadius: '50%', padding: '6px', border: 'none', 
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                    }}
                    aria-label="Thêm vào yêu thích"
                  >
                    <svg 
                      xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" 
                      fill={isLiked ? "#7f0019" : "none"} 
                      stroke={isLiked ? "#7f0019" : "#9ca3af"} 
                      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                    >
                      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                    </svg>
                  </button>

                  <Link to={`/product/${p.id}`} style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit' }} className="product-card">
                    <div className="product-card-img" style={{ backgroundColor: '#f5f5f5', position: 'relative' }}>
                      <img src={p.images?.[0]?.image_url || 'https://via.placeholder.com/300'} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      
                      <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 10 }}>
                        {isNewActive && (
                          <span style={{ background: '#111827', color: 'white', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>NEW</span>
                        )}
                        {isSaleActive && (
                          <span style={{ background: '#7f0019', color: 'white', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>SALE {p.discount_percent}%</span>
                        )}
                      </div>
                    </div>
                    
                    <div style={{ padding: '10px 0' }}>
                      <h3 style={{ fontSize: '14px', marginBottom: '4px', color: '#111' }}>{p.name}</h3>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <p style={{ fontSize: '14px', color: '#7f0019', fontWeight: 'bold' }}>
                          {finalPrice.toLocaleString('vi-VN')} VND
                        </p>
                        {isSaleActive && (
                          <p style={{ fontSize: '12px', color: '#888', textDecoration: 'line-through' }}>
                            {Number(p.price).toLocaleString('vi-VN')} VND
                          </p>
                        )}
                      </div>
                    </div>
                    
                    <button style={{ width: '100%', padding: '8px', border: '1px solid #ddd', background: 'white', marginTop: '8px', cursor: 'pointer', fontSize: '13px', color: '#111' }}>
                      Mua Hàng
                    </button>
                  </Link>

                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}