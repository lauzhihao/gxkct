"use client"

/**
 * 流式 Markdown 稳定化、分片渐显渲染与帧对齐缓冲 Hook
 *
 * 目标：避免逐字符跳动及流结束时纯文本切换为 Markdown 表格导致的高度突变，
 * 通过 ~90ms 批次聚合与局部 opacity 渐显实现平滑的块状流式呈现。
 */

import { useCallback, useEffect, useRef, useState } from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

const SHEET_REVEAL_INTERVAL_MS = 65
const SHEET_MIN_STEP_CHARS = 28
const SHEET_TAIL_MERGE_CHARS = 16

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/**
 * 计算下一“片”要揭示的字符截止位置：
 * - 优先在换行边界切分（GFM 表头行与分隔行强绑定，避免拆开闪烁）
 * - 次选在句号/分号/冒号等自然句尾切分
 * - 末尾不足 SHEET_TAIL_MERGE_CHARS 时并入本片一次收尾
 */
function nextSheetEndIndex(fullText: string, currentLen: number): number {
  const total = fullText.length
  if (currentLen >= total) return total

  const dynamicStep = Math.ceil(total / 8)
  const baseTarget = Math.min(total, currentLen + Math.max(SHEET_MIN_STEP_CHARS, dynamicStep))
  if (total - baseTarget < SHEET_TAIL_MERGE_CHARS) {
    return total
  }

  const newlineWindow = fullText.slice(baseTarget, Math.min(total, baseTarget + 56))
  const nlIdx = newlineWindow.indexOf("\n")
  if (nlIdx !== -1) {
    let end = baseTarget + nlIdx + 1
    const prevNl = fullText.lastIndexOf("\n", end - 2)
    const lineText = fullText.slice(prevNl + 1, end - 1)
    if (lineText.trim().startsWith("|")) {
      const rest = fullText.slice(end)
      const delimMatch = rest.match(/^\s*\|[\s|:-]*(?:\n|$)/)
      if (delimMatch) {
        end += delimMatch[0].length
      }
    }
    return total - end < SHEET_TAIL_MERGE_CHARS ? total : end
  }

  const punctWindow = fullText.slice(baseTarget, Math.min(total, baseTarget + 40))
  const punctMatch = punctWindow.match(/[。！？；：.!?;]\s*/)
  if (punctMatch && punctMatch.index !== undefined) {
    const end = baseTarget + punctMatch.index + punctMatch[0].length
    return total - end < SHEET_TAIL_MERGE_CHARS ? total : end
  }

  return baseTarget
}

const ALLOWED_INLINE_PARENTS = new Set([
  "p",
  "li",
  "td",
  "th",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "em",
  "del",
  "a",
  "blockquote",
  "span",
  "code",
])

const REMARK_PLUGINS = [remarkGfm]

const MARKDOWN_COMPONENTS: Components = {
  table: ({ children, ...props }) => (
    <div
      tabIndex={0}
      role="region"
      aria-label="数据表格"
      className="prose-ai-table-wrap focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <table {...props}>{children}</table>
    </div>
  ),
}

interface HastText {
  type: "text"
  value: string
}

interface HastElement {
  type: "element"
  tagName: string
  properties?: Record<string, unknown>
  children: HastChild[]
}

interface HastRoot {
  type: "root"
  children: HastChild[]
}

type HastChild = HastText | HastElement | { type: string; value?: string; children?: HastChild[] }

interface StreamingChunkTracker {
  messageId: string
  lastInput: string
  lastVisibleLen: number
  cutoffs: number[]
}

function countPipeColumns(line: string): number {
  const trimmed = line.trim()
  if (!trimmed.startsWith("|")) return 0
  const inner = trimmed.replace(/^\|/, "").replace(/\|$/, "")
  return inner.split("|").length
}

/**
 * 仅在流式阶段补全尚未闭合的围栏代码块、GFM 表格表头/分隔行、
 * 行内代码与粗体标记，避免原始 Markdown 符号闪烁和结束瞬间的排版跳变。
 */
