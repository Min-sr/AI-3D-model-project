# Fashion Store

Monorepo: `fe` (React + Vite + Three.js), `be` (FastAPI + PostgreSQL pgvector), `ai-service` (FastAPI, tùy chọn).
52300043_52300134/
|-- ai-service/                                    # [Dịch vụ AI / RAG độc lập]
|   |-- app/
|   |   |-- api/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ định nghĩa API endpoints cho chatbot & gợi ý phối đồ
|   |   |-- rag/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ xử lý Vector Retrieval, prompt RAG ngữ cảnh
|   |   |-- schemas/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ định nghĩa Pydantic schemas cho dữ liệu AI
|   |   |-- services/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ sinh embedding và kết nối mô hình LLM
|   |   |-- config.py                              # [ĐANG TRỐNG] - Sẽ cấu hình API Key (OpenAI/Gemini), model parameters
|   |   `-- main.py                                # [ĐANG TRỐNG] - Sẽ là entrypoint FastAPI chạy microservice AI
|   |-- tests/
|   |   `-- .gitkeep                               # [ĐANG TRỐNG] - Sẽ chứa unit test cho AI service
|   |-- .env.example                               # [ĐANG TRỐNG] - Sẽ là file mẫu biến môi trường cho AI service
|   |-- Dockerfile                                 # [ĐANG TRỐNG] - Sẽ đóng gói container cho AI service
|   `-- requirements.txt                           # [ĐANG TRỐNG] - Sẽ khai báo thư viện AI (LangChain, LlamaIndex, sentence-transformers...)
|
|-- backend/                                       # [Máy chủ API Backend - FastAPI + PostgreSQL pgvector]
|   |-- app/
|   |   |-- api/
|   |   |   |-- deps.py                            # [ĐÃ CÓ CODE] - Dependency: cấp DB session, xác thực JWT, kiểm tra quyền Admin
|   |   |   |-- __init__.py                        # [ĐÃ CÓ CODE] - Package API
|   |   |   `-- v1/
|   |   |       |-- endpoints/
|   |   |       |   |-- auth.py                    # [ĐÃ CÓ CODE] - API Đăng ký, Đăng nhập, /me, Quên/Đổi mật khẩu, Xác thực email
|   |   |       |   |-- categories.py              # [ĐÃ CÓ CODE] - API Lấy danh mục sản phẩm (cha/con)
|   |   |       |   |-- products.py                # [ĐÃ CÓ CODE] - API CRUD sản phẩm, biến thể (size, color, sku), upload ảnh Cloudinary
|   |   |       |   |-- users.py                   # [ĐÃ CÓ CODE] - API Cập nhật profile, đổi mật khẩu, Admin quản lý user
|   |   |       |   `-- __init__.py                # [ĐÃ CÓ CODE] - Package Endpoints
|   |   |       |-- router.py                      # [ĐÃ CÓ CODE] - Gom toàn bộ router v1
|   |   |       `-- __init__.py                    # [ĐÃ CÓ CODE] - Package v1
|   |   |-- core/
|   |   |   |-- config.py                          # [ĐÃ CÓ CODE] - Quản lý cấu hình & biến môi trường Pydantic Settings
|   |   |   |-- database.py                        # [ĐÃ CÓ CODE] - Kết nối Async SQLAlchemy 2.0 & tự động tạo bảng
|   |   |   |-- security.py                        # [ĐÃ CÓ CODE] - Mã hóa mật khẩu Bcrypt & phát hành/giải mã JWT token
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Package Core
|   |   |-- models/
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - SQLAlchemy Model: categories, products, variants, product_images
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - SQLAlchemy Model: users (email, hashed_password, role...)
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Package Models
|   |   |-- schemas/
|   |   |   |-- product.py                         # [ĐÃ CÓ CODE] - Pydantic Schemas validation cho Category, Product, Variant
|   |   |   |-- user.py                            # [ĐÃ CÓ CODE] - Pydantic Schemas validation cho User, Register, Login, Token
|   |   |   `-- __init__.py                        # [ĐÃ CÓ CODE] - Package Schemas
|   |   |-- services/
|   |   |   |-- cloudinary_service.py              # [ĐÃ CÓ CODE] - Service upload ảnh sản phẩm/avatar lên Cloudinary
|   |   |   `-- email.py                           # [ĐÃ CÓ CODE] - Service gửi email SMTP xác thực tài khoản & reset password
|   |   |-- __init__.py                            # [ĐÃ CÓ CODE] - Package App
|   |   `-- main.py                                # [ĐÃ CÓ CODE] - Entrypoint FastAPI, kích hoạt CORS, lifespan khởi tạo DB
|   |-- .env                                       # [ĐÃ CÓ CODE] - Biến môi trường nội bộ Backend (DB, Secret, Cloudinary, Mail)
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Mẫu cấu hình môi trường Backend
|   |-- Dockerfile                                 # [ĐÃ CÓ CODE] - Đóng gói Docker image cho FastAPI Backend
|   |-- README.md                                  # [ĐÃ CÓ CODE] - Hướng dẫn chi tiết chạy Backend
|   |-- requirements.txt                           # [ĐÃ CÓ CODE] - Danh sách thư viện Python của Backend
|   `-- seed.py                                    # [ĐÃ CÓ CODE] - Script khởi tạo tài khoản Admin và 10 danh mục mẫu
|
|-- database/                                      # [Cơ sở dữ liệu PostgreSQL + pgvector]
|   |-- init/
|   |   |-- 01-init.sql                            # [ĐÃ CÓ CODE] - Script tự động kích hoạt extension pgvector khi dựng container
|   |   `-- .gitkeep                               # [ĐANG TRỐNG] - Giữ thư mục init
|   |-- seeds/
|   |   `-- .gitkeep                               # [ĐANG TRỐNG] - Sẽ chứa script SQL nạp dữ liệu mẫu ban đầu
|   `-- README.md                                  # [ĐANG TRỐNG] - Sẽ viết tài liệu hướng dẫn backup, restore và migrate DB
|
|-- docs/                                          # [Tài liệu kỹ thuật hệ thống]
|   |-- api-specification.md                       # [ĐÃ CÓ CODE] - Đặc tả chi tiết các RESTful API (Auth, Users, Products...)
|   |-- architecture.md                            # [ĐÃ CÓ CODE] - Tài liệu kiến trúc toàn diện 4 tầng hệ thống
|   |-- database-design.md                         # [ĐÃ CÓ CODE] - Thiết kế CSDL chi tiết (bảng, quan hệ, kiểu dữ liệu vector)
|   `-- reports/
|       `-- .gitkeep                               # [ĐANG TRỐNG] - Sẽ lưu báo cáo đồ án và tài liệu nghiệm thu
|
|-- fe/                                            # [Frontend Giao diện - React + Vite + Three.js]
|   |-- public/
|   |   |-- images/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ lưu ảnh tĩnh banner, logo
|   |   |-- models/
|   |   |   `-- .gitkeep                           # [ĐANG TRỐNG] - Sẽ lưu file mô hình 3D (.glb/.gltf) trang phục cho Three.js
|   |   |-- favicon.ico                            # [ĐANG TRỐNG] - Sẽ là icon favicon của web
|   |   |-- favicon.svg                            # [ĐÃ CÓ CODE] - Icon vector SVG cho favicon
|   |   `-- icons.svg                              # [ĐÃ CÓ CODE] - Icon sprite SVG dùng chung
|   |-- src/
|   |   |-- assets/
|   |   |   |-- fonts/
|   |   |   |   `-- .gitkeep                       # [ĐANG TRỐNG] - Sẽ lưu web fonts tùy biến
|   |   |   |-- icons/
|   |   |   |   `-- .gitkeep                       # [ĐANG TRỐNG] - Sẽ lưu icon nội bộ
|   |   |   `-- images/
|   |   |       `-- hero.png                       # [ĐÃ CÓ CODE] - Ảnh banner trang chủ
|   |   |-- components/
|   |   |   |-- layout/
|   |   |   |   |-- Breadcrumb.tsx                 # [ĐANG TRỐNG] - Sẽ hiển thị thanh điều hướng phân cấp trang
|   |   |   |   |-- Footer.tsx                     # [ĐÃ CÓ CODE] - Chân trang (liên hệ, chính sách, bản quyền)
|   |   |   |   |-- Header.tsx                     # [ĐÃ CÓ CODE] - Đầu trang (menu, search, giỏ hàng, user menu)
|   |   |   |   `-- Sidebar.tsx                    # [ĐANG TRỐNG] - Sẽ hiển thị thanh lọc danh mục sản phẩm bên cạnh
|   |   |   `-- ui/
|   |   |       |-- Button.tsx                     # [ĐÃ CÓ CODE] - Nút bấm dùng chung (variants, loading)
|   |   |       |-- ConfirmDialog.tsx              # [ĐANG TRỐNG] - Sẽ hiển thị popup xác nhận thao tác (xóa, hủy đơn)
|   |   |       |-- Input.tsx                      # [ĐANG TRỐNG] - Sẽ hiển thị ô nhập liệu chuẩn kèm label, lỗi
|   |   |       |-- Loading.tsx                    # [ĐANG TRỐNG] - Sẽ hiển thị hiệu ứng spinner / skeleton tải dữ liệu
|   |   |       |-- Modal.tsx                      # [ĐÃ CÓ CODE] - Hộp thoại modal popup với overlay
|   |   |       |-- Pagination.tsx                 # [ĐANG TRỐNG] - Sẽ hiển thị thanh phân trang chuyển trang
|   |   |       `-- TestUI.tsx                     # [ĐÃ CÓ CODE] - Trang test thử nghiệm các UI component
|   |   |-- constants/
|   |   |   |-- config.ts                          # [ĐANG TRỐNG] - Sẽ lưu hằng số cấu hình (Base URL, timeout, page limit)
|   |   |   |-- nav.ts                             # [ĐÃ CÓ CODE] - Dữ liệu danh mục điều hướng menu chính
|   |   |   `-- routes.ts                          # [ĐANG TRỐNG] - Sẽ lưu danh sách URL paths tập trung
|   |   |-- features/
|   |   |   |-- admin/                             # [Module Quản trị viên]
|   |   |   |   |-- components/
|   |   |   |   |   |-- AdminButton.tsx            # [ĐÃ CÓ CODE] - Nút bấm giao diện admin
|   |   |   |   |   |-- AdminHeader.tsx            # [ĐANG TRỐNG] - Sẽ hiển thị header trang admin
|   |   |   |   |   |-- AdminModal.tsx             # [ĐÃ CÓ CODE] - Modal thao tác admin
|   |   |   |   |   |-- AdminSidebar.tsx           # [ĐANG TRỐNG] - Sẽ hiển thị menu điều hướng bên trái trang admin
|   |   |   |   |   |-- ConnectionNote.tsx         # [ĐÃ CÓ CODE] - Thông báo trạng thái kết nối backend/mock
|   |   |   |   |   |-- EntityEditor.tsx           # [ĐÃ CÓ CODE] - Adapter tương thích ngược, render ProductModalEditor
|   |   |   |   |   |-- FormField.tsx              # [ĐÃ CÓ CODE] - Trường nhập liệu form admin
|   |   |   |   |   |-- PageHeading.tsx            # [ĐÃ CÓ CODE] - Tiêu đề trang admin kèm nút hành động
|   |   |   |   |   |-- ProductImageUploader.tsx   # [ĐÃ CÓ CODE] - Upload ảnh sản phẩm lên Cloudinary, preview lưới
|   |   |   |   |   |-- ProductModalEditor.tsx     # [ĐÃ CÓ CODE] - Modal tạo/sửa sản phẩm đầy đủ (dùng apiClient có JWT)
|   |   |   |   |   |-- StatsCard.tsx              # [ĐANG TRỐNG] - Sẽ hiển thị thẻ thống kê số liệu trên Dashboard
|   |   |   |   |   `-- VariantEditorSection.tsx   # [ĐÃ CÓ CODE] - Quản lý dynamic biến thể (Màu, Size, SKU, Tồn kho)
|   |   |   |   |-- pages/
|   |   |   |   |   |-- AppearancePage.tsx         # [ĐÃ CÓ CODE] - Cấu hình giao diện (banner, màu sắc)
|   |   |   |   |   |-- CategoryManagementPage.tsx # [ĐÃ CÓ CODE] - Quản lý danh sách & CRUD danh mục sản phẩm
|   |   |   |   |   |-- DashboardPage.tsx          # [ĐÃ CÓ CODE] - Tổng quan quản trị & biểu đồ doanh thu
|   |   |   |   |   |-- ManagementPage.tsx         # [ĐÃ CÓ CODE] - Quản lý thực thể chung
|   |   |   |   |   |-- OrderManagementPage.tsx    # [ĐÃ CÓ CODE] - Quản lý đơn hàng (giao diện mock, chưa có backend)
|   |   |   |   |   |-- ProductManagementPage.tsx  # [ĐÃ CÓ CODE] - Quản lý danh sách sản phẩm (tìm, lọc, xóa, sửa) - route /admin/products
|   |   |   |   |   |-- ReportsPage.tsx            # [ĐÃ CÓ CODE] - Xem báo cáo doanh thu & tài chính
|   |   |   |   |   |-- SettingsPage.tsx           # [ĐÃ CÓ CODE] - Trang cấu hình cửa hàng & email
|   |   |   |   |   `-- UserManagementPage.tsx     # [ĐÃ CÓ CODE] - Quản lý tài khoản user (tìm kiếm, khóa/mở, đổi role)
|   |   |   |   |-- services/
|   |   |   |   |   `-- adminApi.ts                # [ĐANG TRỐNG] - Sẽ gọi API quản trị (thống kê, CRUD admin)
|   |   |   |   |-- types/
|   |   |   |   |   `-- admin.types.ts             # [ĐÃ CÓ CODE] - TypeScript types cho dữ liệu Admin
|   |   |   |   `-- navigation.ts                  # [ĐÃ CÓ CODE] - Cấu hình menu điều hướng trang admin
|   |   |   |-- ai-assistant/                      # [Module Trợ lý AI]
|   |   |   |   |-- components/
|   |   |   |   |   |-- ChatMessage.tsx            # [ĐANG TRỐNG] - Sẽ render từng tin nhắn chat tư vấn
|   |   |   |   |   `-- ChatWidget.tsx             # [ĐANG TRỐNG] - Sẽ hiển thị widget khung chat nổi góc màn hình
|   |   |   |   |-- services/
|   |   |   |   |   `-- aiApi.ts                   # [ĐANG TRỐNG] - Sẽ gọi API tư vấn AI / RAG
|   |   |   |   `-- types/
|   |   |   |       `-- ai.types.ts                # [ĐANG TRỐNG] - Sẽ định nghĩa types cho AI chat
|   |   |   |-- auth/                              # [Module Xác thực]
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG] - Sẽ chứa component phụ cho auth
|   |   |   |   |-- pages/
|   |   |   |   |   |-- ForgotPasswordPage.tsx     # [ĐÃ CÓ CODE] - Trang gửi yêu cầu quên mật khẩu
|   |   |   |   |   |-- LoginPage.tsx              # [ĐÃ CÓ CODE] - Trang đăng nhập thành viên
|   |   |   |   |   |-- RegisterPage.tsx           # [ĐÃ CÓ CODE] - Trang đăng ký tài khoản
|   |   |   |   |   |-- ResetPasswordPage.tsx      # [ĐÃ CÓ CODE] - Trang nhập mật khẩu mới từ link email
|   |   |   |   |   `-- VerifyEmailPage.tsx        # [ĐÃ CÓ CODE] - Trang xác thực email kích hoạt tài khoản
|   |   |   |   `-- services/
|   |   |   |       `-- authApi.ts                 # [ĐANG TRỐNG] - Sẽ chứa các hàm API auth độc lập
|   |   |   |-- cart/                              # [Module Giỏ hàng]
|   |   |   |   |-- components/
|   |   |   |   |   |-- CartItem.tsx               # [ĐÃ CÓ CODE] - Hiển thị từng dòng sản phẩm trong giỏ
|   |   |   |   |   `-- CartSummary.tsx            # [ĐÃ CÓ CODE] - Bảng tạm tính tổng tiền & nút checkout
|   |   |   |   |-- pages/
|   |   |   |   |   `-- CartPage.tsx               # [ĐÃ CÓ CODE] - Trang xem giỏ hàng đầy đủ
|   |   |   |   |-- services/
|   |   |   |   |   `-- cartApi.ts                 # [ĐANG TRỐNG] - Sẽ đồng bộ giỏ hàng với server
|   |   |   |   `-- types/
|   |   |   |       `-- cart.types.ts              # [ĐANG TRỐNG] - Sẽ định nghĩa types cho giỏ hàng
|   |   |   |-- home/                              # [Module Trang chủ]
|   |   |   |   |-- components/
|   |   |   |   |   |-- BrandStorySection.tsx      # [ĐÃ CÓ CODE] - Section câu chuyện thương hiệu (ảnh + văn bản)
|   |   |   |   |   |-- CategoriesGridSection.tsx  # [ĐÃ CÓ CODE] - Lưới 3 danh mục chính (Nữ/Nam/Phụ Kiện)
|   |   |   |   |   |-- HeroSection.tsx            # [ĐANG TRỐNG] - Sẽ là banner chính với 3D / visual slider
|   |   |   |   |   |-- LookbookVideoSection.tsx   # [ĐÃ CÓ CODE] - Section video lookbook + VideoModal
|   |   |   |   |   |-- NewsletterSection.tsx      # [ĐÃ CÓ CODE] - Form đăng ký nhận bản tin qua email
|   |   |   |   |   `-- TechPromoSection.tsx       # [ĐÃ CÓ CODE] - Promo card AI Stylist & 3D Try-On
|   |   |   |   `-- pages/
|   |   |   |       |-- HomePage.tsx               # [ĐÃ CÓ CODE] - Giao diện trang chủ hoàn chỉnh
|   |   |   |       |-- NotFoundPage.tsx           # [ĐANG TRỐNG] - Sẽ hiển thị trang báo lỗi 404
|   |   |   |       `-- PlaceholderPage.tsx        # [ĐÃ CÓ CODE] - Giao diện tạm cho trang đang phát triển
|   |   |   |-- orders/                            # [Module Đơn hàng & Thanh toán]
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG] - Sẽ chứa component phụ cho đơn hàng
|   |   |   |   |-- pages/
|   |   |   |   |   |-- CheckoutPage.tsx           # [ĐANG TRỐNG] - Sẽ là trang điền địa chỉ & thanh toán đơn hàng
|   |   |   |   |   |-- OrderDetailPage.tsx        # [ĐANG TRỐNG] - Sẽ hiển thị chi tiết tiến trình một đơn hàng
|   |   |   |   |   `-- OrderHistoryPage.tsx       # [ĐANG TRỐNG] - Sẽ hiển thị danh sách lịch sử đơn đã mua
|   |   |   |   |-- services/
|   |   |   |   |   `-- orderApi.ts                # [ĐANG TRỐNG] - Sẽ gọi API tạo đơn & xem lịch sử đơn hàng
|   |   |   |   `-- types/
|   |   |   |       `-- order.types.ts             # [ĐANG TRỐNG] - Sẽ định nghĩa types cho Order, Shipping
|   |   |   |-- products/                          # [Module Sản phẩm]
|   |   |   |   |-- components/
|   |   |   |   |   |-- ProductCard.tsx            # [ĐÃ CÓ CODE] - Thẻ hiển thị sản phẩm dạng lưới
|   |   |   |   |   |-- ProductFilterSidebar.tsx   # [ĐÃ CÓ CODE] - Sidebar bộ lọc (danh mục, giá, size) tách từ ProductListPage
|   |   |   |   |   |-- ProductGallery.tsx         # [ĐANG TRỐNG] - Sẽ hiển thị bộ sưu tập ảnh thumbnail sản phẩm
|   |   |   |   |   `-- ProductGrid.tsx            # [ĐÃ CÓ CODE] - Lưới bố cục danh sách sản phẩm
|   |   |   |   |-- data/
|   |   |   |   |   `-- mockProducts.ts            # [ĐÃ CÓ CODE] - Dữ liệu mẫu sản phẩm dùng offline
|   |   |   |   |-- pages/
|   |   |   |   |   |-- ProductDetailPage.tsx      # [ĐÃ CÓ CODE] - Trang chi tiết sản phẩm (chọn size, màu, thêm giỏ)
|   |   |   |   |   `-- ProductListPage.tsx        # [ĐÃ CÓ CODE] - Trang danh mục & bộ lọc sản phẩm
|   |   |   |   |-- services/
|   |   |   |   |   `-- productApi.ts              # [ĐÃ CÓ CODE] - Gọi API backend lấy danh sách & chi tiết sản phẩm
|   |   |   |   |-- types/
|   |   |   |   |   `-- product.types.ts           # [ĐÃ CÓ CODE] - TypeScript types cho Product, Variant, Image
|   |   |   |   `-- index.ts                       # [ĐÃ CÓ CODE] - Export các component module sản phẩm
|   |   |   |-- users/                             # [Module Người dùng]
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                   # [ĐANG TRỐNG] - Sẽ chứa component phụ cho user
|   |   |   |   |-- pages/
|   |   |   |   |   `-- ProfilePage.tsx            # [ĐÃ CÓ CODE] - Trang thông tin cá nhân & nút Đăng xuất
|   |   |   |   `-- services/
|   |   |   |       `-- userApi.ts                 # [ĐANG TRỐNG] - Sẽ gọi API cập nhật profile & đổi mật khẩu
|   |   |   `-- virtual-try-on/                    # [Module Phòng thử đồ ảo 3D - Three.js]
|   |   |       |-- components/
|   |   |       |   |-- ModelControls.tsx          # [ĐANG TRỐNG] - Sẽ là thanh điều khiển tương tác mô hình 3D (xoay, zoom)
|   |   |       |   `-- TryOnViewer.tsx            # [ĐANG TRỐNG] - Sẽ là Three.js Canvas render mô hình 3D (.glb) trang phục
|   |   |       |-- services/
|   |   |       |   `-- tryOnApi.ts                # [ĐANG TRỐNG] - Sẽ gọi API lấy URL mô hình 3D .glb
|   |   |       `-- types/
|   |   |           `-- tryOn.types.ts             # [ĐANG TRỐNG] - Sẽ định nghĩa types cho 3D model, camera, lighting
|   |   |-- layouts/
|   |   |   |-- AdminLayout.tsx                    # [ĐÃ CÓ CODE] - Khung bố cục hoàn chỉnh trang Admin (Sidebar + Header + Body)
|   |   |   |-- AuthLayout.tsx                     # [ĐANG TRỐNG] - Sẽ là khung bố cục chung cho các trang xác thực
|   |   |   `-- MainLayout.tsx                     # [ĐÃ CÓ CODE] - Khung bố cục chính khách hàng (Header + Outlet + Footer)
|   |   |-- routes/
|   |   |   |-- AdminRoute.tsx                     # [ĐÃ CÓ CODE] - Route Guard bảo vệ trang Admin
|   |   |   |-- ProtectedRoute.tsx                 # [ĐÃ CÓ CODE] - Route Guard yêu cầu đăng nhập
|   |   |   `-- index.tsx                          # [ĐÃ CÓ CODE] - Cấu hình định tuyến React Router
|   |   |-- services/
|   |   |   `-- apiClient.ts                       # [ĐÃ CÓ CODE] - Cấu hình Axios instance tự động đính kèm JWT Bearer Token
|   |   |-- stores/
|   |   |   |-- authStore.ts                       # [ĐÃ CÓ CODE] - Zustand store quản lý user, token, hàm login/register/logout
|   |   |   `-- cartStore.ts                       # [ĐÃ CÓ CODE] - Zustand store quản lý giỏ hàng lưu vào localStorage
|   |   |-- styles/
|   |   |   |-- admin.css                          # [ĐÃ CÓ CODE] - CSS riêng cho trang quản trị Admin
|   |   |   |-- index.css                          # [ĐÃ CÓ CODE] - CSS chính nạp Tailwind CSS & reset style
|   |   |   `-- variables.css                      # [ĐANG TRỐNG] - Sẽ định nghĩa các biến màu sắc :root CSS
|   |   |-- types/
|   |   |   `-- api.types.ts                       # [ĐANG TRỐNG] - Sẽ định nghĩa kiểu phản hồi API chuẩn (ApiResponse, ApiError)
|   |   |-- utils/
|   |   |   |-- format.ts                          # [ĐÃ CÓ CODE] - Hàm tiện ích format giá tiền VNĐ (formatPrice)
|   |   |   |-- storage.ts                         # [ĐANG TRỐNG] - Sẽ bọc các hàm thao tác an toàn với localStorage
|   |   |   `-- validators.ts                      # [ĐANG TRỐNG] - Sẽ chứa regex kiểm tra email, SĐT, độ mạnh mật khẩu
|   |   |-- App.tsx                                # [ĐÃ CÓ CODE] - Component gốc App nạp RouterProvider
|   |   `-- main.tsx                               # [ĐÃ CÓ CODE] - Entrypoint React DOM mount vào #root
|   |-- .dockerignore                              # [ĐÃ CÓ CODE] - Bỏ qua file khi build Docker Frontend
|   |-- .env                                       # [ĐÃ CÓ CODE] - Biến môi trường Vite (VITE_API_BASE_URL)
|   |-- .env.example                               # [ĐÃ CÓ CODE] - Mẫu biến môi trường Frontend
|   |-- .gitignore                                 # [ĐÃ CÓ CODE] - Bỏ qua file Git của Frontend
|   |-- .oxlintrc.json                             # [ĐÃ CÓ CODE] - Cấu hình công cụ lint Oxlint
|   |-- Dockerfile                                 # [ĐÃ CÓ CODE] - Multi-stage build Frontend (Node.js build -> Nginx run)
|   |-- index.html                                 # [ĐÃ CÓ CODE] - File HTML chính chứa thẻ div #root
|   |-- nginx.conf                                 # [ĐÃ CÓ CODE] - Cấu hình Nginx phục vụ SPA React
|   |-- package.json                               # [ĐÃ CÓ CODE] - Khai báo dependencies (React, Vite, Three.js, Zustand...)
|   |-- package-lock.json                          # [ĐÃ CÓ CODE] - Lock dependencies npm
|   |-- postcss.config.js                          # [ĐÃ CÓ CODE] - Cấu hình PostCSS với Tailwind CSS
|   |-- README.md                                  # [ĐÃ CÓ CODE] - Hướng dẫn chạy Frontend
|   |-- tailwind.config.js                         # [ĐÃ CÓ CODE] - Cấu hình theme Tailwind CSS
|   |-- tsconfig.app.json                          # [ĐÃ CÓ CODE] - Cấu hình TypeScript cho source React
|   |-- tsconfig.json                              # [ĐÃ CÓ CODE] - Cấu hình TypeScript root
|   |-- tsconfig.node.json                         # [ĐÃ CÓ CODE] - Cấu hình TypeScript cho Vite node
|   `-- vite.config.ts                             # [ĐÃ CÓ CODE] - Cấu hình Vite bundler & alias `@/`
|
|-- .env                                           # [ĐÃ CÓ CODE] - Biến môi trường tổng thể dự án
|-- .env.example                                   # [ĐÃ CÓ CODE] - File mẫu cấu hình môi trường gốc
|-- .gitignore                                     # [ĐÃ CÓ CODE] - Cấu hình bỏ qua file trong Git
|-- docker-compose.yml                             # [ĐÃ CÓ CODE] - Cấu hình chạy 1 container: postgres (pgvector); backend & frontend chạy local
`-- README.md                                      # [ĐÃ CÓ CODE] - Tài liệu tổng quan dự án & cấu trúc cây thư mục