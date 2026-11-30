import { useState, useEffect } from 'react';
import { useParams,  useSearchParams, Link} from 'react-router-dom';
import axios from 'axios';
import { Heart } from 'lucide-react';
import { formatVnd, checkProductStatus } from '@/utils/format';

const api = axios.create({ baseURL: 'http://127.0.0.1:8000/api/v1' });

export function ProductListPage() {
  // Giả sử đường dẫn là /category/:slug (VD: /category/nu)
  const { slug } = useParams(); 
  const [searchParams] = useSearchParams(); // <-- Lấy param từ URL
  const filterType = searchParams.get('filter'); // <-- Lấy 'new' hoặc 'sale'
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // State cho Bộ lọc
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [priceRange, setPriceRange] = useState({ min: 0, max: 10000000 });
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [currentCategoryId, setCurrentCategoryId] = useState<number | null>(null);

  useEffect(() => {
    // 1. Lấy danh mục (để hiển thị bộ lọc)
    api.get('/categories/').then(res => {
      const all = res.data;
      // Lấy danh mục đang xem (VD: Nữ)
      const currentRoot = all.find((c: any) => c.slug === slug);
      if (currentRoot) {
        // Lấy các danh mục con của Nữ (Áo, Quần...)
        setCurrentCategoryId(currentRoot.id);
        const children = all.filter((c: any) => c.parent_id === currentRoot.id);
        setCategories(children);
      }else {
        setCurrentCategoryId(null); 
      }
    });

    // 2. Lấy sản phẩm
    api.get('/products/').then(res => {
      setProducts(res.data);
      setLoading(false);
    });
  }, [slug]);

  // Xử lý lọc phía Client (có thể đẩy lên Backend sau)
  const filteredProducts = products.filter(p => {
    // 1. LỌC THEO DANH MỤC MẸ (Nữ, Nam, Phụ Kiện)
    if (currentCategoryId) {
      // Lấy tất cả ID hợp lệ (bao gồm ID của mẹ và ID của các con)
      const validCategoryIds = [currentCategoryId, ...categories.map((c: any) => c.id)];
      // Nếu sản phẩm không nằm trong danh sách ID hợp lệ -> Loại
      if (!validCategoryIds.includes(p.category_id)) return false;
    }

    // 2. Lọc theo danh mục con (Checkbox bên trái)
    if (selectedCategory && p.category_id !== selectedCategory) return false;

    // 3. Lọc theo giá
    if (p.price < priceRange.min || p.price > priceRange.max) return false;

    // 4. Lọc theo size
    if (selectedSizes.length > 0) {
      const hasSize = p.variants?.some((v: any) => selectedSizes.includes(v.size));
      if (!hasSize) return false;
    }

    // 5. Lọc theo New/Sale
    if (filterType === 'new' && !p.is_new) return false;
    if (filterType === 'sale' && !p.is_sale) return false;

    return true;
  });
  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '40px 20px', display: 'flex', gap: '40px' }}>
      
      {/* CỘT TRÁI: BỘ LỌC */}
      <aside style={{ width: '250px', flexShrink: 0 }}>
        <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span>Bộ Lọc</span>
        </h2>

        {/* Lọc Danh mục (Áo, Quần, Váy...) */}
        {categories.length > 0 && (
          <div style={{ marginBottom: '30px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Danh Mục</h3>
            {categories.map(c => (
              <label key={c.id} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', cursor: 'pointer' }}>
                <input 
                  type="checkbox" 
                  checked={selectedCategory === c.id}
                  onChange={(e) => setSelectedCategory(e.target.checked ? c.id : null)}
                />
                <span style={{ fontSize: '14px', color: '#4b5563' }}>{c.name}</span>
              </label>
            ))}
          </div>
        )}

        {/* Lọc Giá */}
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Giá (VNĐ)</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <input 
              type="number" 
              placeholder="Từ" 
              value={priceRange.min || ''}
              onChange={(e) => setPriceRange({ ...priceRange, min: Number(e.target.value) })}
              style={{ width: '100%', padding: '6px', border: '1px solid #ddd' }} 
            />
            <span>-</span>
            <input 
              type="number" 
              placeholder="Đến" 
              value={priceRange.max === 10000000 ? '' : priceRange.max}
              onChange={(e) => setPriceRange({ ...priceRange, max: Number(e.target.value) || 10000000 })}
              style={{ width: '100%', padding: '6px', border: '1px solid #ddd' }} 
            />
          </div>
        </div>

        {/* Lọc Kích cỡ */}
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>Phân loại (Size)</h3>
          {['S', 'M', 'L', 'XL', 'F'].map(size => (
            <label key={size} style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', cursor: 'pointer' }}>
              <input 
                type="checkbox" 
                checked={selectedSizes.includes(size)}
                onChange={(e) => {
                  if (e.target.checked) setSelectedSizes([...selectedSizes, size]);
                  else setSelectedSizes(selectedSizes.filter(s => s !== size));
                }}
              />
              <span style={{ fontSize: '14px', color: '#4b5563' }}>{size}</span>
            </label>
          ))}
        </div>
      </aside>

      {/* CỘT PHẢI: LƯỚI SẢN PHẨM */}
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
              // Gọi hàm kiểm tra trạng thái thời gian thực
              const { isSaleActive, isNewActive, finalPrice } = checkProductStatus(p);

              return (
                <Link to={`/product/${p.id}`} key={p.id} style={{ position: 'relative', cursor: 'pointer', textDecoration: 'none', color: 'inherit' }} className="product-card">
                  <div className="product-card-img" style={{ backgroundColor: '#f5f5f5', position: 'relative' }}>
                    <img src={p.images?.[0]?.image_url || 'https://via.placeholder.com/300'} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    
                    <div style={{ position: 'absolute', top: '10px', left: '10px', display: 'flex', flexDirection: 'column', gap: '4px', zIndex: 10 }}>
                      {/* DÙNG BIẾN isNewActive VÀ isSaleActive TỪ HÀM KIỂM TRA */}
                      {isNewActive && (
                        <span style={{ background: '#111827', color: 'white', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>NEW</span>
                      )}
                      {isSaleActive && (
                        <span style={{ background: '#7f0019', color: 'white', padding: '4px 8px', fontSize: '11px', fontWeight: 'bold' }}>SALE {p.discount_percent}%</span>
                      )}
                    </div>
                    
                    <button style={{ position: 'absolute', top: '10px', right: '10px', background: 'white', borderRadius: '50%', padding: '6px', border: 'none', cursor: 'pointer' }}>
                      <Heart size={16} color="#7f0019" />
                    </button>
                  </div>
                  
                  <div style={{ padding: '10px 0' }}>
                    <h3 style={{ fontSize: '14px', marginBottom: '4px', color: '#111' }}>{p.name}</h3>
                    
                    {/* HIỂN THỊ GIÁ ĐÃ TÍNH TOÁN */}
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
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}