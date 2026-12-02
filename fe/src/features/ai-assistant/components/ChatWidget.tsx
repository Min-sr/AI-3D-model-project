import { useEffect, useRef, useState } from 'react'
import { useMatch } from 'react-router-dom'
import { Loader2, MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { aiApi } from '../services/aiApi'
import type { AiStatusResponse, ChatMessageItem } from '../types/ai.types'
import { ChatMessage } from './ChatMessage'

const SAMPLE_PROMPTS = [
  'Trời lạnh không mặc được đồ len, có gì ấm không?',
  'Mình cao 1m65 nặng 55kg tìm đồ đi làm tối giản',
  'Tìm đồ đi chơi dễ thương nhưng đừng gợi cảm',
]

let msgSeq = 0
const nextMsgId = (prefix: string) => `${prefix}-${++msgSeq}`

const createWelcomeMessage = (): ChatMessageItem => ({
  id: 'welcome',
  role: 'assistant',
  text:
    'Xin chào! Mình là Trợ lý Thời trang AI của MUJI.\n' +
    'Bạn có thể mô tả hoàn cảnh mặc, chất liệu muốn tránh hoặc chiều cao/cân nặng để mình gợi ý sản phẩm đang còn hàng nhé.',
})

export function ChatWidget({ mode = 'floating' }: { mode?: 'floating' | 'page' }) {
  const isPageMode = mode === 'page'
  const [open, setOpen] = useState(isPageMode)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusInfo, setStatusInfo] = useState<AiStatusResponse | null>(null)
  const [messages, setMessages] = useState<ChatMessageItem[]>([
    createWelcomeMessage(),
  ])

  const productMatch = useMatch('/product/:id')
  const currentProductId = productMatch?.params?.id
    ? Number(productMatch.params.id)
    : undefined
  const activeProductId =
    currentProductId && Number.isFinite(currentProductId)
      ? currentProductId
      : undefined

  const scrollRef = useRef<HTMLDivElement | null>(null)

  const isVisible = isPageMode || open

  useEffect(() => {
    if (!isVisible || statusInfo) return
    aiApi
      .getStatus()
      .then(setStatusInfo)
      .catch(() => {})
  }, [isVisible, statusInfo])

  useEffect(() => {
    if (!isVisible) return
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages, isVisible, loading])

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim()
    if (!text || loading) return

    const userMsg: ChatMessageItem = {
      id: nextMsgId('user'),
      role: 'user',
      text,
    }

    const history = messages
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }))

    setMessages((prev) => [...prev, userMsg])
    if (!rawText) setInput('')
    setLoading(true)

    try {
      const res = await aiApi.sendChatMessage(text, activeProductId, 4, history)
      const assistantMsg: ChatMessageItem = {
        id: nextMsgId('ai'),
        role: 'assistant',
        text: res.reply,
        suggestedProducts: res.suggested_products,
        sizeAdvice: res.size_advice,
        parsed: res.parsed,
      }
      setMessages((prev) => [...prev, assistantMsg])
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId('err'),
          role: 'assistant',
          text: 'Hiện chưa kết nối được tới máy chủ AI. Bạn vui lòng thử lại sau ít giây nhé!',
          isError: true,
        },
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setMessages([createWelcomeMessage()])
  }

  return (
    <div
      className={
        isPageMode
          ? 'w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 md:py-10'
          : 'fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-50 flex flex-col items-end'
      }
    >
      {isVisible && (
        <div
          className={
            isPageMode
              ? 'flex h-[calc(100vh-210px)] min-h-[520px] w-full flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm'
              : 'max-sm:fixed max-sm:inset-3 max-sm:z-50 max-sm:mb-0 max-sm:h-auto max-sm:max-h-none max-sm:w-auto sm:mb-3 flex h-[540px] max-h-[calc(100vh-100px)] w-[370px] sm:w-[400px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl'
          }
          role={isPageMode ? 'region' : 'dialog'}
          aria-label="Trợ lý Thời trang AI MUJI"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-gray-100 bg-[#7f0019] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15">
                <Sparkles size={16} />
              </div>
              <div>
                <h3 className="text-sm font-medium leading-tight">
                  MUJI AI Stylist
                </h3>
                <p className="text-[10px] text-white/80">
                  {statusInfo?.ollama_online && statusInfo?.model_ready
                    ? `Local ${statusInfo.configured_model} · RAG sẵn sàng`
                    : 'Tư vấn kho thực tế & chọn Size'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleReset}
                title="Làm mới cuộc trò chuyện"
                className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
              >
                <RotateCcw size={15} />
              </button>
              {!isPageMode && (
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng chat"
                  className="rounded-lg p-1.5 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
                >
                  <X size={17} />
                </button>
              )}
            </div>
          </div>

          {/* Danh sách tin nhắn */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto bg-white p-3.5"
          >
            {messages.map((msg) => (
              <ChatMessage
                key={msg.id}
                message={msg}
                onNavigateProduct={() => {
                  if (window.innerWidth < 640) setOpen(false)
                }}
              />
            ))}

            {messages.length === 1 && !loading && (
              <div className="pt-1">
                <p className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-gray-400">
                  Gợi ý hỏi nhanh
                </p>
                <div className="flex flex-col gap-1.5">
                  {SAMPLE_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void handleSend(prompt)}
                      className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-left text-[11px] text-gray-700 transition-colors hover:border-[#7f0019] hover:bg-[#fff0f3] hover:text-[#7f0019]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 text-xs text-gray-500">
                <Loader2 size={14} className="animate-spin text-[#7f0019]" />
                <span>AI đang phân tích &amp; kiểm tra tồn kho...</span>
              </div>
            )}
          </div>

          {/* Thanh nhập tin nhắn */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSend()
            }}
            className="flex items-center gap-2 border-t border-gray-100 bg-gray-50/70 p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                activeProductId
                  ? 'Hỏi về sản phẩm này hoặc chiều cao/cân nặng...'
                  : 'Nhập nhu cầu, chất liệu, chiều cao/cân nặng...'
              }
              disabled={loading}
              className="flex-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 outline-none focus:border-[#7f0019]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7f0019] text-white transition-colors hover:bg-[#5c0013] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      {/* Nút mở Widget nổi */}
      {!isPageMode && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full bg-[#7f0019] px-4 py-3 text-xs font-medium text-white shadow-lg transition-transform hover:scale-[1.03] hover:bg-[#5c0013]"
        >
          {open ? <X size={16} /> : <MessageSquare size={16} />}
          <span>{open ? 'Thu gọn AI' : 'AI Stylist'}</span>
        </button>
      )}
    </div>
  )
}
