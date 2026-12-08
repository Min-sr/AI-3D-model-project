import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Ruler, Sparkles } from 'lucide-react'
import { formatVnd } from '@/utils/format'
import type { ChatMessageItem } from '../types/ai.types'

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g)
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-gray-900">
          {part.slice(2, -2)}
        </strong>
      )
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic">
          {part.slice(1, -1)}
        </em>
      )
    }
    return part
  })
}

function renderFormattedReply(text: string): ReactNode {
  const lines = text.split('\n')
  return lines.map((line, i) => (
    <span key={i}>
      {renderInlineMarkdown(line)}
      {i < lines.length - 1 && <br />}
    </span>
  ))
}

interface ChatMessageProps {
  message: ChatMessageItem
  variant?: 'compact' | 'workspace'
  onNavigateProduct?: () => void
}

export function ChatMessage({
  message,
  variant = 'compact',
  onNavigateProduct,
}: ChatMessageProps) {
  const isUser = message.role === 'user'
  const isWorkspace = variant === 'workspace'

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div
          className={
            isWorkspace
              ? 'max-w-[78%] whitespace-pre-wrap rounded-2xl rounded-br-sm border border-gray-200/70 bg-[#f3f2ef] px-4 py-2.5 text-sm leading-relaxed text-gray-900'
              : 'max-w-[85%] rounded-2xl rounded-br-sm bg-[#7f0019] px-3.5 py-2.5 text-xs leading-relaxed text-white shadow-sm'
          }
        >
          {message.text}
        </div>
      </div>
    )
  }

  const parsed = message.parsed
  const hasFilters =
    Boolean(parsed?.item_type) ||
    Boolean(parsed?.tags?.length) ||
    Boolean(parsed?.exclude_tags?.length) ||
    Boolean(parsed?.exclude_material) ||
    Boolean(parsed?.color)

  const renderAssistantBody = () => (
    <>
      <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-gray-400">
        {!isWorkspace && <Sparkles size={11} className="text-[#7f0019]" />}
        <span className={isWorkspace ? 'text-xs font-semibold normal-case tracking-normal text-gray-700' : ''}>
          MUJI AI Stylist
        </span>
        {parsed?.parser_source === 'ollama' && (
          <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
            Qwen2.5 Local
          </span>
        )}
      </div>

      <p className={isWorkspace ? 'text-[15px] leading-relaxed text-gray-800' : 'text-gray-800'}>
        {renderFormattedReply(message.text)}
      </p>

      {/* Hiển thị các tag/ràng buộc AI vừa trích xuất */}
      {hasFilters && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {parsed?.item_type && (
            <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-gray-700">
              {parsed.item_type}
            </span>
          )}
          {parsed?.tags.map((tag) => (
            <span
              key={`pos-${tag}`}
              className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] text-gray-700"
            >
              {tag}
            </span>
          ))}
          {parsed?.color && (
            <span className="rounded-full border border-gray-200 bg-white px-2.5 py-0.5 text-[11px] text-gray-700">
              Màu: {parsed.color}
            </span>
          )}
          {parsed?.exclude_material && (
            <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] text-red-700">
              Tránh chất liệu: {parsed.exclude_material}
            </span>
          )}
          {parsed?.exclude_tags.map((tag) => (
            <span
              key={`neg-${tag}`}
              className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] text-red-700"
            >
              Tránh: {tag}
            </span>
          ))}
        </div>
      )}

      {/* Khối gợi ý Size nếu có */}
      {message.sizeAdvice && (
        <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-xs text-amber-900">
          <Ruler size={15} className="mt-0.5 shrink-0 text-amber-700" />
          <div>
            <div className="font-semibold">
              Size gợi ý: {message.sizeAdvice.recommended_size}
              {message.sizeAdvice.note ? ` (${message.sizeAdvice.note})` : ''}
            </div>
            <div className="mt-0.5 text-[11px] text-amber-800/90">
              {message.sizeAdvice.fit_reason}
            </div>
          </div>
        </div>
      )}

      {/* Danh sách sản phẩm thật gợi ý từ DB */}
      {message.suggestedProducts && message.suggestedProducts.length > 0 && (
        <div
          className={
            isWorkspace
              ? 'mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2'
              : 'mt-3 space-y-2'
          }
        >
          {message.suggestedProducts.map((item) => (
            <Link
              key={item.variant_id}
              to={`/product/${item.product_id}`}
              onClick={onNavigateProduct}
              className="group flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5 transition-colors hover:border-[#7f0019] hover:shadow-xs"
            >
              <div
                className={`${
                  isWorkspace ? 'h-16 w-14' : 'h-14 w-12'
                } shrink-0 overflow-hidden rounded-lg bg-gray-100`}
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[10px] text-gray-400">
                    MUJI
                  </div>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="truncate text-xs font-medium text-gray-900 group-hover:text-[#7f0019]">
                    {item.name}
                  </p>
                  <ExternalLink
                    size={12}
                    className="shrink-0 text-gray-400 group-hover:text-[#7f0019]"
                  />
                </div>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  {item.color} · Size {item.size} · Còn {item.stock}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-[#7f0019]">
                  {formatVnd(item.price)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  )

  if (isWorkspace) {
    return (
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7f0019]/20 bg-[#7f0019]/10 text-[#7f0019]">
          <Sparkles size={15} />
        </div>
        <div
          className={`min-w-0 flex-1 ${
            message.isError
              ? 'rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700'
              : ''
          }`}
        >
          {renderAssistantBody()}
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start">
      <div
        className={`w-full max-w-[92%] rounded-2xl rounded-bl-sm border px-3.5 py-3 text-xs leading-relaxed shadow-sm ${
          message.isError
            ? 'border-red-200 bg-red-50 text-red-700'
            : 'border-gray-200 bg-[#f9f9f8] text-gray-800'
        }`}
      >
        {renderAssistantBody()}
      </div>
    </div>
  )
}
