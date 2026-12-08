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

export type FitPref = 'Vừa vặn' | 'Thoải mái' | 'Rất rộng'
export type AdvisorProductType = 'TOP' | 'BOTTOM' | 'SET'

export interface SizeEvaluationItem {
  size: string
  fit_level: 'fit' | 'tight' | 'loose'
  fit_status: string
  message: string
}

export interface SizeAdviceResult {
  recommended_size: string
  ideal_size?: string | null
  recommended_size_exists?: boolean
  available_sizes?: string[]
  note?: string | null
  fit_reason: string
  fit_status?: string
  fit_level?: 'fit' | 'tight' | 'loose'
  message?: string | null
  bmi?: number | null
  bmi_category?: string | null
  warning?: string | null
  warning_level?: 'none' | 'warning' | 'danger'
  needs_direct_try?: boolean
  product_type?: AdvisorProductType | null
  fit_pref?: string | null
  size_ao?: string | null
  size_quan?: string | null
  b_chuan?: number | null
  e_chuan?: number | null
  p_chuan?: number | null
  height_cm?: number | null
  weight_kg?: number | null
  chest_cm?: number | null
  waist_cm?: number | null
  hip_cm?: number | null
  size_fits?: Record<string, SizeEvaluationItem>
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
  intent:
    | 'search_product'
    | 'size_advice'
    | 'outfit_advice'
    | 'general_chat'
    | 'feedback_dislike'
    | 'feedback_like'
    | 'price_objection'
  item_type?: string | null
  tags: string[]
  exclude_tags: string[]
  exclude_material?: string | null
  material?: string | null
  color?: string | null
  gender?: 'male' | 'female' | null
  only_new?: boolean
  fit_pref?: 'Vừa vặn' | 'Thoải mái' | 'Rất rộng' | null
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
  match_level?: 'exact' | 'relaxed_attributes' | 'similar_style' | 'none'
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
