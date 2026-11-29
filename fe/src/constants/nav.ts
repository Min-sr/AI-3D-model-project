export const NAV_LINKS = [
  { label: 'Mới Về', to: '/products?filter=new' },
  { label: 'Nữ', to: '/category/nu' },
  { label: 'Nam', to: '/category/nam' },
  { label: 'Phụ Kiện', to: '/category/phu-kien' },
  { label: 'Sale', to: '/products?filter=sale', accent: true },
] as const

export const FOOTER_LINKS = [
  {
    title: 'Khách hàng',
    links: [
      { label: 'Tài khoản của tôi', href: '/account' },
      { label: 'Theo dõi đơn hàng', href: '/orders' },
      { label: 'Đổi trả & Hoàn tiền', href: '/returns' },
      { label: 'Hỗ trợ khách hàng', href: '/support' },
    ],
  },
  {
    title: 'Về chúng tôi',
    links: [
      { label: 'Câu chuyện thương hiệu', href: '/about' },
      { label: 'Triết lý thiết kế', href: '/philosophy' },
      { label: 'Bền vững & Môi trường', href: '/sustainability' },
      { label: 'Tuyển dụng', href: '/careers' },
    ],
  },
  {
    title: 'Khám phá',
    links: [
      { label: 'AI Stylist', href: '/category/ai-stylist' },
      { label: '3D Try-On', href: '/category/3d-tryon' },
      { label: 'Blog thời trang', href: '/blog' },
      { label: 'Lookbook', href: '/lookbook' },
    ],
  },
] as const

export const MARQUEE_ITEMS = [
  'Basic Tees',
  'Office Wear',
  'Casual',
  'Unisex',
  'Free Shipping',
  'New Collection',
  'AI Stylist',
  '3D Try-On',
  'Basic Tees',
  'Office Wear',
  'Casual',
  'Unisex',
  'Free Shipping',
  'New Collection',
  'AI Stylist',
  '3D Try-On',
] as const
