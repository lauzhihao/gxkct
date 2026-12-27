"use client"

import "./ai-assistant.css"
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from "react"
import Image from "next/image"
import { ArrowDown, Copy, Check, FileText, X, Maximize2, Minimize2, MessageSquare, Workflow } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle } from "@/shared/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import { AiCanvasPanel } from "./ai-canvas-panel"
import {
  CanvasAction,
  CanvasComponentType,
  ProcessingEventMessage,
  ProgressEventMessage,
  StatusEventMessage,
  ObjectiveCardData,
  ChapterCardData,
  CoursePointCardData,
  KsaItemData,
  RegenerateTag,
  CourseInfoData,
  GenerationSummaryEventMessage,
  ErrorEventMessage,
} from "./canvas-elements"
import { FlowNodeType, getNodeColorConfig } from "./flow/utils/types"
import type { CanvasLayoutMode } from "./flow/utils/canvas-layout"
import { useCanvasElements } from "@/shared/hooks/use-canvas-elements"
import { useCanvasPersistence } from "@/shared/hooks/use-canvas-persistence"
import { useSSEStream } from "@/shared/hooks/use-sse-stream"
import { useFileDrag } from "@/shared/hooks/use-file-drag"
import { canvasApi } from "@/lib/api/canvas-api"
import { getStoredAuthUser, getStoredSemesterContext, type AuthUser } from "@/lib/api/auth-config"
import { toast } from "sonner"
import { ScrollArea } from "@/shared/components/ui/scroll-area"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/shared/components/ui/breadcrumb"
import type { ChatMessage, MessageAttachment, AiAssistantDrawerProps, FillProgress, FillProgressType, QueryResultPayload } from "@/types/ai-assistant"
import {
  AI_API_CONFIG,
  STORAGE_KEYS,
  TOOL_NAME_MAP,
  getAIRequestUrl,
  buildAIAuthHeaders,
  buildAIRequest,
  type AIRequestPayload,
} from "./ai-assistant/api-config"
import {
  createMessagePair,
  createMessageCommitter,
  canStartAIRequest,
  createLinkedElementMessage,
  ELEMENT_TYPE_TITLES,
  getElementDisplayTitle,
} from "./ai-assistant/message-utils"
import {
  createWelcomeMessage,
  deriveSessionTitle,
  generateSessionId,
  loadSessionFromStorage,
  saveSessionToStorage,
  listSessionsFromStorage,
  loadSessionByIdFromStorage,
  upsertSessionInStorage,
  deleteSessionFromStorage,
  clearAllSessionsFromStorage,
  loadCanvasLayoutPreference,
  saveCanvasLayoutPreference,
  type ChatSessionMeta,
} from "./ai-assistant/session-utils"
import { ChatMessageItem } from "./ai-assistant/chat-message-item"
import { ChatInputArea } from "./ai-assistant/chat-input-area"
import { AiAssistantSidebar } from "./ai-assistant/ai-assistant-sidebar"
import { useChunkedStreamingText } from "./ai-assistant/streaming-markdown"
import { useChatAutoScroll } from "./ai-assistant/use-chat-auto-scroll"
import {
  createConnectionMenuHandler,
  getChapterGenerationReadiness,
  getProjectMatrixGenerationReadiness,
} from "./ai-assistant/connection-menu-handlers"
import { GeminiDemoDrawer } from "./ai-assistant/gemini-demo-drawer"
import { useDebugMode } from "@/shared/hooks/use-debug-mode"
import type { CanvasElementData, CourseMatrixData } from "./canvas-elements/types"
import { getCourseMatrixObjectiveReferenceIssues } from "@/lib/utils/course-matrix-objective-references"

// CanvasComponentType 到 FlowNodeType 的映射（用于获取颜色配置）
const CANVAS_TO_FLOW_TYPE: Record<CanvasComponentType, string> = {
  [CanvasComponentType.SOURCE_DOCUMENT_PANEL]: "sourceDocumentPanel",
  [CanvasComponentType.SOURCE_DOCUMENT_CARD]: "sourceDocument",
  [CanvasComponentType.COURSE_INFO]: "courseInfo",
  [CanvasComponentType.OBJECTIVE_PANEL]: "objectivePanel",
  [CanvasComponentType.OBJECTIVE_CARD]: "objective",
  [CanvasComponentType.COURSE_POINT_PANEL]: "coursePointPanel",
  [CanvasComponentType.COURSE_POINT_CARD]: "coursePoint",
  [CanvasComponentType.CHAPTER_PANEL]: "chapterPanel",
  [CanvasComponentType.CHAPTER_CARD]: "chapter",
  [CanvasComponentType.KSA_PANEL]: "ksaPanel",
  [CanvasComponentType.KSA_ITEM]: "ksa",
  [CanvasComponentType.GRADUATION_SUPPORT]: "graduationSupportPanel",
  [CanvasComponentType.COURSE_MATRIX]: "courseMatrix",
  [CanvasComponentType.PROJECT_MATRIX_PANEL]: "projectMatrix",
  [CanvasComponentType.PROJECT_MATRIX]: "projectMatrix",
  [CanvasComponentType.COURSE_REPORT]: "courseReport",
}

const AI_ASSISTANT_LOGO_SRC =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAE4AAAAqCAMAAAAqEZ1jAAAAAXNSR0IArs4c6QAAAAlwSFlzAAAhOAAAITgBRZYxYAAAAKJQTFRFAAAAenb/RpP/k2j/XXf7cXX6P5z7i2n8W3j7ZHP7jmn9VID7Qpf8jWn8Xnr6iWr8YHb7i2n8RJb9dWz8WXr8mWj9RpP8W3n8bW/8l2j+QJz9Q5f9ToT8fWv9ZW/8lWj9VID8YnX7Pp79QZr9pWb+RJT8m2f9k2j9SYz8jWn9hmr8UIT8fmv8VX78Xnn7d2z8ZHT7WHr7bm77Xnb7Z3D7YHH7RJOQRAAAACJ0Uk5TABAgICAwQEBAWF5gZXBwgICbn5+fo7+/vsLP39/f3urv73XwOA8AAAKfSURBVHja7dbJcuIwFIXhIzCxMTMNcdwMDoMZY4NxeP9X66srEckYQlPVvcvPBhZ8dVSIAvz03xNV/Luq4Xq9Hgo8nfDqjXq97hS1yXZNhXg2Z3o+f1KnLqx62y17Pp5smp+158EUaW6I52rkxLF3eoNpt1Ne+bR+Fd8U5Oc8Px6P5M0Evgq11ytpy0jgbk6e5cSxd2pb7yKOikpTouWyhbsNMsnpefZpOzsCI7c8brkM74/LqFSC7HkwVTu9lsB14ZJy745LlDdV5+3iQTXC7s9z3pNEggOh9s3woOFqJT2BmzUSLnMQEEeeh2+rkraiOrjZeL+XXEBwyp71Ybg+hWL+iltGt8ftKQI9QMzSlDxz9VofssIMdxitdJEvbo3jxqAGKXtt6N4OkpvgkmiFa50Ch1UU8zab/Ya4Br/IUnnewHCHg+FEh7/ExUIXdq+KG4N7z3hfzXDkaa5FmGpdMENrYWWjaoDrJtJLu4ajFFfbUduryN1ue4brb2KpjSvgvETe53R24U6Ggz+RYJnsCTMujmMJ9qELErkv9y7cyXAGtNCoI2Dqx9ymAl1bcYMLJ2NO5fZ2dmHLxiBGrJlxEAl7M1HkTFUzseeiWHOxYK+CrwLltRX3qTk7/4PbTXDdaBHLxytMdcllaaA56U1RSEyU56M0jotfYBLvynM091ni0GGtPO73nLkR7AaK6yqOKnG1g+wXrnqZz9nrw87bszdjjn/dDGffbgdX9YmT4HykaoLTp/UABGfyypx7a1yFNb0wpl7BddW8geSO5JU5TE63xhmOPb2uok8reN1Nrn4qjQNBlmfdvkB5beaoMgdP4LpFgbNuX3svtSwABoZ7WPOKa0Inxgl7DurMdfFXVV7savjK8WQ1/cz5+Q9e7A/jUZeiPQO0fwAAAABJRU5ErkJggg=="

const INDICATOR_DEFAULT_TEXT = "正在准备响应..."
const INDICATOR_UPDATE_THROTTLE_MS = 220
const SESSION_FORBIDDEN_ROTATE_MESSAGE =
  "当前会话归属已变更或登录已更新，已为您开启新会话，请重新发送。"

type IndicatorSource = "processing" | "status" | "thinking"
type ThinkingDisplayMode = "accumulate" | "latest"

const INDICATOR_SOURCE_PRIORITY: Record<IndicatorSource, number> = {
  processing: 3,
  status: 2,
  thinking: 1,
}

const PROCESSING_ACTION_ROUTE_MAP: Array<[string, FillProgressType]> = [
  ["course_points_", "coursePoints"],
  ["ksa_", "ksa"],
  ["chapter_", "chapters"],
  ["objective_", "objectives"],
  ["course_info_", "courseInfo"],
  ["project_matrix_", "projectMatrix"],
  ["course_matrix_", "matrix"],
  ["matrix_", "matrix"],
]

const PROGRESS_STAGE_ROUTE_MAP: Record<string, FillProgressType> = {
  fill_course_point_panel: "coursePoints",
  fill_ksa_panel: "ksa",
  fill_chapter_panel: "chapters",
  fill_objective_panel: "objectives",
  fill_course_info: "courseInfo",
  fill_project_matrix: "projectMatrix",
  fill_matrix: "matrix",
  fill_course_matrix: "matrix",
}

function formatSSEErrorMessage(error: ErrorEventMessage): string {
  const message = error.message || "服务出现异常，请稍后重试。"
  const chapterLabel = error.chapter_name
    || (typeof error.chapter_index === "number" ? `第${error.chapter_index}章` : "")
    || error.chapter_id

  if (!chapterLabel || message.includes(chapterLabel)) {
    return message
  }

  return `${chapterLabel}：${message}`
}

function appendSSEErrorMessage(messages: string[], error: ErrorEventMessage): string {
  const nextMessage = formatSSEErrorMessage(error)
  if (!messages.includes(nextMessage)) {
    messages.push(nextMessage)
  }

  const visibleMessages = messages.slice(0, 5)
  if (messages.length > visibleMessages.length) {
    visibleMessages.push(`另有 ${messages.length - visibleMessages.length} 个章节生成失败`)
  }
  return visibleMessages.join("\n")
}

function formatGenerationSummaryMessage(summary: GenerationSummaryEventMessage): string {
  const failureLabels = summary.failures
    .slice(0, 5)
    .map((failure) => {
      const chapterIndex = typeof failure.chapter_index === "number"
        ? `第${failure.chapter_index}章`
        : "未知章节"
      return failure.chapter_name
        ? `${chapterIndex}《${failure.chapter_name}》`
        : chapterIndex
    })
  const failureSuffix = failureLabels.length > 0
    ? `；失败章节：${failureLabels.join("、")}`
    : ""

  if (summary.status === "partial") {
    return `项目矩阵部分生成失败：${summary.generated}/${summary.total} 个章节成功，${summary.fallback} 个章节已创建空白模板${failureSuffix}`
  }
  if (summary.status === "failed") {
    return `项目矩阵生成失败：${summary.fallback} 个章节仅创建了空白模板，${summary.failed} 个章节未生成${failureSuffix}`
  }
  return "项目矩阵已自动填充任务目标和支撑关系"
}

function resolveFailedGenerationStatus(
  summary: GenerationSummaryEventMessage | null,
  errorType: string,
  generatedProjectMatrixCanvasCount: number,
): "partial" | "failed" {
  if (summary?.stage === "fill_project_matrix") {
    if (summary.status === "failed") return "failed"
    if (summary.status === "partial") return "partial"
  }

  if (errorType === "generation_failed") return "failed"
  if (errorType === "partial_generation") return "partial"

  return generatedProjectMatrixCanvasCount > 0 ? "partial" : "failed"
}

function isProjectMatrixFailureWarning(message: string): boolean {
  return (
    (message.includes("项目矩阵") && message.includes("失败"))
    || message.includes("空白模板")
  )
}

function hasGeneratedProjectMatrixContent(data: unknown): boolean {
  if (!data || typeof data !== "object") return false
  const matrix = data as {
    task_objectives?: unknown[]
    rows?: Array<{ objective_supports?: unknown[] }>
  }
  return (
    Array.isArray(matrix.task_objectives)
    && matrix.task_objectives.length > 0
    && Array.isArray(matrix.rows)
    && matrix.rows.length > 0
    && matrix.rows.every(
      (row) => Array.isArray(row.objective_supports) && row.objective_supports.length > 0,
    )
  )
}

