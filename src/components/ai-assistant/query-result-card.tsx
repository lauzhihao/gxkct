"use client"

import { useId } from "react"
import { AlertTriangle } from "lucide-react"
import type { QueryResultPayload } from "@/types/ai-assistant"

const ENTITY_MODE_LABELS: Record<string, string> = {
  "course:list": "课程明细",
  "course:aggregate": "课程统计",
  "major:list": "专业明细",
  "major:aggregate": "专业统计",
  "department:list": "院系明细",
  "department:aggregate": "院系统计",
  "activity:list": "建设动态",
  "activity:aggregate": "建设动态",
  "evaluation:list": "督导评价",
  "evaluation:aggregate": "督导评价",
}

const COLUMN_LABELS: Record<string, string> = {
  label: "维度",
  courseName: "课程名称",
  departmentName: "院系",
  majorName: "专业",
  count: "数量",
  totalFileCount: "文件数",
  supportedPointCount: "专业矩阵点数",
  majorMatrixRelatedCount: "专业矩阵关联",
  courseMatrixRelatedCount: "课程矩阵关联",
  projectMatrixRelatedCount: "项目矩阵关联",
  hasKsa: "KSA",
  basicInfoComplete: "基本信息完整",
  hasMajorMatrix: "专业矩阵",
  hasCourseMatrix: "课程矩阵",
  hasProjectMatrix: "项目矩阵",
  hasResources: "资源",
  hasSchoolEvaluation: "学校评价",
  positionFilled: "定位",
  introductionFilled: "简介",
  criterionFilled: "标准",
  periodFilled: "学时",
  ksaRate: "KSA率",
  missingKsaCount: "未配KSA",
  withKsaCount: "已配KSA",
  basicInfoCompleteCount: "信息完整",
  basicInfoCompleteRate: "完整率",
  withMajorMatrixCount: "有专业矩阵",
  withCourseMatrixCount: "有课程矩阵",
  withProjectMatrixCount: "有项目矩阵",
  withResourcesCount: "有资源",
  withSchoolEvaluationCount: "有学校评价",
  noUpdateTimeCount: "无更新时间",
  avgFileCount: "均文件数",
  avgSupportedPointCount: "均专业矩阵",
  avgCourseMatrixCount: "均课程矩阵",
  avgProjectMatrixCount: "均项目矩阵",
  courseCount: "课程数",
  majorCount: "专业数",
  departmentCount: "院系数",
  operation: "操作",
  operationCount: "操作数",
  distinctCourseCount: "涉及课程",
  distinctUserCount: "涉及人员",
  distinctTaskCount: "评价任务数",
  userName: "操作人",
  operatedAt: "操作时间",
  taskTitle: "评价任务",
  evaluationCount: "评价数",
  completedCount: "已完成",
  inProgressCount: "进行中",
  notStartedCount: "未开始",
  schoolTotalScore: "学校评分",
  finalScore: "最终评分",
  latestScore: "最新评分",
  scoreRate: "得分率",
  avgScoreRate: "均得分率",
  latestScoreRate: "最新得分率",
  avgScore: "均分",
  minScore: "最低分",
  maxScore: "最高分",
  overallStatus: "总体状态",
  schoolEvaluationStatus: "学校评价",
  updateTime: "更新时间",
  submittedAt: "提交时间",
  updatedAt: "更新时间",
  owners: "负责人",
  lineageInBaseSemester: "沿袭自对比学期",
}

const FILTER_LABELS: Record<string, string> = {
  keyword: "关键词",
  ownerName: "负责人",
  hasKsa: "KSA",
  basicInfoComplete: "基本信息完整",
  positionFilled: "定位",
  introductionFilled: "简介",
  criterionFilled: "标准",
  periodFilled: "学时",
  hasMajorMatrix: "专业矩阵",
  hasCourseMatrix: "课程矩阵",
  hasProjectMatrix: "项目矩阵",
  hasResources: "资源",
  hasSchoolEvaluation: "学校评价",
  lineageInBaseSemester: "沿袭自对比学期",
  noUpdateTime: "无更新时间",
  departmentIds: "院系范围",
  majorIds: "专业范围",
  courseIds: "课程范围",
  minFileCount: "最小文件数",
  maxFileCount: "最大文件数",
  minScore: "最低分",
  maxScore: "最高分",
  updatedBeforeDays: "未更新天数>",
  updatedWithinDays: "近几天更新",
  updatedAfter: "起始时间",
  updatedBefore: "截止时间",
  opcodes: "操作类型",
  taskId: "评价任务",
  filterGroupCount: "组合条件数",
}

const SKIPPED_FILTER_KEYS = new Set([
  "limitClamped",
  "scanTruncated",
  "userId",
  "authToken",
  "token",
  "permissionId",
  "limit",
  "sortBy",
  "sortOrder",
  "collegeId",
  "semesterId",
  "baseSemesterId",
  "filterGroups",
])

