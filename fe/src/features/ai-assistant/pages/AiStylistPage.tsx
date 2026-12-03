import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp,
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useAuthStore } from '@/stores/authStore'
import { aiApi } from '../services/aiApi'
import type { AiStatusResponse } from '../types/ai.types'
import { ChatMessage } from '../components/ChatMessage'
import {
  createChatMessage,
  createEmptyThread,
  deriveThreadTitle,
  getStylistStorageKey,
  loadStylistThreads,
  saveStylistThreads,
  type AiConversationThread,
} from '../utils/chatStorage'

const SAMPLE_PROMPTS = [
  {
    title: 'Đồ ấm tránh len',
    prompt: 'Trời lạnh không mặc được đồ len, có gì ấm không?',
  },
  {
    title: 'Phối đồ đi làm',
    prompt: 'Mình cao 1m65 nặng 55kg tìm đồ đi làm tối giản',
  },
  {
    title: 'Đi chơi nhẹ nhàng',
    prompt: 'Tìm đồ đi chơi dễ thương nhưng đừng gợi cảm',
  },
  {
    title: 'Tư vấn theo ngân sách',
    prompt: 'Gợi ý áo sơ mi hoặc áo thun thoáng mát dưới 500k',
  },
]

function isSameLocalDay(tsA: number, tsB: number): boolean {
  const a = new Date(tsA)
  const b = new Date(tsB)
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function AiStylistPage() {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const storageKey = getStylistStorageKey(userId)

  const [threadsByScope, setThreadsByScope] = useState<{
    scope: string
    threads: AiConversationThread[]
    activeId: string
  }>(() => {
    const saved = loadStylistThreads(storageKey)
    if (saved.length > 0) {
      return { scope: storageKey, threads: saved, activeId: saved[0].id }
    }
    const fresh = createEmptyThread()
    return { scope: storageKey, threads: [fresh], activeId: fresh.id }
  })

  // Đồng bộ khi đổi tài khoản đăng nhập/đăng xuất
  const currentScopeState = useMemo(() => {
    if (threadsByScope.scope === storageKey) return threadsByScope
    const saved = loadStylistThreads(storageKey)
    if (saved.length > 0) {
      return { scope: storageKey, threads: saved, activeId: saved[0].id }
    }
    const fresh = createEmptyThread()
    return { scope: storageKey, threads: [fresh], activeId: fresh.id }
  }, [storageKey, threadsByScope])

  const threads = currentScopeState.threads
  const activeThreadId = currentScopeState.activeId

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? threads[0] ?? null,
    [threads, activeThreadId]
  )

  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusInfo, setStatusInfo] = useState<AiStatusResponse | null>(null)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  const scrollRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)

  const commitThreads = (nextThreads: AiConversationThread[], nextActiveId: string) => {
    saveStylistThreads(storageKey, nextThreads)
    setThreadsByScope({
      scope: storageKey,
      threads: nextThreads,
      activeId: nextActiveId,
    })
  }

  useEffect(() => {
    aiApi
      .getStatus()
      .then(setStatusInfo)
      .catch(() => {})
  }, [])

  useEffect(() => {
    const el = scrollRef.current
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  }, [activeThread?.messages.length, loading, activeThreadId])

  useEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 168)}px`
  }, [input])

  const handleNewChat = () => {
    // Nếu cuộc trò chuyện hiện tại đang trống, giữ nguyên và focus vào ô nhập
    if (activeThread && activeThread.messages.length === 0) {
      setMobileSidebarOpen(false)
      textareaRef.current?.focus()
      return
    }
    const fresh = createEmptyThread()
    const nonEmpty = threads.filter((t) => t.messages.length > 0)
    commitThreads([fresh, ...nonEmpty], fresh.id)
    setInput('')
    setMobileSidebarOpen(false)
    setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const handleSelectThread = (threadId: string) => {
    if (loading) return
    commitThreads(threads, threadId)
    setMobileSidebarOpen(false)
  }

  const handleDeleteThread = (threadId: string) => {
    const remaining = threads.filter((t) => t.id !== threadId)
    if (remaining.length === 0) {
      const fresh = createEmptyThread()
      commitThreads([fresh], fresh.id)
      return
    }
    const nextActive =
      activeThreadId === threadId ? remaining[0].id : activeThreadId
    commitThreads(remaining, nextActive)
  }

  const handleClearAll = () => {
    const fresh = createEmptyThread()
    commitThreads([fresh], fresh.id)
    setMobileSidebarOpen(false)
  }

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim()
    if (!text || loading || !activeThread) return

    const targetId = activeThread.id
    const userMsg = createChatMessage('user', {
      role: 'user',
      text,
    })

    const history = activeThread.messages
      .filter((m) => !m.isError)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.text }))

    const nextMessagesWithUser = [...activeThread.messages, userMsg]
    const nextTitle =
      activeThread.messages.length === 0
        ? deriveThreadTitle(text)
        : activeThread.title

    const updatedWithUser = threads
      .map((t) =>
        t.id === targetId
          ? {
              ...t,
              title: nextTitle,
              updatedAt: userMsg.createdAt ?? 0,
              messages: nextMessagesWithUser,
            }
          : t
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)

    commitThreads(updatedWithUser, targetId)
    if (!rawText) setInput('')
    setLoading(true)

    try {
      const res = await aiApi.sendChatMessage(text, undefined, 4, history)
      const assistantMsg = createChatMessage('ai', {
        role: 'assistant',
        text: res.reply,
        suggestedProducts: res.suggested_products,
        sizeAdvice: res.size_advice,
        parsed: res.parsed,
      })
      const updatedWithReply = updatedWithUser.map((t) =>
        t.id === targetId
          ? {
              ...t,
              updatedAt: assistantMsg.createdAt ?? 0,
              messages: [...nextMessagesWithUser, assistantMsg],
            }
          : t
      )
      commitThreads(updatedWithReply, targetId)
    } catch {
      const errMsg = createChatMessage('err', {
        role: 'assistant',
        text: 'Hiện chưa kết nối được tới máy chủ AI. Bạn vui lòng thử lại sau ít giây nhé!',
        isError: true,
      })
      const updatedWithError = updatedWithUser.map((t) =>
        t.id === targetId
          ? {
              ...t,
              updatedAt: errMsg.createdAt ?? 0,
              messages: [...nextMessagesWithUser, errMsg],
            }
          : t
      )
      commitThreads(updatedWithError, targetId)
    } finally {
      setLoading(false)
    }
  }

  const nowTs = activeThread?.updatedAt ?? threads[0]?.updatedAt ?? 0
  const savedThreads = threads.filter((t) => t.messages.length > 0)
  const todayThreads = savedThreads.filter((t) => isSameLocalDay(t.updatedAt, nowTs))
  const olderThreads = savedThreads.filter((t) => !isSameLocalDay(t.updatedAt, nowTs))

  const renderThreadItem = (thread: AiConversationThread) => {
    const isActive = thread.id === activeThread?.id
    return (
      <div
        key={thread.id}
        className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
          isActive
            ? 'bg-white font-medium text-gray-900 shadow-xs border border-gray-200/80'
            : 'text-gray-600 hover:bg-gray-200/60 hover:text-gray-900'
        }`}
      >
        <button
          type="button"
          onClick={() => handleSelectThread(thread.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <MessageSquare
            size={14}
            className={`shrink-0 ${isActive ? 'text-[#7f0019]' : 'text-gray-400'}`}
          />
          <span className="truncate">{thread.title}</span>
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            handleDeleteThread(thread.id)
          }}
          aria-label={`Xóa cuộc trò chuyện ${thread.title}`}
          title="Xóa cuộc trò chuyện"
          className="shrink-0 rounded p-1 text-gray-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
        >
          <Trash2 size={13} />
        </button>
      </div>
    )
  }

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#f7f7f5]">
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex flex-1 items-center gap-2 rounded-lg border border-gray-200/90 bg-white px-3 py-2 text-xs font-medium text-gray-800 shadow-2xs transition-colors hover:border-[#7f0019]/50 hover:text-[#7f0019]"
        >
          <Plus size={15} className="text-[#7f0019]" />
          <span>Cuộc trò chuyện mới</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setDesktopSidebarOpen(false)
            setMobileSidebarOpen(false)
          }}
          aria-label="Thu gọn thanh lịch sử"
          title="Thu gọn thanh lịch sử"
          className="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-gray-900"
        >
          <PanelLeftClose size={16} />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-2.5 py-2">
        {savedThreads.length === 0 ? (
          <div className="px-2 py-6 text-center text-[11px] leading-relaxed text-gray-400">
            Các cuộc trò chuyện tư vấn phối đồ &amp; chọn size của bạn sẽ được tự động lưu tại đây.
          </div>
        ) : (
          <>
            {todayThreads.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Hôm nay
                </p>
                {todayThreads.map(renderThreadItem)}
              </div>
            )}
            {olderThreads.length > 0 && (
              <div className="space-y-1">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                  Trước đó
                </p>
                {olderThreads.map(renderThreadItem)}
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-gray-200/80 px-3 py-2.5 space-y-2">
        {savedThreads.length > 0 && (
          <button
            type="button"
            onClick={handleClearAll}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-medium text-gray-500 transition-colors hover:bg-gray-200/70 hover:text-red-600"
          >
            <Trash2 size={12} /> Xóa tất cả lịch sử
          </button>
        )}
        <div className="flex items-center gap-2 rounded-lg bg-white/80 px-2.5 py-2 border border-gray-200/60">
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${
              statusInfo?.ollama_online && statusInfo?.model_ready
                ? 'bg-emerald-500'
                : 'bg-[#7f0019]'
            }`}
          />
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-gray-800">
              MUJI AI Stylist
            </p>
            <p className="truncate text-[10px] text-gray-400">
              {statusInfo?.ollama_online && statusInfo?.model_ready
                ? `${statusInfo.configured_model} · RAG sẵn sàng`
                : 'Kho thực tế & Bảng size'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )

  const messages = activeThread?.messages ?? []
  const isEmptyThread = messages.length === 0

  return (
    <div className="relative flex h-[calc(100vh-92px)] min-h-[540px] w-full overflow-hidden bg-white">
      {/* Sidebar Desktop */}
      {desktopSidebarOpen && (
        <aside
          aria-label="Lịch sử trò chuyện AI Stylist"
          className="hidden md:block w-[272px] shrink-0 border-r border-gray-200/80 h-full"
        >
          {renderSidebarContent()}
        </aside>
      )}

      {/* Sidebar Drawer Mobile */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/35"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[82vw] border-r border-gray-200 bg-[#f7f7f5] shadow-xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Khung trò chuyện chính kiểu ChatGPT */}
      <section className="flex min-w-0 flex-1 flex-col bg-white h-full">
        {/* Top bar tối giản */}
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-gray-100 px-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSidebarOpen(true)
                } else {
                  setDesktopSidebarOpen((v) => !v)
                }
              }}
              aria-label="Mở thanh lịch sử trò chuyện"
              className={`rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 ${
                desktopSidebarOpen ? 'md:hidden' : ''
              }`}
            >
              <PanelLeftOpen size={18} />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#7f0019]/10 text-[#7f0019]">
                <Sparkles size={13} />
              </span>
              <span className="truncate text-sm font-medium text-gray-800">
                {isEmptyThread ? 'MUJI AI Stylist' : activeThread?.title}
              </span>
            </div>
          </div>
        </header>

        {/* Nội dung hội thoại */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          {isEmptyThread ? (
            <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center px-4 py-10">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7f0019]/15 bg-[#7f0019]/10 text-[#7f0019]">
                <Sparkles size={22} />
              </div>
              <h1 className="text-center text-2xl sm:text-3xl font-light text-gray-900 tracking-tight">
                Hôm nay bạn muốn tìm phong cách gì?
              </h1>
              <p className="mt-2 max-w-lg text-center text-xs sm:text-sm text-gray-500 leading-relaxed">
                Mô tả hoàn cảnh mặc, chất liệu mong muốn, ngân sách hoặc chiều cao/cân nặng để MUJI AI gợi ý đúng sản phẩm còn hàng &amp; size phù hợp.
              </p>

              <div className="mt-8 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SAMPLE_PROMPTS.map((item) => (
                  <button
                    key={item.prompt}
                    type="button"
                    onClick={() => void handleSend(item.prompt)}
                    className="group rounded-xl border border-gray-200 bg-[#fafaf9] p-3.5 text-left transition-all hover:border-[#7f0019]/60 hover:bg-white hover:shadow-xs"
                  >
                    <p className="text-xs font-semibold text-gray-800 group-hover:text-[#7f0019]">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      {item.prompt}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto w-full max-w-3xl space-y-6 px-4 sm:px-6 py-6">
              {messages.map((msg) => (
                <ChatMessage key={msg.id} message={msg} variant="workspace" />
              ))}

              {loading && (
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7f0019]/20 bg-[#7f0019]/10 text-[#7f0019]">
                    <Loader2 size={15} className="animate-spin" />
                  </div>
                  <div className="pt-1.5 text-sm text-gray-500">
                    AI đang phân tích nhu cầu &amp; kiểm tra tồn kho thực tế...
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Thanh nhập liệu cố định ở đáy (kiểu ChatGPT) */}
        <div className="shrink-0 bg-gradient-to-t from-white via-white to-white/80 px-4 pt-2 pb-4">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleSend()
            }}
            className="mx-auto flex w-full max-w-3xl items-end gap-2 rounded-2xl border border-gray-300 bg-white px-3.5 py-2.5 shadow-sm transition-all focus-within:border-gray-900 focus-within:shadow-md"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void handleSend()
                }
              }}
              placeholder="Nhắn cho MUJI AI Stylist (VD: Cao 1m68 nặng 58kg, tìm áo đi làm thoáng mát)..."
              disabled={loading}
              className="max-h-40 flex-1 resize-none bg-transparent py-1 text-sm text-gray-900 placeholder:text-gray-400 outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Gửi tin nhắn"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7f0019] text-white transition-colors hover:bg-[#5c0013] disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
            >
              <ArrowUp size={17} />
            </button>
          </form>
          <p className="mt-1.5 text-center text-[10px] text-gray-400">
            Enter để gửi · Shift + Enter để xuống dòng · Gợi ý dựa trên tồn kho &amp; bảng size thực tế của MUJI
          </p>
        </div>
      </section>
    </div>
  )
}
