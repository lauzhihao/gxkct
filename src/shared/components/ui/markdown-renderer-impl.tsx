"use client"

import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"

const REMARK_PLUGINS = [remarkGfm]

export interface MarkdownRendererProps {
  children: string
  skipHtml?: boolean
}

export function MarkdownRendererImpl({ children, skipHtml }: MarkdownRendererProps) {
  return (
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS} skipHtml={skipHtml}>
      {children}
    </ReactMarkdown>
  )
}

export default MarkdownRendererImpl