export function stabilizeStreamingMarkdown(raw: string): string {
  if (!raw) return ""
  const text = raw
  const lines = text.split("\n")

  // 1. 按 CommonMark 规则逐行追踪未闭合的围栏代码块（同字符且长度 >= 开围栏才闭合）
  let openFenceChar: "`" | "~" | null = null
  let openFenceLen = 0
  for (const line of lines) {
    if (openFenceChar === null) {
      const openMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
      if (openMatch) {
        const marker = openMatch[1]
        const info = openMatch[2] ?? ""
        // 反引号开围栏的 info string 不能包含反引号（CommonMark 4.5）
        if (marker[0] === "`" && info.includes("`")) {
          continue
        }
        openFenceChar = marker[0] as "`" | "~"
        openFenceLen = marker.length
      }
    } else {
      const closeMatch = line.match(/^ {0,3}(`{3,}|~{3,})[ \t]*$/)
      if (
        closeMatch &&
        closeMatch[1][0] === openFenceChar &&
        closeMatch[1].length >= openFenceLen
      ) {
        openFenceChar = null
        openFenceLen = 0
      }
    }
  }
  if (openFenceChar !== null) {
    return `${text}\n${openFenceChar.repeat(openFenceLen)}`
  }

  const lastIdx = lines.length - 1
  const lastLine = lines[lastIdx] ?? ""
  const prevLine = lastIdx > 0 ? lines[lastIdx - 1] ?? "" : ""
  const prevIsTable = prevLine.trim().startsWith("|")

  // 2. GFM 表格进行中稳定化
  if (!prevIsTable && lastLine.trim().startsWith("|")) {
    // 刚开始输出单个 "|"，暂缓渲染避免闪现裸 <p>|</p>
    if (!/[^\s|]/.test(lastLine)) {
      lines.pop()
      return lines.join("\n")
    }
    // 已出现表头文本，先补齐分隔行让 <table><thead> 提前就位
    if (/[^\s|:-]/.test(lastLine)) {
      const cols = Math.max(1, countPipeColumns(lastLine))
      lines.push(`| ${Array(cols).fill("---").join(" | ")} |`)
      return lines.join("\n")
    }
  }

  const prevPrevIsTable = lastIdx > 1 ? (lines[lastIdx - 2] ?? "").trim().startsWith("|") : false
  if (prevIsTable && !prevPrevIsTable && /^\s*\|[\s|:-]*$/.test(lastLine)) {
    const cols = Math.max(1, countPipeColumns(prevLine))
    lines[lastIdx] = `| ${Array(cols).fill("---").join(" | ")} |`
    return lines.join("\n")
  }

  // 表格内部新行刚起头（仅 "|" 与空白），暂缓空行防止闪烁
  if (prevIsTable && /^\s*\|\s*$/.test(lastLine)) {
    lines.pop()
    return lines.join("\n")
  }

  // 3. 尾行未闭合的行内代码或粗体
  const outsideInlineCode = lastLine.replace(/`[^`]+`/g, "")
  if ((outsideInlineCode.match(/`/g) || []).length % 2 === 1 && !/`\s*$/.test(lastLine)) {
    lines[lastIdx] = `${lastLine}\``
  } else if (
    (outsideInlineCode.match(/\*\*/g) || []).length % 2 === 1 &&
    !/\*\*\s*$/.test(lastLine)
  ) {
    lines[lastIdx] = `${lastLine}**`
  }

  return lines.join("\n")
}

function isEligibleInlineParent(parentTag: string, grandParentTag: string): boolean {
  if (!ALLOWED_INLINE_PARENTS.has(parentTag)) return false
  if (parentTag === "code" && grandParentTag === "pre") return false
  return true
}

function createStreamingChunkRehypePlugin(
  tracker: StreamingChunkTracker,
  stabilizedInput: string,
) {
  return () => (tree: HastRoot) => {
    let totalVisibleLen = 0
    const countText = (
      node: { children?: HastChild[] },
      parentTag: string,
      grandParentTag: string,
    ) => {
      if (!Array.isArray(node.children)) return
      const eligible = isEligibleInlineParent(parentTag, grandParentTag)
      for (const child of node.children) {
        if (child.type === "text") {
          const val = typeof child.value === "string" ? child.value : ""
          if (!val || !eligible || (!val.trim() && totalVisibleLen === 0)) continue
          totalVisibleLen += val.length
        } else if (child.type === "element") {
          const el = child as HastElement
          countText(el, el.tagName, parentTag)
        }
      }
    }
    countText(tree, "root", "")

    // 幂等更新分片切点：React StrictMode 双重渲染下同一输入不会重复追加 cutoff
    if (stabilizedInput !== tracker.lastInput) {
      tracker.cutoffs = tracker.cutoffs.filter((c) => c > 0 && c < totalVisibleLen)
      if (tracker.lastVisibleLen > 0 && tracker.lastVisibleLen < totalVisibleLen) {
        tracker.cutoffs.push(tracker.lastVisibleLen)
      }
      tracker.lastInput = stabilizedInput
      tracker.lastVisibleLen = totalVisibleLen
    }

    const cutoffs = tracker.cutoffs
    let cursor = 0

    const wrapText = (
      node: { children?: HastChild[] },
      parentTag: string,
      grandParentTag: string,
    ) => {
      if (!Array.isArray(node.children)) return
      const eligible = isEligibleInlineParent(parentTag, grandParentTag)
      const nextChildren: HastChild[] = []

      for (const child of node.children) {
        if (child.type === "text") {
          const val = typeof child.value === "string" ? child.value : ""
          if (!val || !eligible || (!val.trim() && cursor === 0)) {
            nextChildren.push(child)
            continue
          }
          const start = cursor
          const end = cursor + val.length
          cursor = end

          const points = [start]
          for (const cutoff of cutoffs) {
            if (cutoff > start && cutoff < end) {
              points.push(cutoff)
            }
          }
          points.push(end)

          for (let i = 0; i < points.length - 1; i += 1) {
            const slice = val.slice(points[i] - start, points[i + 1] - start)
            if (!slice) continue
            nextChildren.push({
              type: "element",
              tagName: "span",
              properties: { className: ["ai-stream-chunk"] },
              children: [{ type: "text", value: slice }],
            })
          }
        } else if (child.type === "element") {
          const el = child as HastElement
          wrapText(el, el.tagName, parentTag)
          nextChildren.push(el)
        } else {
          nextChildren.push(child)
        }
      }

      node.children = nextChildren
    }

    wrapText(tree, "root", "")
  }
}

export interface ChunkedStreamingTextController {
  streamingText: string
  pushStreamingText: (nextFullText: string) => void
  finishStreamingText: (finalText: string, signal?: AbortSignal) => Promise<void>
  setStreamingTextImmediate: (nextFullText: string) => void
  resetStreamingText: () => void
  getLatestRawStreamingText: () => string
}

/**
 * 统一块状流式揭示控制器：
 * - 无论后端按小 token 流式到达还是在脱敏后一次性突发推送，都按自然块（~65ms/片）
 *   配合局部 opacity 渐显平滑铺开
 * - finishStreamingText 会等待剩余分片平稳播完（尊重 AbortSignal 与 prefers-reduced-motion）
 * - targetTextRef 同步保存最新完整文本，确保停止生成或提交持久化不丢失末尾字符
 */
export function useChunkedStreamingText(): ChunkedStreamingTextController {
  const [streamingText, setStreamingText] = useState("")
  const targetTextRef = useRef("")
  const displayedLenRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const drainResolverRef = useRef<(() => void) | null>(null)

  const resolvePendingDrain = useCallback(() => {
    const resolver = drainResolverRef.current
    if (!resolver) return
    drainResolverRef.current = null
    resolver()
  }, [])

  const cancelScheduledFlush = useCallback(() => {
    if (timerRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (rafRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }, [])

  const scheduleNextFrameRef = useRef<() => void>(() => {})

  const advanceSheet = useCallback(() => {
    const full = targetTextRef.current
    if (prefersReducedMotion()) {
      displayedLenRef.current = full.length
      setStreamingText(full)
      resolvePendingDrain()
      return
    }

    const nextLen = nextSheetEndIndex(full, displayedLenRef.current)
    displayedLenRef.current = nextLen
    setStreamingText(full.slice(0, nextLen))

    if (typeof window === "undefined") {
      if (nextLen >= full.length) {
        resolvePendingDrain()
      }
      return
    }

    if (nextLen < full.length) {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        scheduleNextFrameRef.current()
      }, SHEET_REVEAL_INTERVAL_MS)
    } else if (drainResolverRef.current) {
      // 给最后一片留出一次渐显周期，再切换 isStreaming -> false
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null
        resolvePendingDrain()
      }, SHEET_REVEAL_INTERVAL_MS)
    }
  }, [resolvePendingDrain])

  const scheduleNextFrame = useCallback(() => {
    if (typeof window === "undefined") {
      advanceSheet()
      return
    }
    if (rafRef.current !== null) return
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null
      advanceSheet()
    })
  }, [advanceSheet])

  useEffect(() => {
    scheduleNextFrameRef.current = scheduleNextFrame
  }, [scheduleNextFrame])

  const pushStreamingText = useCallback(
    (nextFullText: string) => {
      targetTextRef.current = nextFullText
      if (prefersReducedMotion()) {
        cancelScheduledFlush()
        displayedLenRef.current = nextFullText.length
        setStreamingText(nextFullText)
        return
      }
      if (displayedLenRef.current >= nextFullText.length) {
        return
      }
      if (timerRef.current === null && rafRef.current === null) {
        if (displayedLenRef.current === 0) {
          scheduleNextFrame()
        } else if (typeof window !== "undefined") {
          timerRef.current = window.setTimeout(() => {
            timerRef.current = null
            scheduleNextFrame()
          }, SHEET_REVEAL_INTERVAL_MS)
        }
      }
    },
    [cancelScheduledFlush, scheduleNextFrame],
  )

  const finishStreamingText = useCallback(
    (finalText: string, signal?: AbortSignal): Promise<void> => {
      if (!finalText || signal?.aborted || prefersReducedMotion()) {
        cancelScheduledFlush()
        resolvePendingDrain()
        return Promise.resolve()
      }

      targetTextRef.current = finalText
      if (
        displayedLenRef.current >= finalText.length &&
        timerRef.current === null &&
        rafRef.current === null
      ) {
        return Promise.resolve()
      }

      return new Promise<void>((resolve) => {
        // 先释放前一个可能悬空的等待者
        resolvePendingDrain()

        const onAbort = () => {
          cancelScheduledFlush()
          resolvePendingDrain()
        }

        drainResolverRef.current = () => {
          signal?.removeEventListener("abort", onAbort)
          resolve()
        }
        signal?.addEventListener("abort", onAbort, { once: true })

        if (timerRef.current === null && rafRef.current === null) {
          if (displayedLenRef.current === 0) {
            scheduleNextFrame()
          } else if (displayedLenRef.current >= finalText.length) {
            resolvePendingDrain()
          } else if (typeof window !== "undefined") {
            timerRef.current = window.setTimeout(() => {
              timerRef.current = null
              scheduleNextFrame()
            }, SHEET_REVEAL_INTERVAL_MS)
          }
        }
      })
    },
    [cancelScheduledFlush, resolvePendingDrain, scheduleNextFrame],
  )

  const setStreamingTextImmediate = useCallback(
    (nextFullText: string) => {
      cancelScheduledFlush()
      resolvePendingDrain()
      targetTextRef.current = nextFullText
      displayedLenRef.current = nextFullText.length
      setStreamingText(nextFullText)
    },
    [cancelScheduledFlush, resolvePendingDrain],
  )

  const resetStreamingText = useCallback(() => {
    cancelScheduledFlush()
    resolvePendingDrain()
    targetTextRef.current = ""
    displayedLenRef.current = 0
    setStreamingText("")
  }, [cancelScheduledFlush, resolvePendingDrain])

  const getLatestRawStreamingText = useCallback(() => targetTextRef.current, [])

  useEffect(() => {
    return () => {
      cancelScheduledFlush()
      resolvePendingDrain()
    }
  }, [cancelScheduledFlush, resolvePendingDrain])

  return {
    streamingText,
    pushStreamingText,
    finishStreamingText,
    setStreamingTextImmediate,
    resetStreamingText,
    getLatestRawStreamingText,
  }
}

export interface StreamingMarkdownProps {
  messageId: string
  content: string
  isStreaming: boolean
}

export function StreamingMarkdown({
  messageId,
  content,
  isStreaming,
}: StreamingMarkdownProps) {
  const trackerRef = useRef<StreamingChunkTracker>({
    messageId: "",
    lastInput: "",
    lastVisibleLen: 0,
    cutoffs: [],
  })

  if (!isStreaming || !content || trackerRef.current.messageId !== messageId) {
    trackerRef.current = {
      messageId,
      lastInput: "",
      lastVisibleLen: 0,
      cutoffs: [],
    }
  }

  const markdownToRender = isStreaming ? stabilizeStreamingMarkdown(content) : content
  const rehypePlugins = isStreaming
    ? [createStreamingChunkRehypePlugin(trackerRef.current, markdownToRender)]
    : undefined

  return (
    <div className={isStreaming ? "prose-ai-streaming" : undefined}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={rehypePlugins}
        components={MARKDOWN_COMPONENTS}
      >
        {markdownToRender}
      </ReactMarkdown>
    </div>
  )
}
