"use client"

/**
 * 聊天输入区域组件
 *
 * 包含文本输入框、发送/停止按钮、文件附件标签
 */

import {
  forwardRef,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
} from "react"
import { Send, FileText, X, Square } from "lucide-react"
import { Button } from "@/shared/components/ui/button"
import type { AttachedFile } from "@/types/ai-assistant"
import type { RegenerateTag } from "@/components/canvas-elements"

const TEXTAREA_BASE_HEIGHT = 40
const TEXTAREA_MAX_HEIGHT = 168
const TEXTAREA_MAX_LENGTH = 10000

/**
 * 聊天输入区域 Props
 */
export interface ChatInputAreaProps {
  /** 输入框内容 */
  inputMessage: string
  /** 输入内容变化回调 */
  onInputChange: (value: string) => void
  /** 输入框是否展开 */
  isInputExpanded: boolean
  /** 输入框展开状态变化回调 */
  onExpandedChange: (expanded: boolean) => void
  /** 是否正在生成（流式传输中或重做中） */
  isGenerating: boolean
  /** 是否正在上传文件 */
  isUploadingFile: boolean
  /** 附件文件列表 */
  attachedFiles: AttachedFile[]
  /** 移除文件回调 */
  onRemoveFile: (fileId: string) => void
  /** 发送消息回调 */
  onSend: () => void
  /** 停止生成回调 */
  onStop: () => void
  /** 画布是否展开（影响布局） */
  isCanvasExpanded: boolean
  /** 重做标签状态 */
  regenerateTag?: RegenerateTag | null
  /** 移除重做标签回调 */
  onRemoveRegenerateTag?: () => void
  /** 自定义占位符文本 */
  placeholder?: string
}

/**
 * 聊天输入区域组件
 */
