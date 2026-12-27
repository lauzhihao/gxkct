/**
 * 会话管理工具函数
 *
 * 处理 AI 助手会话的创建、加载、索引管理、存储和画布布局偏好
 */

import type { ChatMessage } from "@/types/ai-assistant"
import { getStoredAuthUser } from "@/lib/api/auth-config"
import { STORAGE_KEYS } from "./api-config"

/** 欢迎消息 ID 常量 */
export const WELCOME_MESSAGE_ID = "welcome"

const MAX_SESSIONS = 30
const TITLE_MAX_LENGTH = 26
const CANVAS_CONTENT_KEY_PREFIX = "ai-canvas-content_"
const CANVAS_OSS_KEY_PREFIX = "ai-canvas-oss-key_"
const DEFAULT_CANVAS_LAYOUT: "horizontal" | "vertical" = "horizontal"

export interface ChatSessionMeta {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  messageCount: number
  hasCanvas: boolean
  isCourseDetailSession?: boolean
}

/**
 * 创建默认欢迎消息
 */
export function createWelcomeMessage(): ChatMessage {
  return {
    id: WELCOME_MESSAGE_ID,
    role: "assistant",
    content: "你好，我是课程通 AI 助理，可协助分析课程结构、设计或优化教学方案，也可查询教学数据。",
    timestamp: Date.now(),
  }
}

/**
 * 生成新的会话 ID
 * 格式：毫秒时间戳 + 随机字符串
 */
export function generateSessionId(): string {
  return `${Date.now()}${Math.random().toString(36).slice(2, 9)}`
}

function getSessionsIndexKey(userId?: number | string | null): string {
  const rawScope = userId ?? getStoredAuthUser()?.id
  const scope =
    rawScope !== undefined && rawScope !== null && String(rawScope).trim() !== ""
      ? String(rawScope).trim()
      : "anon"
  return `${STORAGE_KEYS.SESSIONS_INDEX_PREFIX}_${scope}`
}

function getSessionMessagesKey(sessionId: string): string {
  return `${STORAGE_KEYS.SESSION_MESSAGES_PREFIX}_${sessionId}`
}

function sanitizeMessages(messages: ChatMessage[], warnOnDuplicate = false): ChatMessage[] {
  const validMessages = messages.filter((m) => !m.isStreaming)
  const seenIds = new Set<string>()
  return validMessages.filter((m) => {
    if (seenIds.has(m.id)) {
      if (warnOnDuplicate) {
        console.warn("[会话加载] 检测到重复消息ID，已过滤:", m.id)
      }
      return false
    }
    seenIds.add(m.id)
    return true
  })
}

function hasCanvasInStorage(sessionId: string): boolean {
  if (typeof window === "undefined" || !sessionId) return false
  try {
    const raw = localStorage.getItem(`${CANVAS_CONTENT_KEY_PREFIX}${sessionId}`)
    if (!raw) return false
    const parsed = JSON.parse(raw) as {
      elements?: unknown[]
      edges?: unknown[]
      specialComponents?: Record<string, unknown>
    }
    const hasElements = Array.isArray(parsed.elements) && parsed.elements.length > 0
    const hasEdges = Array.isArray(parsed.edges) && parsed.edges.length > 0
    const hasSpecial =
      !!parsed.specialComponents &&
      typeof parsed.specialComponents === "object" &&
      Object.keys(parsed.specialComponents).length > 0
    return hasElements || hasEdges || hasSpecial
  } catch {
    return false
  }
}

function shouldKeepInIndex(validMessages: ChatMessage[], hasCanvas: boolean): boolean {
  return hasCanvas === true || validMessages.some((m) => m.role === "user") || validMessages.length > 1
}

function removeSessionStorageKeys(sessionId: string): void {
  try {
    localStorage.removeItem(getSessionMessagesKey(sessionId))
    localStorage.removeItem(`${CANVAS_CONTENT_KEY_PREFIX}${sessionId}`)
    localStorage.removeItem(`${CANVAS_OSS_KEY_PREFIX}${sessionId}`)
  } catch (error) {
    console.error("清理会话缓存键失败", error)
  }
}

function isQuotaExceededError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false
  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22
  )
}

function writeSessionsIndex(indexKey: string, sessions: ChatSessionMeta[]): void {
  localStorage.setItem(indexKey, JSON.stringify(sessions))
}