const ID_NAME_PAIRS: Array<[string, string]> = [
  ["courseId", "courseName"],
  ["departmentId", "departmentName"],
  ["majorId", "majorName"],
  ["userId", "userName"],
  ["taskId", "taskTitle"],
]

function resolveHeaderLabel(payload: QueryResultPayload): string {
  const entity = payload.entity || "course"
  const mode = payload.mode || "list"
  return ENTITY_MODE_LABELS[`${entity}:${mode}`] || ENTITY_MODE_LABELS[`${entity}:list`] || "查询结果"
}

function formatRate(value: number): string {
  const pct = Math.abs(value) <= 1 ? value * 100 : value
  return `${pct.toFixed(1)}%`
}

function formatOwnerNames(value: unknown): string {
  if (!Array.isArray(value)) return ""
  const names = value
    .map((item) => {
      if (typeof item === "string") return item.trim()
      if (item && typeof item === "object") {
        const record = item as Record<string, unknown>
        const raw = record.name ?? record.userName ?? record.label
        return typeof raw === "string" ? raw.trim() : ""
      }
      return ""
    })
    .filter(Boolean)
  return names.join("、")
}

function formatCellValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—"
  if (typeof value === "boolean") return value ? "是" : "否"
  if (key === "owners") return formatOwnerNames(value) || "—"
  if (typeof value === "number") {
    if (key.endsWith("Rate") || key === "matchedShareOfVisibleCourses") {
      return formatRate(value)
    }
    if (Number.isInteger(value)) return String(value)
    return String(Number(value.toFixed(2)))
  }
  if (Array.isArray(value)) {
    return value
      .map((item) => (item === null || item === undefined ? "" : String(item)))
      .filter(Boolean)
      .join("、") || "—"
  }
  if (typeof value === "object") return "—"
  return String(value)
}

function isNumericValue(key: string, rows: Array<Record<string, unknown>>): boolean {
  if (key.endsWith("Count") || key.endsWith("Rate") || key.endsWith("Score") || key === "count") {
    return true
  }
  for (const row of rows) {
    const val = row[key]
    if (val === null || val === undefined || val === "") continue
    return typeof val === "number"
  }
  return false
}

function getActiveFilterTags(appliedFilters?: Record<string, unknown>): string[] {
  if (!appliedFilters) return []
  const tags: string[] = []
  for (const [key, value] of Object.entries(appliedFilters)) {
    if (SKIPPED_FILTER_KEYS.has(key)) continue
    if (value === null || value === undefined || value === "") continue
    if (Array.isArray(value) && value.length === 0) continue

    const label = FILTER_LABELS[key]
    if (!label) continue

    if (typeof value === "boolean") {
      tags.push(`${label}: ${value ? "是" : "否"}`)
    } else if (Array.isArray(value)) {
      tags.push(`${label}: ${value.length}项`)
    } else if (typeof value === "number" || typeof value === "string") {
      tags.push(`${label}: ${value}`)
    }
  }
  return tags
}

function getColumnsForGroups(groups: Array<Record<string, unknown>>): string[] {
  const cols: string[] = []
  const hasLabel = groups.some((g) => g.label !== undefined && g.label !== null && g.label !== "")
  cols.push(hasLabel ? "label" : "key")
  if (groups.some((g) => g.count !== undefined)) {
    cols.push("count")
  }
  const seen = new Set(cols)
  for (const group of groups) {
    for (const [key, val] of Object.entries(group)) {
      if (key === "key" || key === "label" || key === "dimensions" || seen.has(key)) continue
      if (typeof val === "number") {
        seen.add(key)
        cols.push(key)
      }
    }
  }
  return cols
}

function getColumnsForRows(rows: Array<Record<string, unknown>>): string[] {
  const allKeys: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        allKeys.push(key)
      }
    }
  }
  const hiddenKeys = new Set<string>()
  for (const [idKey, nameKey] of ID_NAME_PAIRS) {
    if (seen.has(idKey) && seen.has(nameKey)) {
      hiddenKeys.add(idKey)
    }
  }
  if (seen.has("id") && (seen.has("courseName") || seen.has("taskTitle") || seen.has("operation"))) {
    hiddenKeys.add("id")
  }
  if (seen.has("opcode") && seen.has("operation")) {
    hiddenKeys.add("opcode")
  }
  return allKeys.filter((key) => !hiddenKeys.has(key))
}

