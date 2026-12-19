"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { SquarePen } from "lucide-react"
import { cn } from "@/shared/utils/utils"
import { getRichTextPreview, hasRichTextTable } from "@/shared/utils/rich-text"
import type { RichTextEditorProps } from "./rich-text-editor-expanded"

const ExpandedRichTextEditor = dynamic(
  () => import("./rich-text-editor-expanded").then((mod) => mod.ExpandedRichTextEditor),
  { ssr: false },
)

export function RichTextEditor({
  value,
  onChange,
  onPasteImageUpload,
  placeholder,
  className,
  disabled = false,
}: RichTextEditorProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!isExpanded) {
    const previewText = value ? getRichTextPreview(value) : ""
    const hasTable = value ? hasRichTextTable(value) : false

    return (
      <button
        type="button"
        onClick={() => {
          if (!disabled) setIsExpanded(true)
        }}
        disabled={disabled}
        className={cn(
          "flex min-h-10 w-full items-center justify-between gap-3 rounded-md border border-border bg-background/70 px-3 py-2 text-left shadow-sm transition-colors hover:border-[var(--naive-primary)] hover:bg-background focus:border-[var(--naive-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--naive-primary-light)] disabled:cursor-not-allowed disabled:opacity-60",
          className,
        )}
      >
        <div className="min-w-0 flex-1">
          {previewText ? (
            <div className="truncate text-sm text-foreground">
              {previewText}
              {hasTable ? <span className="ml-2 text-xs text-muted-foreground">[含表格]</span> : null}
            </div>
          ) : (
            <div className="truncate text-sm text-muted-foreground">{placeholder || "点击输入内容"}</div>
          )}
        </div>
        <SquarePen className="h-4 w-4 flex-shrink-0 text-foreground/70" />
      </button>
    )
  }

  return (
    <ExpandedRichTextEditor
      value={value}
      onChange={onChange}
      onPasteImageUpload={onPasteImageUpload}
      placeholder={placeholder}
      className={className}
      disabled={disabled}
      onCollapse={() => setIsExpanded(false)}
    />
  )
}