function setItemWithQuotaRetry(
  key: string,
  value: string,
  options?: { protectedSessionId?: string; userId?: number | string | null },
): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch (error) {
    if (!isQuotaExceededError(error)) {
      console.error("写入 localStorage 失败", error)
      return false
    }

    const indexKey = getSessionsIndexKey(options?.userId)
    const activeSessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
    const evictable = [...listSessionsFromStorage(options?.userId)]
      .sort((a, b) => a.updatedAt - b.updatedAt)
      .filter(
        (item) =>
          item.id !== options?.protectedSessionId &&
          item.id !== activeSessionId,
      )

    let remaining = listSessionsFromStorage(options?.userId)
    for (const candidate of evictable) {
      removeSessionStorageKeys(candidate.id)
      remaining = remaining.filter((item) => item.id !== candidate.id)
      try {
        writeSessionsIndex(indexKey, remaining)
      } catch {
        // 继续驱逐更早的会话释放空间
      }
      try {
        localStorage.setItem(key, value)
        return true
      } catch (retryError) {
        if (!isQuotaExceededError(retryError)) {
          console.error("写入 localStorage 失败", retryError)
          return false
        }
      }
    }

    console.error("localStorage 存储空间不足，无法保存:", key)
    return false
  }
}

function parseMessagesJson(raw: string | null, warnOnDuplicate = false): ChatMessage[] | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return null
    const uniqueMessages = sanitizeMessages(parsed as ChatMessage[], warnOnDuplicate)
    return uniqueMessages.length > 0 ? uniqueMessages : null
  } catch (error) {
    console.error("解析会话消息失败", error)
    return null
  }
}

function isValidSessionMeta(value: unknown): value is ChatSessionMeta {
  if (!value || typeof value !== "object") return false
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.title === "string" &&
    typeof candidate.createdAt === "number" &&
    Number.isFinite(candidate.createdAt) &&
    typeof candidate.updatedAt === "number" &&
    Number.isFinite(candidate.updatedAt) &&
    typeof candidate.messageCount === "number" &&
    Number.isFinite(candidate.messageCount) &&
    typeof candidate.hasCanvas === "boolean"
  )
}

function deriveTimestampFromMessages(messages: ChatMessage[], fallback: number): number {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const ts = messages[i]?.timestamp
    if (typeof ts === "number" && Number.isFinite(ts) && ts > 0) {
      return ts
    }
  }
  return fallback
}

/**
 * 推导会话标题
 */
export function deriveSessionTitle(
  messages: ChatMessage[],
  options?: { courseName?: string | null; hasCanvas?: boolean },
): string {
  const courseName = options?.courseName?.trim()
  if (courseName) {
    return courseName
  }

  const firstUserMessage = messages.find((m) => m.role === "user")
  const normalizedContent = firstUserMessage?.content
    ? firstUserMessage.content.replace(/\s+/g, " ").trim()
    : ""
  if (normalizedContent) {
    return normalizedContent.length > TITLE_MAX_LENGTH
      ? `${normalizedContent.slice(0, TITLE_MAX_LENGTH)}…`
      : normalizedContent
  }

  const attachmentName = firstUserMessage?.attachment?.name?.trim()
  if (attachmentName) {
    return attachmentName
  }

  return options?.hasCanvas ? "未命名课程设计" : "新会话"
}

/**
 * 列出当前作用域下的会话索引（按 updatedAt 倒序）
 */
