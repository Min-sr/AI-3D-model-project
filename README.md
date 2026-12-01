# Fashion Store

Monorepo: `fe` (React + Vite + Three.js), `be` (FastAPI + PostgreSQL pgvector), `ai-service` (FastAPI, tùy chọn).
52300043_52300134/
|-- ai-service/                                    # [Dịch vụ AI / RAG độc lập]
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
|   |   |       |   |-- auth.py                    # [ĐÃ CÓ CODE] - Đăng ký, xác thực mail, login, /me, quên/reset MK
|   |   |       |   |-- carts.py                   # [ĐÃ CÓ CODE] - Giỏ hàng (/carts, /items, /check-stock)
|   |   |       |   |-- categories.py              # [ĐÃ CÓ CODE] - Lấy & CRUD danh mục (cha/con)
|   |   |       |   |-- products.py                # [ĐÃ CÓ CODE] - CRUD sản phẩm, biến thể, upload ảnh Cloudinary
|   |   |       |   |-- users.py                   # [ĐÃ CÓ CODE] - Profile, đổi MK, Admin quản lý user
|   |   |       |   |-- wishlists.py               # [ĐÃ CÓ CODE] - Danh sách sản phẩm yêu thích
|   |   |       |   `-- __init__.py                # [ĐÃ CÓ CODE] - Package Endpoints
|   |   |       |-- router.py                      # [ĐÃ CÓ CODE] - Tổng hợp 7 router v1
|   |   |       `-- __init__.py                    # [ĐÃ CÓ CODE] - Package v1
|   |   |-- core/
|   |   |   |-- config.py                          # [ĐÃ CÓ CODE] - Cấu hình Pydantic BaseSettings
|   |   |   |-- database.py                        # [ĐÃ CÓ CODE] - Async SQLAlchemy 2.0 & init_db()
|   |   |   |-- security.py                        # [ĐÃ CÓ CODE] - Bcrypt & JWT HS256
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Package Core
|   |   |-- models/
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - Category, Product, ProductVariant, ProductImage, Cart, CartItem
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - User, Address, Wishlist
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Export toàn bộ SQLAlchemy models
|   |   |-- schemas/
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - Schemas Category, Product, Variant, Image
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - Schemas User, Auth, Token, Address
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Export User schemas
|   |   |-- services/
|   |   |   |-- cloudinary_service.py              # [ĐÃ CÓ CODE] - Upload file lên Cloudinary
|   |   |   `-- email.py                           # [ĐÃ CÓ CODE] - Gửi mail SMTP (verify & reset password)
|   |   |-- __init__.py                            # [ĐÃ CÓ CODE] - Package App
|   |   `-- main.py                                # [ĐÃ CÓ CODE] - Entrypoint FastAPI, CORS, mount /api & /api/v1
|   |-- .env                                       # [LOCAL - BỊ GITIGNORE] - Biến môi trường Backend
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Mẫu cấu hình môi trường Backend (cần bổ sung đủ biến)
|   |-- Dockerfile                                 # [ĐÃ CÓ CODE] - Docker image Backend
|   |-- README.md                                  # [ĐÃ CÓ CODE] - Hướng dẫn chạy Backend
|   |-- requirements.txt                           # [ĐÃ CÓ CODE] - Thư viện Python Backend
|   `-- seed.py                                    # [ĐÃ CÓ CODE] - Seed tài khoản Admin & 10 danh mục mẫu
|
|-- database/                                      # [Cơ sở dữ liệu PostgreSQL + pgvector]
|   |-- init/
|   |   |-- 01-init.sql                            # [ĐÃ CÓ CODE] - Extension pgvector, schema 9 bảng & seed 10 categories
|   |   `-- .gitkeep                               # [ĐANG TRỐNG]
|   |-- seeds/
|   |   `-- .gitkeep                               # [ĐANG TRỐNG]
|   `-- README.md                                  # [ĐANG TRỐNG] - Tài liệu DB, backup/restore
|
|-- docs/                                          # [Tài liệu kỹ thuật hệ thống]
|   |-- api-specification.md                       # [ĐÃ CÓ CODE] - Đặc tả API Auth & Users
|   |-- architecture.md                            # [ĐÃ CÓ CODE] - Kiến trúc hệ thống
|   |-- database-design.md                         # [ĐÃ CÓ CODE] - Thiết kế CSDL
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
|   |   |   |   |-- Footer.tsx                     # [ĐÃ CÓ CODE] - Chân trang
|   |   |   |   |-- Header.tsx                     # [ĐÃ CÓ CODE] - Đầu trang (menu, badge giỏ hàng, search UI)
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
|   |   |   |   |   |-- AppearancePage.tsx         # [ĐÃ CÓ CODE] - UI cấu hình giao diện (tĩnh/mock)
|   |   |   |   |   |-- CategoryManagementPage.tsx # [ĐÃ CÓ CODE] - Xem danh mục cha/con (chưa có UI CRUD)
|   |   |   |   |   |-- DashboardPage.tsx          # [ĐÃ CÓ CODE] - UI tổng quan Admin (chưa nối API)
|   |   |   |   |   |-- ManagementPage.tsx         # [ĐÃ CÓ CODE] - Trang quản lý chung (đang lỗi JWT & /pages)
|   |   |   |   |   |-- OrderManagementPage.tsx    # [ĐÃ CÓ CODE] - UI quản lý đơn hàng (dữ liệu mock)
|   |   |   |   |   |-- ProductManagementPage.tsx  # [ĐÃ CÓ CODE] - CRUD sản phẩm thật với API
|   |   |   |   |   |-- ReportsPage.tsx            # [ĐÃ CÓ CODE] - UI báo cáo thống kê (chưa nối API)
|   |   |   |   |   |-- SettingsPage.tsx           # [ĐÃ CÓ CODE] - UI cài đặt cửa hàng (tĩnh)
|   |   |   |   |   `-- UserManagementPage.tsx     # [ĐÃ CÓ CODE] - Quản lý tài khoản user thật với API
|   |   |   |   |-- services/
|   |   |   |   |   `-- adminApi.ts                # [ĐANG TRỐNG]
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
|   |   |   |   |   |-- BrandStorySection.tsx      # [ĐÃ CÓ CODE] - Giới thiệu thương hiệu
|   |   |   |   |   |-- CategoriesGridSection.tsx  # [ĐÃ CÓ CODE] - Lưới danh mục Nữ/Nam/Phụ kiện
|   |   |   |   |   |-- HeroSection.tsx            # [ĐÃ CÓ CODE] - Banner hero trang chủ
|   |   |   |   |   |-- LookbookVideoSection.tsx   # [ĐÃ CÓ CODE] - Lookbook & VideoModal placeholder
|   |   |   |   |   |-- NewsletterSection.tsx      # [ĐÃ CÓ CODE] - Form newsletter UI
|   |   |   |   |   `-- TechPromoSection.tsx       # [ĐÃ CÓ CODE] - Banner AI Stylist & 3D Try-On
|   |   |   |   `-- pages/
|   |   |   |       |-- HomePage.tsx               # [ĐÃ CÓ CODE] - Trang chủ
|   |   |   |       |-- NotFoundPage.tsx           # [ĐANG TRỐNG]
|   |   |   |       `-- PlaceholderPage.tsx        # [ĐÃ CÓ CODE] - Trang tạm cho route chưa làm
|   |   |   |-- orders/
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG]
|   |   |   |   |-- pages/
|   |   |   |   |   |-- CheckoutPage.tsx           # [ĐANG TRỐNG] - Trang thanh toán (COD / VNPAY)
|   |   |   |   |   |-- OrderDetailPage.tsx        # [ĐANG TRỐNG] - Chi tiết đơn hàng
|   |   |   |   |   `-- OrderHistoryPage.tsx       # [ĐANG TRỐNG] - Lịch sử đơn hàng (/account/orders)
|   |   |   |   |-- services/
|   |   |   |   |   `-- orderApi.ts                # [ĐANG TRỐNG]
|   |   |   |   `-- types/
|   |   |   |       `-- order.types.ts             # [ĐANG TRỐNG]
|   |   |   |-- products/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ProductCard.tsx            # [ĐÃ CÓ CODE] - Thẻ sản phẩm + wishlist
|   |   |   |   |   |-- ProductFilterSidebar.tsx   # [ĐÃ CÓ CODE] - Bộ lọc danh mục, giá, size
|   |   |   |   |   |-- ProductGallery.tsx         # [ĐANG TRỐNG]
|   |   |   |   |   `-- ProductGrid.tsx            # [ĐÃ CÓ CODE] - Lưới sản phẩm
|   |   |   |   |-- data/
|   |   |   |   |   `-- mockProducts.ts            # [ĐÃ CÓ CODE] - Dữ liệu mẫu offline
|   |   |   |   |-- pages/
|   |   |   |   |   |-- ProductDetailPage.tsx      # [ĐÃ CÓ CODE] - Chi tiết sản phẩm (chọn màu/size/kho)
|   |   |   |   |   `-- ProductListPage.tsx        # [ĐÃ CÓ CODE] - Danh sách & lọc sản phẩm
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
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Cần đồng bộ với apiClient.ts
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