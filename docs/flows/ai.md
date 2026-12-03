# Luồng AI Stylist & RAG (AI Flow)

## 1. Mô tả hoạt động
- **Embedding (`BAAI/bge-m3`, 1024-dim + pgvector HNSW):** Đọc `products` (`name`, `material`, `description`), `categories` (ghép cha-con `"Nam - Áo"`), `product_variants` (`color`, `size`), `product_ai_metadata` (`ai_context`, `size_chart`) và `style_tags` (24 tag + 5 cặp đối lập).
- **Chính sách cửa hàng (`cms_pages` & `site_settings`):** Khi phát hiện câu hỏi về đổi trả, bảo hành, thanh toán hoặc liên hệ (`detect_policy_topic`), AI truy xuất trang CMS `PUBLISHED` tương ứng và `store_info`.
- **Bảo mật dữ liệu:** Không đọc giá vốn, thông tin cá nhân user khác hay đơn hàng user khác.

## 2. Sơ đồ luồng xử lý `/api/v1/ai/chat` (Mermaid)
```mermaid
flowchart TD
    A[Khách gửi message + history + product_id] --> B[Bước 1: parse_user_query]
    B --> B1{Ollama muji-stylist online?}
    B1 -- Có --> C[Parse JSON NLU qua Qwen2.5-0.5B]
    B1 -- Lỗi/Offline --> D[Fallback _rule_based_parse regex]
    C & D --> E[Bước 2: detect_policy_topic -> đọc cms_pages / store_info]
    E --> F[Bước 3: Có số đo? -> _resolve_size_advice]
    F --> G[Bước 4: Encode query BAAI/bge-m3 -> Tìm pgvector HNSW]
    G --> H[Lọc SQL: ACTIVE, chưa xóa, stock > 0, giá sale, tag đối lập, giới tính]
    H --> I{Có kết quả lượt 1?}
    I -- Không --> J[Lượt 2: Nới tag/màu, giữ chặt phủ định + giá + giới tính]
    I -- Có --> K[Bước 5: generate_stylist_reply bám sát DB]
    J --> K
```

## 3. API & Thành phần liên quan
| Method | Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/ai/status` | Public | Trạng thái model embedding, số vector đã sync & trạng thái Ollama |
| `POST` | `/api/v1/ai/parse` | Public | Parse NLU câu hỏi tiếng Việt thành JSON ràng buộc |
| `POST` | `/api/v1/ai/search` | Public | Tìm kiếm vector `pgvector` + lọc SQL |
| `POST` | `/api/v1/ai/size-advice` | Public | Tính toán gợi ý size chi tiết |
| `POST` | `/api/v1/ai/chat` | Public | Trợ lý AI Stylist tổng hợp NLU + Policy + Size + RAG |

- Backend: [ai_client.py](../../backend/app/api/v1/endpoints/ai_client.py), [llm_service.py](../../backend/app/services/llm_service.py), [embedding_service.py](../../backend/app/services/embedding_service.py), [ai_sync_service.py](../../backend/app/services/ai_sync_service.py)

## 4. Edge cases & Xử lý lỗi
- **Ngữ cảnh `"rẻ hơn"` & đổi chủ đề:** `_extract_cheaper_reference_price` tự lấy giá tham chiếu từ câu trả lời trước hoặc `product_id` đang xem; khi phát hiện từ khóa đổi ý (`"thôi"`, `"đổi"`, `"sang"`), bỏ ngữ cảnh tìm kiếm cũ.
- **Chặn tag đối lập:** `_sanitize_tags` đảm bảo không giữ đồng thời 2 cực đối lập (ví dụ `Mát mẻ` vs `Ấm áp`) và ưu tiên `exclude_tags` / `exclude_material`.
- **Chống bịa thông tin:** Mặc định `OLLAMA_CHAT_MODEL=""` để trả lời bằng template chuẩn hóa từ bản ghi DB thực tế (`reply_source = "template_fallback"`).
- **Rate limit:** `slowapi` giới hạn `20/minute` trên `/ai/chat` và `30/minute` trên `/ai/parse`, `/ai/search`.