export function listSessionsFromStorage(userId?: number | string | null): ChatSessionMeta[] {
  if (typeof window === "undefined") return []

  try {
    const raw = localStorage.getItem(getSessionsIndexKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(isValidSessionMeta)
      .sort((a, b) => b.updatedAt - a.updatedAt)
  } catch (error) {
    console.error("读取会话索引失败", error)
    return []
  }
}

/**
 * 按会话 ID 读取消息与索引元数据
 */
export function loadSessionByIdFromStorage(
  sessionId: string,
  userId?: number | string | null,
): { sessionId: string; messages: ChatMessage[]; meta: ChatSessionMeta | null } | null {
  if (typeof window === "undefined" || !sessionId) return null

  const meta = listSessionsFromStorage(userId).find((item) => item.id === sessionId) ?? null
  const perSessionMessages = parseMessagesJson(
    localStorage.getItem(getSessionMessagesKey(sessionId)),
    true,
  )
  if (perSessionMessages) {
    return { sessionId, messages: perSessionMessages, meta }
  }

  // 兼容旧版仅存于 active STORAGE_KEYS.MESSAGES 的会话
  if (localStorage.getItem(STORAGE_KEYS.SESSION_ID) === sessionId) {
    const legacyMessages = parseMessagesJson(localStorage.getItem(STORAGE_KEYS.MESSAGES), true)
    if (legacyMessages) {
      return { sessionId, messages: legacyMessages, meta }
    }
  }

  return null
}

/**
 * 新增或更新会话索引及独立消息存储
 */
export function upsertSessionInStorage(params: {
  sessionId: string
  messages: ChatMessage[]
  hasCanvas?: boolean
  courseName?: string | null
  isCourseDetailSession?: boolean
  touchUpdatedAt?: boolean
  userId?: number | string | null
}): ChatSessionMeta[] {
  if (typeof window === "undefined" || !params.sessionId) return []

  const {
    sessionId,
    messages,
    hasCanvas,
    courseName,
    isCourseDetailSession,
    touchUpdatedAt,
    userId,
  } = params

  const indexKey = getSessionsIndexKey(userId)
  const messagesKey = getSessionMessagesKey(sessionId)
  const validMessages = sanitizeMessages(messages)
  const currentList = listSessionsFromStorage(userId)
  const existing = currentList.find((item) => item.id === sessionId)
  const effectiveHasCanvas =
    hasCanvas ?? (existing?.hasCanvas || hasCanvasInStorage(sessionId))

  if (!shouldKeepInIndex(validMessages, effectiveHasCanvas)) {
    if (existing) {
      const filtered = currentList.filter((item) => item.id !== sessionId)
      setItemWithQuotaRetry(indexKey, JSON.stringify(filtered), { userId })
      return filtered
    }
    return currentList
  }

  const derivedTitle = deriveSessionTitle(validMessages, {
    courseName,
    hasCanvas: effectiveHasCanvas,
  })
  const isGenericDerivedTitle = derivedTitle === "新会话" || derivedTitle === "未命名课程设计"
  const nextTitle =
    !courseName?.trim() && existing?.title && isGenericDerivedTitle
      ? existing.title
      : derivedTitle

  const nextIsCourseDetailSession =
    isCourseDetailSession ?? existing?.isCourseDetailSession
  const nextMessagesRaw = JSON.stringify(validMessages)
  const prevMessagesRaw = localStorage.getItem(messagesKey)

  const now = Date.now()
  let nextCreatedAt: number
  let nextUpdatedAt: number

  if (!existing) {
    const derivedTs =
      touchUpdatedAt === false ? deriveTimestampFromMessages(validMessages, now) : now
    nextCreatedAt = derivedTs
    nextUpdatedAt = derivedTs
  } else {
    const contentChanged =
      existing.messageCount !== validMessages.length ||
      existing.title !== nextTitle ||
      existing.hasCanvas !== effectiveHasCanvas ||
      Boolean(existing.isCourseDetailSession) !== Boolean(nextIsCourseDetailSession) ||
      (prevMessagesRaw !== null && prevMessagesRaw !== nextMessagesRaw)

    const shouldBump = touchUpdatedAt !== false && contentChanged
    nextCreatedAt = existing.createdAt
    nextUpdatedAt = shouldBump ? now : existing.updatedAt
  }

  if (prevMessagesRaw !== nextMessagesRaw) {
    setItemWithQuotaRetry(messagesKey, nextMessagesRaw, {
      protectedSessionId: sessionId,
      userId,
    })
  }

  const nextMeta: ChatSessionMeta = {
    id: sessionId,
    title: nextTitle,
    createdAt: nextCreatedAt,
    updatedAt: nextUpdatedAt,
    messageCount: validMessages.length,
    hasCanvas: effectiveHasCanvas,
    ...(nextIsCourseDetailSession !== undefined
      ? { isCourseDetailSession: nextIsCourseDetailSession }
      : {}),
  }

  const merged = [nextMeta, ...currentList.filter((item) => item.id !== sessionId)].sort(
    (a, b) => b.updatedAt - a.updatedAt,
  )

  const activeSessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
  while (merged.length > MAX_SESSIONS) {
    let evictIndex = -1
    for (let i = merged.length - 1; i >= 0; i -= 1) {
      const candidateId = merged[i].id
      if (candidateId !== sessionId && candidateId !== activeSessionId) {
        evictIndex = i
        break
      }
    }
    if (evictIndex === -1) break
    const [evicted] = merged.splice(evictIndex, 1)
    removeSessionStorageKeys(evicted.id)
  }

  setItemWithQuotaRetry(indexKey, JSON.stringify(merged), {
    protectedSessionId: sessionId,
    userId,
  })

  return merged
}

/**
 * 删除指定会话及其消息、画布持久化数据
 */
export function deleteSessionFromStorage(
  sessionId: string,
  userId?: number | string | null,
): ChatSessionMeta[] {
  if (typeof window === "undefined" || !sessionId) return []

  const indexKey = getSessionsIndexKey(userId)
  const remaining = listSessionsFromStorage(userId).filter((item) => item.id !== sessionId)

  setItemWithQuotaRetry(indexKey, JSON.stringify(remaining), { userId })
  removeSessionStorageKeys(sessionId)

  try {
    if (localStorage.getItem(STORAGE_KEYS.SESSION_ID) === sessionId) {
      localStorage.removeItem(STORAGE_KEYS.SESSION_ID)
      localStorage.removeItem(STORAGE_KEYS.MESSAGES)
    }
  } catch (error) {
    console.error("清理当前会话键失败", error)
  }

  return remaining
}

/**
 * 清空当前作用域下的所有会话及关联消息、画布缓存
 */
export function clearAllSessionsFromStorage(userId?: number | string | null): void {
  if (typeof window === "undefined") return

  const indexKey = getSessionsIndexKey(userId)
  const sessions = listSessionsFromStorage(userId)
  sessions.forEach((item) => removeSessionStorageKeys(item.id))

  try {
    localStorage.removeItem(indexKey)
    localStorage.removeItem(STORAGE_KEYS.SESSION_ID)
    localStorage.removeItem(STORAGE_KEYS.MESSAGES)
  } catch (error) {
    console.error("清空全部会话失败", error)
  }
}

/**
 * 读取画布布局偏好
 */
export function loadCanvasLayoutPreference(): "horizontal" | "vertical" {
  if (typeof window === "undefined") return DEFAULT_CANVAS_LAYOUT
  try {
    const value = localStorage.getItem(STORAGE_KEYS.CANVAS_LAYOUT)
    if (value === "horizontal" || value === "vertical") {
      return value
    }
  } catch (error) {
    console.error("读取画布布局偏好失败", error)
  }
  return DEFAULT_CANVAS_LAYOUT
}

/**
 * 保存画布布局偏好
 */
export function saveCanvasLayoutPreference(mode: "horizontal" | "vertical"): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(STORAGE_KEYS.CANVAS_LAYOUT, mode)
  } catch (error) {
    console.error("保存画布布局偏好失败", error)
  }
}