export const ChatInputArea = forwardRef<HTMLTextAreaElement, ChatInputAreaProps>(
  function ChatInputArea(
    {
      inputMessage,
      onInputChange,
      isInputExpanded,
      onExpandedChange,
      isGenerating,
      isUploadingFile,
      attachedFiles,
      onRemoveFile,
      onSend,
      onStop,
      isCanvasExpanded,
      regenerateTag,
      onRemoveRegenerateTag,
      placeholder,
    },
    ref
  ) {
    const textareaId = useId()
    const wrapperRef = useRef<HTMLDivElement | null>(null)
    const textareaRef = useRef<HTMLTextAreaElement | null>(null)
    const lastCompositionEndAtRef = useRef<number | null>(null)
    const lastExpandedRef = useRef<boolean>(isInputExpanded)
    const inputMessageRef = useRef<string>(inputMessage)
    const onExpandedChangeRef = useRef(onExpandedChange)
    const lastWidthRef = useRef<number | null>(null)

    const setTextareaRefs = useCallback(
      (node: HTMLTextAreaElement | null) => {
        textareaRef.current = node
        if (typeof ref === "function") {
          ref(node)
        } else if (ref) {
          ref.current = node
        }
      },
      [ref]
    )

    const syncTextareaHeight = useCallback(() => {
      const textarea = textareaRef.current
      if (!textarea) return

      const emitExpanded = (expanded: boolean) => {
        if (lastExpandedRef.current !== expanded) {
          lastExpandedRef.current = expanded
          onExpandedChangeRef.current(expanded)
        }
      }

      const computed = window.getComputedStyle(textarea)
      const baseHeight = parseFloat(computed.minHeight) || TEXTAREA_BASE_HEIGHT
      const maxHeight = parseFloat(computed.maxHeight) || TEXTAREA_MAX_HEIGHT
      const lineHeight = parseFloat(computed.lineHeight) || 24
      const expandedThreshold = baseHeight + lineHeight * 0.4

      if (inputMessageRef.current.length === 0) {
        textarea.style.height = ""
        textarea.style.overflowY = "hidden"
        emitExpanded(false)
        return
      }

      const prevScrollTop = textarea.scrollTop
      textarea.style.minHeight = "0px"
      textarea.style.height = "0px"
      textarea.style.overflowY = "hidden"
      const rawScrollHeight = textarea.scrollHeight
      textarea.style.minHeight = ""
      const nextHeight = Math.min(
        Math.max(rawScrollHeight, baseHeight),
        maxHeight
      )
      textarea.style.height = `${nextHeight}px`
      const isOverflowing = rawScrollHeight > maxHeight + 1
      textarea.style.overflowY = isOverflowing ? "auto" : "hidden"
      if (isOverflowing) {
        textarea.scrollTop = prevScrollTop
      }
      emitExpanded(rawScrollHeight > expandedThreshold)
    }, [])

    useLayoutEffect(() => {
      onExpandedChangeRef.current = onExpandedChange
    }, [onExpandedChange])

    useLayoutEffect(() => {
      lastExpandedRef.current = isInputExpanded
    }, [isInputExpanded])

    useLayoutEffect(() => {
      inputMessageRef.current = inputMessage
      syncTextareaHeight()
    }, [inputMessage, placeholder, syncTextareaHeight])

    useLayoutEffect(() => {
      const wrapper = wrapperRef.current
      if (!wrapper || typeof ResizeObserver === "undefined") return

      lastWidthRef.current = wrapper.getBoundingClientRect().width
      let rafId: number | null = null

      const observer = new ResizeObserver((entries) => {
        const entry = entries[0]
        const nextWidth = entry
          ? entry.contentRect.width
          : wrapper.getBoundingClientRect().width
        if (
          lastWidthRef.current !== null &&
          Math.abs(nextWidth - lastWidthRef.current) <= 0.5
        ) {
          return
        }
        lastWidthRef.current = nextWidth
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId)
        }
        rafId = window.requestAnimationFrame(() => {
          rafId = null
          syncTextareaHeight()
        })
      })
      observer.observe(wrapper)
      return () => {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId)
        }
        observer.disconnect()
      }
    }, [syncTextareaHeight])

    const handleSend = () => {
      if (isGenerating) return
      if ((!inputMessage.trim() && !regenerateTag) || isUploadingFile) return
      onSend()
    }

    const handleStop = () => {
      if (!isGenerating) return
      onStop()
    }

    const handleRemoveRegenerateTag = () => {
      if (!onRemoveRegenerateTag) return
      onRemoveRegenerateTag()
    }

    const handleRemoveFile = (fileId: string) => {
      onRemoveFile(fileId)
    }

    const showBottomRow = attachedFiles.length > 0 || isUploadingFile

    return (
      <div
        className={`border-t border-border/60 bg-background/80 flex-shrink-0 flex flex-col gap-3 ${
          isCanvasExpanded ? "p-5" : "p-6"
        }`}
      >
        {/* 重做标签区域 */}
        {regenerateTag && (
          <div
            className={`flex items-center justify-between w-1/2 min-w-[200px] px-3 py-2 rounded-md ${regenerateTag.color_config.bg} ${regenerateTag.color_config.border} border`}
          >
            <span className={`text-sm truncate ${regenerateTag.color_config.text}`}>
              请帮我重新设计{regenerateTag.node_name}
            </span>
            <button
              type="button"
              onClick={handleRemoveRegenerateTag}
              className={`flex-shrink-0 p-0.5 rounded hover:bg-black/5 ${regenerateTag.color_config.text} hover:text-opacity-80 transition-colors ml-2`}
              aria-label="移除重做标签"
              title="移除重做标签"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* 输入框区域 */}
        <div ref={wrapperRef} className="relative">
          <div className="ai-assistant-border-wrapper">
            <div
              className={`ai-assistant-border-surface flex gap-1.5 pr-1.5 ${
                isInputExpanded ? "items-end" : "items-center"
              }`}
            >
              <label htmlFor={textareaId} className="sr-only">
                输入消息
              </label>
              <textarea
                id={textareaId}
                ref={setTextareaRefs}
                rows={1}
                maxLength={TEXTAREA_MAX_LENGTH}
                value={inputMessage}
                onChange={(event) => onInputChange(event.target.value)}
                onCompositionEnd={(event) => {
                  lastCompositionEndAtRef.current = event.timeStamp
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    if (
                      event.nativeEvent.isComposing ||
                      event.nativeEvent.keyCode === 229 ||
                      (lastCompositionEndAtRef.current !== null &&
                        Math.abs(event.timeStamp - lastCompositionEndAtRef.current) < 50)
                    ) {
                      return
                    }
                    event.preventDefault()
                    handleSend()
                  }
                }}
                placeholder={placeholder || "询问任何问题"}
                className="ai-assistant-textarea block flex-1 min-w-0 resize-none box-border bg-transparent pl-3.5 pr-1 py-2 text-base leading-6 min-h-[2.5rem] max-h-[10.5rem] overflow-y-hidden placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              />

              {/* 发送/停止按钮 */}
              {isGenerating ? (
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="size-7 my-1.5 shrink-0 rounded-full p-0 z-10 active:scale-95 transition-transform duration-150"
                  onClick={handleStop}
                  aria-label="停止生成"
                  title="停止生成"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </Button>
              ) : (
                <Button
                  type="button"
                  size="icon"
                  className="size-7 my-1.5 shrink-0 rounded-full p-0 z-10 active:scale-95 transition-transform duration-150"
                  disabled={(!inputMessage.trim() && !regenerateTag) || isUploadingFile}
                  onClick={handleSend}
                  aria-label={isUploadingFile ? "文件处理中" : "发送消息"}
                  title={isUploadingFile ? "文件处理中" : "发送消息"}
                >
                  <Send className={`h-4 w-4 ${isUploadingFile ? "opacity-60" : ""}`} />
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* 底部信息区域 */}
        {showBottomRow && (
          <div className="flex items-center gap-2">
            {/* 文件标签区域 */}
            {attachedFiles.length > 0 && (
              <div className="flex items-center gap-1.5 flex-shrink-0 overflow-x-auto max-w-[60%]">
                {attachedFiles.map((file) => (
                  <div
                    key={file.id}
                    className="ai-file-tag flex items-center gap-1.5 px-2 py-1 rounded-md bg-primary/10 border border-primary/20 text-xs group"
                  >
                    <FileText className="h-3.5 w-3.5 text-primary flex-shrink-0" />
                    <span
                      className="truncate max-w-[120px] text-foreground/80"
                      title={file.name}
                    >
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(file.id)}
                      className="flex-shrink-0 p-0.5 rounded hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                      aria-label={`移除附件 ${file.name}`}
                      title={`移除附件 ${file.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {isUploadingFile && (
              <p className="text-xs text-muted-foreground whitespace-normal leading-snug ml-auto">
                文件处理中，请稍候...
              </p>
            )}
          </div>
        )}
      </div>
    )
  }
)
