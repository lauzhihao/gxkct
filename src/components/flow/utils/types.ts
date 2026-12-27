import type { Node, Edge, Position } from "@xyflow/react"
import type {
  CourseInfoData,
  ObjectiveCardData,
  CoursePointCardData,
  ChapterCardData,
  KsaItemData,
  CourseMatrixData,
  ProjectMatrixData,
  PanelData,
  SourceDocumentCardData,
  GraduationSupportData,
} from "@/components/canvas-elements/types"

/**
 * Flow 节点类型枚举
 */
export enum FlowNodeType {
  // 源文档节点（用户上传的文件）
  SOURCE_DOCUMENT_PANEL = "sourceDocumentPanel",
  SOURCE_DOCUMENT = "sourceDocument",
  // 课程相关节点
  COURSE_INFO = "courseInfo",
  OBJECTIVE = "objective",
  COURSE_POINT = "coursePoint",
  CHAPTER = "chapter",
  KSA = "ksa",
  COURSE_MATRIX = "courseMatrix",
  PROJECT_MATRIX = "projectMatrix",
  COURSE_REPORT = "courseReport",
  // Panel 节点类型（作为 Group Node 使用）
  OBJECTIVE_PANEL = "objectivePanel",
  COURSE_POINT_PANEL = "coursePointPanel",
  CHAPTER_PANEL = "chapterPanel",
  KSA_PANEL = "ksaPanel",
  GRADUATION_SUPPORT_PANEL = "graduationSupportPanel",
}

/**
 * Flow 边类型枚举
 */
export enum FlowEdgeType {
  DEFAULT = "default",
  SUPPORT = "support",
  SMOOTHSTEP = "smoothstep",
}

/**
 * 节点数据联合类型
 */
export type FlowNodeData =
  | CourseInfoData
  | ObjectiveCardData
  | CoursePointCardData
  | ChapterCardData
  | KsaItemData
  | CourseMatrixData
  | ProjectMatrixData
  | PanelData
  | SourceDocumentCardData
  | GraduationSupportData

/**
 * 自定义节点类型定义
 */
export type SourceDocumentNode = Node<SourceDocumentCardData, FlowNodeType.SOURCE_DOCUMENT>
export type CourseInfoNode = Node<CourseInfoData, FlowNodeType.COURSE_INFO>
export type ObjectiveNode = Node<ObjectiveCardData, FlowNodeType.OBJECTIVE>
export type CoursePointNode = Node<CoursePointCardData, FlowNodeType.COURSE_POINT>
export type ChapterNode = Node<ChapterCardData, FlowNodeType.CHAPTER>
// 导出 ChapterNodeData 类型别名（与 ChapterCardData 相同，供向后兼容）
export type ChapterNodeData = ChapterCardData
export type KsaNode = Node<KsaItemData, FlowNodeType.KSA>
export type CourseMatrixNode = Node<CourseMatrixData, FlowNodeType.COURSE_MATRIX>
export type ProjectMatrixNode = Node<ProjectMatrixData, FlowNodeType.PROJECT_MATRIX>

/**
 * 所有节点类型的联合
 */
export type FlowNode =
  | SourceDocumentNode
  | CourseInfoNode
  | ObjectiveNode
  | CoursePointNode
  | ChapterNode
  | KsaNode
  | CourseMatrixNode
  | ProjectMatrixNode

/**
 * 边附加数据
 * 使用索引签名以满足 @xyflow/react 的 Edge 泛型约束
 */
export type FlowEdgeData = {
  // 支撑强度
  strength?: "strong" | "weak"
  // 关系类型
  relationshipType?: "supports" | "depends" | "extends"
  // 标签
  label?: string
} & Record<string, unknown>

/**
 * 自定义边类型
 */
export type FlowEdge = Edge<FlowEdgeData>

/**
 * 节点默认尺寸配置
 */
export const NODE_DEFAULT_SIZES: Record<FlowNodeType, { width: number; height: number }> = {
  // 源文档节点
  [FlowNodeType.SOURCE_DOCUMENT_PANEL]: { width: 320, height: 200 },
  [FlowNodeType.SOURCE_DOCUMENT]: { width: 280, height: 100 },
  // 课程相关节点
  [FlowNodeType.COURSE_INFO]: { width: 320, height: 180 },
  [FlowNodeType.OBJECTIVE]: { width: 280, height: 80 },
  [FlowNodeType.COURSE_POINT]: { width: 280, height: 100 },
  [FlowNodeType.CHAPTER]: { width: 280, height: 100 },
  [FlowNodeType.KSA]: { width: 280, height: 60 },
  [FlowNodeType.COURSE_MATRIX]: { width: 600, height: 300 },
  [FlowNodeType.PROJECT_MATRIX]: { width: 600, height: 250 },
  [FlowNodeType.COURSE_REPORT]: { width: 480, height: 180 },
  // Panel 节点尺寸（作为容器，高度会根据子节点数量动态调整）
  [FlowNodeType.OBJECTIVE_PANEL]: { width: 320, height: 400 },
  [FlowNodeType.COURSE_POINT_PANEL]: { width: 320, height: 400 },
  [FlowNodeType.CHAPTER_PANEL]: { width: 320, height: 400 },
  [FlowNodeType.KSA_PANEL]: { width: 320, height: 400 },
  [FlowNodeType.GRADUATION_SUPPORT_PANEL]: { width: 320, height: 200 },
}