function buildCanvasEventElementId(
  component: CanvasComponentType,
  data: unknown,
): string {
  if (
    component === CanvasComponentType.PROJECT_MATRIX
    || component === CanvasComponentType.PROJECT_MATRIX_PANEL
  ) {
    const chapterId = String(
      (data as { chapter_id?: string } | null)?.chapter_id || "",
    ).trim()
    if (chapterId) {
      // 同一批 SSE 事件可能在同一毫秒到达；章节 ID 才是多项目矩阵的稳定唯一键。
      return `${component}_${chapterId}`
    }
  }

  return `${component}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
}

type CourseCanvasSaveState = "unchanged" | "changed_unsaved" | "changed_saved"

const CANVAS_CHANGE_UI_ONLY_DATA_KEYS = new Set([
  "highlighted",
  "isDeleting",
  "onDelete",
  "selected",
  "isSelected",
  "isHovered",
  "isDragging",
  "dragging",
])

function normalizeCanvasDataForChangeSignature(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCanvasDataForChangeSignature(item))
  }

  if (!value || typeof value !== "object") {
    return value
  }

  const normalized: Record<string, unknown> = {}
  Object.keys(value as Record<string, unknown>)
    .sort()
    .forEach((key) => {
      if (CANVAS_CHANGE_UI_ONLY_DATA_KEYS.has(key)) return
      const currentValue = (value as Record<string, unknown>)[key]
      if (typeof currentValue === "function") return
      normalized[key] = normalizeCanvasDataForChangeSignature(currentValue)
    })

  return normalized
}

function normalizeIndicatorText(rawText: string | undefined): string {
  if (!rawText) return ""
  const normalized = rawText.replace(/\s+/g, " ").trim()
  if (!normalized) return ""
  return normalized.length > 34 ? `${normalized.slice(0, 34)}...` : normalized
}

function formatStatusIndicator(status: StatusEventMessage): string {
  const event = String(status.event ?? "")
  const node = String(status.node ?? "")
  const tool = status.tool?.trim()
  const displayName = tool ? (TOOL_NAME_MAP[tool] || "") : ""

  if (event === "call") {
    return displayName ? `正在调用 ${displayName}...` : "正在整理数据..."
  }
  if (event === "result") {
    return displayName ? `${displayName} 执行完成` : "数据整理完成"
  }
  if (node === "tools" && event === "start") {
    return "正在整理数据..."
  }
  if (node === "tools" && event === "end") {
    return "数据整理完成"
  }
  if (event === "start") {
    return "正在处理中..."
  }
  if (event === "end") {
    return "处理完成"
  }

  return "正在处理中..."
}

function formatProcessingIndicator(event: ProcessingEventMessage): string {
  const message = normalizeIndicatorText(event.message)
  if (message) return message

  if (event.stage === "preparing") return "正在准备课程生成..."
  if (event.stage === "generating") return "正在生成课程内容..."
  if (event.stage === "classified") return "正在分析画布内容..."

  return "正在处理中..."
}

function setLatestThinkingMessage(
  thinkingState: { mode: ThinkingDisplayMode; accumulated: string; latest: string },
  message: string,
  setStreamingThinking: (value: string) => void,
) {
  thinkingState.mode = "latest"
  thinkingState.latest = message
  setStreamingThinking(message)
}

function resolveFillProgressTypeFromProcessing(
  event: ProcessingEventMessage,
  fallbackType?: FillProgressType,
): FillProgressType | null {
  if (fallbackType) return fallbackType

  const action = String(event.detail?.action || "")
  for (const [prefix, type] of PROCESSING_ACTION_ROUTE_MAP) {
    if (action.startsWith(prefix)) {
      return type
    }
  }

  return null
}

function resolveFillProgressTypeFromProgress(
  progress: ProgressEventMessage,
  fallbackType?: FillProgressType,
): FillProgressType | null {
  if (fallbackType) return fallbackType
  return PROGRESS_STAGE_ROUTE_MAP[String(progress.stage || "")] || null
}

function extractCourseNameFromElements(elements: CanvasElementData[]): string | null {
  const courseInfo = elements.find((el) => el.type === CanvasComponentType.COURSE_INFO)
  const rawName = (courseInfo?.data as { name?: unknown } | undefined)?.name
  if (typeof rawName !== "string") return null
  const trimmed = rawName.trim()
  return trimmed || null
}

function resolveAIRequestContext(
  canvasOssKey?: string | null,
): Pick<AIRequestPayload, "collegeId" | "semesterId" | "activePage"> {
  const authUser = getStoredAuthUser()
  const semesterContext = getStoredSemesterContext()
  const collegeId =
    typeof authUser?.collegeId === "number" && Number.isFinite(authUser.collegeId)
      ? authUser.collegeId
      : null
  const rawSemesterId = semesterContext?.selectedSemesterId ?? semesterContext?.currentSemesterId ?? null
  const semesterId =
    typeof rawSemesterId === "number" && Number.isFinite(rawSemesterId)
      ? rawSemesterId
      : null
  const activePage = canvasOssKey
    ? "course_canvas"
    : typeof window !== "undefined"
      ? window.location.pathname
      : null

  return { collegeId, semesterId, activePage }
}

export function AiAssistantDrawer({
  open,
  onOpenChange,
  selectedNodeName,
  activeTabLabel,
  userName = "用户",
  treeData = null,
  initialCanvasData = null,
}: AiAssistantDrawerProps) {
  const showGeminiEntry = useDebugMode()
  const [isGeminiDemoOpen, setIsGeminiDemoOpen] = useState(false)
  const [inputMessage, setInputMessage] = useState("")
  const [isInputExpanded, setIsInputExpanded] = useState(false)
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false)
  const [isDrawerFullscreen, setIsDrawerFullscreen] = useState(false)
  const [isChatPaneCollapsed, setIsChatPaneCollapsed] = useState(false)
  const [sessions, setSessions] = useState<ChatSessionMeta[]>([])
  const [isActiveCourseDetailSession, setIsActiveCourseDetailSession] = useState(initialCanvasData !== null)
  const [authProfile, setAuthProfile] = useState<AuthUser | null>(null)
  const resolvedUserName = authProfile?.userName || userName
  const resolvedUserAvatar = authProfile?.avatar ?? null
  const resolvedUserId = authProfile?.id ?? null

  // 文件拖拽 Hook
  const {
    attachedFiles,
    isDragging,
    dragHandlers,
    removeFile: handleRemoveFile,
    clearFiles: clearAttachedFiles,
  } = useFileDrag({
    onError: (message) => toast.error(message),
  })

  // 从localStorage初始化会话数据
  const [sessionId, setSessionId] = useState<string>("")
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [isInitialized, setIsInitialized] = useState(false)
  const [isCanvasHydrating, setIsCanvasHydrating] = useState(false)
  const [isCanvasInteractionLocked, setIsCanvasInteractionLocked] = useState(false)
  const [canvasBuildProgress, setCanvasBuildProgress] = useState<{ loaded: number; total: number; stage: string; etaSeconds?: number | null } | null>(null)
  const [layoutMode, setLayoutMode] = useState<CanvasLayoutMode>("horizontal")

  // 客户端初始化：从localStorage读取会话数据、用户资料、历史索引与画布布局偏好
  useEffect(() => {
    const authUser = getStoredAuthUser()
    setAuthProfile(authUser)
    const { sessionId: storedSessionId, messages } = loadSessionFromStorage()
    const initialSessions = listSessionsFromStorage(authUser?.id ?? null)
    const activeMeta = initialSessions.find((item) => item.id === storedSessionId)
    setSessionId(storedSessionId)
    setChatMessages(messages)
    setSessions(initialSessions)
    setLayoutMode(loadCanvasLayoutPreference())
    if (initialCanvasData === null && activeMeta?.isCourseDetailSession) {
      setIsActiveCourseDetailSession(true)
    }
    setIsInitialized(true)
  }, [initialCanvasData])

  const handleLayoutModeChange = useCallback((mode: CanvasLayoutMode) => {
    setLayoutMode(mode)
    saveCanvasLayoutPreference(mode)
  }, [])
  const {
    streamingText,
    pushStreamingText,
    finishStreamingText,
    setStreamingTextImmediate,
    resetStreamingText,
    getLatestRawStreamingText,
  } = useChunkedStreamingText()
  const [streamingThinking, setStreamingThinking] = useState("")
  const [streamingQueryResults, setStreamingQueryResults] = useState<QueryResultPayload[]>([])
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null)
  const [expandedThinkingIds, setExpandedThinkingIds] = useState<Set<string>>(() => new Set())
  const [streamingIndicatorText, setStreamingIndicatorText] = useState(INDICATOR_DEFAULT_TEXT)
  const [isPreContentIndicatorVisible, setIsPreContentIndicatorVisible] = useState(false)
  const streamingControllerRef = useRef<AbortController | null>(null)
  const revealSkipControllerRef = useRef<AbortController | null>(null)
  const networkStreamCompletedRef = useRef(false)
  const hasReceivedContentChunkRef = useRef(false)
  const indicatorMetaRef = useRef<{ source: IndicatorSource; text: string; updatedAt: number }>({
    source: "thinking",
    text: "",
    updatedAt: 0,
  })

  const resetStreamingIndicator = useCallback(() => {
    hasReceivedContentChunkRef.current = false
    setIsPreContentIndicatorVisible(false)
    setStreamingIndicatorText(INDICATOR_DEFAULT_TEXT)
    indicatorMetaRef.current = {
      source: "thinking",
      text: "",
      updatedAt: 0,
    }
  }, [])

  const beginStreamingIndicator = useCallback((initialText: string = INDICATOR_DEFAULT_TEXT) => {
    hasReceivedContentChunkRef.current = false
    setIsPreContentIndicatorVisible(true)
    setStreamingIndicatorText(initialText)
    indicatorMetaRef.current = {
      source: "thinking",
      text: initialText,
      updatedAt: Date.now(),
    }
  }, [])

  const markStreamingContentStarted = useCallback(() => {
    if (hasReceivedContentChunkRef.current) return
    hasReceivedContentChunkRef.current = true
    setIsPreContentIndicatorVisible(false)
  }, [])

  const updateStreamingIndicator = useCallback((source: IndicatorSource, rawText: string) => {
    if (hasReceivedContentChunkRef.current) return

    const nextText = normalizeIndicatorText(rawText)
    if (!nextText) return

    const now = Date.now()
    const previous = indicatorMetaRef.current
    const prevPriority = INDICATOR_SOURCE_PRIORITY[previous.source] ?? 0
    const nextPriority = INDICATOR_SOURCE_PRIORITY[source]
    const withinThrottleWindow = now - previous.updatedAt < INDICATOR_UPDATE_THROTTLE_MS

    if (nextText === previous.text) return
    if (withinThrottleWindow && nextPriority <= prevPriority) return

    setIsPreContentIndicatorVisible(true)
    setStreamingIndicatorText(nextText)
    indicatorMetaRef.current = {
      source,
      text: nextText,
      updatedAt: now,
    }
  }, [])

  // [MOD] 流式输出时保持思考过程默认收起，仅维护指示器生命周期
  const prevStreamingMessageIdRef = useRef<string | null>(null)
  useEffect(() => {
    const wasStreaming = prevStreamingMessageIdRef.current !== null
    const isStreaming = streamingMessageId !== null

    if (!wasStreaming && isStreaming) {
      beginStreamingIndicator()
    } else if (wasStreaming && !isStreaming) {
      resetStreamingIndicator()
    }

    prevStreamingMessageIdRef.current = streamingMessageId
  }, [streamingMessageId, beginStreamingIndicator, resetStreamingIndicator])
  // 画布展开状态：收到第一条SSE时触发展开
  const [isCanvasExpanded, setIsCanvasExpanded] = useState(false)
  const hasTriggeredExpandRef = useRef(false) // 防止重复触发

  const enterCanvasMode = useCallback(() => {
    hasTriggeredExpandRef.current = true
    setIsCanvasExpanded(true)
    setIsSidebarExpanded(false)
    setIsChatPaneCollapsed(true)
  }, [])

  // sessionId复制状态
  const [sessionIdCopied, setSessionIdCopied] = useState(false)

  // 重做功能状态
  const [isRegenerating, setIsRegenerating] = useState(false)
  // 重做标签状态（用于 UI 显示）
  const [regenerateTag, setRegenerateTag] = useState<RegenerateTag | null>(null)
  const [courseCanvasSaveState, setCourseCanvasSaveState] = useState<CourseCanvasSaveState>("unchanged")
  const [isUnsavedExitConfirmOpen, setIsUnsavedExitConfirmOpen] = useState(false)
  const courseCanvasSaveStateRef = useRef<CourseCanvasSaveState>("unchanged")
  const courseCanvasBaselineSignatureRef = useRef<string | null>(null)

  // 填充进度状态（合并课程矩阵、项目矩阵、课点、KSA 四种进度）
  const [fillProgress, setFillProgress] = useState<FillProgress>({})

  // [MOD] 画布元素加载状态（用于聊天区关联卡片状态同步）
  const [elementLoadingStates, setElementLoadingStates] = useState<Map<string, boolean>>(new Map())

  // [MOD] 已删除的画布元素ID集合（用于禁用聊天区关联卡片）
  const [deletedElementIds, setDeletedElementIds] = useState<Set<string>>(new Set())

  // 更新特定类型的填充进度
  const updateFillProgress = useCallback((type: FillProgressType, message: string | null) => {
    setFillProgress(prev => ({ ...prev, [type]: message }))
  }, [])

  const syncFillProgressFromProcessing = useCallback((
    event: ProcessingEventMessage,
    fallbackType?: FillProgressType,
  ) => {
    if (!event.message) return
    const resolvedType = resolveFillProgressTypeFromProcessing(event, fallbackType)
    if (resolvedType) {
      updateFillProgress(resolvedType, event.message)
    }
  }, [updateFillProgress])

  const syncFillProgressFromProgress = useCallback((
    progress: ProgressEventMessage,
    fallbackType?: FillProgressType,
  ) => {
    if (!progress.message) return
    const resolvedType = resolveFillProgressTypeFromProgress(progress, fallbackType)
    if (resolvedType) {
      updateFillProgress(resolvedType, progress.message)
    }
  }, [updateFillProgress])

  // 画布元素管理
  const {
    elements: canvasElements,
    edges: canvasEdges,
    specialComponents: canvasSpecialComponents,
    selectedId: canvasSelectedId,
    removeElementWithConnected: removeCanvasElement,
    removeDownstreamConnected: removeCanvasDownstream,
    removeEdge: removeCanvasEdge,
    selectElement: selectCanvasElement,
    setSelectedIdOnly,
    updateElementPosition: updateCanvasElementPosition,
    updateElementData: updateCanvasElementData,
    updatePanelChildren: updateCanvasPanelChildren,
    clearCanvas,
    loadCanvasData,
    handleCanvasEvent,
    relayoutElements,
    flowNodes,
    toFlowEdges,
  } = useCanvasElements(layoutMode)

  // [FIX] 使用 useCallback 创建稳定的回调引用，避免 useCanvasPersistence 内部依赖变化导致无限循环
  const handleCanvasUploadSuccess = useCallback((ossKey: string) => {
    console.log("[画布] 上传成功, ossKey:", ossKey)
  }, [])

  const handleCanvasUploadError = useCallback((error: Error) => {
    console.error("[画布] 上传失败:", error)
  }, [])

  // 画布持久化（自动保存到本地和阿里云 OSS）
  const {
    ossKey: canvasOssKey,
    isUploading: isCanvasUploading,
    updateCanvasData,
    forceUpload: forceCanvasUpload,
    loadFromLocal: loadCanvasFromLocal,
    flushToLocal: flushCanvasToLocal,
    resetInMemoryPersistence,
    loadFromLocalBySessionId,
    deleteSessionPersistence,
  } = useCanvasPersistence({
    sessionId,
    autoUpload: true,
    uploadInterval: 30000, // 30秒自动上传
    suspendAutoUpload: isCanvasHydrating,
    onUploadSuccess: handleCanvasUploadSuccess,
    onUploadError: handleCanvasUploadError,
  })

  // 记录已加载的sessionId，避免重复加载，同时用于防止加载前保存空数据
  const hasLoadedCanvasRef = useRef<string | null>(null)

  // [MOD] 追踪初始画布数据是否已处理，避免重复加载
  const initialCanvasDataProcessedRef = useRef<boolean>(false)
  const canvasBuildStartAtRef = useRef<number | null>(null)

  // [MOD] 使用 ref 保存最新的 canvasElements，解决 SSE 回调中闭包捕获旧值的问题
  const canvasElementsRef = useRef(canvasElements)
  useEffect(() => {
    canvasElementsRef.current = canvasElements
  }, [canvasElements])

  const canvasEdgesRef = useRef(canvasEdges)
  useEffect(() => {
    canvasEdgesRef.current = canvasEdges
  }, [canvasEdges])

  const canvasSpecialComponentsRef = useRef(canvasSpecialComponents)
  useEffect(() => {
    canvasSpecialComponentsRef.current = canvasSpecialComponents
  }, [canvasSpecialComponents])

  const canvasSelectedIdRef = useRef(canvasSelectedId)
  useEffect(() => {
    canvasSelectedIdRef.current = canvasSelectedId
  }, [canvasSelectedId])

  const sessionIdRef = useRef(sessionId)
  useEffect(() => {
    sessionIdRef.current = sessionId
  }, [sessionId])

  const chatMessagesRef = useRef(chatMessages)
  useEffect(() => {
    chatMessagesRef.current = chatMessages
  }, [chatMessages])

  const isActiveCourseDetailSessionRef = useRef(isActiveCourseDetailSession)
  useEffect(() => {
    isActiveCourseDetailSessionRef.current = isActiveCourseDetailSession
  }, [isActiveCourseDetailSession])

  const resolvedUserIdRef = useRef(resolvedUserId)
  useEffect(() => {
    resolvedUserIdRef.current = resolvedUserId
  }, [resolvedUserId])

  useEffect(() => {
    courseCanvasSaveStateRef.current = courseCanvasSaveState
  }, [courseCanvasSaveState])

  const createCanvasChangeSignature = useCallback(() => {
    return JSON.stringify({
      elements: canvasElementsRef.current.map((element) => ({
        id: element.id,
        type: element.type,
        parentId: element.parentId,
        data: normalizeCanvasDataForChangeSignature(element.data),
      })),
      edges: canvasEdgesRef.current.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
      })),
      specialComponents: normalizeCanvasDataForChangeSignature(canvasSpecialComponentsRef.current),
    })
  }, [])

  const resetCourseCanvasSaveMonitor = useCallback(() => {
    courseCanvasBaselineSignatureRef.current = null
    courseCanvasSaveStateRef.current = "unchanged"
    setCourseCanvasSaveState("unchanged")
  }, [])

  const markCourseCanvasSaved = useCallback(() => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        courseCanvasBaselineSignatureRef.current = createCanvasChangeSignature()
        courseCanvasSaveStateRef.current = "changed_saved"
        setCourseCanvasSaveState("changed_saved")
      })
    })
  }, [createCanvasChangeSignature])

  const closeDrawerAndRefreshIfNeeded = useCallback((shouldRefresh: boolean) => {
    onOpenChange(false)
    if (shouldRefresh && typeof window !== "undefined") {
      window.setTimeout(() => {
        window.location.reload()
      }, 80)
    }
  }, [onOpenChange])

  const handleDrawerOpenChange = useCallback((nextOpen: boolean) => {
    if (nextOpen) {
      onOpenChange(true)
      return
    }

    if (courseCanvasSaveStateRef.current === "changed_unsaved") {
      setIsUnsavedExitConfirmOpen(true)
      return
    }

    closeDrawerAndRefreshIfNeeded(courseCanvasSaveStateRef.current === "changed_saved")
  }, [closeDrawerAndRefreshIfNeeded, onOpenChange])

  const handleConfirmExitWithoutSaving = useCallback(() => {
    setIsUnsavedExitConfirmOpen(false)
    closeDrawerAndRefreshIfNeeded(false)
  }, [closeDrawerAndRefreshIfNeeded])

  const waitForCanvasStateFlush = useCallback(async () => {
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolve())
      })
    })
  }, [])

  const ensureLatestCanvasOssKey = useCallback(async (): Promise<string | null> => {
    await waitForCanvasStateFlush()

    const selectedIds = canvasSelectedIdRef.current ? [canvasSelectedIdRef.current] : []
    updateCanvasData(
      canvasElementsRef.current,
      canvasEdgesRef.current,
      canvasSpecialComponentsRef.current,
      selectedIds,
      { skipAutoUpload: true }
    )

    return forceCanvasUpload()
  }, [forceCanvasUpload, updateCanvasData, waitForCanvasStateFlush])

  // 统一计算画布构建进度 ETA，避免两个加载入口出现重复逻辑
  const updateCanvasBuildProgressWithEta = useCallback((progress: { loaded: number; total: number; stage: string }) => {
    const startAt = canvasBuildStartAtRef.current
    const elapsedSeconds = startAt ? Math.max((Date.now() - startAt) / 1000, 0.1) : 0
    const speed = progress.loaded > 0 ? progress.loaded / elapsedSeconds : 0
    const remaining = Math.max(progress.total - progress.loaded, 0)
    const etaSeconds = speed > 0 ? Math.ceil(remaining / speed) : null
    setCanvasBuildProgress({ ...progress, etaSeconds })
  }, [])

  // 抽屉打开时，从本地存储加载画布数据（必须在保存逻辑之前执行）
  // [MOD] 增加 !initialCanvasData 条件：当有外部初始数据时，跳过本地存储加载，避免数据合并
  useEffect(() => {
    // 仅在抽屉打开、sessionId有效、且尚未加载过该session的画布时执行
    // 重要：如果有 initialCanvasData，说明是从课程详情页进入，应由另一个 useEffect 处理
    if (open && sessionId && isInitialized && hasLoadedCanvasRef.current !== sessionId && !initialCanvasData) {
      console.log("[AI助手] 尝试从本地存储加载画布, sessionId:", sessionId)
      const localCanvasData = loadCanvasFromLocal()
      console.log("[AI助手] 本地存储数据:", localCanvasData ? `元素数=${localCanvasData.elements?.length || 0}, 边数=${localCanvasData.edges?.length || 0}` : "无数据")

      if (localCanvasData && (localCanvasData.elements?.length > 0 || localCanvasData.edges?.length > 0)) {
        setIsCanvasHydrating(true)
        setIsCanvasInteractionLocked(true)
        canvasBuildStartAtRef.current = Date.now()
        setCanvasBuildProgress(null)
        // 加载本地画布数据（包含选中状态）
        // 类型断言：本地存储的数据结构与画布元素类型一致
        loadCanvasData(
          (localCanvasData.elements || []) as Parameters<typeof loadCanvasData>[0],
          (localCanvasData.edges || []) as Parameters<typeof loadCanvasData>[1],
          localCanvasData.specialComponents as Parameters<typeof loadCanvasData>[2],
          localCanvasData.selectedIds,
          {
            onBaseReady: () => {
              // 基础骨架就绪后立即解锁交互，重元素继续后台分批挂载
              setIsCanvasInteractionLocked(false)
            },
            onComplete: () => {
              setIsCanvasHydrating(false)
              setIsCanvasInteractionLocked(false)
              canvasBuildStartAtRef.current = null
              setCanvasBuildProgress(null)
            },
            onProgress: updateCanvasBuildProgressWithEta,
          }
        )

        // 如果有画布内容，自动进入画布模式并收起侧边栏与聊天区域
        if (localCanvasData.elements?.length > 0 || localCanvasData.edges?.length > 0) {
          enterCanvasMode()
        }
        console.log("[AI助手] 已从本地存储恢复画布, sessionId:", sessionId)
      }
      // 标记该 session 的画布已完成加载（无论有无数据）
      hasLoadedCanvasRef.current = sessionId
    }
  }, [open, sessionId, isInitialized, initialCanvasData, loadCanvasFromLocal, loadCanvasData, updateCanvasBuildProgressWithEta, enterCanvasMode])

  // [MOD] 处理从外部传入的初始画布数据（如从课程详情页加载已有课程）
  useEffect(() => {
    // 条件：抽屉打开、有初始数据、尚未处理过
    if (
      open &&
      initialCanvasData &&
      initialCanvasData.elements.length > 0 &&
      !initialCanvasDataProcessedRef.current
    ) {
      console.log("[AI助手] 检测到初始画布数据，创建新会话并加载")

      // 标记为已处理，防止重复执行
      initialCanvasDataProcessedRef.current = true

      // 1. 生成新的会话ID
      const newSessionId = generateSessionId()

      // 2. 刷盘并保留旧会话，仅重置内存态（绝不覆盖历史 localStorage 会话）
      streamingControllerRef.current?.abort()
      networkStreamCompletedRef.current = false
      flushCanvasToLocal()
      if (sessionIdRef.current) {
        upsertSessionInStorage({
          sessionId: sessionIdRef.current,
          messages: chatMessagesRef.current,
          hasCanvas: canvasElementsRef.current.length > 0,
          courseName: extractCourseNameFromElements(canvasElementsRef.current),
          isCourseDetailSession: isActiveCourseDetailSessionRef.current,
          touchUpdatedAt: false,
          userId: resolvedUserIdRef.current,
        })
      }
      clearCanvas()
      resetInMemoryPersistence()
      resetCourseCanvasSaveMonitor()
      setIsActiveCourseDetailSession(true)

      // 3. 重置聊天消息为课程专用欢迎消息
      // 从课程详情页进入时，使用定制的欢迎语
      const courseWelcomeMessage: ChatMessage = {
        id: `welcome_${Date.now()}`,
        role: "assistant",
        content: "你好，我是课程通 AI 助理，可协助分析课程结构、优化课程信息与更新三级矩阵。",
        timestamp: Date.now(),
      }
      const newMessages = [courseWelcomeMessage]

      // 4. 更新状态
      setSessionId(newSessionId)
      setChatMessages(newMessages)
      setInputMessage("")
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingThinking("")
      setStreamingQueryResults([])
      setExpandedThinkingIds(new Set())

      // 5. 重置其他状态
      setIsRegenerating(false)
      setRegenerateTag(null)
      setFillProgress({})
      setDeletedElementIds(new Set())
      setElementLoadingStates(new Map())

      // 6. 加载画布数据
      // [MOD] 在初始画布完成首帧渲染前暂停持久化上传，避免批量挂载触发上传风暴
      setIsCanvasHydrating(true)
      setIsCanvasInteractionLocked(true)
      canvasBuildStartAtRef.current = Date.now()
      setCanvasBuildProgress(null)
      const canvasRenderStart = performance.now()
      loadCanvasData(
        initialCanvasData.elements,
        initialCanvasData.edges,
        initialCanvasData.specialComponents,
        undefined,
        {
          onBaseReady: () => {
            // 先释放交互锁，允许用户拖拽/缩放/查看，剩余节点后台继续追加
            setIsCanvasInteractionLocked(false)
          },
          onComplete: () => {
            const renderDurationMs = performance.now() - canvasRenderStart
            console.log("[AI助手] 初始画布首帧渲染完成:", {
              renderDurationMs: Number(renderDurationMs.toFixed(1)),
              elementsCount: initialCanvasData.elements.length,
              edgesCount: initialCanvasData.edges.length,
            })
            setIsCanvasHydrating(false)
            setIsCanvasInteractionLocked(false)
            canvasBuildStartAtRef.current = null
            setCanvasBuildProgress(null)
          },
          onProgress: updateCanvasBuildProgressWithEta,
        }
      )

      // 7. 展开画布并自动收起侧边栏与聊天区域
      enterCanvasMode()

      // 8. 标记画布已加载（防止本地存储覆盖）
      hasLoadedCanvasRef.current = newSessionId

      // 9. 保存新会话到 localStorage 并刷新历史会话列表
      saveSessionToStorage(newSessionId, newMessages)
      const updatedSessions = upsertSessionInStorage({
        sessionId: newSessionId,
        messages: newMessages,
        hasCanvas: true,
        courseName: extractCourseNameFromElements(initialCanvasData.elements),
        isCourseDetailSession: true,
        userId: resolvedUserIdRef.current,
      })
      setSessions(updatedSessions)

      console.log("[AI助手] 初始画布数据加载完成，新会话ID:", newSessionId, "元素数:", initialCanvasData.elements.length)
    }
  }, [
    open,
    initialCanvasData,
    clearCanvas,
    flushCanvasToLocal,
    resetInMemoryPersistence,
    loadCanvasData,
    resetCourseCanvasSaveMonitor,
    updateCanvasBuildProgressWithEta,
    enterCanvasMode,
    resetStreamingText,
  ])

  // [MOD] 当抽屉关闭时，中止残留流式任务并重置初始数据处理标记及临时布局展开态
  useEffect(() => {
    if (!open) {
      initialCanvasDataProcessedRef.current = false
      revealSkipControllerRef.current?.abort()
      revealSkipControllerRef.current = null
      streamingControllerRef.current?.abort()
      streamingControllerRef.current = null
      networkStreamCompletedRef.current = false
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingThinking("")
      setStreamingQueryResults([])
      setIsRegenerating(false)
      setIsCanvasInteractionLocked(false)
      setIsSidebarExpanded(false)
      setIsDrawerFullscreen(false)
      resetCourseCanvasSaveMonitor()
    }
  }, [open, resetCourseCanvasSaveMonitor, resetStreamingText])

  // 自动同步当前会话元数据到多会话索引
  const activeCourseName = useMemo(
    () => extractCourseNameFromElements(canvasElements),
    [canvasElements],
  )

  const activeSessionTitle = useMemo(() => {
    const hasUserMessage = chatMessages.some((m) => m.role === "user")
    const hasCanvas = canvasElements.length > 0
    if (activeCourseName || hasUserMessage || hasCanvas) {
      return deriveSessionTitle(chatMessages, {
        courseName: activeCourseName,
        hasCanvas,
      })
    }
    return sessions.find((item) => item.id === sessionId)?.title?.trim() || "新会话"
  }, [activeCourseName, canvasElements.length, chatMessages, sessionId, sessions])

  useEffect(() => {
    if (
      !isInitialized ||
      !open ||
      !sessionId ||
      hasLoadedCanvasRef.current !== sessionId ||
      isCanvasHydrating ||
      streamingMessageId
    ) {
      return
    }
    const nextSessions = upsertSessionInStorage({
      sessionId,
      messages: chatMessages,
      hasCanvas: canvasElements.length > 0,
      courseName: activeCourseName,
      isCourseDetailSession: isActiveCourseDetailSession,
      userId: resolvedUserId,
    })
    setSessions(nextSessions)
  }, [
    isInitialized,
    open,
    sessionId,
    isCanvasHydrating,
    streamingMessageId,
    chatMessages,
    canvasElements.length,
    activeCourseName,
    isActiveCourseDetailSession,
    resolvedUserId,
  ])

  // 抽屉打开时刷新历史会话索引（兼容外部写入或跨标签更新）
  useEffect(() => {
    if (open && isInitialized) {
      setSessions(listSessionsFromStorage(resolvedUserId))
    }
  }, [open, isInitialized, resolvedUserId])

  // 监听画布数据变化，更新持久化数据
  // 重要：必须在画布加载完成后才能保存，否则会用空数据覆盖已保存的数据
  useEffect(() => {
    // 只有当前 session 的画布已完成加载后，才允许保存
    if (sessionId && hasLoadedCanvasRef.current === sessionId && !isCanvasHydrating) {
      // 将选中状态转换为数组传递（支持多选场景）
      const selectedIds = canvasSelectedId ? [canvasSelectedId] : []
      updateCanvasData(canvasElements, canvasEdges, canvasSpecialComponents, selectedIds)
    }
  }, [sessionId, canvasElements, canvasEdges, canvasSpecialComponents, canvasSelectedId, isCanvasHydrating, updateCanvasData])

  useEffect(() => {
    if (!open || !sessionId || hasLoadedCanvasRef.current !== sessionId || isCanvasHydrating) {
      return
    }

    const currentSignature = createCanvasChangeSignature()
    if (courseCanvasBaselineSignatureRef.current === null) {
      courseCanvasBaselineSignatureRef.current = currentSignature
      courseCanvasSaveStateRef.current = "unchanged"
      setCourseCanvasSaveState("unchanged")
      return
    }

    if (
      currentSignature !== courseCanvasBaselineSignatureRef.current &&
      courseCanvasSaveStateRef.current !== "changed_unsaved"
    ) {
      courseCanvasSaveStateRef.current = "changed_unsaved"
      setCourseCanvasSaveState("changed_unsaved")
    }
  }, [
    open,
    sessionId,
    isCanvasHydrating,
    canvasElements,
    canvasEdges,
    canvasSpecialComponents,
    createCanvasChangeSignature,
  ])

  // SSE 流式处理 Hook（提供统一的流处理能力）
  const {
    processStream,
    resetController: resetSSEController,
      } = useSSEStream({})

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const scrollBottomFabRef = useRef<HTMLButtonElement | null>(null)
  const {
    scrollViewportRef,
    messagesContentRef,
    showScrollToBottom,
    pinAndScrollToBottom,
  } = useChatAutoScroll({
    open,
    sessionId,
    messageCount: chatMessages.length,
    isStreaming: streamingMessageId !== null,
    streamingText,
  })

  useLayoutEffect(() => {
    if (
      !showScrollToBottom &&
      typeof document !== "undefined" &&
      document.activeElement === scrollBottomFabRef.current
    ) {
      textareaRef.current?.focus({ preventScroll: true })
    }
  }, [showScrollToBottom])

  const getTimeGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return "上午好"
    if (hour < 18) return "下午好"
    return "晚上好"
  }
  const greetingForMessage = `${resolvedUserName}老师：${getTimeGreeting()}。`

  const rotateSessionOnForbidden = useCallback((aiMessageId: string) => {
    const newSessionId = generateSessionId()
    setSessionId(newSessionId)
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(STORAGE_KEYS.SESSION_ID, newSessionId)
      } catch (error) {
        console.error("保存新会话 ID 失败", error)
      }
    }
    setChatMessages((prev) => {
      const updatedMessages = prev.map((message) =>
        message.id === aiMessageId
          ? {
              ...message,
              content: SESSION_FORBIDDEN_ROTATE_MESSAGE,
              thinking: undefined,
              isStreaming: false,
              generationStatus: "failed" as const,
            }
          : message
      )
      saveSessionToStorage(newSessionId, updatedMessages)
      setSessions(listSessionsFromStorage(resolvedUserId))
      return updatedMessages
    })
  }, [resolvedUserId])

  const resetToFreshWelcomeSession = useCallback(() => {
    const newSessionId = generateSessionId()
    const newMessages = [createWelcomeMessage()]

    hasLoadedCanvasRef.current = newSessionId
    setSessionId(newSessionId)
    setChatMessages(newMessages)
    setInputMessage("")
    setStreamingMessageId(null)
    resetStreamingText()
    setStreamingThinking("")
    setStreamingQueryResults([])
    setExpandedThinkingIds(new Set())
    setIsCanvasExpanded(false)
    setIsChatPaneCollapsed(false)
    hasTriggeredExpandRef.current = false
    setIsActiveCourseDetailSession(false)
    setIsCanvasHydrating(false)
    setIsCanvasInteractionLocked(false)
    canvasBuildStartAtRef.current = null
    setCanvasBuildProgress(null)
    setIsRegenerating(false)
    setRegenerateTag(null)
    setFillProgress({})
    setDeletedElementIds(new Set())
    setElementLoadingStates(new Map())
    clearAttachedFiles()
    saveSessionToStorage(newSessionId, newMessages)
    setSessions(listSessionsFromStorage(resolvedUserId))
  }, [clearAttachedFiles, resolvedUserId, resetStreamingText])

  // 创建新会话：无损保留历史会话与画布本地缓存
  const handleNewSession = useCallback(() => {
    const isAlreadyEmptyChat =
      !chatMessages.some((m) => m.role === "user") &&
      chatMessages.length <= 1 &&
      canvasElementsRef.current.length === 0 &&
      !streamingMessageId &&
      !isCanvasExpanded

    if (isAlreadyEmptyChat) {
      textareaRef.current?.focus()
      return
    }

    streamingControllerRef.current?.abort()
    networkStreamCompletedRef.current = false
    flushCanvasToLocal()
    if (sessionId) {
      upsertSessionInStorage({
        sessionId,
        messages: chatMessages,
        hasCanvas: canvasElementsRef.current.length > 0,
        courseName: extractCourseNameFromElements(canvasElementsRef.current),
        isCourseDetailSession: isActiveCourseDetailSession,
        userId: resolvedUserId,
      })
    }
    clearCanvas()
    resetInMemoryPersistence()
    resetCourseCanvasSaveMonitor()
    resetToFreshWelcomeSession()
    requestAnimationFrame(() => textareaRef.current?.focus())
  }, [
    chatMessages,
    streamingMessageId,
    isCanvasExpanded,
    flushCanvasToLocal,
    sessionId,
    isActiveCourseDetailSession,
    resolvedUserId,
    clearCanvas,
    resetInMemoryPersistence,
    resetCourseCanvasSaveMonitor,
    resetToFreshWelcomeSession,
  ])

  // 快捷入口：课程设计工作流（空画布时种子化 COURSE_INFO 节点并自动收起侧边栏与聊天）
  const handleStartCourseDesign = useCallback(() => {
    flushCanvasToLocal()
    if (canvasElementsRef.current.length === 0) {
      handleCanvasEvent({
        type: "canvas",
        action: CanvasAction.SET,
        component: CanvasComponentType.COURSE_INFO,
        data: {
          id: `course_info_${Date.now()}`,
          name: "",
          metadata: {},
        },
      })
    }
    enterCanvasMode()
  }, [flushCanvasToLocal, handleCanvasEvent, enterCanvasMode])

  const loadSessionIntoWorkspace = useCallback((
    targetId: string,
    options?: { skipOutgoingSave?: boolean },
  ) => {
    if (!targetId || (!options?.skipOutgoingSave && targetId === sessionId)) {
      return
    }

    streamingControllerRef.current?.abort()
    networkStreamCompletedRef.current = false
    if (!options?.skipOutgoingSave) {
      flushCanvasToLocal()
      if (sessionId) {
        upsertSessionInStorage({
          sessionId,
          messages: chatMessages,
          hasCanvas: canvasElementsRef.current.length > 0,
          courseName: extractCourseNameFromElements(canvasElementsRef.current),
          isCourseDetailSession: isActiveCourseDetailSession,
          touchUpdatedAt: false,
          userId: resolvedUserId,
        })
      }
    }

    const loaded = loadSessionByIdFromStorage(targetId, resolvedUserId)
    const targetCanvas = loadFromLocalBySessionId(targetId)
    if (!loaded) {
      return
    }

    clearCanvas()
    resetInMemoryPersistence()
    resetCourseCanvasSaveMonitor()
    clearAttachedFiles()
    setRegenerateTag(null)
    setDeletedElementIds(new Set())
    setElementLoadingStates(new Map())
    setExpandedThinkingIds(new Set())
    setStreamingMessageId(null)
    resetStreamingText()
    setStreamingThinking("")
    setStreamingQueryResults([])
    setInputMessage("")
    setIsRegenerating(false)
    setFillProgress({})

    hasLoadedCanvasRef.current = targetId
    setSessionId(targetId)
    setChatMessages(loaded.messages)
    setIsActiveCourseDetailSession(Boolean(loaded.meta?.isCourseDetailSession))
    saveSessionToStorage(targetId, loaded.messages, { touchUpdatedAt: false })
    setSessions(listSessionsFromStorage(resolvedUserId))

    if (
      targetCanvas &&
      ((targetCanvas.elements?.length ?? 0) > 0 || (targetCanvas.edges?.length ?? 0) > 0)
    ) {
      enterCanvasMode()
      setIsCanvasHydrating(true)
      setIsCanvasInteractionLocked(true)
      canvasBuildStartAtRef.current = Date.now()
      setCanvasBuildProgress(null)
      loadCanvasData(
        (targetCanvas.elements || []) as Parameters<typeof loadCanvasData>[0],
        (targetCanvas.edges || []) as Parameters<typeof loadCanvasData>[1],
        targetCanvas.specialComponents as Parameters<typeof loadCanvasData>[2],
        targetCanvas.selectedIds,
        {
          onBaseReady: () => {
            setIsCanvasInteractionLocked(false)
          },
          onComplete: () => {
            setIsCanvasHydrating(false)
            setIsCanvasInteractionLocked(false)
            canvasBuildStartAtRef.current = null
            setCanvasBuildProgress(null)
          },
          onProgress: updateCanvasBuildProgressWithEta,
        }
      )
    } else {
      setIsCanvasExpanded(false)
      setIsChatPaneCollapsed(false)
      hasTriggeredExpandRef.current = false
      setIsCanvasHydrating(false)
      setIsCanvasInteractionLocked(false)
      canvasBuildStartAtRef.current = null
      setCanvasBuildProgress(null)
    }
  }, [
    sessionId,
    chatMessages,
    isActiveCourseDetailSession,
    resolvedUserId,
    flushCanvasToLocal,
    loadFromLocalBySessionId,
    clearCanvas,
    resetInMemoryPersistence,
    resetCourseCanvasSaveMonitor,
    clearAttachedFiles,
    enterCanvasMode,
    loadCanvasData,
    updateCanvasBuildProgressWithEta,
    resetStreamingText,
  ])

  const handleSelectSession = useCallback((targetId: string) => {
    loadSessionIntoWorkspace(targetId)
  }, [loadSessionIntoWorkspace])

  const handleDeleteSession = useCallback((targetId: string) => {
    const remaining = deleteSessionFromStorage(targetId, resolvedUserId)
    deleteSessionPersistence(targetId)
    setSessions(remaining)

    fetch(`${AI_API_CONFIG.SESSION_BASE_PATH}/${targetId}`, {
      method: "DELETE",
      headers: buildAIAuthHeaders(),
    }).catch(() => {})

    if (targetId === sessionId) {
      streamingControllerRef.current?.abort()
      networkStreamCompletedRef.current = false
      clearCanvas()
      resetInMemoryPersistence()
      resetCourseCanvasSaveMonitor()
      if (remaining.length > 0) {
        loadSessionIntoWorkspace(remaining[0].id, { skipOutgoingSave: true })
      } else {
        resetToFreshWelcomeSession()
      }
    }
  }, [
    resolvedUserId,
    deleteSessionPersistence,
    sessionId,
    clearCanvas,
    resetInMemoryPersistence,
    resetCourseCanvasSaveMonitor,
    loadSessionIntoWorkspace,
    resetToFreshWelcomeSession,
  ])

  const handleClearAllSessions = useCallback(() => {
    const idsToDelete = new Set(sessions.map((item) => item.id))
    if (sessionId) {
      idsToDelete.add(sessionId)
    }

    streamingControllerRef.current?.abort()
    networkStreamCompletedRef.current = false
    clearAllSessionsFromStorage(resolvedUserId)
    idsToDelete.forEach((id) => {
      deleteSessionPersistence(id)
      fetch(`${AI_API_CONFIG.SESSION_BASE_PATH}/${id}`, {
        method: "DELETE",
        headers: buildAIAuthHeaders(),
      }).catch(() => {})
    })

    clearCanvas()
    resetInMemoryPersistence()
    resetCourseCanvasSaveMonitor()
    resetToFreshWelcomeSession()
  }, [
    sessions,
    sessionId,
    resolvedUserId,
    deleteSessionPersistence,
    clearCanvas,
    resetInMemoryPersistence,
    resetCourseCanvasSaveMonitor,
    resetToFreshWelcomeSession,
  ])

  // 上传文件到OSS
  const uploadFileToOss = useCallback(async (file: File): Promise<{ url: string; ossKey: string } | null> => {
    try {
      // 生成文件路径：gxkct/course_ai_files/{日期}/{sessionId}_{时间戳}_{原文件名}
      const now = new Date()
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
      const timestamp = Date.now()
      const safeFileName = file.name.replace(/[^a-zA-Z0-9._\u4e00-\u9fa5-]/g, "_")
      const fileName = `gxkct/course_ai_files/${dateStr}/${sessionId}_${timestamp}_${safeFileName}`

      // 获取上传签名
      const presignResponse = await canvasApi.getPresignUrl({
        fileName,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      })

      if (!presignResponse.data) {
        console.error("上传文件到OSS失败:", presignResponse.error || "获取上传签名失败")
        return null
      }

      const { uploadUrl, ossKey: returnedOssKey, uploadPath, headers, uploadHeaders } = presignResponse.data
      // 优先使用后端返回的 ossKey / uploadPath，否则使用我们生成的 fileName
      const finalOssKey = returnedOssKey || uploadPath || fileName
      const signedHeaders = headers || uploadHeaders

      // 上传文件到OSS
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          ...signedHeaders,
        },
        body: file,
      })

      if (!uploadResponse.ok) {
        console.error("上传文件到OSS失败:", `上传文件失败，HTTP ${uploadResponse.status}`)
        return null
      }

      // 构建访问URL（从uploadUrl中提取基础域名）
      const urlObj = new URL(uploadUrl)
      const accessUrl = `${urlObj.origin}/${finalOssKey}`

      return { url: accessUrl, ossKey: finalOssKey }
    } catch (error) {
      console.error("上传文件到OSS失败:", error)
      return null
    }
  }, [sessionId])

  useEffect(() => {
    return () => {
      streamingControllerRef.current?.abort()
      networkStreamCompletedRef.current = false
    }
  }, [])

  // 文件上传状态
  const [isUploadingFile, setIsUploadingFile] = useState(false)

  /**
   * 通用 SSE 请求执行函数
   * 封装了所有 AI 填充请求的公共逻辑
   */
  interface SSERequestConfig {
    userContent: string
    displayUserContent?: string
    messageSuffix: string
    logPrefix: string
    defaultCompleteMessage: string
    cancelMessage: string
    errorMessage: string
    payload: Partial<Omit<AIRequestPayload, 'sessionId' | 'messages' | 'canvasOssKey'>>
    onBeforeRequest?: () => Promise<void> | void
    onComplete?: () => void
    /** 指定当前请求对应的面板类型，processing 事件将直接路由到该面板 */
    fillProgressType?: FillProgressType
    skipInitCheck?: boolean
  }

  // 统一处理 SSE 画布事件（executeSSERequest 与 handleSendMessage 复用）
  const applySSECanvasEvent = useCallback((
    event: Parameters<typeof handleCanvasEvent>[0],
    ctx: {
      linkedElementIds: Set<string>
      getChapterPanelId: () => string
      setChapterPanelId: (id: string) => void
      onProjectMatrixGenerated: () => void
      onApplied: () => void
      expandOnEvent?: boolean
    },
  ) => {
    // [MOD] 统一生成元素 ID（在 handleCanvasEvent 之前），确保聊天关联卡片与画布元素使用相同 ID
    // 支持所有在 ELEMENT_TYPE_TITLES 中定义的元素类型
    // [FIX] 始终修正 ID，因为后端返回的 ID 格式可能与画布不一致（如 panel_ksa vs ksa_panel）
    if (
      (event.action === 'create' || event.action === 'set') &&
      event.component &&
      ELEMENT_TYPE_TITLES[event.component] &&
      event.data
    ) {
      // [MOD] 检查画布中是否已存在该类型的元素，如果存在则使用已有 ID（避免 ID 不匹配）
      // [MOD] 使用 canvasElementsRef.current 获取最新的画布元素状态，解决闭包捕获旧值问题
      const currentElements = canvasElementsRef.current
      let existingElement: typeof currentElements[number] | undefined
      if (
        event.component === CanvasComponentType.PROJECT_MATRIX
        || event.component === CanvasComponentType.PROJECT_MATRIX_PANEL
      ) {
        // 项目矩阵需要根据 chapter_id 匹配（支持多个实例）
        const chapterId = (event.data as { chapter_id?: string }).chapter_id
        existingElement = currentElements.find(el =>
          el.type === event.component &&
          (el.data as { chapter_id?: string }).chapter_id === chapterId
        )
      } else {
        // 其他元素根据类型匹配（单例）
        existingElement = currentElements.find(el => el.type === event.component)
      }
      (event.data as { id?: string }).id = existingElement?.id
        || buildCanvasEventElementId(event.component, event.data)
    }

    if (event.component === CanvasComponentType.CHAPTER_PANEL && event.data) {
      ctx.setChapterPanelId(String((event.data as { id?: string }).id || ""))
    }

    if (
      event.action === CanvasAction.BATCH_CREATE
      && event.items?.some((item) => item.component === CanvasComponentType.CHAPTER_CARD)
    ) {
      const chapterPanelIdFromStream = ctx.getChapterPanelId()
      const chapterPanel = canvasElementsRef.current.find(
        (element) => element.id === chapterPanelIdFromStream,
      ) || canvasElementsRef.current.find(
        (element) => element.type === CanvasComponentType.CHAPTER_PANEL,
      )
      if (chapterPanel) {
        // 只在服务端已经返回完整章节时原子替换，上传/HTTP/取消失败不破坏旧内容。
        removeCanvasDownstream(chapterPanel.id)
        updateCanvasPanelChildren(
          chapterPanel.id,
          CanvasComponentType.CHAPTER_PANEL,
          CanvasComponentType.CHAPTER_CARD,
          [],
        )
      }
    }

    if (event.component === CanvasComponentType.PROJECT_MATRIX && event.data) {
      const chapterId = String((event.data as { chapter_id?: string }).chapter_id || "")
      const existingMatrix = canvasElementsRef.current.find(
        (element) => element.type === CanvasComponentType.PROJECT_MATRIX
          && String((element.data as { chapter_id?: string }).chapter_id || "") === chapterId,
      )
      const incomingGenerated = hasGeneratedProjectMatrixContent(event.data)
      if (incomingGenerated) {
        ctx.onProjectMatrixGenerated()
      }
      if (
        existingMatrix
        && hasGeneratedProjectMatrixContent(existingMatrix.data)
        && !incomingGenerated
      ) {
        console.warn("[项目矩阵] 生成失败，保留原有矩阵内容:", chapterId)
        return
      }
      if (existingMatrix && incomingGenerated) {
        removeCanvasDownstream(existingMatrix.id)
      }
    }

    handleCanvasEvent(event)
    ctx.onApplied()

    // canvas 事件触发画布展开并自动收起侧边栏与聊天区域
    if (ctx.expandOnEvent && !hasTriggeredExpandRef.current) {
      enterCanvasMode()
    }

    // [MOD] 检测创建画布元素时，同步插入聊天关联卡片（支持所有在 ELEMENT_TYPE_TITLES 中定义的类型）
    if (
      (event.action === 'create' || event.action === 'set') &&
      event.component &&
      ELEMENT_TYPE_TITLES[event.component] &&
      event.data
    ) {
      const elementId = (event.data as { id: string }).id
      // 避免重复创建关联消息
      if (elementId && !ctx.linkedElementIds.has(elementId)) {
        ctx.linkedElementIds.add(elementId)
        // [MOD] 从 event.data 提取具体标题（O(1) 复杂度）
        const displayTitle = getElementDisplayTitle(event.component, event.data)
        // 创建关联消息
        const linkedMessage = createLinkedElementMessage(elementId, event.component, displayTitle)
        setChatMessages(prev => [...prev, linkedMessage])
        // 设置元素 loading 状态
        setElementLoadingStates(prev => new Map(prev).set(elementId, true))
      }
    }

    // [MOD] 检测源文档事件，关联用户消息的附件与画布元素
    if (event.action === CanvasAction.SET_SOURCE_DOCUMENTS && event.data) {
      const sourceDocsData = event.data as { documents?: Array<{ id: string; ossKey: string; originalFileOssKey: string }> }
      const documents = sourceDocsData.documents || []
      if (documents.length > 0) {
        // 根据 originalFileOssKey 匹配用户消息的附件，更新 linkedElementId
        setChatMessages(prev => prev.map(msg => {
          if (msg.role === 'user' && msg.attachment) {
            // 使用 originalFileOssKey 匹配用户上传时的 ossKey
            const matchedDoc = documents.find(doc => doc.originalFileOssKey === msg.attachment?.ossKey)
            if (matchedDoc && !msg.attachment.linkedElementId) {
              return {
                ...msg,
                attachment: { ...msg.attachment, linkedElementId: matchedDoc.id }
              }
            }
          }
          return msg
        }))
      }
    }
  }, [handleCanvasEvent, removeCanvasDownstream, updateCanvasPanelChildren, enterCanvasMode])

  const executeSSERequest = useCallback(async (config: SSERequestConfig) => {
    // 检查是否可以开始请求
    if (!config.skipInitCheck) {
      const checkResult = canStartAIRequest(isRegenerating, streamingMessageId, isInitialized, sessionId)
      if (!checkResult.canStart) {
        toast.error(checkResult.errorMessage)
        return
      }
    }

    console.log(`[${config.logPrefix}] 开始`)

    // 设置加载状态
    setIsRegenerating(true)

    // 创建消息对
    const { userMessage, assistantPlaceholder, aiMessageId } = createMessagePair(
      config.displayUserContent ?? config.userContent,
      config.messageSuffix
    )

    // 更新消息列表
    setChatMessages((prev) => [...prev, userMessage, assistantPlaceholder])
    pinAndScrollToBottom("auto")
    setStreamingMessageId(aiMessageId)
    resetStreamingText()
    setStreamingThinking("")
    setStreamingQueryResults([])
    setExpandedThinkingIds((prev) => {
      if (!prev.has(aiMessageId)) return prev
      const next = new Set(prev)
      next.delete(aiMessageId)
      return next
    })

    // 重置 AbortController（使用 useSSEStream 提供的方法）
    streamingControllerRef.current?.abort()
    const controller = resetSSEController()
    streamingControllerRef.current = controller
    networkStreamCompletedRef.current = false

    const accumulatedQueryResults: QueryResultPayload[] = []
    // 创建消息提交函数（默认持久化本次流式累积的 queryResults）
    const baseCommitAssistantContent = createMessageCommitter(
      aiMessageId,
      sessionId,
      setChatMessages,
      saveSessionToStorage
    )
    const commitAssistantContent = (
      content: string,
      thinking?: string,
      generationStatus?: ChatMessage["generationStatus"],
      queryResults?: QueryResultPayload[],
    ) =>
      baseCommitAssistantContent(
        content,
        thinking,
        generationStatus,
        queryResults ?? (accumulatedQueryResults.length > 0 ? accumulatedQueryResults : undefined),
      )

    // 思考区展示模式：闲聊模式累积，agent/internal 进度模式仅显示最新一条
    const thinkingState = {
      mode: "accumulate" as ThinkingDisplayMode,
      accumulated: '',
      latest: '',
    }
    // 用于追踪 SSE 错误消息
    let sseErrorMessage = ''
    let sseWarningMessage = ''
    const sseErrorMessages: string[] = []
    let generationSummary: GenerationSummaryEventMessage | null = null
    let generationErrorType = ''
    let appliedCanvasEventCount = 0
    let generatedProjectMatrixCanvasCount = 0
    let chapterPanelIdFromStream = ''
    // [MOD] 用于追踪已创建关联消息的元素ID，避免重复创建（移到 try 外以便 catch 可访问）
    const linkedElementIds = new Set<string>()

    const clearLinkedElementLoading = () => {
      if (linkedElementIds.size > 0) {
        setElementLoadingStates(prev => {
          const newMap = new Map(prev)
          linkedElementIds.forEach(id => newMap.set(id, false))
          return newMap
        })
      }
    }

    try {
      // 执行请求前的准备操作
      if (config.onBeforeRequest) {
        await config.onBeforeRequest()
      }

      // 等待清空/更新操作对应的 React 状态提交，避免上传旧画布快照
      await waitForCanvasStateFlush()

      // 显式同步持久化快照，确保接下来 forceUpload 上传的是最新数据
      const selectedIds = canvasSelectedIdRef.current ? [canvasSelectedIdRef.current] : []
      updateCanvasData(
        canvasElementsRef.current,
        canvasEdgesRef.current,
        canvasSpecialComponentsRef.current,
        selectedIds,
        { skipAutoUpload: true }
      )

      const canvasElementTypeCounts = canvasElementsRef.current.reduce<Record<string, number>>((accumulator, element) => {
        accumulator[element.type] = (accumulator[element.type] || 0) + 1
        return accumulator
      }, {})
      console.log(`[${config.logPrefix}] 画布快照检查`, {
        elementTypeCounts: canvasElementTypeCounts,
        hasProjectMatrix: Boolean(canvasElementTypeCounts[CanvasComponentType.PROJECT_MATRIX]),
        hasCourseReport: Boolean(canvasElementTypeCounts[CanvasComponentType.COURSE_REPORT]),
        specialComponentKeys: Object.keys(canvasSpecialComponentsRef.current || {}),
        selectedIds,
      })

      // [MOD] 强制上传最新画布数据，确保后端获取到最新状态
      const ossKey = await forceCanvasUpload()
      if (!ossKey) {
        commitAssistantContent(config.errorMessage, undefined, "failed")
        if (streamingControllerRef.current === controller) {
          streamingControllerRef.current = null
        }
        setStreamingMessageId(null)
        resetStreamingText()
        setIsRegenerating(false)
        clearLinkedElementLoading()
        console.error(`[${config.logPrefix}] 失败: 画布上传失败`)
        return
      }

      // 构建请求负载
      const payload: AIRequestPayload = {
        sessionId,
        canvasOssKey: ossKey,
        ...resolveAIRequestContext(ossKey),
        messages: [{ role: 'user', content: config.userContent }],
        ...config.payload,
      }

      // 发送请求
      const response = await fetch(getAIRequestUrl(), buildAIRequest(payload, controller.signal))

      if (!response.ok) {
        if (response.status === 403) {
          rotateSessionOnForbidden(aiMessageId)
        } else {
          commitAssistantContent(config.errorMessage, undefined, "failed")
        }
        if (streamingControllerRef.current === controller) {
          streamingControllerRef.current = null
        }
        setStreamingMessageId(null)
        resetStreamingText()
        setIsRegenerating(false)
        clearLinkedElementLoading()
        console.error(`[${config.logPrefix}] 失败: HTTP ${response.status}`)
        return
      }

      // 使用 useSSEStream 的 processStream 处理响应
      const result = await processStream(response, {
        onCanvasEvent: (event) => {
          applySSECanvasEvent(event, {
            linkedElementIds,
            getChapterPanelId: () => chapterPanelIdFromStream,
            setChapterPanelId: (id) => { chapterPanelIdFromStream = id },
            onProjectMatrixGenerated: () => { generatedProjectMatrixCanvasCount += 1 },
            onApplied: () => { appliedCanvasEventCount += 1 },
          })
        },
        onThinkingChunk: (content) => {
          if (thinkingState.mode === "latest") {
            thinkingState.latest = content
            setStreamingThinking(content)
            updateStreamingIndicator("thinking", content)
            return
          }

          thinkingState.accumulated = content
          setStreamingThinking(content)
          updateStreamingIndicator("thinking", content)
        },
        onStatusEvent: (status) => {
          updateStreamingIndicator("status", formatStatusIndicator(status))
        },
        onErrorEvent: (error) => {
          generationErrorType = error.error_type || generationErrorType
          // 保存错误信息，用于最终消息内容
          sseErrorMessage = appendSSEErrorMessage(sseErrorMessages, error)
          // 将错误信息显示在聊天区域
          markStreamingContentStarted()
          setStreamingTextImmediate(sseErrorMessage)
        },
        onWarningEvent: (warning) => {
          sseWarningMessage = warning.message || sseWarningMessage
          if (sseWarningMessage) {
            markStreamingContentStarted()
            setStreamingTextImmediate(sseWarningMessage)
          }
        },
        onGenerationSummary: (summary) => {
          generationSummary = summary
        },
        onQueryResultEvent: (event) => {
          const item: QueryResultPayload = event.tool && !event.data.tool
            ? { ...event.data, tool: event.tool }
            : event.data
          accumulatedQueryResults.push(item)
          setStreamingQueryResults([...accumulatedQueryResults])
        },
        onProgressEvent: (progress) => {
          const progressLine = `[${progress.current}/${progress.total}] ${progress.message}`
          setLatestThinkingMessage(thinkingState, progressLine, setStreamingThinking)
          syncFillProgressFromProgress(progress, config.fillProgressType)
        },
        onProcessingEvent: (event) => {
          setLatestThinkingMessage(thinkingState, event.message, setStreamingThinking)
          updateStreamingIndicator("processing", formatProcessingIndicator(event))
          syncFillProgressFromProcessing(event, config.fillProgressType)
        },
        onModeEvent: (modeEvent) => {
          if (modeEvent.mode === 'course_building') {
            thinkingState.mode = "latest"
          }
        },
        onContentChunk: (content) => {
          if (content.trim()) {
            markStreamingContentStarted()
          }
          pushStreamingText(content)
        },
        onAbort: () => {
          console.log(`[${config.logPrefix}] 流式请求已被用户中止`)
        },
        requireGenerationSummary: config.fillProgressType === 'projectMatrix',
      })

      const finalSummary = result.generationSummary || generationSummary
      const partialSummary = finalSummary?.status === "partial" ? finalSummary : null
      const isPartial = partialSummary !== null
      const finalContent = isPartial
        ? sseWarningMessage || sseErrorMessage || formatGenerationSummaryMessage(partialSummary)
        : sseErrorMessage || result.content.trim() || config.defaultCompleteMessage
      const finalThinking = thinkingState.mode === "latest"
        ? (thinkingState.latest || result.thinking || '')
        : (thinkingState.accumulated || result.thinking || '')
      commitAssistantContent(finalContent, finalThinking || undefined, isPartial ? "partial" : "completed")
      networkStreamCompletedRef.current = true
      if (!isPartial && !sseErrorMessage && finalContent) {
        markStreamingContentStarted()
        const revealController = new AbortController()
        revealSkipControllerRef.current = revealController
        const onOuterAbort = () => revealController.abort()
        controller.signal.addEventListener("abort", onOuterAbort, { once: true })
        try {
          await finishStreamingText(finalContent, revealController.signal)
        } finally {
          controller.signal.removeEventListener("abort", onOuterAbort)
          if (revealSkipControllerRef.current === revealController) {
            revealSkipControllerRef.current = null
          }
        }
      }
      if (controller.signal.aborted || streamingControllerRef.current !== controller) {
        return
      }

      streamingControllerRef.current = null
      networkStreamCompletedRef.current = false
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingQueryResults([])
      setIsRegenerating(false)

      // [MOD] 清除本次 SSE 创建的元素 loading 状态
      clearLinkedElementLoading()

      // SSE 结束后统一重定位画布元素（项目矩阵在流式阶段不做居中，此处统一重排）
      relayoutElements()

      // partial 已保留有效章节，但不是业务成功，不触发成功回调。
      if (!isPartial) {
        config.onComplete?.()
      }

      console.log(`[${config.logPrefix}] ${isPartial ? "部分完成" : "完成"}`)
    } catch (error) {
      networkStreamCompletedRef.current = false
      // AbortError 已在 processStream 内部处理并抛出，这里需要捕获
      if (error instanceof Error && error.name === 'AbortError') {
        // 必须结束占位消息；否则聊天记录会永久停留在“生成中”。
        commitAssistantContent(config.cancelMessage, undefined, "cancelled")
        if (streamingControllerRef.current === controller) {
          streamingControllerRef.current = null
        }
        setStreamingMessageId(null)
        resetStreamingText()
        setStreamingQueryResults([])
        setIsRegenerating(false)
        setIsPreContentIndicatorVisible(false)
        // [MOD] 中止时也清除 loading 状态
        clearLinkedElementLoading()
        return
      }

      const fallback = controller.signal.aborted
        ? config.cancelMessage
        : sseErrorMessage || config.errorMessage
      const generationStatus = resolveFailedGenerationStatus(
        generationSummary,
        generationErrorType,
        generatedProjectMatrixCanvasCount,
      )
      commitAssistantContent(fallback, undefined, generationStatus)

      if (streamingControllerRef.current === controller) {
        streamingControllerRef.current = null
      }
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingQueryResults([])
      setIsRegenerating(false)
      setIsPreContentIndicatorVisible(false)
      // [MOD] 错误时也清除 loading 状态
      clearLinkedElementLoading()

      if (appliedCanvasEventCount > 0) {
        relayoutElements()
      }

      console.error(`[${config.logPrefix}] 失败:`, error)
    }
  }, [isRegenerating, streamingMessageId, isInitialized, sessionId, applySSECanvasEvent, processStream, resetSSEController, forceCanvasUpload, waitForCanvasStateFlush, updateCanvasData, syncFillProgressFromProcessing, syncFillProgressFromProgress, updateStreamingIndicator, markStreamingContentStarted, relayoutElements, rotateSessionOnForbidden, pinAndScrollToBottom, pushStreamingText, finishStreamingText, setStreamingTextImmediate, resetStreamingText])

  const restoreRegenerateTargetSelection = useCallback((targetId?: string | null) => {
    if (typeof targetId !== "string" || targetId.length === 0) {
      return
    }

    // [MOD] 重做完成后保持原目标组件为选中态
    selectCanvasElement(targetId)
  }, [selectCanvasElement])

  // 处理章节项目面板自动填充请求
  // [MOD] 增加 userPrompt 参数，支持重做时传入用户提示词
  const handleFillChapterPanel = useCallback(async (targetPanelId?: string, userPrompt?: string, displayUserContent?: string) => {
    const currentElements = canvasElementsRef.current
    const readiness = getChapterGenerationReadiness(currentElements)
    if (!readiness.ready) {
      toast.error(readiness.message)
      return
    }
    // 判断面板是否有内容（子节点）
    const chapterPanel = targetPanelId
      ? currentElements.find(el => el.id === targetPanelId)
      : currentElements.find(el => el.type === CanvasComponentType.CHAPTER_PANEL)
    const hasContent = chapterPanel
      ? currentElements.some(el => el.parentId === chapterPanel.id)
      : false
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    // 优先使用用户提示词，否则使用默认提示词
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.CHAPTER_PANEL]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-chapter-panel",
      logPrefix: `填充章节项目${targetPanelId ? ` 目标面板: ${targetPanelId}` : ""}`,
      defaultCompleteMessage: "章节项目已自动填充",
      cancelMessage: "已取消填充操作。",
      errorMessage: "章节项目填充失败，请稍后再试。",
      payload: {
        fill_chapter_panel: true,
        ...(targetPanelId && { target_panel_id: targetPanelId }),
      },
      fillProgressType: 'chapters',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetPanelId)
      },
      onComplete: () => {
        updateFillProgress('chapters', null)
        restoreRegenerateTargetSelection(targetPanelId)
      },
    })
    updateFillProgress('chapters', null)
  }, [executeSSERequest, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理教学目标面板自动填充请求
  // [MOD] 增加 userPrompt 参数，支持重做时传入用户提示词
  const handleFillObjectivePanel = useCallback(async (targetPanelId?: string, userPrompt?: string, displayUserContent?: string) => {
    // 判断面板是否有内容（子节点）
    const objectivePanel = targetPanelId
      ? canvasElements.find(el => el.id === targetPanelId)
      : canvasElements.find(el => el.type === CanvasComponentType.OBJECTIVE_PANEL)
    const hasContent = objectivePanel
      ? canvasElements.some(el => el.parentId === objectivePanel.id)
      : false
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    // 优先使用用户提示词，否则使用默认提示词
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.OBJECTIVE_PANEL]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-objective-panel",
      logPrefix: `填充教学目标${targetPanelId ? ` 目标面板: ${targetPanelId}` : ""}`,
      defaultCompleteMessage: "教学目标已自动填充",
      cancelMessage: "已取消填充操作。",
      errorMessage: "教学目标填充失败，请稍后再试。",
      payload: {
        fill_objective_panel: true,
        ...(targetPanelId && { target_panel_id: targetPanelId }),
      },
      fillProgressType: 'objectives',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetPanelId)
        if (objectivePanel) {
          console.log("[填充教学目标] 删除下游组件，保留当前教学目标面板:", objectivePanel.id)
          removeCanvasDownstream(objectivePanel.id)
        }
        // 清空教学目标面板子节点（填充前必须清空，否则原有内容会传到后台）
        if (objectivePanel) {
          console.log("[填充教学目标] 清空教学目标面板:", objectivePanel.id)
          updateCanvasPanelChildren(objectivePanel.id, CanvasComponentType.OBJECTIVE_PANEL, CanvasComponentType.OBJECTIVE_CARD, [])
        }
      },
      onComplete: () => {
        updateFillProgress('objectives', null)
        restoreRegenerateTargetSelection(targetPanelId)
      },
    })
    updateFillProgress('objectives', null)
  }, [executeSSERequest, canvasElements, removeCanvasDownstream, updateCanvasPanelChildren, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理画布组件重做请求
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleRegenerate = useCallback(async (nodeId: string, nodeType: CanvasComponentType, _nodeName: string) => {
    // 获取颜色配置
    const flowNodeType = CANVAS_TO_FLOW_TYPE[nodeType] as Parameters<typeof getNodeColorConfig>[0]
    const colorConfig = getNodeColorConfig(flowNodeType)

    // 获取组件类型的中文名称
    const elementTypeName = ELEMENT_TYPE_TITLES[nodeType] || nodeType

    // 设置重做标签，聚焦输入框
    setRegenerateTag({
      component_id: nodeId,
      component_type: nodeType,
      node_name: elementTypeName,
      color_config: colorConfig,
    })

    // 选中重做目标组件
    selectCanvasElement(nodeId)

    // 展开聊天区域并聚焦输入框
    setIsChatPaneCollapsed(false)
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
    })
  }, [selectCanvasElement])

  // 处理课程矩阵自动填充请求
  // [MOD] 添加可选参数 targetMatrixId，支持重做时指定目标矩阵
  const handleFillCourseMatrix = useCallback(async (targetMatrixId?: string, userPrompt?: string, displayUserContent?: string) => {
    // 判断课程矩阵是否有内容
    const courseMatrix = targetMatrixId
      ? canvasElements.find(el => el.id === targetMatrixId)
      : canvasElements.find(el => el.type === CanvasComponentType.COURSE_MATRIX)
    const matrixData = courseMatrix?.data as { rows?: unknown[] } | undefined
    const hasContent = matrixData?.rows && matrixData.rows.length > 0
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.COURSE_MATRIX]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-matrix",
      logPrefix: `填充课程矩阵${targetMatrixId ? ` 目标矩阵: ${targetMatrixId}` : ""}`,
      defaultCompleteMessage: "课程矩阵已自动填充支撑关系",
      cancelMessage: "已取消填充操作。",
      errorMessage: "课程矩阵填充失败，请稍后再试。",
      payload: {
        fill_course_matrix: true,
        ...(targetMatrixId && { target_matrix_id: targetMatrixId }),
      },
      fillProgressType: 'matrix',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetMatrixId)
        if (courseMatrix) {
          console.log("[填充课程矩阵] 删除下游组件，保留当前课程矩阵:", courseMatrix.id)
          removeCanvasDownstream(courseMatrix.id)
        }
        // 清空课程矩阵数据（填充前必须清空，否则原有内容会传到后台）
        if (courseMatrix) {
          console.log("[填充课程矩阵] 清空课程矩阵:", courseMatrix.id)
          updateCanvasElementData(courseMatrix.id, { rows: [] })
        }
      },
      onComplete: () => {
        updateFillProgress('matrix', null)
        restoreRegenerateTargetSelection(targetMatrixId)
      },
    })
    // 确保进度在任何情况下都被清除
    updateFillProgress('matrix', null)
  }, [executeSSERequest, canvasElements, removeCanvasDownstream, updateCanvasElementData, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理项目矩阵自动填充请求
  // [MOD] 添加可选参数 targetMatrixId，支持重做时指定目标矩阵
  const handleFillProjectMatrix = useCallback(async (targetMatrixId?: string, userPrompt?: string, displayUserContent?: string) => {
    const currentElements = canvasElementsRef.current
    const projectMatrices = targetMatrixId
      ? currentElements.filter(el => el.id === targetMatrixId && el.type === CanvasComponentType.PROJECT_MATRIX)
      : currentElements.filter(el => el.type === CanvasComponentType.PROJECT_MATRIX)
    const projectMatrix = projectMatrices[0]
    const matrixData = projectMatrix?.data as { rows?: unknown[]; chapter_id?: string } | undefined
    const hasContent = matrixData?.rows && matrixData.rows.length > 0
    const targetChapterId = targetMatrixId ? matrixData?.chapter_id : undefined
    if (targetMatrixId && !targetChapterId) {
      console.warn("[填充项目矩阵] 缺少目标章节ID，已取消重做:", {
        targetMatrixId,
        projectMatrix,
      })
      toast.error("未找到当前项目矩阵对应的章节标识，无法单独重做。")
      return
    }
    const readiness = getProjectMatrixGenerationReadiness(
      currentElements,
      targetMatrixId ? targetChapterId : undefined,
    )
    if (!readiness.ready) {
      toast.error(readiness.message)
      return
    }
    if (projectMatrices.length === 0) {
      toast.error("未找到可生成的项目矩阵，请先检查章节及课程要点。")
      return
    }
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.PROJECT_MATRIX]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-project-matrix",
      logPrefix: `填充项目矩阵${targetChapterId ? ` 目标章节: ${targetChapterId}` : targetMatrixId ? ` 目标矩阵: ${targetMatrixId}` : ""}`,
      defaultCompleteMessage: "项目矩阵已自动填充任务目标和支撑关系",
      cancelMessage: "已取消填充操作。",
      errorMessage: "项目矩阵填充失败，请稍后再试。",
      payload: {
        fill_project_matrix: true,
        ...(targetChapterId && { target_chapter_id: targetChapterId }),
      },
      fillProgressType: 'projectMatrix',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetMatrixId)
      },
      onComplete: () => {
        updateFillProgress('projectMatrix', null)
        restoreRegenerateTargetSelection(targetMatrixId)
      },
    })
    updateFillProgress('projectMatrix', null)
  }, [executeSSERequest, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理课程信息自动填充请求（从源文档生成课程基本信息）
  const handleFillCourseInfo = useCallback(async (courseInfoId: string, userPrompt?: string, displayUserContent?: string) => {
    if (!sessionId) {
      console.warn("[填充课程信息] 缺少sessionId")
      return
    }

    // 判断课程信息是否有内容
    const courseInfo = canvasElements.find(el => el.id === courseInfoId || el.type === CanvasComponentType.COURSE_INFO)
    const courseData = courseInfo?.data as { name?: string; metadata?: Record<string, unknown> } | undefined
    const hasContent = !!(courseData?.name || (courseData?.metadata && Object.keys(courseData.metadata).length > 0))
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.COURSE_INFO]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-course-info",
      logPrefix: `填充课程信息 课程信息ID: ${courseInfoId}`,
      defaultCompleteMessage: "课程基本信息已自动填充",
      cancelMessage: "已取消填充操作。",
      errorMessage: "课程信息填充失败，请稍后再试。",
      payload: {
        fill_course_info: true,
        target_course_info_id: courseInfoId,
      },
      fillProgressType: 'courseInfo',
      skipInitCheck: true,
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(courseInfoId)
        if (courseInfo) {
          console.log("[填充课程信息] 删除下游组件，保留当前课程信息:", courseInfo.id)
          removeCanvasDownstream(courseInfo.id)
        }
      },
      onComplete: () => {
        updateFillProgress('courseInfo', null)
        restoreRegenerateTargetSelection(courseInfoId)
      },
    })
    updateFillProgress('courseInfo', null)
  }, [sessionId, canvasElements, executeSSERequest, removeCanvasDownstream, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理课点信息自动填充请求
  // [MOD] 增加 userPrompt 参数，支持重做时传入用户提示词
  const handleFillCoursePoints = useCallback(async (targetPanelId?: string, userPrompt?: string, displayUserContent?: string) => {
    // 判断课点面板是否有内容（子节点）
    const coursePointPanel = targetPanelId
      ? canvasElements.find(el => el.id === targetPanelId)
      : canvasElements.find(el => el.type === CanvasComponentType.COURSE_POINT_PANEL)
    const hasContent = coursePointPanel
      ? canvasElements.some(el => el.parentId === coursePointPanel.id)
      : false
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    // 优先使用用户提示词，否则使用默认提示词
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.COURSE_POINT_PANEL]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-course-points",
      logPrefix: `填充课点信息${targetPanelId ? ` 目标面板: ${targetPanelId}` : ""}`,
      defaultCompleteMessage: "课点信息已自动生成",
      cancelMessage: "已取消填充操作。",
      errorMessage: "课点信息生成失败，请稍后再试。",
      payload: {
        fill_course_point_panel: true,
        ...(targetPanelId && { target_panel_id: targetPanelId }),
      },
      fillProgressType: 'coursePoints',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetPanelId)
        if (coursePointPanel) {
          console.log("[填充课点信息] 删除下游组件，保留当前课点面板:", coursePointPanel.id)
          removeCanvasDownstream(coursePointPanel.id)
        }
        // 清空课点面板子节点（填充前必须清空，否则原有内容会传到后台）
        if (coursePointPanel) {
          console.log("[填充课点信息] 清空课点面板:", coursePointPanel.id)
          updateCanvasPanelChildren(coursePointPanel.id, CanvasComponentType.COURSE_POINT_PANEL, CanvasComponentType.COURSE_POINT_CARD, [])
        }
      },
      onComplete: () => {
        updateFillProgress('coursePoints', null)
        restoreRegenerateTargetSelection(targetPanelId)
      },
    })
    updateFillProgress('coursePoints', null)
  }, [executeSSERequest, canvasElements, removeCanvasDownstream, updateCanvasPanelChildren, updateFillProgress, restoreRegenerateTargetSelection])

  // 处理 KSA 面板自动填充请求
  // [MOD] 增加 userPrompt 参数，支持重做时传入用户提示词
  const handleFillKsa = useCallback(async (targetPanelId?: string, userPrompt?: string, displayUserContent?: string) => {
    // 判断 KSA 面板是否有内容（子节点）
    const ksaPanel = targetPanelId
      ? canvasElements.find(el => el.id === targetPanelId)
      : canvasElements.find(el => el.type === CanvasComponentType.KSA_PANEL)
    const hasContent = ksaPanel
      ? canvasElements.some(el => el.parentId === ksaPanel.id)
      : false
    const promptPrefix = hasContent ? "请帮我重新完善" : "请帮我完善"
    // 优先使用用户提示词，否则使用默认提示词
    const finalPrompt = userPrompt || `${promptPrefix}${ELEMENT_TYPE_TITLES[CanvasComponentType.KSA_PANEL]}的内容`

    await executeSSERequest({
      userContent: finalPrompt,
      displayUserContent,
      messageSuffix: "fill-ksa",
      logPrefix: `填充KSA${targetPanelId ? ` 目标面板: ${targetPanelId}` : ""}`,
      defaultCompleteMessage: "KSA三要素已自动生成",
      cancelMessage: "已取消填充操作。",
      errorMessage: "KSA生成失败，请稍后再试。",
      payload: {
        fill_ksa_panel: true,
        ...(targetPanelId && { target_panel_id: targetPanelId }),
      },
      fillProgressType: 'ksa',
      onBeforeRequest: () => {
        restoreRegenerateTargetSelection(targetPanelId)
        if (ksaPanel) {
          console.log("[填充KSA] 删除下游组件，保留当前KSA面板:", ksaPanel.id)
          removeCanvasDownstream(ksaPanel.id)
        }
        // 清空KSA面板子节点（填充前必须清空，否则原有内容会传到后台）
        if (ksaPanel) {
          console.log("[填充KSA] 清空KSA面板:", ksaPanel.id)
          updateCanvasPanelChildren(ksaPanel.id, CanvasComponentType.KSA_PANEL, CanvasComponentType.KSA_ITEM, [])
        }
      },
      onComplete: () => {
        updateFillProgress('ksa', null)
        restoreRegenerateTargetSelection(targetPanelId)
      },
    })
    // 确保进度被清除（包括错误情况）
    updateFillProgress('ksa', null)
  }, [executeSSERequest, canvasElements, removeCanvasDownstream, updateCanvasPanelChildren, updateFillProgress, restoreRegenerateTargetSelection])

  // 停止生成处理函数
  const handleStopGeneration = useCallback(async () => {
    const wasNetworkDone = networkStreamCompletedRef.current
    if (wasNetworkDone) {
      // 仅跳过分片收尾动画，让主流程继续执行 clearLinkedElementLoading / relayoutElements / onComplete
      revealSkipControllerRef.current?.abort()
      revealSkipControllerRef.current = null
      setRegenerateTag(null)
      return
    }
    // 取消流式请求
    revealSkipControllerRef.current?.abort()
    revealSkipControllerRef.current = null
    streamingControllerRef.current?.abort()
    streamingControllerRef.current = null
    networkStreamCompletedRef.current = false

    // 保存当前流式消息ID和已累积内容（在清除状态之前）
    const currentStreamingId = streamingMessageId
    const accumulatedContent = getLatestRawStreamingText() || streamingText
    const accumulatedThinking = streamingThinking
    const stoppedQueryResults = streamingQueryResults

    // 更新正在流式生成的消息，将其标记为已完成
    if (currentStreamingId) {
      const finalContent = accumulatedContent.trim() || '已停止生成'
      setChatMessages((prev) => {
        const updatedMessages = prev.map((message) =>
          message.id === currentStreamingId
            ? {
                ...message,
                content: finalContent,
                thinking: accumulatedThinking || undefined,
                isStreaming: false,
                ...(stoppedQueryResults.length > 0 ? { queryResults: stoppedQueryResults } : {}),
              }
            : message
        )
        // 保存到 localStorage
        if (sessionId) {
          saveSessionToStorage(sessionId, updatedMessages)
        }
        return updatedMessages
      })
    }

    // 清除所有loading状态
    setStreamingMessageId(null)
    resetStreamingText()
    setStreamingThinking('')
    setStreamingQueryResults([])
    setIsRegenerating(false)
    setRegenerateTag(null)

    // 通知后端终止生成
    if (sessionId) {
      try {
        await fetch(AI_API_CONFIG.CANCEL_PATH, {
          method: 'POST',
          headers: buildAIAuthHeaders({
            'Content-Type': 'application/json',
          }),
          body: JSON.stringify({ session_id: sessionId }),
        })
        console.log("[停止生成] 已通知后端终止生成")
      } catch (error) {
        console.error("[停止生成] 通知后端失败:", error)
      }
    }

    console.log("[停止生成] 用户手动停止了生成")
  }, [streamingMessageId, streamingText, streamingThinking, streamingQueryResults, sessionId, getLatestRawStreamingText, resetStreamingText])

  // 处理发送聊天消息
  const handleSendMessage = useCallback(async () => {
    if ((!inputMessage.trim() && !regenerateTag) || !isInitialized || !sessionId) {
      return
    }

    // [MOD] 检测是否有重做标签，调用对应的 fill_xxx 函数
    if (regenerateTag) {
      const userPrompt = inputMessage.trim()
      const regenerateInstruction = `请帮我重新设计${regenerateTag.node_name}`
      const finalRegeneratePrompt = userPrompt
        ? `${regenerateInstruction}：${userPrompt}`
        : regenerateInstruction
      const displayRegeneratePrompt = userPrompt || regenerateInstruction
      const targetId = regenerateTag.component_id
      const componentType = regenerateTag.component_type

      selectCanvasElement(targetId)

      // 清空标签和输入框
      setRegenerateTag(null)
      setInputMessage("")
      textareaRef.current?.blur()

      // 根据组件类型调用对应的 fill 函数
      switch (componentType) {
        case CanvasComponentType.COURSE_POINT_PANEL:
          await handleFillCoursePoints(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.KSA_PANEL:
          await handleFillKsa(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.CHAPTER_PANEL:
          await handleFillChapterPanel(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.OBJECTIVE_PANEL:
          await handleFillObjectivePanel(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.COURSE_MATRIX:
          await handleFillCourseMatrix(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.PROJECT_MATRIX:
          await handleFillProjectMatrix(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        case CanvasComponentType.COURSE_INFO:
          await handleFillCourseInfo(targetId, finalRegeneratePrompt, displayRegeneratePrompt)
          break
        default:
          console.warn("[重做] 不支持的组件类型:", componentType)
      }
      return
    }

    const trimmedContent = inputMessage.trim()

    // 处理附件上传
    let attachment: MessageAttachment | undefined
    if (attachedFiles.length > 0) {
      const fileToUpload = attachedFiles[0]
      setIsUploadingFile(true)

      try {
        const uploadResult = await uploadFileToOss(fileToUpload.file)
        if (uploadResult) {
          attachment = {
            name: fileToUpload.name,
            url: uploadResult.url,
            ossKey: uploadResult.ossKey,
            type: fileToUpload.type,
            size: fileToUpload.size,
          }
        } else {
          toast.error("文件上传失败，消息将不包含附件")
        }
      } catch (error) {
        console.error("文件上传出错:", error)
        toast.error("文件上传失败，消息将不包含附件")
      } finally {
        setIsUploadingFile(false)
      }
    }

    // 使用工具函数创建消息对
    const { userMessage, assistantPlaceholder, aiMessageId } = createMessagePair(
      trimmedContent,
      "ai",
      attachment
    )

    setChatMessages((prev) => [...prev, userMessage, assistantPlaceholder])
    pinAndScrollToBottom("auto")
    setInputMessage("")
    clearAttachedFiles()
    textareaRef.current?.blur()
    setStreamingMessageId(aiMessageId)
    resetStreamingText()
    setStreamingThinking("")
    setStreamingQueryResults([])
    setExpandedThinkingIds((prev) => {
      if (!prev.has(aiMessageId)) return prev
      const next = new Set(prev)
      next.delete(aiMessageId)
      return next
    })

    // 重置 AbortController（使用 useSSEStream 提供的方法）
    streamingControllerRef.current?.abort()
    const controller = resetSSEController()
    streamingControllerRef.current = controller
    networkStreamCompletedRef.current = false

    const accumulatedQueryResults: QueryResultPayload[] = []
    // 使用工具函数创建消息提交器（默认持久化本次流式累积的 queryResults）
    const baseCommitAssistantContent = createMessageCommitter(
      aiMessageId,
      sessionId,
      setChatMessages,
      saveSessionToStorage
    )
    const commitAssistantContent = (
      content: string,
      thinking?: string,
      generationStatus?: ChatMessage["generationStatus"],
      queryResults?: QueryResultPayload[],
    ) =>
      baseCommitAssistantContent(
        content,
        thinking,
        generationStatus,
        queryResults ?? (accumulatedQueryResults.length > 0 ? accumulatedQueryResults : undefined),
      )

    // 用于追踪 SSE 错误消息
    let sseErrorMessage = ''
    let sseWarningMessage = ''
    const sseErrorMessages: string[] = []
    let generationSummary: GenerationSummaryEventMessage | null = null
    let generationErrorType = ''
    let appliedCanvasEventCount = 0
    let generatedProjectMatrixCanvasCount = 0
    let sawProjectMatrixFailureWarning = false
    let chapterPanelIdFromStream = ''
    // 思考区展示模式：闲聊模式累积，agent/internal 进度模式仅显示最新一条
    const thinkingState = {
      mode: "accumulate" as ThinkingDisplayMode,
      accumulated: '',
      latest: '',
    }
    // [MOD] 用于追踪已创建关联消息的元素ID，避免重复创建（移到 try 外以便 catch 可访问）
    const linkedElementIds = new Set<string>()

    const clearLinkedElementLoading = () => {
      if (linkedElementIds.size > 0) {
        setElementLoadingStates(prev => {
          const newMap = new Map(prev)
          linkedElementIds.forEach(id => newMap.set(id, false))
          return newMap
        })
      }
    }

    try {
      // 等待画布状态稳定，并显式同步快照到持久化层
      await waitForCanvasStateFlush()
      const selectedIds = canvasSelectedIdRef.current ? [canvasSelectedIdRef.current] : []
      updateCanvasData(
        canvasElementsRef.current,
        canvasEdgesRef.current,
        canvasSpecialComponentsRef.current,
        selectedIds,
        { skipAutoUpload: true }
      )

      // [MOD] 强制上传最新画布数据，确保后端获取到最新状态
      const ossKey = await forceCanvasUpload()

      // 构建消息数组（包含文件附件）
      const messages: Array<{ role: string; content: string; type?: string }> = []
      if (attachment) {
        messages.push({ role: 'user', content: attachment.ossKey, type: 'file' })
      }
      messages.push({ role: 'user', content: trimmedContent })

      // 构建请求负载
      const payload: AIRequestPayload = {
        sessionId,
        canvasOssKey: ossKey || undefined,
        ...resolveAIRequestContext(ossKey),
        messages,
      }

      const response = await fetch(getAIRequestUrl(), buildAIRequest(payload, controller.signal))

      if (!response.ok) {
        if (response.status === 403) {
          rotateSessionOnForbidden(aiMessageId)
        } else {
          const fallback = controller.signal.aborted
            ? "已取消本次 AI 响应。"
            : "抱歉，AI 服务暂时不可用，请稍后再试。"
          commitAssistantContent(fallback, undefined, "failed")
        }
        if (streamingControllerRef.current === controller) {
          streamingControllerRef.current = null
        }
        setStreamingMessageId(null)
        resetStreamingText()
        clearLinkedElementLoading()
        console.error(`[聊天] 请求失败: HTTP ${response.status}`)
        return
      }

      // 使用 useSSEStream 的 processStream 处理响应
      const result = await processStream(response, {
        onCanvasEvent: (event) => {
          applySSECanvasEvent(event, {
            linkedElementIds,
            getChapterPanelId: () => chapterPanelIdFromStream,
            setChapterPanelId: (id) => { chapterPanelIdFromStream = id },
            onProjectMatrixGenerated: () => { generatedProjectMatrixCanvasCount += 1 },
            onApplied: () => { appliedCanvasEventCount += 1 },
            expandOnEvent: true,
          })
        },
        onThinkingChunk: (content) => {
          if (thinkingState.mode === "latest") {
            thinkingState.latest = content
            setStreamingThinking(content)
            updateStreamingIndicator("thinking", content)
            return
          }

          thinkingState.accumulated = content
          setStreamingThinking(content)
          updateStreamingIndicator("thinking", content)
        },
        onStatusEvent: (status) => {
          updateStreamingIndicator("status", formatStatusIndicator(status))
        },
        onUIEvent: (event) => {
          // show_panel 动作触发画布展开并自动收起侧边栏与聊天区域
          if (event.action === 'show_panel') {
            if (!hasTriggeredExpandRef.current) {
              enterCanvasMode()
            }
          }
          console.log('[UI事件]', event.action, event)
        },
        onProgressEvent: (progress) => {
          const progressLine = `[${progress.current}/${progress.total}] ${progress.message}`
          setLatestThinkingMessage(thinkingState, progressLine, setStreamingThinking)
          syncFillProgressFromProgress(progress)
        },
        onProcessingEvent: (event) => {
          setLatestThinkingMessage(thinkingState, event.message, setStreamingThinking)
          updateStreamingIndicator("processing", formatProcessingIndicator(event))
          syncFillProgressFromProcessing(event)
        },
        onModeEvent: (modeEvent) => {
          if (modeEvent.mode === 'course_building') {
            thinkingState.mode = "latest"
          }
          // chat 模式时收起画布
          if (modeEvent.mode === 'chat') {
            setIsCanvasExpanded(false)
            setIsChatPaneCollapsed(false)
            hasTriggeredExpandRef.current = false
          }
        },
        onErrorEvent: (error) => {
          generationErrorType = error.error_type || generationErrorType
          // 保存错误信息，用于最终消息内容
          sseErrorMessage = appendSSEErrorMessage(sseErrorMessages, error)
          // 将错误信息显示在聊天区域
          markStreamingContentStarted()
          setStreamingTextImmediate(sseErrorMessage)
        },
        onWarningEvent: (warning) => {
          sseWarningMessage = warning.message || sseWarningMessage
          sawProjectMatrixFailureWarning = sawProjectMatrixFailureWarning
            || isProjectMatrixFailureWarning(warning.message || "")
          if (sseWarningMessage) {
            markStreamingContentStarted()
            setStreamingTextImmediate(sseWarningMessage)
          }
        },
        onGenerationSummary: (summary) => {
          generationSummary = summary
        },
        onQueryResultEvent: (event) => {
          const item: QueryResultPayload = event.tool && !event.data.tool
            ? { ...event.data, tool: event.tool }
            : event.data
          accumulatedQueryResults.push(item)
          setStreamingQueryResults([...accumulatedQueryResults])
        },
        onContentChunk: (content) => {
          if (content.trim()) {
            markStreamingContentStarted()
          }
          pushStreamingText(content)
        },
        onLegacyFormat: (legacy) => {
          // 旧格式响应中的 canvas_update 触发画布展开并自动收起侧边栏与聊天区域
          if (legacy.canvas_update) {
            if (!hasTriggeredExpandRef.current) {
              enterCanvasMode()
            }
          }
        },
        onAbort: () => {
          console.log('[聊天] 流式请求已被用户中止')
        },
      })

      const finalSummary = result.generationSummary || generationSummary
      const partialSummary = finalSummary?.status === "partial" ? finalSummary : null
      // 兼容灰度发布：旧路由可能有 warning/canvas 但缺 summary，
      // 这种情况也不能把项目矩阵误标为已完成。
      const isCompatiblePartial = Boolean(
        !finalSummary
        && sawProjectMatrixFailureWarning
        && generatedProjectMatrixCanvasCount > 0,
      )
      const isCompatibleFailed = Boolean(
        !finalSummary
        && sawProjectMatrixFailureWarning
        && generatedProjectMatrixCanvasCount === 0,
      )
      const isPartial = partialSummary !== null || isCompatiblePartial
      const finalContent = isPartial || isCompatibleFailed
        ? sseWarningMessage
          || sseErrorMessage
          || (partialSummary
            ? formatGenerationSummaryMessage(partialSummary)
            : '项目矩阵部分生成失败，已保留有效章节。')
        : sseErrorMessage || result.content.trim() || 'AI 暂无新的建议，请稍后再试。'
      const finalThinking = thinkingState.mode === "latest"
        ? (thinkingState.latest || result.thinking || '')
        : (thinkingState.accumulated || result.thinking || '')
      commitAssistantContent(
        finalContent,
        finalThinking || undefined,
        isCompatibleFailed ? "failed" : isPartial ? "partial" : "completed",
      )
      networkStreamCompletedRef.current = true
      if (!isPartial && !isCompatibleFailed && !sseErrorMessage && finalContent) {
        markStreamingContentStarted()
        const revealController = new AbortController()
        revealSkipControllerRef.current = revealController
        const onOuterAbort = () => revealController.abort()
        controller.signal.addEventListener("abort", onOuterAbort, { once: true })
        try {
          await finishStreamingText(finalContent, revealController.signal)
        } finally {
          controller.signal.removeEventListener("abort", onOuterAbort)
          if (revealSkipControllerRef.current === revealController) {
            revealSkipControllerRef.current = null
          }
        }
      }
      if (controller.signal.aborted || streamingControllerRef.current !== controller) {
        return
      }
      streamingControllerRef.current = null
      networkStreamCompletedRef.current = false
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingQueryResults([])
      // [MOD] 清除本次 SSE 创建的元素 loading 状态
      clearLinkedElementLoading()
      // SSE 结束后统一重定位画布元素（项目矩阵在流式阶段不做居中，此处统一重排）
      relayoutElements()
      // 不清空思考内容，保留显示"思考完毕"状态
    } catch (error) {
      networkStreamCompletedRef.current = false
      // AbortError 已在 processStream 内部处理并抛出，这里需要捕获
      if (error instanceof Error && error.name === 'AbortError') {
        commitAssistantContent("已取消本次 AI 响应。", undefined, "cancelled")
        if (streamingControllerRef.current === controller) {
          streamingControllerRef.current = null
        }
        setStreamingMessageId(null)
        resetStreamingText()
        setStreamingQueryResults([])
        setIsPreContentIndicatorVisible(false)
        // [MOD] 中止时也清除 loading 状态
        clearLinkedElementLoading()
        return
      }

      const fallback = controller.signal.aborted
        ? "已取消本次 AI 响应。"
        : sseErrorMessage || "抱歉，AI 服务暂时不可用，请稍后再试。"
      const generationStatus = resolveFailedGenerationStatus(
        generationSummary,
        generationErrorType,
        generatedProjectMatrixCanvasCount,
      )
      commitAssistantContent(fallback, undefined, generationStatus)
      if (streamingControllerRef.current === controller) {
        streamingControllerRef.current = null
      }
      setStreamingMessageId(null)
      resetStreamingText()
      setStreamingQueryResults([])
      setIsPreContentIndicatorVisible(false)
      // [MOD] 错误时也清除 loading 状态
      clearLinkedElementLoading()

      if (appliedCanvasEventCount > 0) {
        relayoutElements()
      }
    }
  }, [inputMessage, isInitialized, sessionId, regenerateTag, attachedFiles, uploadFileToOss, applySSECanvasEvent, processStream, resetSSEController, handleFillCoursePoints, handleFillKsa, handleFillChapterPanel, handleFillObjectivePanel, handleFillCourseMatrix, handleFillProjectMatrix, handleFillCourseInfo, clearAttachedFiles, forceCanvasUpload, waitForCanvasStateFlush, updateCanvasData, syncFillProgressFromProcessing, syncFillProgressFromProgress, updateStreamingIndicator, markStreamingContentStarted, selectCanvasElement, relayoutElements, rotateSessionOnForbidden, enterCanvasMode, pinAndScrollToBottom, pushStreamingText, finishStreamingText, setStreamingTextImmediate, resetStreamingText])

  // 连接菜单处理器
  const handleConnectionMenuSelect = useMemo(
    () => createConnectionMenuHandler({
      canvasElements,
      handleCanvasEvent,
      handleFillCourseMatrix,
      handleFillProjectMatrix,
      handleFillChapterPanel,
      handleFillObjectivePanel,
      handleFillCourseInfo,
      handleFillCoursePoints,
      handleFillKsa,
      waitForCanvasStateFlush,
    }),
    [
      canvasElements,
      handleCanvasEvent,
      handleFillCourseMatrix,
      handleFillProjectMatrix,
      handleFillChapterPanel,
      handleFillObjectivePanel,
      handleFillCourseInfo,
      handleFillCoursePoints,
      handleFillKsa,
      waitForCanvasStateFlush,
    ]
  )

  // 处理 Panel 空状态加号点击：课点面板直接触发重做，无需等待用户输入
  const handlePanelAdd = useCallback((panelType: string, panelId: string) => {
    if (panelType !== FlowNodeType.COURSE_POINT_PANEL) {
      return
    }

    void handleFillCoursePoints(panelId)
  }, [handleFillCoursePoints])

  const isFullWidth = isDrawerFullscreen || isCanvasExpanded

  return (
    <Sheet open={open} onOpenChange={handleDrawerOpenChange}>
      <SheetContent
        side="right"
        showClose={false}
        onEscapeKeyDown={(event) => {
          if (
            isSidebarExpanded &&
            typeof window !== "undefined" &&
            window.innerWidth < 640 &&
            !document.querySelector('[data-slot="dialog-content"], [data-slot="alert-dialog-content"]')
          ) {
            event.preventDefault()
            setIsSidebarExpanded(false)
          }
        }}
        className={`ai-drawer-content p-0 bg-background border-border/40 transition-[width] duration-300 ease-out ${
          isFullWidth
            ? "!w-full !max-w-none border-l-0"
            : "!w-full !max-w-full border-l-0 sm:border-l sm:!w-[692px] lg:!w-[749px] xl:!w-[807px] 2xl:!w-[864px]"
        }`}
      >
        <div
          className="flex h-full min-h-0 relative"
          {...dragHandlers}
        >
          {/* 全局拖拽覆盖层 */}
          {isDragging && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm ai-drop-overlay-enter">
              <div className="flex flex-col items-center gap-3 p-8 rounded-2xl bg-primary/5 border-2 border-dashed border-primary">
                <FileText className="h-12 w-12 text-primary" />
                <span className="text-lg font-medium text-primary">释放以添加文件</span>
                <span className="text-sm text-muted-foreground">支持 .md、.txt、.docx、.pdf、.xlsx、.csv、.json</span>
              </div>
            </div>
          )}

          {/* 左侧可折叠会话侧边栏 */}
          <AiAssistantSidebar
            logoSrc={AI_ASSISTANT_LOGO_SRC}
            isExpanded={isSidebarExpanded}
            onExpandedChange={setIsSidebarExpanded}
            activeSessionId={sessionId}
            sessions={sessions}
            isGenerating={!!(streamingMessageId || isRegenerating)}
            onNewSession={handleNewSession}
            onStartCourseDesign={handleStartCourseDesign}
            onSelectSession={handleSelectSession}
            onDeleteSession={handleDeleteSession}
            onClearAllSessions={handleClearAllSessions}
            userName={resolvedUserName}
            userAvatar={resolvedUserAvatar}
            layoutMode={layoutMode}
            onLayoutModeChange={handleLayoutModeChange}
          />

          {/* 右侧主工作区 */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0 relative">
            <SheetHeader className="relative min-h-[52px] px-4 py-2.5 sm:px-6 shrink-0 justify-center">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <SheetTitle
                  className="text-left text-sm sm:text-base font-semibold min-w-0 truncate"
                  title={activeSessionTitle}
                >
                  {activeSessionTitle}
                </SheetTitle>
                <div className="flex items-center gap-1.5 shrink-0">
                  {showGeminiEntry && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-full bg-primary/10 hover:bg-primary/20 text-primary active:scale-95"
                      onClick={() => {
                        if (!showGeminiEntry) {
                          return
                        }
                        if (courseCanvasSaveStateRef.current === "changed_unsaved") {
                          handleDrawerOpenChange(false)
                          return
                        }
                        handleDrawerOpenChange(false)
                        setIsGeminiDemoOpen(true)
                      }}
                      aria-label="切换到 Gemini 助手"
                      title="切换到 Gemini 助手"
                    >
                      <Image
                        src="/assets/ai/gemini-sparkle.svg"
                        alt="Gemini 助手"
                        width={18}
                        height={18}
                        className="object-contain"
                      />
                    </Button>
                  )}
                  {isCanvasExpanded && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className={`rounded-full active:scale-95 ${
                        !isChatPaneCollapsed
                          ? "bg-primary/10 hover:bg-primary/20 text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                      onClick={() => setIsChatPaneCollapsed((prev) => !prev)}
                      aria-label={isChatPaneCollapsed ? "展开聊天区域" : "收起聊天区域"}
                      aria-expanded={!isChatPaneCollapsed}
                      title={isChatPaneCollapsed ? "展开聊天区域" : "收起聊天区域"}
                    >
                      <MessageSquare className="h-4 w-4" />
                    </Button>
                  )}
                  {!isCanvasExpanded && canvasElements.length > 0 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-full bg-primary/10 hover:bg-primary/20 text-primary active:scale-95"
                      onClick={enterCanvasMode}
                      aria-label="进入画布模式"
                      title="进入画布模式"
                    >
                      <Workflow className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="hidden sm:inline-flex rounded-full text-muted-foreground hover:text-foreground active:scale-95"
                    onClick={() => {
                      if (isCanvasExpanded) {
                        setIsCanvasExpanded(false)
                        setIsDrawerFullscreen(false)
                        setIsChatPaneCollapsed(false)
                        hasTriggeredExpandRef.current = false
                      } else {
                        setIsDrawerFullscreen((prev) => !prev)
                      }
                    }}
                    aria-label={isFullWidth ? "退出全屏" : "全屏展开"}
                    title={isFullWidth ? "退出全屏" : "全屏展开"}
                    aria-pressed={isFullWidth}
                  >
                    {isFullWidth ? (
                      <Minimize2 className="h-4 w-4" />
                    ) : (
                      <Maximize2 className="h-4 w-4" />
                    )}
                  </Button>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="rounded-full text-muted-foreground hover:text-foreground active:scale-95"
                      aria-label="关闭 AI 助理"
                      title="关闭"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </SheetClose>
                </div>
              </div>
              {(selectedNodeName || activeTabLabel) && (
                <Breadcrumb className="mt-3">
                  <BreadcrumbList className="text-xs text-muted-foreground text-left">
                    {selectedNodeName && (
                      <BreadcrumbItem>
                        <BreadcrumbPage>{selectedNodeName}</BreadcrumbPage>
                      </BreadcrumbItem>
                    )}
                    {selectedNodeName && activeTabLabel && <BreadcrumbSeparator />}
                    {activeTabLabel && (
                      <BreadcrumbItem>
                        <BreadcrumbPage>{activeTabLabel}</BreadcrumbPage>
                      </BreadcrumbItem>
                    )}
                  </BreadcrumbList>
                </Breadcrumb>
              )}
              {/* 炫彩分割线 - AI回复时显示动画 */}
              <div
                className={`ai-header-divider ${streamingMessageId ? 'ai-header-divider-active' : ''}`}
              />
              {/* SessionId调试信息 */}
              {(showGeminiEntry || process.env.NEXT_PUBLIC_AI_DEBUG === 'true') && sessionId && (
                <div className="flex items-center justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(sessionId)
                      setSessionIdCopied(true)
                      setTimeout(() => setSessionIdCopied(false), 2000)
                    }}
                    className="flex items-center gap-1.5 text-[10px] text-muted-foreground/60 hover:text-muted-foreground transition-colors"
                    title="点击复制SessionId"
                  >
                    <span className="font-mono truncate max-w-[180px]">{sessionId}</span>
                    {sessionIdCopied ? (
                      <Check className="h-3 w-3 text-green-500" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              )}
            </SheetHeader>

            {/* 工作区内容行：聊天列 + 可选画布列 */}
            <div className="flex-1 min-h-0 flex relative">
              {/* 聊天区域（保持挂载，避免切换或收起时丢失状态） */}
              <div
                className={
                  isCanvasExpanded && isChatPaneCollapsed
                    ? "hidden"
                    : isCanvasExpanded
                      ? "w-[340px] lg:w-[380px] shrink-0 flex flex-col min-h-0"
                      : "w-full flex flex-col min-h-0"
                }
              >
                <div className="relative flex-1 min-h-0 w-full min-w-0 flex flex-col">
                  <ScrollArea
                    ref={scrollViewportRef}
                    className="flex-1 min-h-0 w-full min-w-0 [&_[data-slot=scroll-area-viewport]]:[overflow-anchor:none]"
                  >
                    <div
                      ref={messagesContentRef}
                      className={`space-y-6 ${
                        isCanvasExpanded
                          ? "px-4 pt-4 pb-6"
                          : isDrawerFullscreen
                            ? "px-6 pt-4 pb-6 max-w-4xl mx-auto w-full"
                            : "px-6 pt-4 pb-6"
                      }`}
                    >
                    {chatMessages.map((message, index) => {
                      const isLastAssistantMessage =
                        message.role === "assistant" &&
                        index === chatMessages.length - 1
                      const isCurrentStreaming = message.id === streamingMessageId

                      return (
                        <ChatMessageItem
                          key={message.id}
                          message={message}
                          isStreaming={isCurrentStreaming}
                          streamingText={isCurrentStreaming ? streamingText : undefined}
                          streamingThinking={isCurrentStreaming ? streamingThinking : undefined}
                          streamingQueryResults={isCurrentStreaming ? streamingQueryResults : undefined}
                          isThinkingExpanded={expandedThinkingIds.has(message.id)}
                          onThinkingToggle={() => {
                            setExpandedThinkingIds((prev) => {
                              const next = new Set(prev)
                              if (next.has(message.id)) {
                                next.delete(message.id)
                              } else {
                                next.add(message.id)
                              }
                              return next
                            })
                          }}
                          greetingForMessage={greetingForMessage}
                          userName={resolvedUserName}
                          isCanvasExpanded={isCanvasExpanded}
                          isLastAssistantMessage={isLastAssistantMessage}
                          preContentIndicatorVisible={isCurrentStreaming ? isPreContentIndicatorVisible : false}
                          streamingIndicatorText={isCurrentStreaming ? streamingIndicatorText : undefined}
                          onSelectCanvasElement={selectCanvasElement}
                          elementLoadingStates={elementLoadingStates}
                          deletedElementIds={deletedElementIds}
                        />
                      )
                    })}
                  </div>
                  </ScrollArea>
                  <button
                    ref={scrollBottomFabRef}
                    type="button"
                    aria-label="滚动到底部"
                    title="滚动到底部"
                    aria-hidden={!showScrollToBottom}
                    tabIndex={showScrollToBottom ? 0 : -1}
                    onClick={() => {
                      if (document.activeElement === scrollBottomFabRef.current) {
                        textareaRef.current?.focus({ preventScroll: true })
                      }
                      pinAndScrollToBottom("smooth")
                    }}
                    className={`ai-scroll-bottom-fab absolute bottom-3 left-0 right-0 mx-auto z-20 inline-flex size-8 items-center justify-center rounded-full border border-border/80 bg-background/95 text-foreground shadow-md backdrop-blur-sm hover:bg-accent active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                      showScrollToBottom ? "is-visible pointer-events-auto" : "pointer-events-none"
                    }`}
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </button>
                </div>

                <div className={!isCanvasExpanded && isDrawerFullscreen ? "max-w-4xl mx-auto w-full" : "w-full"}>
                  <ChatInputArea
                    ref={textareaRef}
                    inputMessage={inputMessage}
                    onInputChange={setInputMessage}
                    isInputExpanded={isInputExpanded}
                    onExpandedChange={setIsInputExpanded}
                    isGenerating={!!(streamingMessageId || isRegenerating)}
                    isUploadingFile={isUploadingFile}
                    attachedFiles={attachedFiles}
                    onRemoveFile={handleRemoveFile}
                    onSend={handleSendMessage}
                    onStop={handleStopGeneration}
                    isCanvasExpanded={isCanvasExpanded}
                    regenerateTag={regenerateTag}
                    onRemoveRegenerateTag={() => setRegenerateTag(null)}
                    placeholder={regenerateTag ? "请告诉我您需要哪些补充信息？" : undefined}
                  />
                </div>
              </div>

              {/* 展开时显示分割线和Canvas画布 */}
              {isCanvasExpanded && (
                <>
                  {/* 垂直分割线 - [MOD] 仅在流式输出时启用动画 */}
                  <div className={`ai-canvas-divider w-0.5 h-full shrink-0 ${streamingMessageId ? 'ai-canvas-divider-active' : ''}`} />
                  {/* 右侧Canvas画布区域 - 使用绝对定位确保有明确的宽高 */}
                  <div className="flex-1 min-w-[1px] bg-background/50 relative">
                    <div className="absolute inset-0">
                      <AiCanvasPanel
                        className="w-full h-full"
                        nodes={flowNodes}
                        edges={toFlowEdges()}
                        lockGraduationSupportOrganization={isActiveCourseDetailSession}
                    disableAutoFocus={isCanvasHydrating}
                    disableAutoSelectNewNodes={isCanvasHydrating}
                    isBuilding={isCanvasInteractionLocked}
                    buildingProgress={canvasBuildProgress}
                    onNodeDelete={(nodeId) => {
                      // [MOD] 删除前将元素ID加入已删除集合，禁用聊天区关联卡片
                      setDeletedElementIds(prev => new Set(prev).add(nodeId))
                      removeCanvasElement(nodeId)
                      // 删除元素时清除重做标签
                      setRegenerateTag(null)
                    }}
                    onEdgeDelete={removeCanvasEdge}
                    onNodeDataUpdate={(nodeId, data) => updateCanvasElementData(nodeId, data)}
                    onNodePositionChange={(nodeId, position) => updateCanvasElementPosition(nodeId, position)}
                    onSelectionChange={(selectedIds) => {
                      // [MOD] 用户点击画布节点时，仅更新 selectedId state，不触发 elements 变更
                      // React Flow 已经处理了 UI 选中高亮，无需重新同步
                      const newSelectedId = selectedIds.length === 1 ? selectedIds[0] : null
                      setSelectedIdOnly(newSelectedId)
                    }}
                    onCoursePointsUpdate={(panelId, coursePoints) => {
                      // 将课点数据转换为画布子节点格式并更新
                      updateCanvasPanelChildren(
                        panelId,
                        CanvasComponentType.COURSE_POINT_PANEL,
                        CanvasComponentType.COURSE_POINT_CARD,
                        coursePoints.map(cp => ({
                          id: cp.id,
                          data: cp as CoursePointCardData,
                        }))
                      )
                    }}
                    onKsaItemsUpdate={(panelId, ksaItems) => {
                      // 将KSA数据转换为画布子节点格式并更新
                      updateCanvasPanelChildren(
                        panelId,
                        CanvasComponentType.KSA_PANEL,
                        CanvasComponentType.KSA_ITEM,
                        ksaItems.map(item => ({
                          id: item.id,
                          data: item as KsaItemData,
                        }))
                      )
                    }}
                    onChaptersUpdate={(panelId, chapters) => {
                      // 将章节数据转换为画布子节点格式并更新
                      updateCanvasPanelChildren(
                        panelId,
                        CanvasComponentType.CHAPTER_PANEL,
                        CanvasComponentType.CHAPTER_CARD,
                        chapters.map(chapter => ({
                          id: chapter.id,
                          data: chapter as ChapterCardData,
                        }))
                      )
                    }}
                    onObjectivesUpdate={(panelId, objectives) => {
                      // 将教学目标数据转换为画布子节点格式并更新
                      updateCanvasPanelChildren(
                        panelId,
                        CanvasComponentType.OBJECTIVE_PANEL,
                        CanvasComponentType.OBJECTIVE_CARD,
                        objectives.map(obj => ({
                          id: obj.id,
                          data: obj as ObjectiveCardData,
                        }))
                      )

                      // 只报告失效引用，保留原有矩阵与支撑，避免按新序号误绑目标。
                      const matrixElement = canvasElements.find(el => el.type === CanvasComponentType.COURSE_MATRIX)
                      const matrixData = matrixElement === undefined ? undefined : matrixElement.data as CourseMatrixData
                      const referenceIssues = getCourseMatrixObjectiveReferenceIssues(objectives, matrixData)
                      if (referenceIssues.length > 0) {
                        const missingIds = [...new Set(referenceIssues.map(issue => issue.objectiveId))]
                        const affectedChapters = [...new Set(referenceIssues
                          .filter(issue => issue.source === "support")
                          .map(issue => `${issue.chapterName} [${issue.chapterId}]`))]
                        const chapterMessage = affectedChapters.length > 0 ? `受影响章节：${affectedChapters.join("、")}。` : ""
                        toast.warning(`课程矩阵引用已失效：${missingIds.join("、")}。${chapterMessage}支撑数据已保留，请先重做课程矩阵再更新课程。重做会移除相连的下游组件，需重新生成。`, { duration: 10000 })
                      }
                    }}
                    onCourseMatrixUpdate={(nodeId, matrixData) => {
                      // 更新课程矩阵节点数据，确保画布展示与保存数据源同步
                      updateCanvasElementData(nodeId, matrixData)
                    }}
                    onProjectMatrixUpdate={(nodeId, matrixData) => {
                      // 更新项目矩阵节点数据
                      updateCanvasElementData(nodeId, matrixData)
                    }}
                    onPanelAdd={handlePanelAdd}
                    onConnectionMenuSelect={handleConnectionMenuSelect}
                    onNodeRegenerate={handleRegenerate}
                    // [MOD] 画布展开时发送聊天请求锁定画布，防止用户操作导致数据不一致
                    isRegenerating={isRegenerating || (isCanvasExpanded && streamingMessageId !== null)}
                    fillProgress={fillProgress}
                    canvasElements={canvasElements}
                    canvasOssKey={canvasOssKey}
                    treeData={treeData}
                    onSaveSuccess={(majorId, courseId) => {
                      console.log("[AI助手] 课程保存成功, majorId:", majorId, "courseId:", courseId)
                      markCourseCanvasSaved()
                    }}
                    onEnsureLatestCanvasOssKey={ensureLatestCanvasOssKey}
	                    onUpdateCourseInfo={(updates) => {
                      // 查找课程信息节点并更新其 metadata 中的 courseId 和 majorId
                      const courseInfoElement = canvasElements.find(
                        el => el.type === CanvasComponentType.COURSE_INFO
                      )
                      if (courseInfoElement) {
                        const currentData = courseInfoElement.data as CourseInfoData
                        const updatedMetadata = {
                          ...currentData.metadata,
                          courseId: updates.courseId,
                          majorId: updates.majorId,
                        }
                        updateCanvasElementData(courseInfoElement.id, {
                          ...currentData,
                          metadata: updatedMetadata,
                        })
                        console.log("[AI助手] 更新课程信息, courseId:", updates.courseId, "majorId:", updates.majorId)
                      }

                      if (updates.objectives) {
                        updates.objectives.forEach((objective) => {
                          updateCanvasElementData(objective.id, objective)
                        })
                      }

	                      if (updates.coursePoints) {
	                        updates.coursePoints.forEach((coursePoint) => {
	                          updateCanvasElementData(coursePoint.id, coursePoint)
	                        })
	                      }

	                      if (updates.chapters) {
	                        updates.chapters.forEach((chapter) => {
	                          updateCanvasElementData(chapter.id, chapter)
	                        })
	                      }

	                      if (updates.ksaItems) {
	                        updates.ksaItems.forEach((ksaItem) => {
	                          updateCanvasElementData(ksaItem.id, ksaItem)
                        })
                      }
                    }}
                    isUploading={isCanvasUploading}
                    layoutMode={layoutMode}
                    onLayoutModeChange={handleLayoutModeChange}
                  />
                </div>
              </div>
            </>
          )}
            </div>
          </div>
        </div>

      </SheetContent>
      <AlertDialog open={isUnsavedExitConfirmOpen} onOpenChange={setIsUnsavedExitConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认退出</AlertDialogTitle>
            <AlertDialogDescription className="whitespace-pre-line">
              {"您的课程设计/优化稿尚未保存，现在退出可能会丢失。\n请确认是否退出？"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction asChild>
              <Button
                variant="outline"
                className="bg-white text-primary border-primary/30 hover:bg-primary/5 hover:text-primary"
                onClick={handleConfirmExitWithoutSaving}
              >
                仍要退出
              </Button>
            </AlertDialogAction>
            <AlertDialogCancel asChild>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
                继续编辑
              </Button>
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <GeminiDemoDrawer
        open={isGeminiDemoOpen}
        onOpenChange={setIsGeminiDemoOpen}
        userName={resolvedUserName}
      />
    </Sheet>
  )
}
