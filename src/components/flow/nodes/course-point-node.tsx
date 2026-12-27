"use client"

import { memo } from "react"
import { type NodeProps } from "@xyflow/react"
import { Lightbulb } from "lucide-react"
import { BaseStaticCardNode } from "./base-static-card-node"
import type { CoursePointCardData } from "@/components/canvas-elements/types"

/**
 * 课点节点数据类型
 * 注意：@xyflow/react 的 Node 类型要求 data 满足 Record<string, unknown> 约束
 * 通过类型断言在运行时确保类型安全
 */
interface CoursePointNodeData extends CoursePointCardData {
  highlighted?: boolean
  isDeleting?: boolean
  isLoading?: boolean
  progressMessage?: string | null
}

/**
 * 课点节点 - 支持高亮联动
 */
export const CoursePointNode = memo(function CoursePointNode({
  data,
  selected,
}: NodeProps<any>) {
  // [MOD] 使用类型断言确保 data 类型正确推导
  const nodeData = data as CoursePointNodeData
  const highlighted = nodeData.highlighted ?? false

  return (
    <BaseStaticCardNode
      selected={selected}
      highlighted={highlighted}
      isDeleting={nodeData.isDeleting}
      isLoading={nodeData.isLoading}
      progressMessage={nodeData.progressMessage}
      icon={<Lightbulb className="h-4 w-4" />}
      title={nodeData.name || `课点${nodeData.index}`}
      headerColorClass="bg-[#e7eedb]"
      borderColorClass="border-[#d2dcc2]"
      textColorClass="text-[#3f5422]"
      width={280}
    >
      {/* [MOD] 正文仅显示 description，name 作为卡片标题 */}
      {nodeData.description ? (
        <p className="text-sm text-stone-600 line-clamp-2">{nodeData.description}</p>
      ) : (
        <p className="text-sm text-stone-400 italic">暂无描述</p>
      )}
    </BaseStaticCardNode>
  )
})

export default CoursePointNode
