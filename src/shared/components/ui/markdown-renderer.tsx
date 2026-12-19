"use client"

import dynamic from "next/dynamic"
import type { MarkdownRendererProps } from "./markdown-renderer-impl"

const MarkdownRendererImpl = dynamic(() => import("./markdown-renderer-impl"), {
  ssr: false,
})

export type { MarkdownRendererProps }

export function MarkdownRenderer(props: MarkdownRendererProps) {
  return <MarkdownRendererImpl {...props} />
}
