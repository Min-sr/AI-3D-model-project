# Fashion Store

Monorepo: `fe` (React + TypeScript + Vite + Tailwind), `backend` (FastAPI + PostgreSQL pgvector), `ai-service` (FastAPI, mở rộng sau).
```
52300043_52300134/
|-- ai-service/                                    # [Dịch vụ AI / RAG độc lập - Mở rộng sau]
|   |-- app/
|   |   |-- api/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - API endpoints chatbot & phối đồ
|   |   |-- rag/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Vector Retrieval & prompt RAG
|   |   |-- schemas/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Pydantic schemas cho AI
|   |   |-- services/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Embedding & kết nối LLM
|   |   |-- config.py                              # [ĐANG TRỐNG] - Cấu hình API Key & model
|   |   `-- main.py                                # [ĐANG TRỐNG] - Entrypoint FastAPI AI service
|   |-- tests/
|   |   `-- .gitkeep                               # [ĐANG TRỐNG] - Unit test AI service
|   |-- .env.example                               # [ĐANG TRỐNG] - Mẫu biến môi trường AI service
|   |-- Dockerfile                                 # [ĐANG TRỐNG] - Docker image AI service
|   `-- requirements.txt                           # [ĐANG TRỐNG] - Dependencies Python AI
|
|-- backend/                                       # [Máy chủ API Backend - FastAPI + PostgreSQL pgvector]
|   |-- app/
|   |   |-- api/
|   |   |   |-- deps.py                            # [ĐÃ CÓ CODE] - get_db, get_current_user, get_current_active_admin
|   |   |   |-- __init__.py                        # [ĐÃ CÓ CODE] - Package API
|   |   |   `-- v1/
|   |   |       |-- endpoints/
|   |   |       |   |-- addresses.py               # [ĐÃ CÓ CODE] - CRUD sổ địa chỉ giao hàng của user
|   |   |       |   |-- admin_analytics.py         # [ĐÃ CÓ CODE] - API Dashboard & Báo cáo thống kê Admin
|   |   |       |   |-- auth.py                    # [ĐÃ CÓ CODE] - Đăng ký, xác thực mail, login, /me, quên/reset MK
|   |   |       |   |-- carts.py                   # [ĐÃ CÓ CODE] - Giỏ hàng (/carts, /items, /check-stock)
|   |   |       |   |-- categories.py              # [ĐÃ CÓ CODE] - Lấy & CRUD danh mục (cha/con)
|   |   |       |   |-- orders.py                  # [ĐÃ CÓ CODE] - Đặt hàng COD/VNPAY, hủy đơn, Admin cập nhật đơn
|   |   |       |   |-- products.py                # [ĐÃ CÓ CODE] - CRUD sản phẩm, tìm kiếm, biến thể, upload ảnh Cloudinary
|   |   |       |   |-- reviews.py                 # [ĐÃ CÓ CODE] - Đánh giá sản phẩm đã mua
|   |   |       |   |-- site.py                    # [ĐÃ CÓ CODE] - Cài đặt cửa hàng, giao diện, CMS pages & Newsletter
|   |   |       |   |-- users.py                   # [ĐÃ CÓ CODE] - Profile, đổi MK, Admin quản lý user
|   |   |       |   |-- wishlists.py               # [ĐÃ CÓ CODE] - Danh sách sản phẩm yêu thích
|   |   |       |   `-- __init__.py                # [ĐÃ CÓ CODE] - Package Endpoints
|   |   |       |-- router.py                      # [ĐÃ CÓ CODE] - Tổng hợp toàn bộ router v1
|   |   |       `-- __init__.py                    # [ĐÃ CÓ CODE] - Package v1
|   |   |-- core/
|   |   |   |-- config.py                          # [ĐÃ CÓ CODE] - Cấu hình Pydantic BaseSettings
|   |   |   |-- database.py                        # [ĐÃ CÓ CODE] - Async SQLAlchemy 2.0 & init_db()
|   |   |   |-- security.py                        # [ĐÃ CÓ CODE] - Bcrypt & JWT HS256
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Package Core
|   |   |-- models/
|   |   |   |-- order.py                           # [ĐÃ CÓ CODE] - Order, OrderItem, Review
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - Category, Product, ProductVariant, ProductImage, Cart, CartItem
|   |   |   |-- site.py                            # [ĐÃ CÓ CODE] - SiteSetting, CmsPage, NewsletterSubscriber
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - User, Address, Wishlist
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Export toàn bộ SQLAlchemy models
|   |   |-- schemas/
|   |   |   |-- admin.py                           # [ĐÃ CÓ CODE] - Schemas Dashboard, Reports, Settings, CMS Pages, Newsletter
|   |   |   |-- order.py                           # [ĐÃ CÓ CODE] - Schemas Order, Checkout, VNPAY, Review
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - Schemas Category, Product, Variant, Image, Cart
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - Schemas User, Auth, Token, Address
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Export schemas
|   |   |-- services/
|   |   |   |-- cloudinary_service.py              # [ĐÃ CÓ CODE] - Upload ảnh bất đồng bộ lên Cloudinary
|   |   |   `-- email.py                           # [ĐÃ CÓ CODE] - Gửi mail SMTP (verify & reset password)
|   |   |-- __init__.py                            # [ĐÃ CÓ CODE] - Package App
|   |   `-- main.py                                # [ĐÃ CÓ CODE] - Entrypoint FastAPI, CORS, mount /api & /api/v1
|   |-- .env                                       # [LOCAL - BỊ GITIGNORE] - Biến môi trường Backend
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Mẫu cấu hình môi trường Backend
|   |-- Dockerfile                                 # [ĐÃ CÓ CODE] - Docker image Backend
|   |-- README.md                                  # [ĐÃ CÓ CODE] - Hướng dẫn chạy Backend
|   |-- requirements.txt                           # [ĐÃ CÓ CODE] - Thư viện Python Backend
|   `-- seed.py                                    # [ĐÃ CÓ CODE] - Seed tài khoản Admin & 10 danh mục mẫu
|
|-- database/                                      # [Cơ sở dữ liệu PostgreSQL + pgvector]
|   |-- init/
|   |   |-- 01-init.sql                            # [ĐÃ CÓ CODE] - Extension pgvector, 15 bảng & seed 10 categories
|   |   `-- .gitkeep                               # [ĐANG TRỐNG]
|   |-- seeds/
|   |   `-- .gitkeep                               # [ĐANG TRỐNG]
|   `-- README.md                                  # [ĐÃ CÓ CODE] - Tài liệu DB, backup/restore & reset volume
|
|-- docs/                                          # [Tài liệu kỹ thuật hệ thống]
|   |-- api-specification.md                       # [ĐÃ CÓ CODE] - Đặc tả toàn bộ API hiện hành
|   |-- architecture.md                            # [ĐÃ CÓ CODE] - Kiến trúc hệ thống & luồng nghiệp vụ
|   |-- database-design.md                         # [ĐÃ CÓ CODE] - Thiết kế CSDL (15 bảng PostgreSQL + pgvector)
|   `-- reports/
|       `-- .gitkeep                               # [ĐANG TRỐNG]
|
|-- fe/                                            # [Frontend - React 19 + TypeScript + Vite + Tailwind]
|   |-- public/
|   |   |-- images/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG]
|   |   |-- models/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ lưu file 3D .glb/.gltf
|   |   |-- favicon.ico                            # [ĐANG TRỐNG]
|   |   |-- favicon.svg                            # [ĐÃ CÓ CODE] - Favicon SVG
|   |   `-- icons.svg                              # [ĐÃ CÓ CODE] - Icon sprite SVG
|   |-- src/
|   |   |-- assets/
|   |   |   |-- fonts/
|   |   |   |   `-- .gitkeep                       # [ĐANG TRỐNG]
|   |   |   |-- icons/
|   |   |   |   `-- .gitkeep                       # [ĐANG TRỐNG]
|   |   |   `-- images/
|   |   |       `-- hero.png                       # [ĐÃ CÓ CODE] - Ảnh banner hero
|   |   |-- components/
|   |   |   |-- layout/
|   |   |   |   |-- Breadcrumb.tsx                 # [ĐANG TRỐNG]
|   |   |   |   |-- Footer.tsx                     # [ĐÃ CÓ CODE] - Chân trang (đọc site_settings + form newsletter)
|   |   |   |   |-- Header.tsx                     # [ĐÃ CÓ CODE] - Đầu trang (menu, badge giỏ hàng, tìm kiếm)
|   |   |   |   `-- Sidebar.tsx                    # [ĐANG TRỐNG]
|   |   |   `-- ui/
|   |   |       |-- Button.tsx                     # [ĐÃ CÓ CODE] - Nút bấm dùng chung
|   |   |       |-- ConfirmDialog.tsx              # [ĐANG TRỐNG]
|   |   |       |-- Input.tsx                      # [ĐANG TRỐNG]
|   |   |       |-- Loading.tsx                    # [ĐANG TRỐNG]
|   |   |       |-- Modal.tsx                      # [ĐÃ CÓ CODE] - Hộp thoại thông báo & confirm
|   |   |       |-- Pagination.tsx                 # [ĐANG TRỐNG]
|   |   |       `-- TestUI.tsx                     # [ĐÃ CÓ CODE] - Trang test component UI
|   |   |-- constants/
|   |   |   |-- config.ts                          # [ĐANG TRỐNG]
|   |   |   |-- nav.ts                             # [ĐÃ CÓ CODE] - Dữ liệu menu Header, Footer, Marquee
|   |   |   `-- routes.ts                          # [ĐANG TRỐNG]
|   |   |-- features/
|   |   |   |-- admin/
|   |   |   |   |-- components/
|   |   |   |   |   |-- AdminButton.tsx            # [ĐÃ CÓ CODE] - Nút bấm giao diện Admin
|   |   |   |   |   |-- AdminHeader.tsx            # [ĐANG TRỐNG]
|   |   |   |   |   |-- AdminModal.tsx             # [ĐÃ CÓ CODE] - Modal thao tác Admin
|   |   |   |   |   |-- AdminSidebar.tsx           # [ĐANG TRỐNG]
|   |   |   |   |   |-- ConnectionNote.tsx         # [ĐÃ CÓ CODE] - Banner thông báo trạng thái kết nối
|   |   |   |   |   |-- EntityEditor.tsx           # [ĐÃ CÓ CODE] - Adapter sang ProductModalEditor
|   |   |   |   |   |-- FormField.tsx              # [ĐÃ CÓ CODE] - Wrapper nhãn + input form Admin
|   |   |   |   |   |-- PageHeading.tsx            # [ĐÃ CÓ CODE] - Tiêu đề trang Admin
|   |   |   |   |   |-- ProductImageUploader.tsx   # [ĐÃ CÓ CODE] - Upload ảnh Cloudinary & stub chọn .glb
|   |   |   |   |   |-- ProductModalEditor.tsx     # [ĐÃ CÓ CODE] - Modal thêm/sửa sản phẩm & biến thể
|   |   |   |   |   |-- StatsCard.tsx              # [ĐANG TRỐNG]
|   |   |   |   |   `-- VariantEditorSection.tsx   # [ĐÃ CÓ CODE] - Bảng nhập biến thể (màu, size, SKU, kho)
|   |   |   |   |-- pages/
|   |   |   |   |   |-- AppearancePage.tsx         # [ĐÃ CÓ CODE] - Cấu hình giao diện (banner, section, footer)
|   |   |   |   |   |-- CategoryManagementPage.tsx # [ĐÃ CÓ CODE] - CRUD danh mục cha/con (modal thêm/sửa/xóa, lọc, ẩn/hiện)
|   |   |   |   |   |-- DashboardPage.tsx          # [ĐÃ CÓ CODE] - Tổng quan quản trị & biểu đồ doanh thu thật
|   |   |   |   |   |-- ManagementPage.tsx         # [ĐÃ CÓ CODE] - Quản lý trang nội dung CMS (/admin/pages)
|   |   |   |   |   |-- OrderManagementPage.tsx    # [ĐÃ CÓ CODE] - Quản lý đơn hàng thật với API
|   |   |   |   |   |-- ProductManagementPage.tsx  # [ĐÃ CÓ CODE] - CRUD sản phẩm thật với API
|   |   |   |   |   |-- ReportsPage.tsx            # [ĐÃ CÓ CODE] - Báo cáo doanh thu, tồn kho thấp & danh mục
|   |   |   |   |   |-- SettingsPage.tsx           # [ĐÃ CÓ CODE] - Cấu hình cửa hàng (nối API)
|   |   |   |   |   `-- UserManagementPage.tsx     # [ĐÃ CÓ CODE] - Quản lý tài khoản user thật (chặn tự khóa/hạ quyền)
|   |   |   |   |-- services/
|   |   |   |   |   `-- adminApi.ts                # [ĐÃ CÓ CODE] - API Admin (Orders, Dashboard, Reports, Categories, Settings, Pages, Newsletter)
|   |   |   |   |-- types/
|   |   |   |   |   `-- admin.types.ts             # [ĐÃ CÓ CODE] - Config cột & type quản trị
|   |   |   |   |-- index.ts                       # [ĐÃ CÓ CODE] - Export module Admin
|   |   |   |   `-- navigation.ts                  # [ĐÃ CÓ CODE] - Menu Sidebar Admin
|   |   |   |-- ai-assistant/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ChatMessage.tsx            # [ĐANG TRỐNG]
|   |   |   |   |   `-- ChatWidget.tsx             # [ĐANG TRỐNG]
|   |   |   |   |-- services/
|   |   |   |   |   `-- aiApi.ts                   # [ĐANG TRỐNG]
|   |   |   |   `-- types/
|   |   |   |       `-- ai.types.ts                # [ĐANG TRỐNG]
|   |   |   |-- auth/
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG]
|   |   |   |   |-- pages/
|   |   |   |   |   |-- ForgotPasswordPage.tsx     # [ĐÃ CÓ CODE] - Quên mật khẩu
|   |   |   |   |   |-- LoginPage.tsx              # [ĐÃ CÓ CODE] - Đăng nhập
|   |   |   |   |   |-- RegisterPage.tsx           # [ĐÃ CÓ CODE] - Đăng ký
|   |   |   |   |   |-- ResetPasswordPage.tsx      # [ĐÃ CÓ CODE] - Đặt lại mật khẩu
|   |   |   |   |   `-- VerifyEmailPage.tsx        # [ĐÃ CÓ CODE] - Xác thực email
|   |   |   |   `-- services/
|   |   |   |       `-- authApi.ts                 # [ĐANG TRỐNG]
|   |   |   |-- cart/
|   |   |   |   |-- components/
|   |   |   |   |   |-- CartItem.tsx               # [ĐÃ CÓ CODE] - Dòng sản phẩm trong giỏ
|   |   |   |   |   `-- CartSummary.tsx            # [ĐÃ CÓ CODE] - Tạm tính & nút thanh toán
|   |   |   |   |-- pages/
|   |   |   |   |   `-- CartPage.tsx               # [ĐÃ CÓ CODE] - Trang giỏ hàng & sync tồn kho
|   |   |   |   |-- services/
|   |   |   |   |   `-- cartApi.ts                 # [ĐANG TRỐNG]
|   |   |   |   `-- types/
|   |   |   |       `-- cart.types.ts              # [ĐANG TRỐNG]
|   |   |   |-- home/
|   |   |   |   |-- components/
|   |   |   |   |   |-- BrandStorySection.tsx      # [ĐÃ CÓ CODE] - Giới thiệu thương hiệu (đọc appearance_sections)
|   |   |   |   |   |-- CategoriesGridSection.tsx  # [ĐÃ CÓ CODE] - Lưới danh mục Nữ/Nam/Phụ kiện
|   |   |   |   |   |-- HeroSection.tsx            # [ĐÃ CÓ CODE] - Banner hero trang chủ (đọc appearance_banner)
|   |   |   |   |   |-- LookbookVideoSection.tsx   # [ĐÃ CÓ CODE] - Lookbook & VideoModal placeholder
|   |   |   |   |   |-- NewsletterSection.tsx      # [ĐÃ CÓ CODE] - Form đăng ký nhận tin (nối API /newsletter/subscribe)
|   |   |   |   |   `-- TechPromoSection.tsx       # [ĐÃ CÓ CODE] - Banner AI Stylist & 3D Try-On
|   |   |   |   |-- hooks/
|   |   |   |   |   `-- useNewsletterForm.ts       # [ĐÃ CÓ CODE] - Hook dùng chung cho form Newsletter
|   |   |   |   `-- pages/
|   |   |   |       |-- HomePage.tsx               # [ĐÃ CÓ CODE] - Trang chủ
|   |   |   |       |-- NotFoundPage.tsx           # [ĐANG TRỐNG]
|   |   |   |       `-- PlaceholderPage.tsx        # [ĐÃ CÓ CODE] - Hiển thị trang CMS theo slug (fallback sắp ra mắt)
|   |   |   |-- orders/
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG]
|   |   |   |   |-- pages/
|   |   |   |   |   |-- CheckoutPage.tsx           # [ĐÃ CÓ CODE] - Trang thanh toán (COD / VNPAY)
|   |   |   |   |   |-- OrderDetailPage.tsx        # [ĐÃ CÓ CODE] - Chi tiết đơn hàng & đánh giá sản phẩm
|   |   |   |   |   |-- OrderHistoryPage.tsx       # [ĐÃ CÓ CODE] - Lịch sử đơn hàng (/account/orders)
|   |   |   |   |   `-- VnpaySandboxPage.tsx       # [ĐÃ CÓ CODE] - Cổng mô phỏng VNPAY & xử lý return URL
|   |   |   |   |-- services/
|   |   |   |   |   `-- orderApi.ts                # [ĐÃ CÓ CODE] - API đơn hàng, VNPAY & đánh giá
|   |   |   |   `-- types/
|   |   |   |       `-- order.types.ts             # [ĐÃ CÓ CODE] - Types Order, Checkout, Review
|   |   |   |-- products/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ProductCard.tsx            # [ĐÃ CÓ CODE] - Thẻ sản phẩm + wishlist
|   |   |   |   |   |-- ProductFilterSidebar.tsx   # [ĐÃ CÓ CODE] - Bộ lọc danh mục, giá, size
|   |   |   |   |   |-- ProductGallery.tsx         # [ĐÃ CÓ CODE] - Bộ sưu tập nhiều ảnh + thumbnail
|   |   |   |   |   |-- ProductGrid.tsx            # [ĐÃ CÓ CODE] - Lưới sản phẩm
|   |   |   |   |   `-- ProductReviewsSection.tsx  # [ĐÃ CÓ CODE] - Hiển thị đánh giá sản phẩm
|   |   |   |   |-- data/
|   |   |   |   |   `-- mockProducts.ts            # [ĐÃ CÓ CODE] - Dữ liệu mẫu offline
|   |   |   |   |-- pages/
|   |   |   |   |   |-- ProductDetailPage.tsx      # [ĐÃ CÓ CODE] - Chi tiết sản phẩm (gallery, biến thể, review)
|   |   |   |   |   `-- ProductListPage.tsx        # [ĐÃ CÓ CODE] - Danh sách, tìm kiếm & lọc sản phẩm
|   |   |   |   |-- services/
|   |   |   |   |   `-- productApi.ts              # [ĐÃ CÓ CODE] - Gọi API sản phẩm
|   |   |   |   |-- types/
|   |   |   |   |   `-- product.types.ts           # [ĐÃ CÓ CODE] - Interface Product
|   |   |   |   `-- index.ts                       # [ĐÃ CÓ CODE] - Export module sản phẩm
|   |   |   |-- users/
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG]
|   |   |   |   |-- pages/
|   |   |   |   |   |-- AddressPage.tsx            # [ĐÃ CÓ CODE] - Sổ địa chỉ giao hàng
|   |   |   |   |   |-- ProfilePage.tsx            # [ĐÃ CÓ CODE] - Hồ sơ & đổi mật khẩu
|   |   |   |   |   |-- ReviewsPage.tsx            # [ĐÃ CÓ CODE] - Đánh giá sản phẩm đã mua (/account/reviews)
|   |   |   |   |   `-- WishlistPage.tsx           # [ĐÃ CÓ CODE] - Danh sách yêu thích
|   |   |   |   `-- services/
|   |   |   |       |-- addressApi.ts              # [ĐÃ CÓ CODE] - API sổ địa chỉ
|   |   |   |       `-- userApi.ts                 # [ĐÃ CÓ CODE] - API profile & đổi mật khẩu
|   |   |   `-- virtual-try-on/
|   |   |       |-- components/
|   |   |       |   |-- ModelControls.tsx          # [ĐANG TRỐNG]
|   |   |       |   `-- TryOnViewer.tsx            # [ĐANG TRỐNG]
|   |   |       |-- services/
|   |   |       |   `-- tryOnApi.ts                # [ĐANG TRỐNG]
|   |   |       `-- types/
|   |   |           `-- tryOn.types.ts             # [ĐANG TRỐNG]
|   |   |-- layouts/
|   |   |   |-- AccountLayout.tsx                  # [ĐÃ CÓ CODE] - Layout khu vực tài khoản
|   |   |   |-- AdminLayout.tsx                    # [ĐÃ CÓ CODE] - Layout trang quản trị
|   |   |   |-- AuthLayout.tsx                     # [ĐANG TRỐNG]
|   |   |   `-- MainLayout.tsx                     # [ĐÃ CÓ CODE] - Layout khách hàng
|   |   |-- routes/
|   |   |   |-- AdminRoute.tsx                     # [ĐÃ CÓ CODE] - Guard quyền admin
|   |   |   |-- ProtectedRoute.tsx                 # [ĐÃ CÓ CODE] - Guard đã đăng nhập
|   |   |   `-- index.tsx                          # [ĐÃ CÓ CODE] - Router chính
|   |   |-- services/
|   |   |   `-- apiClient.ts                       # [ĐÃ CÓ CODE] - Axios instance + JWT interceptor
|   |   |-- stores/
|   |   |   |-- authStore.ts                       # [ĐÃ CÓ CODE] - State đăng nhập/đăng ký
|   |   |   |-- cartStore.ts                       # [ĐÃ CÓ CODE] - State giỏ hàng (đồng bộ API /carts/)
|   |   |   |-- uiStore.ts                         # [ĐÃ CÓ CODE] - State modal thông báo/xác nhận
|   |   |   `-- wishlistStore.ts                   # [ĐÃ CÓ CODE] - State danh sách yêu thích
|   |   |-- styles/
|   |   |   |-- admin.css                          # [ĐÃ CÓ CODE] - CSS trang Admin
|   |   |   |-- index.css                          # [ĐÃ CÓ CODE] - Tailwind CSS & components
|   |   |   `-- variables.css                      # [ĐANG TRỐNG]
|   |   |-- types/
|   |   |   `-- api.types.ts                       # [ĐANG TRỐNG]
|   |   |-- utils/
|   |   |   |-- format.ts                          # [ĐÃ CÓ CODE] - formatVnd, checkProductStatus...
|   |   |   |-- storage.ts                         # [ĐANG TRỐNG]
|   |   |   `-- validators.ts                      # [ĐANG TRỐNG]
|   |   |-- App.tsx                                # [ĐÃ CÓ CODE] - Root App + Global Modal
|   |   `-- main.tsx                               # [ĐÃ CÓ CODE] - React entry
|   |-- .dockerignore                              # [ĐÃ CÓ CODE]
|   |-- .env                                       # [LOCAL - BỊ GITIGNORE]
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Mẫu biến môi trường VITE_API_BASE_URL
|   |-- .gitignore                                 # [ĐÃ CÓ CODE]
|   |-- .oxlintrc.json                             # [ĐÃ CÓ CODE]
|   |-- Dockerfile                                 # [ĐÃ CÓ CODE]
|   |-- index.html                                 # [ĐÃ CÓ CODE]
|   |-- nginx.conf                                 # [ĐÃ CÓ CODE]
|   |-- package.json                               # [ĐÃ CÓ CODE]
|   |-- package-lock.json                          # [ĐÃ CÓ CODE]
|   |-- postcss.config.js                          # [ĐÃ CÓ CODE]
|   |-- README.md                                  # [ĐÃ CÓ CODE]
|   |-- tailwind.config.js                         # [ĐÃ CÓ CODE]
|   |-- tsconfig.app.json                          # [ĐÃ CÓ CODE]
|   |-- tsconfig.json                              # [ĐÃ CÓ CODE]
|   |-- tsconfig.node.json                         # [ĐÃ CÓ CODE]
|   `-- vite.config.ts                             # [ĐÃ CÓ CODE]
|
|-- .env                                           # [LOCAL - BỊ GITIGNORE]
|-- .env.example                                   # [ĐÃ CÓ CODE]
|-- .gitignore                                     # [ĐÃ CÓ CODE]
|-- docker-compose.yml                             # [ĐÃ CÓ CODE]
`-- README.md                                      # [ĐÃ CÓ CODE]
```