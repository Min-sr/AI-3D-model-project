# Fashion Store (MUJI Style + AI Stylist)

Monorepo cửa hàng thời trang tối giản tích hợp **AI Stylist (RAG `BAAI/bge-m3` + `pgvector` + Local LLM `Qwen2.5-0.5B` LoRA via Ollama)**, **Thử đồ 3D Three.js** & **Tư vấn Size**:
- `fe/`: React 19 + TypeScript + Vite + Tailwind CSS + Three.js
- `backend/`: FastAPI + Async SQLAlchemy 2.0 + PostgreSQL (`pgvector`) + Sentence-Transformers + Ollama Client (kiến trúc Modular Monolith)
- `backend/training/`: Pipeline dataset & Fine-tune LoRA (`Qwen2.5-0.5B-Instruct` → `.gguf` → Ollama `muji-stylist`)

> **Phạm vi nghiệp vụ (Out of Scope / Known Limitations):**
> - **Guest cart (giỏ hàng không đăng nhập):** Không áp dụng; người dùng bắt buộc đăng nhập để thêm/lưu giỏ hàng.
> - **Voucher / Mã giảm giá:** Nằm ngoài phạm vi đồ án (chỉ áp dụng giảm giá trực tiếp theo `%` & khung giờ trên từng sản phẩm).
> - **Rate limit đa worker:** Mặc định dùng `memory://` (`slowapi`) cho 1 process Uvicorn; nếu scale nhiều worker cần cấu hình thêm `REDIS_URL`.

---

## Yêu Cầu Hệ Thống

| Thành phần | Phiên bản tối thiểu / khuyến nghị | Ghi chú |
| :--- | :--- | :--- |
| **Python** | `3.11+` | Đã kiểm thử với Python `3.11.9` |
| **Node.js & npm** | `Node 22+` | Đã kiểm thử với Node `v24.14.0` |
| **PostgreSQL + pgvector** | `PostgreSQL 16` (`pgvector/pgvector:pg16`) | Chạy qua Docker Compose |
| **Docker & Docker Compose** | `Docker 24+` / `Compose v2` | Dùng để khởi chạy DB hoặc full-stack |
| **Ollama (tùy chọn)** | Bản mới nhất | Chạy local model `muji-stylist` (nếu tắt, hệ thống tự fallback sang rule-based NLU) |

---

## Cây thư mục dự án

> Quy ước ghi chú: File đã có mã nguồn chỉ ghi chức năng/nhiệm vụ; file chưa triển khai (rỗng hoặc mới có `export {}`/`.gitkeep`) được đánh dấu `[No Code]`.

