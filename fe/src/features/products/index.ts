export type { Product } from './types/product.types'
export { ProductCard } from './components/ProductCard'
export { ProductGrid } from './components/ProductGrid'
export { ProductGallery } from './components/ProductGallery'
export { ProductFilterSidebar } from './components/ProductFilterSidebar'
export {
  fetchFeaturedProducts,
  fetchProductById,
  fetchProductsByCategory,
} from './services/productApi'
export { ProductDetailPage } from './pages/ProductDetailPage'