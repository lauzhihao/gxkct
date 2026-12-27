"use client"

import { memo, useCallback, useMemo } from "react"
import { type NodeProps } from "@xyflow/react"
import { FileText, Calendar, User } from "lucide-react"
import { BaseFlowNode } from "./base-flow-node"
import type { SourceDocumentCardData } from "@/components/canvas-elements/types"
import { getDisplaySourceDocumentFilename } from "@/shared/utils/source-document-filename"

/**
 * 文件类型图标映射
 */
const FILE_TYPE_ICONS: Record<string, string> = {
  pdf: "PDF",
  docx: "DOCX",
  doc: "DOC",
  txt: "TXT",
  md: "MD",
  xlsx: "XLSX",
  xls: "XLS",
  csv: "CSV",
  json: "JSON",
}

/**
 * 文件类型颜色映射
 */
const FILE_TYPE_COLORS: Record<string, string> = {
  pdf: "bg-[#f8e3e0] text-[#8a352d] border-[#e2b9b2]",
  docx: "bg-[#e6e9ef] text-[#384659] border-[#c5ccd8]",
  doc: "bg-[#e6e9ef] text-[#384659] border-[#c5ccd8]",
  txt: "bg-[#f2eee7] text-stone-600 border-[#d8d0c4]",
  md: "bg-[#f1e2ea] text-[#66354d] border-[#d6bcc9]",
  xlsx: "bg-[#e7eedb] text-[#3f5422] border-[#c5d1b2]",
  xls: "bg-[#e7eedb] text-[#3f5422] border-[#c5d1b2]",
  csv: "bg-[#e3eeec] text-[#2b544e] border-[#bdd1cd]",
  json: "bg-[#f5e7cb] text-[#61480d] border-[#dcc5a1]",
}

/**
 * 扩展的源文档卡片数据类型，包含注入的回调
 */
interface SourceDocumentNodeData extends SourceDocumentCardData {
  highlighted?: boolean
  isDeleting?: boolean
  isRefreshing?: boolean
  onEdit?: (nodeId: string) => void
  onDelete?: (nodeId: string) => void
  onRefresh?: (nodeId: string) => void
}

/**
 * 格式化日期显示
 */
function formatDate(dateStr?: string): string {
  if (!dateStr) return ""
  try {
    const date = new Date(dateStr)
    return date.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return dateStr
  }
}

/**
 * 源文档卡片节点
 * 显示用户上传的文件信息，支持编辑、删除、重做
 */
// 使用 any 类型绕过 @xyflow/react 的严格 Node 泛型约束
// 组件内部通过类型断言确保 data 属性类型安全
export const SourceDocumentNode = memo(function SourceDocumentNode(
  props: NodeProps<any>
) {
  const { id, data, selected } = props as {
    id: string
    data: SourceDocumentNodeData
    selected?: boolean
  }
  // 处理编辑按钮点击
  const handleEdit = useCallback(() => {
    data.onEdit?.(id)
  }, [data, id])

  // 处理删除按钮点击
  const handleDelete = useCallback(() => {
    data.onDelete?.(id)
  }, [data, id])

  // 处理重做按钮点击（重新解析原始文件）
  const handleRefresh = useCallback(() => {
    data.onRefresh?.(id)
  }, [data, id])

  // 获取文件类型标签和颜色
  const fileTypeLabel = useMemo(() => {
    const type = data.fileType?.toLowerCase() || "unknown"
    return FILE_TYPE_ICONS[type] || type.toUpperCase()
  }, [data.fileType])

  const fileTypeColorClass = useMemo(() => {
    const type = data.fileType?.toLowerCase() || "unknown"
    return FILE_TYPE_COLORS[type] || "bg-[#f2eee7] text-stone-600 border-[#d8d0c4]"
  }, [data.fileType])

  const displayFilename = useMemo(() => getDisplaySourceDocumentFilename(data.filename), [data.filename])

  return (
    <BaseFlowNode
      id={id}
      selected={selected}
      highlighted={data.highlighted}
      isDeleting={data.isDeleting}
      isRefreshing={data.isRefreshing}
      icon={<FileText className="h-4 w-4" />}
      title="您提供的参考文件"
      headerColorClass="bg-[#fae6d0]"
      borderColorClass="border-[#ead0b3]"
      textColorClass="text-[#784112]"
      handleColorClass="!bg-[#b5743c]"
      width={280}
      showLeftHandle={false}
      showRightHandle={false}
      showSourceHandle={true}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onRefresh={handleRefresh}
    >
      <div className="space-y-2 text-xs">
        {/* 文件名 */}
        <div className="text-sm font-medium text-stone-800 truncate">
          {displayFilename}
        </div>

        {/* 创建人 */}
        {data.createdBy && (
          <div className="flex items-center gap-1.5 text-stone-500">
            <User className="w-3 h-3 flex-shrink-0" />
            <span>{data.createdBy}</span>
          </div>
        )}

        {/* 底部信息：左侧时间，右侧类型 */}
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0 text-stone-500">
            {data.createdAt && (
              <div className="flex items-center gap-1.5 truncate">
                <Calendar className="w-3 h-3 flex-shrink-0" />
                <span className="truncate">{formatDate(data.createdAt)}</span>
              </div>
            )}
          </div>
          <span className={`shrink-0 px-2 py-0.5 rounded border text-xs font-medium ${fileTypeColorClass}`}>
            {fileTypeLabel}
          </span>
        </div>
      </div>
    </BaseFlowNode>
  )
})

export default SourceDocumentNode
