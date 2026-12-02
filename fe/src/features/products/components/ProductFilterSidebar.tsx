interface ProductFilterSidebarProps {
  categories: any[]
  selectedCategory: number | null
  setSelectedCategory: (id: number | null) => void
  priceRange: { min: number; max: number }
  setPriceRange: (range: { min: number; max: number }) => void
  selectedSizes: string[]
  setSelectedSizes: (sizes: string[]) => void
}

const SIZE_OPTIONS = ['S', 'M', 'L', 'XL', 'F']

export function ProductFilterSidebar({
  categories,
  selectedCategory,
  setSelectedCategory,
  priceRange,
  setPriceRange,
  selectedSizes,
  setSelectedSizes,
}: ProductFilterSidebarProps) {
  const handleSizeChange = (size: string, checked: boolean) => {
    if (checked) setSelectedSizes([...selectedSizes, size])
    else setSelectedSizes(selectedSizes.filter((s) => s !== size))
  }

  return (
    <aside className="w-full md:w-[250px] md:shrink-0 md:sticky md:top-20 md:self-start md:max-h-[calc(100vh-6rem)] md:overflow-y-auto md:pr-2">
      <h2
        style={{
          fontSize: '18px',
          fontWeight: 'bold',
          marginBottom: '20px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <span>Bộ Lọc</span>
      </h2>

      {/* Lọc Danh mục */}
      {categories.length > 0 && (
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
            Danh Mục
          </h3>
          {categories.map((c) => (
            <label
              key={c.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '8px',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={selectedCategory === c.id}
                onChange={(e) =>
                  setSelectedCategory(e.target.checked ? c.id : null)
                }
              />
              <span style={{ fontSize: '14px', color: '#4b5563' }}>{c.name}</span>
            </label>
          ))}
        </div>
      )}

      {/* Lọc Giá */}
      <div style={{ marginBottom: '30px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
          Giá (VNĐ)
        </h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <input
            type="number"
            placeholder="Từ"
            value={priceRange.min || ''}
            onChange={(e) =>
              setPriceRange({ ...priceRange, min: Number(e.target.value) })
            }
            style={{ width: '100%', padding: '6px', border: '1px solid #ddd' }}
          />
          <span>-</span>
          <input
            type="number"
            placeholder="Đến"
            value={priceRange.max === 10000000 ? '' : priceRange.max}
            onChange={(e) =>
              setPriceRange({
                ...priceRange,
                max: Number(e.target.value) || 10000000,
              })
            }
            style={{ width: '100%', padding: '6px', border: '1px solid #ddd' }}
          />
        </div>
      </div>

      {/* Lọc Kích cỡ */}
      <div style={{ marginBottom: '30px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px' }}>
          Phân loại (Size)
        </h3>
        {SIZE_OPTIONS.map((size) => (
          <label
            key={size}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '8px',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={selectedSizes.includes(size)}
              onChange={(e) => handleSizeChange(size, e.target.checked)}
            />
            <span style={{ fontSize: '14px', color: '#4b5563' }}>{size}</span>
          </label>
        ))}
      </div>
    </aside>
  )
}
