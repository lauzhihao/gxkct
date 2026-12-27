"use client"

/**
 * 聊天视口自动滚动控制器（参考 Google Gemini Web 交互语义）
 *
 * - 打开抽屉 / 切换会话 / 发送新消息：贴底并维持短时 settle 窗口跟随布局变化
 * - 流式输出及结束瞬间：在 DOM 提交与 ResizeObserver 回调中确保最终高度完全滚动到底部
 * - 用户主动上滚（滚轮 / 触摸 / 键盘 / 拖动滚动条）：立即解除跟随并浮现回到底部按钮
 * - 隐藏态（如画布模式收起聊天栏 clientHeight === 0）：忽略事件，不破坏贴底状态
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
  const scrollViewportRef = useRef<HTMLDivElement | null>(null)
  const messagesContentRef = useRef<HTMLDivElement | null>(null)
  const [showScrollToBottom, setShowScrollToBottom] = useState(false)

  const isPinnedToBottomRef = useRef(true)
  const lastKnownScrollTopRef = useRef(0)
  const lastKnownScrollHeightRef = useRef(0)
  const lastKnownClientHeightRef = useRef(0)
  const settleUntilRef = useRef(0)
  const smoothTargetUntilRef = useRef(0)
  const touchStartYRef = useRef<number | null>(null)
  const wasHiddenRef = useRef(false)

  const prevOpenRef = useRef(false)
  const prevSessionIdRef = useRef(sessionId)
  const prevMessageCountRef = useRef(messageCount)
  const prevStreamingRef = useRef(isStreaming)
  const isStreamingRef = useRef(isStreaming)
  isStreamingRef.current = isStreaming

  const syncToBottomImmediate = useCallback(() => {
    const viewport = scrollViewportRef.current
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

      const viewport = scrollViewportRef.current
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

  // 监听用户主动滚动行为与贴底状态变化
  useEffect(() => {
    if (!open) return
    const viewport = scrollViewportRef.current
    if (!viewport) return

    const handleWheel = (event: WheelEvent) => {
      if (viewport.clientHeight === 0) return
      if (event.deltaY < -1) {
        const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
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
      if (viewport.clientHeight === 0) return
      const startY = touchStartYRef.current
      const currentY = event.touches[0]?.clientY
      if (startY === null || currentY === undefined) return
      if (currentY - startY > 6) {
        const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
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
        const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
        if (maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX) {
          detachFromBottom(true)
        } else {
          smoothTargetUntilRef.current = 0
          settleUntilRef.current = 0
        }
      }
    }

    const handleScroll = () => {
      if (viewport.clientHeight === 0) {
        wasHiddenRef.current = true
        return
      }
      const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
      const distanceFromBottom = Math.max(0, maxScrollTop - viewport.scrollTop)
      const hasOverflow = maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX
      const movedUp = viewport.scrollTop < lastKnownScrollTopRef.current - 2
      const contentDidNotShrink = viewport.scrollHeight >= lastKnownScrollHeightRef.current - 2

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

      lastKnownScrollTopRef.current = viewport.scrollTop
      lastKnownScrollHeightRef.current = viewport.scrollHeight
      lastKnownClientHeightRef.current = viewport.clientHeight
    }

    viewport.addEventListener("wheel", handleWheel, { passive: true })
    viewport.addEventListener("touchstart", handleTouchStart, { passive: true })
    viewport.addEventListener("touchmove", handleTouchMove, { passive: true })
    viewport.addEventListener("touchend", handleTouchEnd, { passive: true })
    viewport.addEventListener("touchcancel", handleTouchEnd, { passive: true })
    viewport.addEventListener("keydown", handleKeyDown)
    viewport.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      viewport.removeEventListener("wheel", handleWheel)
      viewport.removeEventListener("touchstart", handleTouchStart)
      viewport.removeEventListener("touchmove", handleTouchMove)
      viewport.removeEventListener("touchend", handleTouchEnd)
      viewport.removeEventListener("touchcancel", handleTouchEnd)
      viewport.removeEventListener("keydown", handleKeyDown)
      viewport.removeEventListener("scroll", handleScroll)
    }
  }, [open, detachFromBottom])

  // 监听消息内容与视口尺寸变化（覆盖流式排版增高、输入框展开、窗口缩放、画布收起恢复）
  useLayoutEffect(() => {
    if (!open || typeof ResizeObserver === "undefined") return
    const viewport = scrollViewportRef.current
    const content = messagesContentRef.current
    if (!viewport) return

    let pendingRaf: number | null = null
    const observer = new ResizeObserver(() => {
      if (viewport.clientHeight === 0) {
        wasHiddenRef.current = true
        return
      }
      const justRestoredFromHidden = wasHiddenRef.current
      wasHiddenRef.current = false

      const viewportHeightChanged =
        Math.abs(viewport.clientHeight - lastKnownClientHeightRef.current) > 1
      const now = performance.now()
      const shouldAutoFollow =
        isPinnedToBottomRef.current &&
        (justRestoredFromHidden || isStreamingRef.current || now < settleUntilRef.current || viewportHeightChanged)

      if (shouldAutoFollow) {
        if (!justRestoredFromHidden && now < smoothTargetUntilRef.current && !isStreamingRef.current) {
          if (pendingRaf === null && typeof window !== "undefined") {
            pendingRaf = window.requestAnimationFrame(() => {
              pendingRaf = null
              if (isPinnedToBottomRef.current && viewport.clientHeight > 0) {
                viewport.scrollTo({
                  top: viewport.scrollHeight,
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
        const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight)
        const distanceFromBottom = Math.max(0, maxScrollTop - viewport.scrollTop)
        const hasOverflow = maxScrollTop > OVERFLOW_VISIBLE_THRESHOLD_PX
        setShowScrollToBottom(
          !isPinnedToBottomRef.current && hasOverflow && distanceFromBottom > BOTTOM_PIN_THRESHOLD_PX,
        )
      }

      lastKnownClientHeightRef.current = viewport.clientHeight
      lastKnownScrollHeightRef.current = viewport.scrollHeight
    })

    observer.observe(viewport)
    if (content) {
      observer.observe(content)
    }

    return () => {
      if (pendingRaf !== null && typeof window !== "undefined") {
        window.cancelAnimationFrame(pendingRaf)
      }
      observer.disconnect()
    }
  }, [open, syncToBottomImmediate])

  // 处理抽屉打开、会话切换、消息新增、流式更新与流式完成后的贴底同步
  useLayoutEffect(() => {
    const justOpened = open && !prevOpenRef.current
    const sessionChanged = open && sessionId !== prevSessionIdRef.current
    const messageAppended = messageCount > prevMessageCountRef.current
    const justCompletedStreaming = prevStreamingRef.current && !isStreaming

    prevOpenRef.current = open
    prevSessionIdRef.current = sessionId
    prevMessageCountRef.current = messageCount
    prevStreamingRef.current = isStreaming

    if (!open) {
      return
    }

    if (justOpened || sessionChanged) {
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