/**
 * 节点颜色配置（暖纸矿物色系）
 * 所有 Tailwind 类均以静态字符串字面量声明，确保 Tailwind v4 完整扫描编译。
 */
export const NODE_COLORS: Record<FlowNodeType, { bg: string; border: string; text: string }> = {
  // 源文档节点（暖杏砂）
  [FlowNodeType.SOURCE_DOCUMENT_PANEL]: { bg: "bg-[#fcf5ec]/80", border: "border-[#e3c19d]", text: "text-[#784112]" },
  [FlowNodeType.SOURCE_DOCUMENT]: { bg: "bg-[#fae6d0]", border: "border-[#ead0b3]", text: "text-[#784112]" },
  // 课程相关节点
  [FlowNodeType.COURSE_INFO]: { bg: "bg-[#e3eeec]", border: "border-[#bdd1cd]", text: "text-[#2b544e]" },
  [FlowNodeType.OBJECTIVE]: { bg: "bg-[#f8e0d6]", border: "border-[#eac8bc]", text: "text-[#7a3322]" },
  [FlowNodeType.COURSE_POINT]: { bg: "bg-[#e7eedb]", border: "border-[#d2dcc2]", text: "text-[#3f5422]" },
  [FlowNodeType.CHAPTER]: { bg: "bg-[#f1e2ea]", border: "border-[#e0cbd6]", text: "text-[#66354d]" },
  [FlowNodeType.KSA]: { bg: "bg-[#f5e7cb]", border: "border-[#dcc5a1]", text: "text-[#5e4214]" },
  [FlowNodeType.COURSE_MATRIX]: { bg: "bg-[#e6e9ef]", border: "border-[#c5ccd8]", text: "text-[#384659]" },
  [FlowNodeType.PROJECT_MATRIX]: { bg: "bg-[#efe6dc]", border: "border-[#d5c5b3]", text: "text-[#57422c]" },
  [FlowNodeType.COURSE_REPORT]: { bg: "bg-[#f7dfe3]", border: "border-[#e0b7be]", text: "text-[#782c39]" },
  // Panel 节点颜色（与对应 Card 保持同色系）
  [FlowNodeType.OBJECTIVE_PANEL]: { bg: "bg-[#fcf4f0]/80", border: "border-[#e2b9aa]", text: "text-[#7a3322]" },
  [FlowNodeType.COURSE_POINT_PANEL]: { bg: "bg-[#f6f8f1]/80", border: "border-[#c5d1b2]", text: "text-[#3f5422]" },
  [FlowNodeType.CHAPTER_PANEL]: { bg: "bg-[#faf4f7]/80", border: "border-[#d6bcc9]", text: "text-[#66354d]" },
  [FlowNodeType.KSA_PANEL]: { bg: "bg-[#fcf7ee]/80", border: "border-[#dcc5a1]", text: "text-[#5e4214]" },
  [FlowNodeType.GRADUATION_SUPPORT_PANEL]: { bg: "bg-[#fcf8ec]/80", border: "border-[#dac795]", text: "text-[#61480d]" },
}

/**
 * MiniMap 节点颜色（与暖纸矿物色系一一对应）
 */
export const MINIMAP_NODE_COLORS: Partial<Record<FlowNodeType, string>> = {
  [FlowNodeType.COURSE_INFO]: "#5a857e",
  [FlowNodeType.OBJECTIVE]: "#c77763",
  [FlowNodeType.COURSE_POINT]: "#849b64",
  [FlowNodeType.CHAPTER]: "#ad7a92",
  [FlowNodeType.KSA]: "#ba904c",
  [FlowNodeType.COURSE_MATRIX]: "#657488",
  [FlowNodeType.PROJECT_MATRIX]: "#8c7258",
  [FlowNodeType.COURSE_REPORT]: "#ad5866",
  [FlowNodeType.OBJECTIVE_PANEL]: "#b3614d",
  [FlowNodeType.COURSE_POINT_PANEL]: "#6e854e",
  [FlowNodeType.CHAPTER_PANEL]: "#96627b",
  [FlowNodeType.KSA_PANEL]: "#a37936",
  [FlowNodeType.GRADUATION_SUPPORT_PANEL]: "#9c7e38",
  [FlowNodeType.SOURCE_DOCUMENT_PANEL]: "#b5743c",
  [FlowNodeType.SOURCE_DOCUMENT]: "#cc8b52",
}

/**
 * 画布连线暖矿物渐变色
 */
export const WARM_EDGE_COLORS = [
  "#c97a3e",
  "#b8614b",
  "#b88933",
  "#758c5a",
  "#96627b",
  "#8c6d4e",
] as const

/**
 * K / S / A 暖矿物子色板（画布卡片、统计块、编辑器、报告预览统一复用）
 */
