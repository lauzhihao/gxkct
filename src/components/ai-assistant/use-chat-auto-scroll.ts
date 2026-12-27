"use client"

/**
 * 聊天视口自动滚动控制器（参考 Google Gemini Web 交互语义）
 *
 * - 使用 callback ref 感知 Radix Portal 异步挂载的 viewport / content 节点
 * - 打开抽屉 / 切换会话 / 发送新消息：贴底并维持短时 settle 窗口跟随布局变化
 * - 流式输出及结束瞬间：在 DOM 提交与 ResizeObserver 回调中确保最终高度完全滚动到底部
 * - 用户主动上滚（滚轮 / 触摸 / 键盘 / 拖动滚动条）：立即解除跟随并浮现回到底部按钮
 * - 隐藏态（如画布模式收起聊天栏 clientHeight === 0）：标记并在恢复时同步底部/浮钮状态
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"

const BOTTOM_PIN_THRESHOLD_PX = 40
const OVERFLOW_VISIBLE_THRESHOLD_PX = 8
const OPEN_SETTLE_MS = 550
const MESSAGE_SETTLE_MS = 400
const COMPLETION_SETTLE_MS = 500
const PIN_BUTTON_SETTLE_MS = 450
const SMOOTH_GUARD_MS = 360

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

export interface UseChatAutoScrollOptions {
  open: boolean
  sessionId: string
  messageCount: number
  isStreaming: boolean
  streamingText: string
}

export function useChatAutoScroll({
  open,
  sessionId,
  messageCount,
  isStreaming,
  streamingText,
}: UseChatAutoScrollOptions) {
  const viewportNodeRef = useRef<HTMLDivElement | null>(null)
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null)
  const [contentEl, setContentEl] = useState<HTMLDivElement | null>(null)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)

  const scrollViewportRef = useCallback((node: HTMLDivElement | null) => {
    viewportNodeRef.current = node
    setViewportEl(node)
  }, [])

  const messagesContentRef = useCallback((node: HTMLDivElement | null) => {
    setContentEl(node)
  }, [])

  const isPinnedToBottomRef = useRef(true)
  const lastKnownScrollTopRef = useRef(0)
  const lastKnownScrollHeightRef = useRef(0)
  const lastKnownClientHeightRef = useRef(0)
  const settleUntilRef = useRef(0)
  const smoothTargetUntilRef = useRef(0)
  const touchStartYRef = useRef<number | null>(null)
  const wasHiddenRef = useRef(false)

  const prevOpenRef = useRef(false)
  const prevViewportElRef = useRef<HTMLDivElement | null>(null)
  const prevSessionIdRef = useRef(sessionId)
  const prevMessageCountRef = useRef(messageCount)
  const prevStreamingRef = useRef(isStreaming)
  const isStreamingRef = useRef(isStreaming)
  isStreamingRef.current = isStreaming

  const syncToBottomImmediate = useCallback(() => {
    const viewport = viewportNodeRef.current
    if (!viewport || viewport.clientHeight === 0) {
      wasHiddenRef.current = true
      return
    }
    wasHiddenRef.current = false
    smoothTargetUntilRef.current = 0
    const targetTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
    viewport.scrollTop = targetTop
    lastKnownScrollTopRef.current = viewport.scrollTop
    lastKnownScrollHeightRef.current = viewport.scrollHeight
    lastKnownClientHeightRef.current = viewport.clientHeight
    setShowScrollToBottom(false)
  }, [])

  const detachFromBottom = useCallback((hasOverflow: boolean) => {
    smoothTargetUntilRef.current = 0
    settleUntilRef.current = 0
    isPinnedToBottomRef.current = false
    setShowScrollToBottom(hasOverflow)
  }, [])

  const pinAndScrollToBottom = useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      isPinnedToBottomRef.current = true
      settleUntilRef.current = performance.now() + PIN_BUTTON_SETTLE_MS
      setShowScrollToBottom(false)

      const viewport = viewportNodeRef.current
      if (!viewport || viewport.clientHeight === 0) return

      const effectiveBehavior: ScrollBehavior =
        behavior === "smooth" && !prefersReducedMotion() ? "smooth" : "auto"

      if (effectiveBehavior === "smooth") {
        smoothTargetUntilRef.current = performance.now() + SMOOTH_GUARD_MS
        viewport.scrollTo({ top: viewport.scrollHeight, behavior: "smooth" })
      } else {
        smoothTargetUntilRef.current = 0
        syncToBottomImmediate()
      }
    },
    [syncToBottomImmediate],
  )

  const scheduleDoubleRafBottomSync = useCallback(() => {
    if (typeof window === "undefined") {
      syncToBottomImmediate()
      return () => {}
    }
    let raf1: number | null = null
    let raf2: number | null = null
    raf1 = window.requestAnimationFrame(() => {
      raf1 = null
      raf2 = window.requestAnimationFrame(() => {
        raf2 = null
        if (isPinnedToBottomRef.current) {
          syncToBottomImmediate()
        }
      })
    })
    return () => {
      if (raf1 !== null) window.cancelAnimationFrame(raf1)
      if (raf2 !== null) window.cancelAnimationFrame(raf2)
    }
  }, [syncToBottomImmediate])

  // 监听真实挂载的 viewportEl 上的用户主动滚动与贴底状态变化
  useEffect(() => {
    if (!open || !viewportEl) return

    const handleWheel = (event: WheelEvent) => {
      if (viewportEl.clientHeight === 0) return
      if (event.deltaY < -1) {
        const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
        if (maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX) {
          detachFromBottom(true)
        } else {
          smoothTargetUntilRef.current = 0
          settleUntilRef.current = 0
        }
      }
    }

    const handleTouchStart = (event: TouchEvent) => {
      touchStartYRef.current = event.touches[0]?.clientY ?? null
    }

    const handleTouchMove = (event: TouchEvent) => {
      if (viewportEl.clientHeight === 0) return
      const startY = touchStartYRef.current
      const currentY = event.touches[0]?.clientY
      if (startY === null || currentY === undefined) return
      if (currentY - startY > 6) {
        const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
        if (maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX) {
          detachFromBottom(true)
        } else {
          smoothTargetUntilRef.current = 0
          settleUntilRef.current = 0
        }
      }
    }

    const handleTouchEnd = () => {
      touchStartYRef.current = null
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "PageUp" || event.key === "Home" || event.key === "ArrowUp") {
        const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
        if (maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX) {
          detachFromBottom(true)
        } else {
          smoothTargetUntilRef.current = 0
          settleUntilRef.current = 0
        }
      }
    }

    const handleScroll = () => {
      if (viewportEl.clientHeight === 0) {
        wasHiddenRef.current = true
        return
      }
      const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
      const distanceFromBottom = Math.max(0, maxScrollTop - viewportEl.scrollTop)
      const hasOverflow = maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX
      const movedUp = viewportEl.scrollTop < lastKnownScrollTopRef.current - 2
      const contentDidNotShrink = viewportEl.scrollHeight >= lastKnownScrollHeightRef.current - 2

      if (movedUp && contentDidNotShrink && hasOverflow) {
        detachFromBottom(true)
      } else if (!movedUp && distanceFromBottom <= BOTTOM_PIN_THRESHOLD_PX) {
        if (performance.now() >= smoothTargetUntilRef.current || distanceFromBottom <= 4) {
          isPinnedToBottomRef.current = true
          setShowScrollToBottom(false)
        }
      } else if (!isPinnedToBottomRef.current) {
        setShowScrollToBottom(hasOverflow && distanceFromBottom > BOTTOM_PIN_THRESHOLD_PX)
      }

      lastKnownScrollTopRef.current = viewportEl.scrollTop
      lastKnownScrollHeightRef.current = viewportEl.scrollHeight
      lastKnownClientHeightRef.current = viewportEl.clientHeight
    }

    viewportEl.addEventListener("wheel", handleWheel, { passive: true })
    viewportEl.addEventListener("touchstart", handleTouchStart, { passive: true })
    viewportEl.addEventListener("touchmove", handleTouchMove, { passive: true })
    viewportEl.addEventListener("touchend", handleTouchEnd, { passive: true })
    viewportEl.addEventListener("touchcancel", handleTouchEnd, { passive: true })
    viewportEl.addEventListener("keydown", handleKeyDown)
    viewportEl.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      viewportEl.removeEventListener("wheel", handleWheel)
      viewportEl.removeEventListener("touchstart", handleTouchStart)
      viewportEl.removeEventListener("touchmove", handleTouchMove)
      viewportEl.removeEventListener("touchend", handleTouchEnd)
      viewportEl.removeEventListener("touchcancel", handleTouchEnd)
      viewportEl.removeEventListener("keydown", handleKeyDown)
      viewportEl.removeEventListener("scroll", handleScroll)
    }
  }, [open, viewportEl, detachFromBottom])

  // 监听真实挂载的 viewportEl 与 contentEl 尺寸变化
  useLayoutEffect(() => {
    if (!open || !viewportEl || typeof ResizeObserver === "undefined") return

    if (viewportEl.clientHeight > 0) {
      lastKnownClientHeightRef.current = viewportEl.clientHeight
      lastKnownScrollHeightRef.current = viewportEl.scrollHeight
    } else {
      wasHiddenRef.current = true
    }

    let pendingRaf: number | null = null
    const observer = new ResizeObserver(() => {
      if (viewportEl.clientHeight === 0) {
        wasHiddenRef.current = true
        return
      }
      const justRestoredFromHidden = wasHiddenRef.current
      wasHiddenRef.current = false

      const viewportHeightChanged =
        Math.abs(viewportEl.clientHeight - lastKnownClientHeightRef.current) > 1
      const now = performance.now()
      const shouldAutoFollow =
        isPinnedToBottomRef.current &&
        (justRestoredFromHidden ||
          isStreamingRef.current ||
          now < settleUntilRef.current ||
          viewportHeightChanged)

      if (shouldAutoFollow) {
        if (!justRestoredFromHidden && now < smoothTargetUntilRef.current && !isStreamingRef.current) {
          if (pendingRaf === null && typeof window !== "undefined") {
            pendingRaf = window.requestAnimationFrame(() => {
              pendingRaf = null
              if (isPinnedToBottomRef.current && viewportEl.clientHeight > 0) {
                viewportEl.scrollTo({
                  top: viewportEl.scrollHeight,
                  behavior: prefersReducedMotion() ? "auto" : "smooth",
                })
              }
            })
          }
        } else {
          syncToBottomImmediate()
          return
        }
      } else {
        const maxScrollTop = Math.max(0, viewportEl.scrollHeight - viewportEl.clientHeight)
        const distanceFromBottom = Math.max(0, maxScrollTop - viewportEl.scrollTop)
        const hasOverflow = maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX
        setShowScrollToBottom(
          !isPinnedToBottomRef.current && hasOverflow && distanceFromBottom > BOTTOM_PIN_THRESHOLD_PX,
        )
      }

      lastKnownClientHeightRef.current = viewportEl.clientHeight
      lastKnownScrollHeightRef.current = viewportEl.scrollHeight
    })

    observer.observe(viewportEl)
    if (contentEl) {
      observer.observe(contentEl)
    }

    return () => {
      if (pendingRaf !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(pendingRaf)
      }
      observer.disconnect()
    }
  }, [open, viewportEl, contentEl, syncToBottomImmediate])

  // 处理抽屉打开、Portal viewport 挂载、会话切换、消息新增、流式更新与流式完成后的贴底同步
  useLayoutEffect(() => {
    const justOpened = open && !prevOpenRef.current
    const viewportJustMounted = open && viewportEl !== null && prevViewportElRef.current !== viewportEl
    const sessionChanged = open && sessionId !== prevSessionIdRef.current
    const messageAppended = messageCount > prevMessageCountRef.current
    const justCompletedStreaming = prevStreamingRef.current && !isStreaming

    prevOpenRef.current = open
    prevViewportElRef.current = open ? viewportEl : null
    prevSessionIdRef.current = sessionId
    prevMessageCountRef.current = messageCount
    prevStreamingRef.current = isStreaming

    if (!open || !viewportEl) {
      return
    }

    if (justOpened || viewportJustMounted || sessionChanged) {
      isPinnedToBottomRef.current = true
      smoothTargetUntilRef.current = 0
      settleUntilRef.current = performance.now() + OPEN_SETTLE_MS
      syncToBottomImmediate()
      return scheduleDoubleRafBottomSync()
    }

    if (justCompletedStreaming && isPinnedToBottomRef.current) {
      smoothTargetUntilRef.current = 0
      settleUntilRef.current = performance.now() + COMPLETION_SETTLE_MS
      syncToBottomImmediate()
      return scheduleDoubleRafBottomSync()
    }

    if (isStreaming && streamingText && isPinnedToBottomRef.current) {
      smoothTargetUntilRef.current = 0
      syncToBottomImmediate()
      return
    }

    if (messageAppended && isPinnedToBottomRef.current) {
      settleUntilRef.current = performance.now() + MESSAGE_SETTLE_MS
      if (performance.now() >= smoothTargetUntilRef.current) {
        syncToBottomImmediate()
      }
    }
  }, [
    open,
    viewportEl,
    sessionId,
    messageCount,
    isStreaming,
    streamingText,
    syncToBottomImmediate,
    scheduleDoubleRafBottomSync,
  ])

  return {
    scrollViewportRef,
    messagesContentRef,
    showScrollToBottom,
    pinAndScrollToBottom,
  }
}