```text
52300043_52300134/
|-- .github/
|   `-- workflows/
|       `-- ci.yml                                   # Pipeline CI tự động kiểm tra FE lint/build/test & BE test/coverage
|-- backend/                                         # Máy chủ API FastAPI + PostgreSQL pgvector + AI Stylist
|   |-- app/
|   |   |-- api/
|   |   |   |-- deps.py                              # Dependency injection: get_db, get_current_user, get_current_active_admin
|   |   |   |-- __init__.py                          # Package API
|   |   |   `-- v1/
|   |   |       |-- endpoints/
|   |   |       |   |-- addresses.py                 # CRUD sổ địa chỉ giao hàng của người dùng
|   |   |       |   |-- admin_analytics.py           # API Dashboard tổng quan & báo cáo thống kê Admin
|   |   |       |   |-- ai_admin.py                  # Quản lý style tags, thông tin AI sản phẩm (ai_context, size_chart, tags) & kích hoạt sync embedding
|   |   |       |   |-- ai_client.py                 # API AI phía khách: /ai/status, /ai/parse, /ai/search, /ai/size-advice, /ai/chat
|   |   |       |   |-- auth.py                      # Đăng ký, xác thực email, đăng nhập JWT, /me, quên & đặt lại mật khẩu
|   |   |       |   |-- carts.py                     # Quản lý giỏ hàng & kiểm tra tồn kho
|   |   |       |   |-- categories.py                # CRUD danh mục sản phẩm (cây cha/con, ẩn/hiện)
|   |   |       |   |-- collections.py               # CRUD Bộ sưu tập Admin & xem chi tiết Bộ sưu tập /collections/{slug}
|   |   |       |   |-- notifications.py             # API thông báo vận hành Admin (/admin/notifications)
|   |   |       |   |-- orders.py                    # Đặt hàng COD/VNPAY, hủy đơn & hoàn kho chống trùng
|   |   |       |   |-- products.py                # CRUD sản phẩm & biến thể, lọc new/sale, upload ảnh/video/GLB Cloudinary, bảng size
|   |   |       |   |-- returns.py                 # Quy trình Hoàn hàng / Trả tiền 168h cho Khách hàng & Admin
|   |   |       |   |-- reviews.py                   # Đánh giá sản phẩm đã mua
|   |   |       |   |-- site.py                      # Cài đặt cửa hàng, giao diện, home-feed, CMS pages, size_chart_default & Newsletter
|   |   |       |   |-- users.py                     # Hồ sơ cá nhân, đổi mật khẩu & Admin quản lý người dùng
|   |   |       |   |-- wishlists.py                 # Quản lý danh sách sản phẩm yêu thích
|   |   |       |   `-- __init__.py                  # Package endpoints v1
|   |   |       |-- router.py                        # Gom toàn bộ router endpoints vào /api/v1
|   |   |       `-- __init__.py                      # Package v1
|   |   |-- core/
|   |   |   |-- config.py                            # Đọc biến môi trường (.env): DB, JWT, Mail, Cloudinary, VNPAY, Ollama
|   |   |   |-- database.py                          # Cấu hình Async SQLAlchemy 2.0, init_db() & auto-seed dữ liệu AI
|   |   |   |-- rate_limit.py                        # Limiter slowapi chống spam cho Auth, Newsletter & AI Chat
|   |   |   |-- security.py                          # Hash mật khẩu bcrypt, tạo & giải mã JWT HS256
|   |   |   `-- __init__.py                          # Export package core
|   |   |-- models/
|   |   |   |-- ai.py                                # ORM AI: VectorType(1024), StyleTag, ProductAiMetadata, ProductVariantTag, ProductVariantEmbedding
|   |   |   |-- order.py                             # ORM đơn hàng & hoàn trả: Order, OrderItem, OrderReturn, Review
|   |   |   |-- product.py                           # ORM sản phẩm: Category, Product, ProductVariant, ProductImage, Cart, CartItem
|   |   |   |-- site.py                              # ORM hệ thống: SiteSetting, CmsPage, NewsletterSubscriber
|   |   |   |-- user.py                              # ORM tài khoản: User, Address, Wishlist
|   |   |   `-- __init__.py                          # Import & export toàn bộ SQLAlchemy models cho metadata/init_db
|   |   |-- schemas/
|   |   |   |-- admin.py                             # Schemas Dashboard, Reports, Settings (gồm size_chart_default), CMS Pages, Newsletter
|   |   |   |-- ai.py                                # Schemas StyleTag, ProductAiInfo, SizeChartRow, VariantTagAssignment
|   |   |   |-- collection.py                        # Schemas Collection (Bộ sưu tập) & sắp xếp thứ tự sản phẩm
|   |   |   |-- order.py                             # Schemas Order, Checkout, VNPAY, Review
|   |   |   |-- product.py                           # Schemas Category, Product, ProductVariant, ProductImage, Cart
|   |   |   |-- user.py                              # Schemas User, Auth, Token, Address
|   |   |   `-- __init__.py                          # Export schemas dùng chung
|   |   |-- services/
|   |   |   |-- ai_seed.py                           # Seed 24 style tags chuẩn (gồm 5 cặp đối lập) & size_chart_default khi khởi tạo DB
|   |   |   |-- ai_sync_service.py                   # Ghép ngữ nghĩa sản phẩm + biến thể và đồng bộ vector vào product_variant_embeddings
|   |   |   |-- cloudinary_service.py                # Upload ảnh sản phẩm bất đồng bộ lên Cloudinary
|   |   |   |-- email.py                             # Gửi email SMTP (xác thực tài khoản & khôi phục mật khẩu)
|   |   |   |-- embedding_service.py                 # Load lazy BAAI/bge-m3 và sinh vector embedding 1024 chiều (L2 normalized)
|   |   |   |-- llm_service.py                       # Gọi Ollama (muji-stylist) parse NLU JSON (có rule fallback) & tạo câu trả lời bám sát DB
|   |   |   |-- media_helpers.py                     # Tiện ích trích xuất URL ảnh đại diện sản phẩm
|   |   |   |-- notifications.py                     # Tạo bản ghi thông báo vận hành cho Admin
|   |   |   |-- order_ttl.py                         # Job APScheduler hủy đơn VNPAY quá hạn & hoàn tồn kho
|   |   |   |-- pricing.py                           # Tính đơn giá hiệu lực theo khung giờ khuyến mãi
|   |   |   |-- returns.py                           # Nghiệp vụ hoàn kho chống trùng & quy trình trả hàng/hoàn tiền 168 giờ
|   |   |   `-- size_advisor.py                      # Thuật toán tính size phù hợp nhất theo chiều cao & cân nặng từ bảng size
|   |   |-- __init__.py                              # Package app
|   |   `-- main.py                                  # Entrypoint FastAPI, cấu hình CORS, lifespan init_db & mount /api, /api/v1
|   |-- training/                                    # Pipeline huấn luyện LoRA Qwen2.5-0.5B & đóng gói GGUF cho Ollama
|   |   |-- outputs/
|   |   |   |-- .gitkeep                             # [No Code] - Giữ cấu trúc thư mục outputs trên Git
|   |   |   `-- muji-stylist-qwen2.5-0.5b-q8_0.gguf  # [Local - Gitignored] - File weights GGUF ~531MB sau khi train/export
|   |   |-- MUJI_AI_Stylist_Colab_Train.ipynb        # Notebook Google Colab GPU trọn gói: train LoRA, merge & export GGUF
|   |   |-- Modelfile                                # Modelfile Ollama chạy nhanh trực tiếp từ qwen2.5:0.5b gốc
|   |   |-- Modelfile.gguf                           # Modelfile Ollama trỏ vào weights fine-tune .gguf kèm template ChatML Qwen2.5
|   |   |-- README.md                                # Hướng dẫn chạy pipeline train LoRA local (RTX GPU) & Google Colab
|   |   |-- export_gguf.py                           # Script convert HuggingFace merged model sang GGUF (llama.cpp) & nạp Ollama
|   |   |-- generate_dataset.py                      # Sinh bộ dữ liệu huấn luyện NLU tiếng Việt chuẩn theo 24 style tags
|   |   |-- requirements-train.txt                   # Thư viện Python phục vụ train LoRA & xuất GGUF
|   |   |-- run_local_pipeline.ps1                   # Script PowerShell tự động tạo venv_train, cài PyTorch CUDA, train & tạo model Ollama
|   |   |-- train_data.jsonl                         # Tập dữ liệu ChatML (394 mẫu) dùng cho fine-tune NLU MUJI Stylist
|   |   `-- train_lora.py                            # Script fine-tune LoRA Qwen/Qwen2.5-0.5B-Instruct & merge weights
|   |-- .env                                         # [Local - Gitignored] - Biến môi trường thực tế của Backend
|   |-- .env.example                                 # Mẫu cấu hình .env Backend (DB, JWT, Mail, Cloudinary, Ollama)
|   |-- cleanup_db.py                                # Script dọn dữ liệu test & seed trang chính sách CMS mặc định
|   |-- Dockerfile                                   # Đóng gói container Backend FastAPI
|   |-- README.md                                    # Hướng dẫn cài đặt và chạy Backend
|   |-- requirements.txt                             # Danh sách thư viện Python runtime cho Backend
|   |-- seed.py                                      # Seed dữ liệu mẫu: Admin, 10 danh mục, sản phẩm & kích hoạt seed AI tags/size
|   |-- seed_embeddings.py                           # Script CLI tạo vector embedding hàng loạt cho toàn bộ sản phẩm hiện có
|   `-- tests/                                       # Bộ kiểm thử unit, integration & concurrency Backend
|
|-- database/                                        # Khởi tạo, migration và tài liệu PostgreSQL + pgvector
|   |-- init/
|   |   |-- 01-init.sql                              # Script SQL khởi tạo extension vector, toàn bộ bảng (kể cả bảng AI) & seed danh mục
|   |   `-- .gitkeep                                 # [No Code] - Giữ thư mục init
|   |-- migrations/
|   |   |-- 001_drop_variant_price.sql               # Migration xóa cột giá dư ở biến thể sản phẩm
|   |   `-- 002_soft_delete_token_ver_and_order_cancel.sql # Migration thêm deleted_at, destroyed_qty, token_version, cancel_reason, product_destroyed_log
|   |-- seeds/
|   |   `-- .gitkeep                                 # [No Code] - Dự phòng file SQL seed rời
|   `-- README.md                                    # Hướng dẫn Docker DB, backup/restore & reset volume