function getWarningMessages(payload: QueryResultPayload): string[] {
  const result = new Set<string>()
  if (Array.isArray(payload.warnings)) {
    for (const w of payload.warnings) {
      const trimmed = typeof w === "string" ? w.trim() : ""
      if (trimmed) result.add(trimmed)
    }
  }
  if (payload.scanTruncated && !Array.from(result).some((m) => m.includes("扫描") || m.includes("上限"))) {
    result.add("数据量达到扫描上限，统计结果可能不完整。")
  }
  if (
    payload.truncated &&
    !payload.scanTruncated &&
    !Array.from(result).some((m) => m.includes("截断") || m.includes("上限") || m.includes("仅显示"))
  ) {
    const shown = payload.returnedCount ?? payload.rows?.length ?? payload.groups?.length ?? 0
    result.add(`仅展示前 ${shown} 条，共命中 ${payload.totalMatched ?? shown} 条。`)
  }
  return Array.from(result)
}

export interface QueryResultCardProps {
  payload: QueryResultPayload
}

export function QueryResultCard({ payload }: QueryResultCardProps) {
  const captionId = useId()
  const title = resolveHeaderLabel(payload)
  const filterTags = getActiveFilterTags(payload.appliedFilters)
  const warnings = getWarningMessages(payload)

  const groups = Array.isArray(payload.groups) ? payload.groups : []
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  const isAggregateTable = payload.mode === "aggregate" && groups.length > 0
  const tableRows = isAggregateTable ? groups : rows
  const columns = isAggregateTable ? getColumnsForGroups(groups) : getColumnsForRows(rows)

  const summaryEntries =
    tableRows.length === 0 && payload.summary
      ? Object.entries(payload.summary).filter(([, val]) => val !== null && val !== undefined && val !== "")
      : []

  const hasCounts = typeof payload.totalMatched === "number" || typeof payload.totalVisibleCourses === "number"
  const shareText =
    payload.entity === "course" &&
    typeof payload.matchedShareOfVisibleCourses === "number" &&
    Number.isFinite(payload.matchedShareOfVisibleCourses)
      ? `${(payload.matchedShareOfVisibleCourses * 100).toFixed(2)}%`
      : null

  return (
    <div className="min-w-0 max-w-full rounded-lg border border-border/70 bg-card/80 text-xs overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 border-b border-border/50 bg-muted/30">
        <span className="font-medium text-foreground whitespace-nowrap">{title}</span>
        {hasCounts && (
          <span className="tabular-nums text-muted-foreground whitespace-nowrap">
            命中 {payload.totalMatched ?? 0} / 可见 {payload.totalVisibleCourses ?? 0}
            {shareText ? ` · ${shareText}` : ""}
          </span>
        )}
        {filterTags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center rounded bg-primary/10 px-1.5 py-0.5 text-[11px] text-primary whitespace-nowrap"
          >
            {tag}
          </span>
        ))}
      </div>

      {warnings.length > 0 && (
        <div
          role="status"
          className="flex items-start gap-1.5 px-3 py-1.5 border-b border-amber-200/70 dark:border-amber-800/50 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-[11px] leading-snug"
        >
          <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0 space-y-0.5">
            {warnings.map((message) => (
              <div key={message}>{message}</div>
            ))}
          </div>
        </div>
      )}

      {tableRows.length > 0 && columns.length > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="overflow-x-auto max-w-full max-h-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <table className="w-full border-collapse text-left">
            <caption id={captionId} className="sr-only">
              {title}
            </caption>
            <thead className="sticky top-0 z-10 bg-muted/90 backdrop-blur-sm">
              <tr>
                {columns.map((col) => {
                  const numeric = isNumericValue(col, tableRows)
                  return (
                    <th
                      key={col}
                      scope="col"
                      className={`px-2.5 py-1.5 font-medium text-muted-foreground border-b border-border/60 whitespace-nowrap ${
                        numeric ? "text-right" : "text-left"
                      }`}
                    >
                      {COLUMN_LABELS[col] || col}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {tableRows.map((row, rowIndex) => (
                <tr key={String(row.key ?? row.id ?? row.courseId ?? rowIndex)} className="hover:bg-muted/20">
                  {columns.map((col) => {
                    const numeric = isNumericValue(col, tableRows)
                    const formatted = formatCellValue(col, row[col])
                    return (
                      <td
                        key={col}
                        className={`px-2.5 py-1.5 text-foreground whitespace-nowrap ${
                          numeric ? "text-right tabular-nums" : "text-left"
                        }`}
                      >
                        {formatted}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {summaryEntries.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-px bg-border/40">
          {summaryEntries.map(([key, val]) => (
            <div key={key} className="bg-card px-3 py-2 min-w-0">
              <div className="text-[11px] text-muted-foreground truncate">
                {COLUMN_LABELS[key] || key}
              </div>
              <div className="mt-0.5 text-sm font-medium text-foreground tabular-nums truncate">
                {formatCellValue(key, val)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
