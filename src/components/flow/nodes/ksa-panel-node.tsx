"use client"

import { memo, useCallback } from "react"
import { Layers } from "lucide-react"
import { BasePanelNode } from "./base-panel-node"
import { KSA_WARM_THEME } from "@/components/flow/utils/types"
import type { PanelData } from "@/components/canvas-elements/types"

interface KsaPanelNodeProps {
  id: string
  data: PanelData & {
    isDeleting?: boolean
    isLoading?: boolean
    isRefreshing?: boolean
    onDelete?: (nodeId: string) => void
    onRefresh?: (nodeId: string) => void
    childCount?: number
    onAdd?: () => void
    onEdit?: (panelId: string) => void
    ksaStats?: {
      K: number
      S: number
      A: number
    }
    progressMessage?: string | null
    // 展开/折叠相关
    onExpand?: (nodeId: string) => void
    onCollapse?: (nodeId: string) => void
  }
  selected?: boolean
}

// KSA暖矿物渐变：K(暖蜜赭) -> S(暖茶橄榄) -> A(陶土玫瑰)
const ksaGradientStyle: React.CSSProperties = {
  background: "linear-gradient(90deg, #f5e7cb 0%, #e7eedb 52%, #f6e1dc 100%)",
}

/**
 * KSA Panel 节点组件
 * 作为 Group Node 包含多个 KsaNode 子节点
 * KSA = Knowledge（知识）, Skill（技能）, Attitude（态度）
 */
export const KsaPanelNode = memo(function KsaPanelNode({
  id,
  data,
  selected,
}: KsaPanelNodeProps) {
  const stats = data.ksaStats || { K: 0, S: 0, A: 0 }

  // 处理删除按钮点击
  const handleDelete = useCallback(() => {
    data.onDelete?.(id)
  }, [data, id])

  // 处理重做按钮点击
  const handleRefresh = useCallback(() => {
    data.onRefresh?.(id)
  }, [data, id])

  // 处理编辑按钮点击
  const handleEdit = useCallback(() => {
    data.onEdit?.(id)
  }, [data, id])

  const handleStatCardClick = useCallback((event: React.MouseEvent) => {
    event.stopPropagation()
    data.onEdit?.(id)
  }, [data, id])

  const statCards = [
    {
      key: "K",
      labelCn: "知识",
      labelEn: "Knowledge",
      value: stats.K,
      className: `${KSA_WARM_THEME.K.border} ${KSA_WARM_THEME.K.softBg} ${KSA_WARM_THEME.K.text} ${KSA_WARM_THEME.K.hoverBg}`,
    },
    {
      key: "S",
      labelCn: "技能",
      labelEn: "Skill",
      value: stats.S,
      className: `${KSA_WARM_THEME.S.border} ${KSA_WARM_THEME.S.softBg} ${KSA_WARM_THEME.S.text} ${KSA_WARM_THEME.S.hoverBg}`,
    },
    {
      key: "A",
      labelCn: "态度",
      labelEn: "Attitude",
      value: stats.A,
      className: `${KSA_WARM_THEME.A.border} ${KSA_WARM_THEME.A.softBg} ${KSA_WARM_THEME.A.text} ${KSA_WARM_THEME.A.hoverBg}`,
    },
  ]

  return (
    <BasePanelNode
      id={id}
      selected={selected}
      isDeleting={data.isDeleting}
      isLoading={data.isLoading}
      isRefreshing={data.isRefreshing}
      icon={<Layers className="h-4 w-4" />}
      title="KSA"
      headerStyle={ksaGradientStyle}
      borderColorClass="border-[#dcc5a1]"
      bgColorClass="bg-[#fcf7ee]/80 backdrop-blur-sm"
      textColorClass="text-[#5e4214]"
      handleColorClass="!bg-[#a37936]"
      showLeftHandle={true}
      childCount={data.childCount}
      onAdd={undefined}
      onEdit={handleEdit}
      onDelete={handleDelete}
      onRefresh={handleRefresh}
      progressMessage={data.progressMessage}
    >
      <div className="grid h-full grid-cols-3 gap-2">
        {statCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={handleStatCardClick}
            className={`flex flex-col items-center justify-center rounded-lg border shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md nopan nodrag ${card.className}`}
          >
            <span className="text-[12px] font-semibold leading-none">{card.labelCn}</span>
            <span className="mt-1 text-[11px] font-medium uppercase tracking-[0.08em] leading-none opacity-80">{card.labelEn}</span>
            <span className="mt-2 text-[30px] font-bold leading-none tabular-nums">{card.value}</span>
          </button>
        ))}
      </div>
    </BasePanelNode>
  )
})

export default KsaPanelNode
