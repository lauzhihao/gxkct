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

const FIRST_CHUNK_DELAY_MS = 48
const CHUNK_FLUSH_INTERVAL_MS = 90
const FIRST_CHUNK_MIN_CHARS = 10
const PARAGRAPH_FLUSH_MIN_DELTA = 18
const LARGE_DELTA_FLUSH_CHARS = 48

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
  setStreamingTextImmediate: (nextFullText: string) => void
  resetStreamingText: () => void
  getLatestRawStreamingText: () => string
}

/**
 * 将高频 SSE token 增量聚合为 ~90ms 的帧对齐渲染批次，
 * 同时通过 ref 同步保留最新完整文本，确保停止生成或结束提交不丢失末尾字符。
 */
export function useChunkedStreamingText(): ChunkedStreamingTextController {
  const [streamingText, setStreamingText] = useState("")
  const latestRawTextRef = useRef("")
  const lastFlushedTextRef = useRef("")
  const hasFlushedFirstRef = useRef(false)
  const lastFlushAtRef = useRef(0)
  const timerRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)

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

  const commitFlush = useCallback(() => {
    cancelScheduledFlush()
    const nextText = latestRawTextRef.current
    hasFlushedFirstRef.current = true
    lastFlushAtRef.current = performance.now()
    lastFlushedTextRef.current = nextText
    setStreamingText(nextText)
  }, [cancelScheduledFlush])

  const scheduleFlushInRaf = useCallback(() => {
    if (typeof window === "undefined") {
      commitFlush()
      return
    }
    if (rafRef.current !== null) return
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null
      commitFlush()
    })
  }, [commitFlush])

  const pushStreamingText = useCallback(
    (nextFullText: string) => {
      latestRawTextRef.current = nextFullText
      const deltaLen = nextFullText.length - lastFlushedTextRef.current.length
      if (deltaLen <= 0 && nextFullText === lastFlushedTextRef.current) {
        return
      }

      const now = performance.now()
      const elapsed = now - lastFlushAtRef.current
      const hitBlockBreak = deltaLen >= PARAGRAPH_FLUSH_MIN_DELTA && /\n$/.test(nextFullText)
      const shouldFlushNow =
        (!hasFlushedFirstRef.current && nextFullText.trim().length >= FIRST_CHUNK_MIN_CHARS) ||
        deltaLen >= LARGE_DELTA_FLUSH_CHARS ||
        hitBlockBreak ||
        (hasFlushedFirstRef.current && elapsed >= CHUNK_FLUSH_INTERVAL_MS)

      if (shouldFlushNow) {
        if (timerRef.current !== null && typeof window !== "undefined") {
          window.clearTimeout(timerRef.current)
          timerRef.current = null
        }
        scheduleFlushInRaf()
        return
      }

      if (timerRef.current === null && typeof window !== "undefined") {
        const waitMs = !hasFlushedFirstRef.current
          ? FIRST_CHUNK_DELAY_MS
          : Math.max(16, CHUNK_FLUSH_INTERVAL_MS - elapsed)
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null
          scheduleFlushInRaf()
        }, waitMs)
      }
    },
    [scheduleFlushInRaf],
  )

  const setStreamingTextImmediate = useCallback(
    (nextFullText: string) => {
      cancelScheduledFlush()
      latestRawTextRef.current = nextFullText
      lastFlushedTextRef.current = nextFullText
      hasFlushedFirstRef.current = Boolean(nextFullText)
      lastFlushAtRef.current = performance.now()
      setStreamingText(nextFullText)
    },
    [cancelScheduledFlush],
  )

  const resetStreamingText = useCallback(() => {
    cancelScheduledFlush()
    latestRawTextRef.current = ""
    lastFlushedTextRef.current = ""
    hasFlushedFirstRef.current = false
    lastFlushAtRef.current = 0
    setStreamingText("")
  }, [cancelScheduledFlush])

  const getLatestRawStreamingText = useCallback(() => latestRawTextRef.current, [])

  useEffect(() => {
    return () => {
      cancelScheduledFlush()
    }
  }, [cancelScheduledFlush])

  return {
    streamingText,
    pushStreamingText,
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