/**
 * 从 localStorage 读取会话数据
 */
export function loadSessionFromStorage(): { sessionId: string; messages: ChatMessage[] } {
  if (typeof window === "undefined") {
    return { sessionId: generateSessionId(), messages: [createWelcomeMessage()] }
  }

  try {
    const storedSessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID)
    const storedMessages = localStorage.getItem(STORAGE_KEYS.MESSAGES)

    if (storedSessionId && storedMessages) {
      const uniqueMessages = parseMessagesJson(storedMessages, true)
      if (uniqueMessages && uniqueMessages.length > 0) {
        // 将旧版当前会话迁移到多会话索引中
        upsertSessionInStorage({
          sessionId: storedSessionId,
          messages: uniqueMessages,
          hasCanvas: hasCanvasInStorage(storedSessionId),
          touchUpdatedAt: false,
        })
        return { sessionId: storedSessionId, messages: uniqueMessages }
      }
    }
  } catch (error) {
    console.error("读取会话历史失败", error)
  }

  // 没有有效数据时，创建新会话
  const newSessionId = generateSessionId()
  const newMessages = [createWelcomeMessage()]
  saveSessionToStorage(newSessionId, newMessages)
  return { sessionId: newSessionId, messages: newMessages }
}

/**
 * 保存会话数据到 localStorage
 */
export function saveSessionToStorage(
  sessionId: string,
  messages: ChatMessage[],
  options?: { touchUpdatedAt?: boolean },
): void {
  if (typeof window === "undefined") return

  try {
    const messagesToSave = sanitizeMessages(messages)
    setItemWithQuotaRetry(STORAGE_KEYS.SESSION_ID, sessionId, {
      protectedSessionId: sessionId,
    })
    setItemWithQuotaRetry(STORAGE_KEYS.MESSAGES, JSON.stringify(messagesToSave), {
      protectedSessionId: sessionId,
    })
    upsertSessionInStorage({
      sessionId,
      messages: messagesToSave,
      ...(options?.touchUpdatedAt !== undefined
        ? { touchUpdatedAt: options.touchUpdatedAt }
        : {}),
    })
  } catch (error) {
    console.error("保存会话历史失败", error)
  }
}
