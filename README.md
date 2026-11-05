# Fashion Store

Monorepo: `fe` (React + Vite), `be` (Spring Boot), `ai-service` (FastAPI, tùy chọn).
fashion-store/
|-- ai-service/
|   |-- app/
|   |   |-- api/
|   |   |-- rag/
|   |   |-- schemas/
|   |   |-- services/
|   |   |-- config.py
|   |   `-- main.py
|   |-- tests/
|   |-- .env.example
|   |-- Dockerfile
|   `-- requirements.txt
|
|-- be/
|   |-- src/main/java/com/fashionstore/
|   |   |-- FashionStoreApplication.java
|   |   |-- admin/
|   |   |-- ai/
|   |   |-- auth/
|   |   |-- cart/
|   |   |-- common/
|   |   |-- config/
|   |   |-- order/
|   |   |-- product/
|   |   |-- security/
|   |   |-- tryon/
|   |   `-- user/
|   |-- src/main/resources/
|   |   |-- application.yml
|   |   |-- application-dev.yml
|   |   |-- application-prod.yml
|   |   `-- db/migration/
|   |-- src/test/java/com/fashionstore/
|   |-- pom.xml
|   `-- Dockerfile
|
|-- database/
|   |-- init/
|   |-- seeds/
|   `-- README.md
|
|-- docs/
|   |-- architecture.md
|   |-- database-design.md
|   |-- api-specification.md
|   `-- reports/
|
|-- fe/
|   |-- public/
|   |   |-- images/
|   |   |-- models/
|   |   |-- favicon.ico
|   |   |-- favicon.svg
|   |   `-- icons.svg
|   `-- src/
|       |-- main.tsx
|       |-- App.tsx
|       |-- assets/images/hero.png
|       |-- components/layout/     Header, Footer, Sidebar, Breadcrumb
|       |-- components/ui/         Button, Input, Modal, Loading, Pagination, ConfirmDialog
|       |-- layouts/               MainLayout, AdminLayout, AuthLayout
|       |-- routes/                index, ProtectedRoute, AdminRoute
|       |-- features/
|       |   |-- home/pages/        HomePage, NotFoundPage, PlaceholderPage
|       |   |-- auth/pages/        LoginPage, RegisterPage
|       |   |-- products/          ProductListPage, ProductDetailPage, ProductCard, ProductGrid
|       |   |-- cart/pages/        CartPage
|       |   |-- orders/pages/      CheckoutPage, OrderHistoryPage, OrderDetailPage
|       |   |-- users/pages/       ProfilePage
|       |   |-- admin/pages/       Dashboard, Management, Product/Category/Order/User, Form, Reports, Appearance, Settings
|       |   |-- ai-assistant/
|       |   `-- virtual-try-on/
|       |-- services/apiClient.ts
|       |-- stores/                authStore, cartStore
|       |-- constants/
|       |-- types/api.types.ts
|       |-- utils/
|       `-- styles/
|
|-- docker-compose.yml
|-- .gitignore
`-- README.md