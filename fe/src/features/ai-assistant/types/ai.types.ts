export interface SizeChartRow {
  size: string
  height_min?: number | null
  height_max?: number | null
  weight_min?: number | null
  weight_max?: number | null
  chest_min?: number | null
  chest_max?: number | null
  waist_min?: number | null
  waist_max?: number | null
  hip_min?: number | null
  hip_max?: number | null
  note?: string | null
}

export interface ProductSizeChartResponse {
  product_id: number
  source: 'product' | 'default'
  unit: string
  rows: SizeChartRow[]
}

export interface SizeAdviceResult {
  recommended_size: string
  note?: string | null
  fit_reason: string
  height_cm?: number | null
  weight_kg?: number | null
  source: 'product' | 'default'
}

export interface ChatSuggestedProduct {
  variant_id: number
  product_id: number
  name: string
  slug: string
  color: string
  size: string
  price: number
  stock: number
  material?: string | null
  image_url?: string | null
  tags: string[]
  ai_context?: string | null
  distance: number
}

export interface ParsedIntent {
  intent: 'search_product' | 'size_advice' | 'outfit_advice' | 'general_chat'
  tags: string[]
  exclude_tags: string[]
  exclude_material?: string | null
  material?: string | null
  color?: string | null
  height_cm?: number | null
  weight_kg?: number | null
  max_price?: number | null
  need_outfit: boolean
  search_query: string
  parser_source: 'ollama' | 'rule_fallback'
  tag_ids: number[]
  exclude_tag_ids: number[]
}

export interface ChatResponse {
  reply: string
  parsed: ParsedIntent
  suggested_products: ChatSuggestedProduct[]
  size_advice?: SizeAdviceResult | null
  reply_source: 'ollama' | 'template_fallback'
}

export interface AiStatusResponse {
  embedding_model: string
  embeddings_count: number
  style_tags_count: number
  ollama_online: boolean
  ollama_url: string
  configured_model: string
  model_ready: boolean
  available_models: string[]
}

export interface ChatMessageItem {
  id: string
  role: 'user' | 'assistant'
  text: string
  createdAt?: number
  suggestedProducts?: ChatSuggestedProduct[]
  sizeAdvice?: SizeAdviceResult | null
  parsed?: ParsedIntent
  isError?: boolean
}