export const KSA_WARM_THEME = {
  K: {
    headerBg: "bg-[#f6ead0]",
    softBg: "bg-[#fcf7ec]",
    border: "border-[#ddc69c]",
    text: "text-[#6b4b12]",
    hoverBg: "hover:bg-[#f2e2bf]",
    ring: "ring-[#8c641d]",
    solidBadge: "bg-[#9e6b20] text-white",
    divider: "divide-[#eee1c7]",
  },
  S: {
    headerBg: "bg-[#e7eedb]",
    softBg: "bg-[#f6f8f1]",
    border: "border-[#c5d1b2]",
    text: "text-[#3f5422]",
    hoverBg: "hover:bg-[#dfe8cf]",
    ring: "ring-[#5c7344]",
    solidBadge: "bg-[#5c7344] text-white",
    divider: "divide-[#dbe4cb]",
  },
  A: {
    headerBg: "bg-[#f7e2dd]",
    softBg: "bg-[#fcf4f2]",
    border: "border-[#e0bab2]",
    text: "text-[#783328]",
    hoverBg: "hover:bg-[#f2d6cf]",
    ring: "ring-[#9e4c3f]",
    solidBadge: "bg-[#a64b3e] text-white",
    divider: "divide-[#eed5cf]",
  },
} as const

/**
 * 强支撑 / 弱支撑 统一暖色标签与按钮样式
 */
export const SUPPORT_WARM_THEME = {
  strong: {
    chip: "bg-[#faeadb] border border-[#e2b996] text-[#854017] hover:bg-[#f4dec8]",
    text: "text-[#854017]",
    activeSolid: "bg-[#b35622] text-white border-[#b35622] shadow-sm",
    activeSoft: "bg-[#faeadb] text-[#854017] border-[#dfa97e] font-medium",
    idleSoft: "bg-[#faeadb]/65 text-[#854017] border-[#e8cbb1]",
    hoverSoft: "bg-[#faeadb]/65 text-[#854017] border-[#e8cbb1] hover:border-[#cf976d] hover:bg-[#faeadb]",
  },
  weak: {
    chip: "bg-[#eef0e6] border border-[#c6ceb6] text-[#445632] hover:bg-[#e3e8d7]",
    text: "text-[#445632]",
    activeSolid: "bg-[#556b3e] text-white border-[#556b3e] shadow-sm",
    activeSoft: "bg-[#eef0e6] text-[#445632] border-[#bcc6a8] font-medium",
    idleSoft: "bg-[#eef0e6]/65 text-[#445632] border-[#d2dac2]",
    hoverSoft: "bg-[#eef0e6]/65 text-[#445632] border-[#d2dac2] hover:border-[#9fab86] hover:bg-[#eef0e6]",
  },
  inactive: "bg-[#f7f5f0] text-stone-400 border-[#e4dfd6] hover:bg-[#efeae1] hover:text-stone-600",
} as const

/**
 * 获取组件颜色配置（用于重做标签）- Tailwind 类名格式
 * @param nodeType Flow节点类型
 * @returns 颜色配置对象，包含 bg、border、text 对应的 Tailwind 类名
 */
export function getNodeColorConfig(nodeType: FlowNodeType): { bg: string; border: string; text: string } {
  return NODE_COLORS[nodeType] || NODE_COLORS[FlowNodeType.COURSE_INFO]
}

/**
 * Handle（连接点）位置配置
 */
export interface HandleConfig {
  id: string
  position: Position
  type: "source" | "target"
}

/**
 * 节点默认 Handle 配置
 */
export const NODE_HANDLE_CONFIG: Record<FlowNodeType, HandleConfig[]> = {
  // 源文档节点（右侧输出连接到课程信息）
  [FlowNodeType.SOURCE_DOCUMENT_PANEL]: [
    { id: "right", position: "right" as Position, type: "source" },
  ],
  [FlowNodeType.SOURCE_DOCUMENT]: [
    { id: "right", position: "right" as Position, type: "source" },
  ],
  // 课程信息节点（左侧接收源文档连接）
  [FlowNodeType.COURSE_INFO]: [
    { id: "left", position: "left" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.OBJECTIVE]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.COURSE_POINT]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.CHAPTER]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.KSA]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.COURSE_MATRIX]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.PROJECT_MATRIX]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "right", position: "right" as Position, type: "source" },
  ],
  [FlowNodeType.COURSE_REPORT]: [
    { id: "left", position: "left" as Position, type: "target" },
  ],
  // Panel 节点的 Handle 配置（用于 Panel 间连线）
  [FlowNodeType.OBJECTIVE_PANEL]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.COURSE_POINT_PANEL]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.CHAPTER_PANEL]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
    { id: "matrix", position: "right" as Position, type: "source" },
  ],
  [FlowNodeType.KSA_PANEL]: [
    { id: "top", position: "top" as Position, type: "target" },
    { id: "bottom", position: "bottom" as Position, type: "source" },
  ],
  [FlowNodeType.GRADUATION_SUPPORT_PANEL]: [
    { id: "left", position: "left" as Position, type: "target" },
    { id: "right", position: "right" as Position, type: "source" },
  ],
}
