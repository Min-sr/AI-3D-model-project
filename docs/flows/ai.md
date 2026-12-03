# Luồng AI Stylist & RAG (AI Flow)

## 1. Kiến trúc & Nguồn dữ liệu đọc
- **Embedding (`BAAI/bge-m3`, 1024-dim + pgvector HNSW):** Đọc `products` (`name`, `material`, `description`), `categories` (ghép cha-con `"Nam - Áo"`), `product_variants` (`color`, `size`), `product_ai_metadata` (`ai_context`, `size_chart`) và `style_tags` (24 tag + 5 cặp đối lập).
- **Chính sách cửa hàng (`cms_pages` & `site_settings`):** Khi phát hiện câu hỏi về đổi trả, bảo hành, thanh toán hoặc liên hệ (`detect_policy_topic`), AI truy xuất trang CMS `PUBLISHED` tương ứng và `store_info`.
- **Không đọc / bảo mật:** Không đọc giá vốn, thông tin cá nhân user khác hay đơn hàng user khác.

## 2. Quy trình xử lý `/api/v1/ai/chat`
1. **NLU (`parse_user_query`):** Gọi Ollama `muji-stylist` (temperature `0.1`, fallback `_rule_based_parse`) để trích `intent`, `tags`, `exclude_tags`, `material`, `exclude_material`, `color`, `gender`, `only_new`, `fit_pref`, `max_price` (gồm ngữ cảnh `"rẻ hơn"` từ `history`), và số đo cơ thể.
2. **Policy / Size:** Truy xuất chính sách nếu là câu hỏi chính sách; gọi `_resolve_size_advice` nếu khách nhập đủ số đo.
3. **RAG SQL + Vector:** Lọc `p.status = 'ACTIVE'`, `p.deleted_at IS NULL`, `pv.stock > 0`, giá sau khuyến mãi (`effective_price_sql_expr`), khử trùng `DISTINCT ON (p.id)` và ưu tiên số tag khớp.
4. **Grounded Reply:** Sinh câu trả lời bám sát dữ liệu vừa truy vấn (không tự bịa sản phẩm hay chính sách).
