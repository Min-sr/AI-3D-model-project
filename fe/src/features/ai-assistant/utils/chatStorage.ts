import type { ChatMessageItem } from '../types/ai.types'

export interface AiConversationThread {
  id: string
  title: string
  updatedAt: number
  messages: ChatMessageItem[]
}

const MAX_SAVED_THREADS = 30

export function getStylistStorageKey(userId?: string | number | null): string {
  return userId !== null && userId !== undefined && userId !== ''
    ? `muji_ai_stylist_threads_u${userId}_v1`
    : 'muji_ai_stylist_threads_guest_v1'
}

export function createThreadId(): string {
  return `conv-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function createChatMessage(
  prefix: string,
  payload: Omit<ChatMessageItem, 'id' | 'createdAt'>
): ChatMessageItem {
  return {
    ...payload,
    id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  }
}

export function createEmptyThread(): AiConversationThread {
  return {
    id: createThreadId(),
    title: 'Cuộc trò chuyện mới',
    updatedAt: Date.now(),
    messages: [],
  }
}

export function deriveThreadTitle(firstUserMessage: string): string {
  const clean = firstUserMessage.replace(/\s+/g, ' ').trim()
  if (!clean) return 'Cuộc trò chuyện mới'
  return clean.length > 44 ? `${clean.slice(0, 44).trim()}…` : clean
}

export function loadStylistThreads(storageKey: string): AiConversationThread[] {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is AiConversationThread =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.title === 'string' &&
          typeof item.updatedAt === 'number' &&
          Array.isArray(item.messages)
      )
      .slice(0, MAX_SAVED_THREADS)
  } catch {
    return []
  }
}

export function saveStylistThreads(
  storageKey: string,
  threads: AiConversationThread[]
): void {
  try {
    const nonEmpty = threads
      .filter((t) => t.messages.length > 0)
      .slice(0, MAX_SAVED_THREADS)
    window.localStorage.setItem(storageKey, JSON.stringify(nonEmpty))
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage hoặc đầy bộ nhớ
  }
}