|-- docs/                                            # Tài liệu thiết kế, luồng nghiệp vụ và đặc tả kỹ thuật
|   |-- flows/                                       # Tài liệu chi tiết 7 luồng nghiệp vụ & sơ đồ Mermaid (cart, checkout, payment, refund, admin, ai, size-calculation)
|   |-- api-specification.md                         # Đặc tả danh sách API của hệ thống
|   |-- architecture.md                              # Mô tả kiến trúc tổng thể & luồng nghiệp vụ
|   |-- ASSETS.md                                    # Thống kê tài nguyên nặng (AI GGUF, BAAI/bge-m3, GLB, Cloudinary)
|   |-- database-design.md                           # Thiết kế lược đồ cơ sở dữ liệu PostgreSQL + pgvector
|   |-- SECURITY_AUDIT.md                            # Báo cáo rà soát bảo mật Git, secrets, .gitignore & .env.example
|   |-- SECURITY_CHECKLIST.md                        # Checklist bảo mật & cấu hình Production
|   |-- TECH_STACK.md                                # Đối chiếu công nghệ & phiên bản thực tế với requirements.txt / package.json
|   `-- reports/                                     # Báo cáo kiểm thử concurrency & coverage
|       |-- .gitkeep                                 # [No Code] - Giữ cấu trúc thư mục reports trên Git
|       |-- concurrency_test.log                     # Log chứng minh test concurrency 2 luồng đặt hàng stock=1
|       `-- coverage_report.txt                      # Báo cáo độ phủ test Backend
|
|-- fe/                                              # Ứng dụng Frontend React 19 + TypeScript + Vite
|   |-- public/
|   |   |-- images/
|   |   |   `-- .gitkeep                             # [No Code] - Dự phòng ảnh tĩnh public
|   |   |-- models/                                  # Tài nguyên 3D .glb mặc định cho avatar & sản phẩm demo
|   |   |   |-- .gitkeep                             # [No Code] - Giữ cấu trúc thư mục models
|   |   |   |-- ao-mau.glb                           # Mô hình áo mẫu 3D (~906 KB)
|   |   |   |-- avatar-female.glb                    # Avatar nữ 3D (~422 KB)
|   |   |   |-- avatar-male.glb                      # Avatar nam 3D (~264 KB)
|   |   |   `-- quan-mau.glb                         # Mô hình quần mẫu 3D (~2.67 MB)
|   |   |-- favicon.ico                              # [No Code] - File favicon .ico trống (đang dùng favicon.svg)
|   |   |-- favicon.svg                              # Biểu tượng favicon SVG trên tab trình duyệt
|   |   `-- icons.svg                                # Tập sprite icon SVG dùng cho giao diện
|   |-- src/
|   |   |-- assets/
|   |   |   |-- fonts/
|   |   |   |   `-- .gitkeep                         # [No Code] - Dự phòng font chữ local
|   |   |   |-- icons/
|   |   |   |   `-- .gitkeep                         # [No Code] - Dự phòng icon asset
|   |   |   `-- images/
|   |   |       `-- hero.png                         # Ảnh banner hero mặc định của trang chủ
|   |   |-- components/
|   |   |   |-- layout/
|   |   |   |   |-- Footer.tsx                       # Chân trang cửa hàng (đọc site_settings & form đăng ký newsletter)
|   |   |   |   `-- Header.tsx                       # Thanh đầu trang (menu danh mục, tìm kiếm, badge giỏ hàng/tài khoản)
|   |   |   `-- ui/
|   |   |       |-- BaseModal.tsx                    # Khung nền modal dùng chung (ESC, backdrop, khóa cuộn trang)
|   |   |       |-- Button.tsx                       # Nút bấm UI dùng chung
|   |   |       |-- CustomDateInput.tsx              # Component nhập ngày tùy biến
|   |   |       |-- CustomSelect.tsx                 # Component select tùy biến nhất quán giao diện
|   |   |       |-- Modal.tsx                        # Hộp thoại thông báo & xác nhận toàn cục
|   |   |       `-- TestUI.tsx                       # Trang kiểm thử các UI component cơ bản (chỉ bật ở DEV)
|   |   |-- constants/
|   |   |   `-- nav.ts                               # Dữ liệu menu điều hướng Header, Footer và thanh chạy chữ Marquee
|   |   |-- features/
|   |   |   |-- admin/
|   |   |   |   |-- components/
|   |   |   |   |   |-- AdminButton.tsx              # Nút bấm chuẩn phong cách Admin
|   |   |   |   |   |-- AdminModal.tsx               # Hộp thoại modal thao tác trong Admin
|   |   |   |   |   |-- AppearanceTabs.tsx           # 5 tab cấu hình giao diện động (Banner Slider, Danh mục, Block SP, Lookbook/Tech, Footer)
|   |   |   |   |   |-- ConnectionNote.tsx           # Banner thông báo trạng thái kết nối API
|   |   |   |   |   |-- FormField.tsx                # Wrapper nhãn và ô nhập liệu biểu mẫu Admin
|   |   |   |   |   |-- PageHeading.tsx              # Tiêu đề và phần mô tả đầu mỗi trang Admin
|   |   |   |   |   |-- Product3dConfigurator.tsx    # Trình căn chỉnh mô hình 3D (.glb) & tư thế Avatar theo màu sắc trong Admin
|   |   |   |   |   |-- ProductAiTabs.tsx            # 3 tab cấu hình AI trong modal sản phẩm (Ngữ cảnh RAG, Style Tags đối lập, Bảng Size)
|   |   |   |   |   |-- ProductImageUploader.tsx     # Upload nhiều ảnh sản phẩm lên Cloudinary & chọn đường dẫn 3D
|   |   |   |   |   |-- ProductModalEditor.tsx       # Modal thêm/sửa sản phẩm đa tab (Thông tin, Biến thể, Ảnh, AI Stylist)
|   |   |   |   |   `-- VariantEditorSection.tsx     # Bảng thêm/sửa biến thể (màu sắc, kích cỡ, SKU, giá, tồn kho)
|   |   |   |   |-- pages/
|   |   |   |   |   |-- AdminProfilePage.tsx         # Trang hồ sơ & đổi mật khẩu quản trị viên (/admin/profile)
|   |   |   |   |   |-- AppearancePage.tsx           # Cấu hình giao diện trang chủ (banner, section, footer)
|   |   |   |   |   |-- CategoryManagementPage.tsx   # Quản lý CRUD danh mục cha/con, lọc & bật/tắt trạng thái
|   |   |   |   |   |-- CollectionManagementPage.tsx # Quản lý Bộ sưu tập, chọn sản phẩm & sắp xếp thứ tự 1 → hết
|   |   |   |   |   |-- DashboardPage.tsx            # Tổng quan quản trị & biểu đồ doanh thu từ API thật
|   |   |   |   |   |-- ManagementPage.tsx           # Quản lý các trang nội dung tĩnh CMS (/admin/pages)
|   |   |   |   |   |-- NotificationsPage.tsx        # Trung tâm thông báo vận hành, danh sách Newsletter (+ xuất CSV) & gửi chiến dịch
|   |   |   |   |   |-- OrderManagementPage.tsx      # Quản lý, lọc & cập nhật trạng thái đơn hàng
|   |   |   |   |   |-- ProductManagementPage.tsx    # Quản lý CRUD sản phẩm & xem trạng thái đồng bộ AI
|   |   |   |   |   |-- ReportsPage.tsx              # Báo cáo doanh thu, danh mục & cảnh báo tồn kho thấp
|   |   |   |   |   |-- SettingsPage.tsx             # Cấu hình thông tin cửa hàng (liên hệ, vận chuyển, size mặc định)
|   |   |   |   |   `-- UserManagementPage.tsx       # Quản lý danh sách người dùng, khóa/mở khóa & phân quyền
|   |   |   |   |-- services/
|   |   |   |   |   `-- adminApi.ts                  # Tập API Admin (Dashboard, Orders, Products, Categories, AI Info, Settings, CMS)
|   |   |   |   |-- types/
|   |   |   |   |   `-- admin.types.ts               # Định nghĩa kiểu dữ liệu & cấu hình cột cho khu vực Admin
|   |   |   |   |-- utils/
|   |   |   |   |   `-- productHelpers.ts            # Bảng size preset MUJI & quy tắc kiểm tra size theo danh mục
|   |   |   |   |-- index.ts                         # Export công khai module Admin
|   |   |   |   `-- navigation.ts                    # Cấu hình danh sách menu Sidebar Admin
|   |   |   |-- ai-assistant/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ChatMessage.tsx              # Hiển thị bong bóng chat, chip ràng buộc NLU, khối gợi ý Size & thẻ sản phẩm gợi ý
|   |   |   |   |   `-- ChatWidget.tsx               # Bong bóng chat AI Stylist góc phải dưới, tự nhận biết /product/:id
|   |   |   |   |-- pages/
|   |   |   |   |   `-- AiStylistPage.tsx            # Giao diện trò chuyện AI Stylist toàn trang (/ai-stylist) kèm lịch sử hội thoại
|   |   |   |   |-- services/
|   |   |   |   |   `-- aiApi.ts                     # Gọi API /ai/status, /ai/chat, /products/:id/size-chart, /ai/size-advice
|   |   |   |   |-- types/
|   |   |   |   |   `-- ai.types.ts                  # Interfaces cho ChatResponse, ParsedIntent, SizeAdviceResult, ProductSearchResult
|   |   |   |   `-- utils/
|   |   |   |       `-- chatStorage.ts               # Lưu trữ & quản lý lịch sử phiên trò chuyện AI trên localStorage
|   |   |   |-- auth/
|   |   |   |   |-- components/
|   |   |   |   |   `-- .gitkeep                     # [No Code] - Dự phòng component xác thực dùng chung
|   |   |   |   `-- pages/
|   |   |   |       |-- ForgotPasswordPage.tsx       # Trang yêu cầu gửi email khôi phục mật khẩu
|   |   |   |       |-- LoginPage.tsx                # Trang đăng nhập tài khoản
|   |   |   |       |-- RegisterPage.tsx             # Trang đăng ký tài khoản mới
|   |   |   |       |-- ResetPasswordPage.tsx        # Trang đặt lại mật khẩu từ token email
|   |   |   |       `-- VerifyEmailPage.tsx          # Trang xác thực email kích hoạt tài khoản
|   |   |   |-- cart/
|   |   |   |   |-- components/
|   |   |   |   |   |-- CartItem.tsx                 # Hiển thị từng dòng sản phẩm, tăng/giảm số lượng trong giỏ hàng
|   |   |   |   |   `-- CartSummary.tsx              # Tóm tắt tạm tính tiền & nút chuyển sang thanh toán
|   |   |   |   `-- pages/
|   |   |   |       `-- CartPage.tsx                 # Trang giỏ hàng & đồng bộ kiểm tra tồn kho
|   |   |   |-- home/
|   |   |   |   |-- components/
|   |   |   |   |   |-- BrandStorySection.tsx        # Section câu chuyện thương hiệu trang chủ (đọc site_settings)
|   |   |   |   |   |-- CategoriesGridSection.tsx    # Lưới danh mục nổi bật trên trang chủ
|   |   |   |   |   |-- HeroSection.tsx              # Banner slider trang chủ (ảnh/video, bấm tay hoặc tự chuyển lướt nhẹ 3–15s)
|   |   |   |   |   |-- HomeProductCarousel.tsx      # Carousel hiển thị 4 SP + nút < > trượt tối đa 10 SP & nút Xem thêm
|   |   |   |   |   |-- LookbookVideoSection.tsx     # Khu vực lookbook & video modal phát video thực từ Cloudinary
|   |   |   |   |   |-- NewsletterSection.tsx        # Form đăng ký nhận bản tin qua API /newsletter/subscribe
|   |   |   |   |   `-- TechPromoSection.tsx         # Banner giới thiệu tính năng AI Stylist & 3D Try-On
|   |   |   |   |-- hooks/
|   |   |   |   |   `-- useNewsletterForm.ts         # Custom hook xử lý validate & gửi form Newsletter
|   |   |   |   `-- pages/
|   |   |   |       |-- HomePage.tsx                 # Trang chủ ghép các section cửa hàng
|   |   |   |       |-- NotFoundPage.tsx             # Trang báo lỗi 404 khi không tìm thấy đường dẫn
|   |   |   |       `-- PlaceholderPage.tsx          # Hiển thị nội dung trang CMS theo slug (hoặc thông báo sắp ra mắt)
|   |   |   |-- orders/
|   |   |   |   |-- components/
|   |   |   |   |   |-- OrderReturnSection.tsx     # Form yêu cầu hoàn hàng, hẹn shipper trong 168h (countdown), nhập TK hoàn tiền & hủy yêu cầu
|   |   |   |   |   `-- .gitkeep                     # [No Code] - Giữ thư mục components đơn hàng
|   |   |   |   |-- pages/
|   |   |   |   |   |-- CheckoutPage.tsx             # Trang đặt hàng, chọn địa chỉ & phương thức COD/VNPAY
|   |   |   |   |   |-- OrderDetailPage.tsx          # Xem chi tiết đơn hàng, hủy đơn & đánh giá sản phẩm
|   |   |   |   |   |-- OrderHistoryPage.tsx         # Danh sách lịch sử đơn hàng của khách (/account/orders)
|   |   |   |   |   `-- VnpaySandboxPage.tsx         # Cổng thanh toán mô phỏng VNPAY & xử lý URL trả về
|   |   |   |   |-- services/
|   |   |   |   |   `-- orderApi.ts                  # API tạo đơn, hủy đơn, VNPAY & gửi đánh giá
|   |   |   |   `-- types/
|   |   |   |       `-- order.types.ts               # Định nghĩa types Order, Checkout, Review
|   |   |   |-- products/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ProductCard.tsx              # Thẻ sản phẩm + nút yêu thích wishlist
|   |   |   |   |   |-- ProductFilterSidebar.tsx     # Thanh lọc theo danh mục, khoảng giá & kích cỡ
|   |   |   |   |   |-- ProductGallery.tsx           # Thư viện ảnh sản phẩm kèm thumbnail chuyển ảnh
|   |   |   |   |   |-- ProductGrid.tsx              # Lưới hiển thị danh sách ProductCard
|   |   |   |   |   |-- ProductReviewsSection.tsx    # Khu vực hiển thị danh sách đánh giá khách hàng
|   |   |   |   |   `-- ProductSizeGuideModal.tsx    # Modal xem bảng size chi tiết & tính gợi ý Size AI theo chiều cao/cân nặng
|   |   |   |   |-- pages/
|   |   |   |   |   |-- CollectionDetailPage.tsx     # Trang hiển thị toàn bộ sản phẩm Bộ sưu tập (/collections/:slug) có lọc giá & size
|   |   |   |   |   |-- ProductDetailPage.tsx        # Trang chi tiết sản phẩm (chọn màu/size, bảng size AI, thêm giỏ, reviews)
|   |   |   |   |   `-- ProductListPage.tsx          # Trang danh sách, tìm kiếm & lọc sản phẩm
|   |   |   |   |-- services/
|   |   |   |   |   `-- productApi.ts                # Gọi API danh mục & sản phẩm
|   |   |   |   |-- types/
|   |   |   |   |   `-- product.types.ts             # Interface Product, ProductVariant, Category
|   |   |   |   `-- index.ts                       # Export công khai module products
|   |   |   |-- users/
|   |   |   |   |-- components/
|   |   |   |   |   |-- ProfileAccountPanel.tsx      # Khối hiển thị & chỉnh sửa hồ sơ/mật khẩu dùng chung cho User & Admin
|   |   |   |   |   `-- .gitkeep                     # [No Code] - Dự phòng component khu vực tài khoản
|   |   |   |   |-- pages/
|   |   |   |   |   |-- AddressPage.tsx              # Trang quản lý sổ địa chỉ giao hàng
|   |   |   |   |   |-- ProfilePage.tsx              # Trang thông tin hồ sơ & đổi mật khẩu
|   |   |   |   |   |-- ReviewsPage.tsx              # Trang quản lý các đánh giá sản phẩm đã viết (/account/reviews)
|   |   |   |   |   `-- WishlistPage.tsx             # Trang danh sách sản phẩm yêu thích
|   |   |   |   `-- services/
|   |   |   |       |-- addressApi.ts                # API CRUD sổ địa chỉ
|   |   |   |       `-- userApi.ts                   # API cập nhật hồ sơ & đổi mật khẩu
|   |   |   `-- virtual-try-on/
|   |   |       |-- components/
|   |   |       |   |-- SizeInputModal.tsx           # Modal nhập số đo cơ thể & gọi AI gợi ý size trước khi vào phòng thử 3D
|   |   |       |   `-- TryOnViewer.tsx              # Khung hiển thị phòng thử đồ 3D Three.js (avatar, pose, kéo/xoay/scale áo quần)
|   |   |       |-- pages/
|   |   |       |   `-- TryOnPage.tsx                # Trang phòng thử đồ 3D (/3d-tryon) chọn màu, size & tùy chỉnh tư thế
|   |   |       |-- services/
|   |   |       |   `-- tryOnApi.ts                  # Tiện ích nạp danh sách sản phẩm/model 3D & demo fallback
|   |   |       `-- types/
|   |   |           `-- tryOn.types.ts               # Định nghĩa kiểu dữ liệu GlbConfig, AvatarPose & helper chuẩn hóa model 3D
|   |   |-- layouts/
|   |   |   |-- AccountLayout.tsx                    # Layout có sidebar điều hướng cho khu vực tài khoản cá nhân
|   |   |   |-- AdminLayout.tsx                      # Layout khu vực quản trị Admin
|   |   |   `-- MainLayout.tsx                       # Layout chính (Header, nội dung trang, Footer & ChatWidget AI Stylist)
|   |   |-- routes/
|   |   |   |-- AdminRoute.tsx                       # Guard kiểm tra quyền Admin
|   |   |   |-- ProtectedRoute.tsx                   # Guard kiểm tra đã đăng nhập
|   |   |   |-- lazyPages.ts                         # Code-splitting các trang nặng qua React.lazy()
|   |   |   `-- index.tsx                            # Cấu hình toàn bộ router ứng dụng
|   |   |-- services/
|   |   |   `-- apiClient.ts                         # Axios instance cấu hình baseURL & interceptor gắn JWT
|   |   |-- stores/
|   |   |   |-- authStore.ts                         # Zustand store trạng thái đăng nhập & thông tin người dùng
|   |   |   |-- cartStore.ts                         # Zustand store giỏ hàng (đồng bộ API /carts/)
|   |   |   |-- uiStore.ts                           # Zustand store hộp thoại thông báo/xác nhận toàn cục
|   |   |   `-- wishlistStore.ts                     # Zustand store danh sách yêu thích
|   |   |-- styles/
|   |   |   |-- admin.css                            # Stylesheet giao diện khu vực Admin
|   |   |   `-- index.css                            # Stylesheet chính Tailwind CSS
|   |   |-- utils/
|   |   |   |-- csv.ts                           # Hàm xuất bảng dữ liệu/báo cáo ra file CSV UTF-8 BOM
|   |   |   `-- format.ts                        # Hàm tiện ích formatVnd, kiểm tra trạng thái sản phẩm
|   |   |-- App.tsx                                  # Root component + Global Modal
|   |   `-- main.tsx                                 # Entrypoint khởi chạy React
|   |-- .dockerignore                                # Loại trừ node_modules/dist khi build Docker Frontend
|   |-- .env                                         # [Local - Gitignored] - Biến môi trường Frontend local
|   |-- .env.example                                 # Mẫu biến môi trường VITE_API_BASE_URL
|   |-- .gitignore                                   # Quy tắc bỏ qua file build/IDE trong thư mục fe
|   |-- .oxlintrc.json                               # Cấu hình linter Oxlint cho TypeScript/React
|   |-- Dockerfile                                   # Đóng gói container Frontend (build Vite + Nginx)
|   |-- index.html                                   # HTML gốc của ứng dụng Vite React
|   |-- nginx.conf                                   # Cấu hình Nginx phục vụ SPA Frontend trong Docker
|   |-- package.json                                 # Khai báo dependencies & scripts npm (dev, build, lint)
|   |-- package-lock.json                            # Khóa phiên bản chính xác các gói npm
|   |-- postcss.config.js                            # Cấu hình PostCSS cho Tailwind CSS
|   |-- README.md                                    # Hướng dẫn cài đặt và cấu trúc Frontend
|   |-- tailwind.config.js                           # Cấu hình Tailwind CSS
|   |-- tsconfig.app.json                            # Cấu hình TypeScript cho mã nguồn src/
|   |-- tsconfig.json                                # Cấu hình TypeScript gốc tham chiếu project
|   |-- tsconfig.node.json                           # Cấu hình TypeScript cho vite.config.ts
|   `-- vite.config.ts                               # Cấu hình Vite dev server, alias @ & build
|
|-- .env                                             # [Local - Gitignored] - Biến môi trường chạy Docker Compose
|-- .env.example                                     # Mẫu biến môi trường cho Docker Compose
|-- .gitignore                                       # Quy tắc loại trừ venv, node_modules, .env, ảnh upload & model .gguf nặng khỏi Git
|-- docker-compose.yml                               # Khởi chạy full-stack PostgreSQL + pgvector, Backend FastAPI và Frontend Nginx
`-- README.md                                        # Tài liệu tổng quan & cây thư mục toàn dự án
```

---

## Lưu ý khi Push Git & Cài đặt lại trên máy mới

### 1. Các file KHÔNG push lên Git (đã cấu hình trong `.gitignore`)
- `.env`, `backend/.env`, `fe/.env`: Chứa mật khẩu DB, JWT secret, API key.
- `backend/venv/`, `backend/training/venv_train/`, `fe/node_modules/`, `fe/dist/`, `__pycache__/`: Môi trường cài đặt thư viện và file build.
- `backend/training/outputs/*` (ngoại trừ `.gitkeep`) và `*.gguf` nặng (như `muji-stylist-qwen2.5-0.5b-q8_0.gguf` ~531MB): File trọng số model nặng vượt giới hạn 100MB của GitHub nên lưu local/Drive/Colab riêng. File `backend/training/Modelfile.gguf` là file text cấu hình nên **vẫn được giữ lại trên Git** (`!backend/training/Modelfile.gguf`).

### 2. Cài đặt & Khởi chạy từng bước (trong 15 phút)

1. **Clone & tạo cấu hình gốc**:
   ```bash
   git clone <repo-url>
   cd 52300043_52300134
   cp .env.example .env
   ```
2. **Khởi chạy PostgreSQL + pgvector** (tự chạy `database/init/01-init.sql` khi khởi tạo volume lần đầu):
   ```bash
   docker compose up -d postgres
   ```
   *(Nếu nâng cấp từ DB cũ chưa có migration mới nhất, chạy các file trong `database/migrations/001_*.sql` và `002_*.sql`.)*
3. **Backend + Embedding (`BAAI/bge-m3`)**:
   ```bash
   cd backend
   python -m venv venv
   # Windows: .\venv\Scripts\activate  |  Linux/macOS: source venv/bin/activate
   pip install -r requirements.txt
   cp .env.example .env
   # Nhớ điền DB, SECRET_KEY, MAIL_* và CLOUDINARY_* trong backend/.env trước khi chạy
   python seed.py
   python seed_embeddings.py
   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
   *(Lưu ý khi chạy Production: đổi `ENVIRONMENT=production` trong `.env` và bỏ `--reload` ở lệnh `uvicorn`).*
4. **Ollama Model (`muji-stylist` — tùy chọn)**:
   - Cài [Ollama](https://ollama.com/download), đặt file `muji-stylist-qwen2.5-0.5b-q8_0.gguf` vào `backend/training/outputs/` (hoặc train lại theo [backend/training/README.md](backend/training/README.md)), rồi chạy:
   ```bash
   cd backend/training
   ollama create muji-stylist -f Modelfile.gguf
   ```
5. **Frontend**:
   ```bash
   cd fe
   cp .env.example .env
   npm install
   npm run dev
   ```
   Mở `http://localhost:5173` (API Swagger Dev tại `http://localhost:8000/docs`).

### 3. Khởi chạy toàn bộ bằng Docker Compose
```bash
cp .env.example .env
cp backend/.env.example backend/.env
docker compose up -d --build
```
- Frontend Nginx: `http://localhost` (port `80`) · Backend API: `http://localhost:8000` · PostgreSQL: `localhost:5432`.

### 4. Bảng Biến Môi Trường (`.env.example` & `backend/.env.example`)

| Biến môi trường | Vị trí | Mặc định / Mẫu | Ý nghĩa |
| :--- | :--- | :--- | :--- |
| `ENVIRONMENT` | `backend/.env` | `development` | `development` \| `production` (production khóa secret yếu, tắt `/docs`, tắt VNPAY mock) |
| `SECRET_KEY` | `.env`, `backend/.env` | `CHANGE_ME_MIN_32_RANDOM_CHARS` | Khóa ký JWT HS256 (bắt buộc ≥ 32 ký tự ngẫu nhiên ở production) |
| `ALGORITHM` / `ACCESS_TOKEN_EXPIRE_MINUTES` | `backend/.env` | `HS256` / `1440` | Thuật toán & thời gian sống JWT (phút) |
| `POSTGRES_SERVER`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL` | `.env`, `backend/.env` | `localhost`, `5432`, `postgres`, `CHANGE_ME`, `fashion_store` | Thông số kết nối PostgreSQL + pgvector (`asyncpg`) |
| `BACKEND_CORS_ORIGINS` | `backend/.env` | `["http://localhost:5173", ...]` | Danh sách origin Frontend được phép gọi API |
| `FRONTEND_URL` | `backend/.env` | `http://localhost:5173` | URL Frontend dùng cho link xác thực email / quên mật khẩu |
| `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`, `MAIL_PORT`, `MAIL_SERVER` | `backend/.env` | `smtp.gmail.com:587` | Cấu hình SMTP gửi mail xác thực, quên mật khẩu & newsletter |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `backend/.env` | `your_cloud_*` | Tài khoản Cloudinary lưu ảnh, video & file 3D `.glb` |
| `VNPAY_ALLOW_MOCK`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL` | `backend/.env` | `true` / Sandbox URL | Cấu hình cổng thanh toán VNPAY (production bắt buộc `VNPAY_ALLOW_MOCK=false`) |
| `VNPAY_EXPIRE_MINUTES`, `VNPAY_TTL_CHECK_MINUTES` | `backend/.env` | `30` / `10` | Thời hạn hủy tự động đơn VNPAY bỏ dở (phút) & chu kỳ job APScheduler |
| `REDIS_URL` | `backend/.env` | *(trống)* | Backend lưu rate limit đa worker (`slowapi`); để trống dùng `memory://` |
| `EMBEDDING_MODEL`, `EMBEDDING_MODEL_PATH` | `backend/.env` | `BAAI/bge-m3` / *(trống)* | ID model HuggingFace hoặc đường dẫn thư mục local chứa model embedding |
| `OLLAMA_BASE_URL`, `OLLAMA_MODEL`, `OLLAMA_CHAT_MODEL`, `OLLAMA_TIMEOUT_SECONDS` | `backend/.env` | `http://localhost:11434`, `muji-stylist`, *(trống)*, `20.0` | Endpoint và tên model Ollama cho NLU AI Stylist |
| `VITE_API_BASE_URL` | `.env`, `fe/.env` | `http://localhost:8000/api/v1` | URL gốc gọi API Backend từ Frontend |

#### Hướng dẫn tạo & lấy giá trị các biến / API Key khi cài đặt mới
1. **`SECRET_KEY`** *(bắt buộc đổi khi lên Production)*:
   Chạy lệnh sau để sinh chuỗi ngẫu nhiên ≥ 32 ký tự:
   ```bash
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
2. **`POSTGRES_PASSWORD` & `DATABASE_URL`**:
   Đặt cùng một mật khẩu PostgreSQL ở `.env` (root) và `backend/.env`. Ví dụ:
   `DATABASE_URL=postgresql+asyncpg://postgres:<MAT_KHAU>@localhost:5432/fashion_store`.
3. **`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`** *(bắt buộc nếu Admin upload ảnh/video/file `.glb`)*:
   - Đăng ký tài khoản miễn phí tại [cloudinary.com](https://cloudinary.com).
   - Vào **Dashboard** → mục **Product Environment Credentials**, copy 3 giá trị: `Cloud Name`, `API Key`, `API Secret` dán vào `backend/.env`.
4. **`MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`** *(dùng để gửi email xác thực tài khoản, quên mật khẩu & chiến dịch Newsletter)*:
   - Dùng tài khoản Gmail đã bật **Xác minh 2 bước (2-Step Verification)**.
   - Vào [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), tạo **App Password** (16 ký tự, không có dấu cách) và điền vào `MAIL_PASSWORD`.
   - `MAIL_USERNAME` và `MAIL_FROM` điền địa chỉ Gmail đó; giữ `MAIL_PORT=587`, `MAIL_SERVER=smtp.gmail.com`. *(Nếu chỉ test đăng nhập/mua hàng bằng tài khoản seed sẵn có thể tạm để trống, nhưng đăng ký mới sẽ không gửi được mail xác thực.)*
5. **`VNPAY_ALLOW_MOCK`, `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL`**:
   - **Chạy local / demo thuyết trình**: giữ `VNPAY_ALLOW_MOCK=true` và để trống `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET` — hệ thống tự mở trang **VNPAY Sandbox Mock** để test thanh toán thành công/thất bại.
   - **Tích hợp cổng VNPAY Sandbox/Production thật**: đăng ký merchant tại [sandbox.vnpayment.vn](https://sandbox.vnpayment.vn/), điền `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, đặt `VNPAY_RETURN_URL=http://localhost:5173/payment/vnpay-return` (hoặc domain thật) và đặt `VNPAY_ALLOW_MOCK=false`.
6. **`ENVIRONMENT` & `BACKEND_CORS_ORIGINS`**:
   - **Local/Demo**: `ENVIRONMENT=development` (cho phép `/docs` Swagger và VNPAY mock).
   - **Production**: `ENVIRONMENT=production` (ẩn `/docs`, tắt chi tiết lỗi 500, bắt buộc `SECRET_KEY` mạnh, mật khẩu DB mạnh, `VNPAY_ALLOW_MOCK=false` và `BACKEND_CORS_ORIGINS=["https://yourdomain.com"]`).
7. **`EMBEDDING_MODEL`, `OLLAMA_*`** *(cho AI Stylist)*:
   - Mặc định `EMBEDDING_MODEL=BAAI/bge-m3` (lần đầu tự tải từ HuggingFace về cache `~/.cache/huggingface/`; có thể đặt `EMBEDDING_MODEL_PATH` trỏ tới thư mục tải sẵn offline).
   - Nếu có Ollama local, cài Ollama và nạp model `muji-stylist` (`OLLAMA_BASE_URL=http://localhost:11434`, `OLLAMA_MODEL=muji-stylist`). Nếu không chạy Ollama, AI Stylist vẫn hoạt động bình thường nhờ `_rule_based_parse` fallback.

### 5. Tài khoản test mặc định (sau khi chạy `python backend/seed.py`)
| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@muji.com` | `admin123` | Truy cập trang quản trị `/admin` |
| **Khách hàng** | `customer@muji.com` | `123456` | Đã xác thực email sẵn để test mua hàng / VNPAY |

### 6. Chạy kiểm thử & đo độ phủ (Coverage)
```powershell
# Backend tests + coverage
cd backend
.\venv\Scripts\python.exe -m coverage run --source=app -m unittest discover -s tests -v
.\venv\Scripts\python.exe -m coverage report --show-missing

# Frontend lint, build & tests
cd ..\fe
npx oxlint
npm run build
node --test tests\*.test.mjs
```

### 7. Tài liệu kỹ thuật, bảo mật & luồng nghiệp vụ
- **Luồng nghiệp vụ (`docs/flows/`):** [Giỏ hàng](docs/flows/cart.md) · [Đặt hàng](docs/flows/checkout.md) · [Thanh toán](docs/flows/payment.md) · [Hoàn hàng 168h](docs/flows/refund.md) · [Quản trị Admin](docs/flows/admin.md) · [AI Stylist & RAG](docs/flows/ai.md) · [Tính Size](docs/flows/size-calculation.md)
- **Kiến trúc & Đặc tả:** [Kiến trúc hệ thống](docs/architecture.md) · [Ngăn xếp công nghệ](docs/TECH_STACK.md) · [Thiết kế DB](docs/database-design.md) · [Đặc tả API](docs/api-specification.md) · [Tài nguyên nặng & Cloud](docs/ASSETS.md)
- **Rà soát bảo mật & kiểm thử:** [Báo cáo Git & Secret Audit](docs/SECURITY_AUDIT.md) · [Checklist bảo mật Production](docs/SECURITY_CHECKLIST.md) · [Log Concurrency](docs/reports/concurrency_test.log) · [Coverage Report](docs/reports/coverage_report.txt)

### 8. Ảnh chụp màn hình giao diện (Screenshots)
> *Chưa đính kèm ảnh chụp màn hình runtime (Dashboard Admin, Trang sản phẩm & Thử đồ 3D, Chat AI Stylist) trong repo; khuyến nghị bổ sung ảnh vào `docs/reports/` sau khi khởi chạy local để đính kèm slide/báo cáo bảo vệ.*
