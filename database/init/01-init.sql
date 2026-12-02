-- Enable pgvector extension for AI embedding support
CREATE EXTENSION IF NOT EXISTS vector;

-- ==========================================
-- 1. BẢNG USERS
-- ==========================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    fullname VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(20) DEFAULT 'customer' NOT NULL,
    is_active BOOLEAN DEFAULT FALSE NOT NULL,
    is_verified BOOLEAN DEFAULT FALSE NOT NULL,
    verification_token VARCHAR(255),
    token_expires_at TIMESTAMP WITH TIME ZONE,
    reset_password_token VARCHAR(255),
    reset_password_expires_at TIMESTAMP WITH TIME ZONE,
    dob DATE,
    gender VARCHAR(20),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
-- ==========================================
-- 2. BẢNG DANH MỤC (CATEGORIES)
-- ==========================================
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    parent_id INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    description VARCHAR(500),
    status VARCHAR(20) DEFAULT 'ACTIVE'
);

-- ==========================================
-- 3. BẢNG SẢN PHẨM (PRODUCTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    description TEXT,
    price NUMERIC(12, 2) NOT NULL,
    is_new BOOLEAN DEFAULT TRUE,
    is_sale BOOLEAN DEFAULT FALSE,
    discount_percent INTEGER DEFAULT 0,
    new_from TIMESTAMP WITH TIME ZONE, 
    new_to TIMESTAMP WITH TIME ZONE,   
    sale_from TIMESTAMP WITH TIME ZONE, 
    sale_to TIMESTAMP WITH TIME ZONE,
    material VARCHAR(100),
    glb_url VARCHAR(500),
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================
-- 4. BẢNG BIẾN THỂ (PRODUCT VARIANTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    color VARCHAR(50) NOT NULL,
    size VARCHAR(20) NOT NULL,
    sku VARCHAR(100) UNIQUE NOT NULL,
    price NUMERIC(12, 2),
    stock INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'ACTIVE'
);

-- ==========================================
-- 5. BẢNG ẢNH SẢN PHẨM (PRODUCT IMAGES)
-- ==========================================
CREATE TABLE IF NOT EXISTS product_images (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    image_url VARCHAR(500) NOT NULL,
    is_primary BOOLEAN DEFAULT FALSE,
    sort_order INTEGER DEFAULT 0
);

-- ==========================================
-- 6. DỮ LIỆU MẪU DANH MỤC (CATEGORIES SEED)
-- ==========================================
INSERT INTO categories (id, name, slug, parent_id) VALUES
(1, 'Nữ', 'nu', NULL),
(2, 'Nam', 'nam', NULL),
(3, 'Phụ Kiện', 'phu-kien', NULL),
(4, 'Áo', 'nu-ao', 1),
(5, 'Quần', 'nu-quan', 1),
(6, 'Váy', 'nu-vay', 1),
(7, 'Set Đồ', 'nu-set-do', 1),
(8, 'Áo', 'nam-ao', 2),
(9, 'Quần', 'nam-quan', 2),
(10, 'Set Đồ', 'nam-set-do', 2)
ON CONFLICT (id) DO NOTHING;

-- Tạo bảng địa chỉ (Addresses)
CREATE TABLE IF NOT EXISTS addresses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    province VARCHAR(100) NOT NULL,
    district VARCHAR(100) NOT NULL,
    ward VARCHAR(100) NOT NULL,
    detail_address VARCHAR(255) NOT NULL,
    is_default BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS wishlists (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE(user_id, product_id)
);
-- ==========================================
-- TẠO BẢNG GIỎ HÀNG (CARTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS carts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE
);

-- ==========================================
-- TẠO BẢNG CHI TIẾT GIỎ HÀNG (CART ITEMS)
-- ==========================================
CREATE TABLE IF NOT EXISTS cart_items (
    id SERIAL PRIMARY KEY,
    cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER DEFAULT 1,
    size VARCHAR(20),
    color VARCHAR(50),
    UNIQUE(cart_id, product_id, size, color)
);

SELECT setval('categories_id_seq', (SELECT MAX(id) FROM categories));

-- ==========================================
-- 7. TẠO BẢNG ĐƠN HÀNG (ORDERS)
-- ==========================================
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_code VARCHAR(50) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    shipping_address VARCHAR(500) NOT NULL,
    note TEXT,
    total_amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL DEFAULT 'COD',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID',
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    vnpay_txn_ref VARCHAR(100),
    paid_at TIMESTAMP WITH TIME ZONE,
    stock_restored BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 18. BẢNG BỘ SƯU TẬP (COLLECTIONS & COLLECTION_PRODUCTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS collections (
    id SERIAL PRIMARY KEY,
    eyebrow VARCHAR(100) NOT NULL DEFAULT 'Bộ sưu tập',
    title VARCHAR(200) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_products (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (collection_id, product_id)
);

-- ==========================================
-- 19. BẢNG THÔNG BÁO QUẢN TRỊ VIÊN (ADMIN NOTIFICATIONS)
-- ==========================================
CREATE TABLE IF NOT EXISTS admin_notifications (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(50) NOT NULL DEFAULT 'SYSTEM',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    link VARCHAR(255) NOT NULL DEFAULT '/admin',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_read_created
    ON admin_notifications (is_read, created_at DESC);

-- ==========================================
-- 20. BẢNG CHIẾN DỊCH GỬI EMAIL BẢN TIN (NEWSLETTER CAMPAIGNS)
-- ==========================================
CREATE TABLE IF NOT EXISTS newsletter_campaigns (
    id SERIAL PRIMARY KEY,
    subject VARCHAR(255) NOT NULL,
    body_html TEXT NOT NULL DEFAULT '',
    mode VARCHAR(20) NOT NULL DEFAULT 'all',
    target_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
    recipient_count INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE
);

-- ==========================================
-- 8. TẠO BẢNG CHI TIẾT ĐƠN HÀNG (ORDER ITEMS)
-- ==========================================
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(255) NOT NULL,
    product_image VARCHAR(500),
    size VARCHAR(20),
    color VARCHAR(50),
    unit_price NUMERIC(12, 2) NOT NULL,
    quantity INTEGER NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL
);

-- ==========================================
-- 9. TẠO BẢNG ĐÁNH GIÁ SẢN PHẨM (REVIEWS)
-- ==========================================
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    UNIQUE(user_id, product_id, order_id)
);

-- ==========================================
-- 10. TẠO BẢNG CÀI ĐẶT HỆ THỐNG (SITE SETTINGS)
-- ==========================================
CREATE TABLE IF NOT EXISTS site_settings (
    id SERIAL PRIMARY KEY,
    key VARCHAR(100) UNIQUE NOT NULL,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 11. TẠO BẢNG TRANG NỘI DUNG (CMS PAGES)
-- ==========================================
CREATE TABLE IF NOT EXISTS cms_pages (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 12. BẢNG ĐĂNG KÝ NHẬN TIN (NEWSLETTER)
-- ==========================================
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 13. BẢNG METADATA AI & BẢNG SIZE SẢN PHẨM
-- ==========================================
CREATE TABLE IF NOT EXISTS product_ai_metadata (
    product_id INTEGER PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
    ai_context TEXT NOT NULL DEFAULT '',
    size_chart JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 14. BẢNG STYLE TAGS (CONTROLLED VOCABULARY + 5 CẶP ĐỐI LẬP)
-- ==========================================
CREATE TABLE IF NOT EXISTS style_tags (
    id SERIAL PRIMARY KEY,
    name VARCHAR(80) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    tag_group VARCHAR(50) NOT NULL,
    pair_key VARCHAR(50),
    opposite_tag_id INTEGER REFERENCES style_tags(id) ON DELETE SET NULL
);

INSERT INTO style_tags (id, name, slug, tag_group, pair_key, opposite_tag_id) VALUES
(1, 'Đơn giản', 'don-gian', 'Cặp đối lập', 'simple_luxury', NULL),
(2, 'Quý phái', 'quy-phai', 'Cặp đối lập', 'simple_luxury', NULL),
(3, 'Mát mẻ', 'mat-me', 'Cặp đối lập', 'cool_warm', NULL),
(4, 'Ấm áp', 'am-ap', 'Cặp đối lập', 'cool_warm', NULL),
(5, 'Thanh lịch', 'thanh-lich', 'Cặp đối lập', 'dynamic_elegant', NULL),
(6, 'Năng động', 'nang-dong', 'Cặp đối lập', 'dynamic_elegant', NULL),
(7, 'Dễ thương', 'de-thuong', 'Cặp đối lập', 'cute_mature', NULL),
(8, 'Trưởng thành', 'truong-thanh', 'Cặp đối lập', 'cute_mature', NULL),
(9, 'Trong sáng', 'trong-sang', 'Cặp đối lập', 'innocent_sensual', NULL),
(10, 'Gợi cảm', 'goi-cam', 'Cặp đối lập', 'innocent_sensual', NULL),
(11, 'Tối giản', 'toi-gian', 'Phong cách', NULL, NULL),
(12, 'Streetwear', 'streetwear', 'Phong cách', NULL, NULL),
(13, 'Vintage', 'vintage', 'Phong cách', NULL, NULL),
(14, 'Hàn Quốc', 'han-quoc', 'Phong cách', NULL, NULL),
(15, 'Preppy / Học đường', 'preppy', 'Phong cách', NULL, NULL),
(16, 'Y2K', 'y2k', 'Phong cách', NULL, NULL),
(17, 'Đi làm / Công sở', 'di-lam', 'Bối cảnh', NULL, NULL),
(18, 'Đi học', 'di-hoc', 'Bối cảnh', NULL, NULL),
(19, 'Đi chơi / Dạo phố', 'di-choi', 'Bối cảnh', NULL, NULL),
(20, 'Dự tiệc', 'du-tiec', 'Bối cảnh', NULL, NULL),
(21, 'Ở nhà', 'o-nha', 'Bối cảnh', NULL, NULL),
(22, 'Mùa hè', 'mua-he', 'Bối cảnh', NULL, NULL),
(23, 'Mùa đông', 'mua-dong', 'Bối cảnh', NULL, NULL),
(24, 'Du lịch / Đi biển', 'du-lich', 'Bối cảnh', NULL, NULL)
ON CONFLICT (id) DO NOTHING;

UPDATE style_tags SET opposite_tag_id = CASE id
    WHEN 1 THEN 2 WHEN 2 THEN 1
    WHEN 3 THEN 4 WHEN 4 THEN 3
    WHEN 5 THEN 6 WHEN 6 THEN 5
    WHEN 7 THEN 8 WHEN 8 THEN 7
    WHEN 9 THEN 10 WHEN 10 THEN 9
    ELSE opposite_tag_id
END
WHERE id BETWEEN 1 AND 10;

SELECT setval('style_tags_id_seq', (SELECT MAX(id) FROM style_tags));

-- ==========================================
-- 15. BẢNG GẮN TAG CHO TỪNG BIẾN THỂ (VARIANT TAGS)
-- ==========================================
CREATE TABLE IF NOT EXISTS product_variant_tags (
    variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    tag_id INTEGER NOT NULL REFERENCES style_tags(id) ON DELETE CASCADE,
    PRIMARY KEY (variant_id, tag_id)
);

-- ==========================================
-- 16. BẢNG VECTOR EMBEDDING CHO TỪNG BIẾN THỂ (PGVECTOR)
-- ==========================================
CREATE TABLE IF NOT EXISTS product_variant_embeddings (
    variant_id INTEGER PRIMARY KEY REFERENCES product_variants(id) ON DELETE CASCADE,
    source_text TEXT NOT NULL DEFAULT '',
    embedding vector(1024) NOT NULL,
    model_name VARCHAR(100) NOT NULL DEFAULT 'BAAI/bge-m3',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_variant_embeddings_hnsw
    ON product_variant_embeddings USING hnsw (embedding vector_cosine_ops);

-- ==========================================
-- 17. BẢNG YÊU CẦU TRẢ HÀNG / HOÀN TIỀN (ORDER RETURNS)
-- ==========================================
CREATE TABLE IF NOT EXISTS order_returns (
    id SERIAL PRIMARY KEY,
    order_id INTEGER UNIQUE NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    return_status VARCHAR(30) NOT NULL DEFAULT 'REQUESTED',
    reason TEXT NOT NULL,
    reject_reason TEXT,
    bank_name VARCHAR(100),
    bank_account_number VARCHAR(100),
    bank_account_holder VARCHAR(120),
    pickup_address VARCHAR(500),
    pickup_date DATE,
    pickup_time_slot VARCHAR(60),
    pickup_scheduled_at TIMESTAMP WITH TIME ZONE,
    approved_at TIMESTAMP WITH TIME ZONE,
    pickup_deadline_at TIMESTAMP WITH TIME ZONE,
    picked_up_at TIMESTAMP WITH TIME ZONE,
    received_at TIMESTAMP WITH TIME ZONE,
    refunded_at TIMESTAMP WITH TIME ZONE,
    refund_amount NUMERIC(12, 2),
    refund_note TEXT,
    stock_restored BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ==========================================
-- 18. BẢNG BỘ SƯU TẬP (COLLECTIONS & COLLECTION_PRODUCTS)
-- ==========================================
CREATE TABLE IF NOT EXISTS collections (
    id SERIAL PRIMARY KEY,
    eyebrow VARCHAR(100) NOT NULL DEFAULT 'Bộ sưu tập',
    title VARCHAR(200) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_products (
    collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (collection_id, product_id)
);

-- ==========================================
-- 19. BẢNG THÔNG BÁO QUẢN TRỊ VIÊN (ADMIN NOTIFICATIONS)
-- ==========================================
CREATE TABLE IF NOT EXISTS admin_notifications (
    id SERIAL PRIMARY KEY,
    event_type VARCHAR(50) NOT NULL DEFAULT 'SYSTEM',
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    link VARCHAR(255) NOT NULL DEFAULT '/admin',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_read_created
    ON admin_notifications (is_read, created_at DESC);

-- ==========================================
-- 20. BẢNG CHIẾN DỊCH GỬI EMAIL BẢN TIN (NEWSLETTER CAMPAIGNS)
-- ==========================================
CREATE TABLE IF NOT EXISTS newsletter_campaigns (
    id SERIAL PRIMARY KEY,
    subject VARCHAR(255) NOT NULL,
    body_html TEXT NOT NULL DEFAULT '',
    mode VARCHAR(20) NOT NULL DEFAULT 'all',
    target_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
    recipient_count INTEGER NOT NULL DEFAULT 0,
    sent_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'QUEUED',
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE
);