"use client"

/**
 * 画布课点编辑器组件
 * 直接编辑模式，无需点击行内编辑按钮
 */

import { useState, useMemo, useCallback, useEffect, useRef, type SetStateAction } from "react"
import { Button } from "@/shared/components/ui/button"
import { Input } from "@/shared/components/ui/input"
import { Textarea } from "@/shared/components/ui/textarea"
import { ExpandableTextarea } from "@/shared/components/ui/expandable-textarea"
import { useSortableRowReorder } from "@/shared/hooks/use-sortable-row-reorder"
import { cn } from "@/shared/utils/utils"
import { insertionEdge, moveItemToSequence, resolveCoursePointSequence } from "./canvas-point-order"
import { Check, GripVertical, Loader2, Plus, Search, Sparkles, Trash2, X } from "lucide-react"
import type { CoursePointCardData } from "./canvas-elements/types"

interface CanvasCoursePointEditorProps {
  /** 课点列表数据 */
  coursePoints: CoursePointCardData[]
  /** 打开抽屉后需要定位并聚焦的课点ID */
  focusPointId?: string | null
  /** 打开抽屉后需要定位并聚焦的课点序号 */
  focusPointIndex?: number | null
  /** 保存回调 */
  onSave: (coursePoints: CoursePointCardData[]) => Promise<void> | void
  /** 关闭回调 */
  onClose: () => void
  /** 是否正在保存 */
  isSaving?: boolean
}

interface FooterMessage {
  text: string
  tone: "default" | "error"
}

function renameCoursePointNames(coursePoints: CoursePointCardData[]): CoursePointCardData[] {
  return coursePoints.map((coursePoint, index) => ({
    ...coursePoint,
    index: index + 1,
    name: `课点${index + 1}`,
  }))
}

function normalizeCoursePointsForSave(coursePoints: CoursePointCardData[]): CoursePointCardData[] {
  return renameCoursePointNames(
    coursePoints.map((coursePoint) => ({
      ...coursePoint,
      description: typeof coursePoint.description === "string" ? coursePoint.description.trim() : undefined,
    }))
  )
}

function createCoursePointsSnapshot(coursePoints: CoursePointCardData[]): string {
  return JSON.stringify(
    normalizeCoursePointsForSave(coursePoints).map((coursePoint) => ({
      id: coursePoint.id,
      originalId: coursePoint.originalId,
      index: coursePoint.index,
      name: coursePoint.name,
      description: coursePoint.description,
    }))
  )
}

function getMaxCoursePointIndex(coursePoints: CoursePointCardData[]): number {
  return coursePoints.reduce((maxValue, coursePoint) => {
    const indexValue = Number(coursePoint.index)

    if (!Number.isFinite(indexValue)) {
      return maxValue
    }

    return indexValue > maxValue ? indexValue : maxValue
  }, 0)
}

function createDraftCoursePoint(id: string, index: number): CoursePointCardData {
  return {
    id,
    index,
    name: `课点${index}`,
    description: "",
  }
}

function parseBatchCoursePointInput(input: string): string[] {
  return input
    .split(/[\n;；]+/)
    .map((value) => value.trim())
    .filter(Boolean)
}

function focusFieldAtEnd(field: HTMLInputElement | HTMLTextAreaElement): void {
  field.scrollIntoView({ behavior: "smooth", block: "center" })
  field.focus()
  const valueLength = field.value.length
  field.setSelectionRange(valueLength, valueLength)
}

/**
 * 画布课点编辑器组件
 * 用于在画布中编辑课点面板内的课点列表
 */
export function CanvasCoursePointEditor({
  coursePoints,
  focusPointId = null,
  focusPointIndex = null,
  onSave,
  onClose,
  isSaving = false,
}: CanvasCoursePointEditorProps) {
  const initialSnapshotRef = useRef(createCoursePointsSnapshot(coursePoints))
  // 本地编辑状态
  const [localCoursePoints, setLocalCoursePoints] = useState<CoursePointCardData[]>(() =>
    renameCoursePointNames(coursePoints)
  )
  const [draftCoursePoint, setDraftCoursePoint] = useState<CoursePointCardData | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
  const [searchKeyword, setSearchKeyword] = useState("")
  const [selectedCoursePointIds, setSelectedCoursePointIds] = useState<Set<string>>(() => new Set())
  const [isBatchAddExpanded, setIsBatchAddExpanded] = useState(false)
  const [batchAddInput, setBatchAddInput] = useState("")
  const [footerMessage, setFooterMessage] = useState<FooterMessage | null>(null)
  const [sequenceDraft, setSequenceDraft] = useState<{ id: string, value: string } | null>(null)
  const skipSequenceCommitRef = useRef(false)
  const descriptionInputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({})
  const draftDescriptionInputRef = useRef<HTMLTextAreaElement | null>(null)
  const draftCoursePointId = draftCoursePoint ? draftCoursePoint.id : null

  const setDescriptionInputRef = useCallback(
    (pointId: string) => (element: HTMLTextAreaElement | null) => {
      descriptionInputRefs.current[pointId] = element
    },
    []
  )

  const setDraftDescriptionRef = useCallback((element: HTMLTextAreaElement | null) => {
    draftDescriptionInputRef.current = element
  }, [])

  useEffect(() => {
    initialSnapshotRef.current = createCoursePointsSnapshot(coursePoints)
    setLocalCoursePoints(renameCoursePointNames(coursePoints))
    setDraftCoursePoint(null)
    setHasChanges(false)
    setSearchKeyword("")
    setSelectedCoursePointIds(new Set())
    setIsBatchAddExpanded(false)
    setBatchAddInput("")
    setFooterMessage(null)
  }, [coursePoints])

  const setLocalCoursePointsWithSnapshot = useCallback((value: SetStateAction<CoursePointCardData[]>) => {
    setLocalCoursePoints((prevCoursePoints) => {
      const nextCoursePoints = typeof value === "function"
        ? value(prevCoursePoints)
        : value

      setHasChanges(createCoursePointsSnapshot(nextCoursePoints) !== initialSnapshotRef.current)
      return nextCoursePoints
    })
  }, [])

  useEffect(() => {
    setSelectedCoursePointIds((prevSelectedIds) => {
      const availableIds = new Set(localCoursePoints.map((coursePoint) => coursePoint.id))
      const nextSelectedIds = new Set(Array.from(prevSelectedIds).filter((id) => availableIds.has(id)))

      if (nextSelectedIds.size === prevSelectedIds.size) {
        return prevSelectedIds
      }

      return nextSelectedIds
    })
  }, [localCoursePoints])

  useEffect(() => {
    // [MOD] 显式判空：当 draftCoursePoint 尚未生成时直接退出，避免空引用
    if (draftCoursePointId === null || draftCoursePoint === null) {
      return
    }

    const nextIndex = getMaxCoursePointIndex(localCoursePoints) + 1

    if (draftCoursePoint.index === nextIndex && draftCoursePoint.name === `课点${nextIndex}`) {
      return
    }

    setDraftCoursePoint((prevDraft) => {
      if (prevDraft === null) {
        return prevDraft
      }

      return {
        ...prevDraft,
        index: nextIndex,
        name: `课点${nextIndex}`,
      }
    })
  }, [draftCoursePoint, draftCoursePointId, localCoursePoints])

  useEffect(() => {
    if (draftCoursePointId === null) {
      return
    }

    const frameId = requestAnimationFrame(() => {
      const targetInput = draftDescriptionInputRef.current

      if (!targetInput) {
        return
      }

      focusFieldAtEnd(targetInput)
    })

    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [draftCoursePointId])

  useEffect(() => {
    if (!focusPointId && focusPointIndex == null) {
      return
    }

    setSearchKeyword("")

    const frameId = requestAnimationFrame(() => {
      let targetInput: HTMLTextAreaElement | null = null

      if (focusPointId) {
        targetInput = descriptionInputRefs.current[focusPointId] || null
      }

      if (!targetInput && focusPointIndex != null) {
        const point = localCoursePoints.find(cp => cp.index === focusPointIndex)
        if (point) {
          targetInput = descriptionInputRefs.current[point.id] || null
        }
      }

      if (!targetInput) {
        return
      }

      focusFieldAtEnd(targetInput)
    })

    return () => {
      cancelAnimationFrame(frameId)
    }
  }, [focusPointId, focusPointIndex, localCoursePoints])

  // 过滤后的课点列表
  const filteredCoursePoints = useMemo(() => {
    if (!searchKeyword.trim()) return localCoursePoints
    const keyword = searchKeyword.toLowerCase()
    return localCoursePoints.filter(
      (cp) =>
        (cp.name || "").toLowerCase().includes(keyword) ||
        (typeof cp.description === 'string' && cp.description.toLowerCase().includes(keyword))
    )
  }, [localCoursePoints, searchKeyword])

  // 生成唯一 ID
  const generateId = useCallback(() => {
    return `cp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
  }, [])

  // 添加新课点
  const handleAddNew = useCallback(() => {
    if (draftCoursePoint !== null) {
      const targetInput = draftDescriptionInputRef.current

      if (targetInput) {
        focusFieldAtEnd(targetInput)
      }

      return
    }

    const nextIndex = getMaxCoursePointIndex(localCoursePoints) + 1
    setIsBatchAddExpanded(false)
    setFooterMessage(null)
    setDraftCoursePoint(createDraftCoursePoint(generateId(), nextIndex))
  }, [draftCoursePoint, generateId, localCoursePoints])

  // 更新课点字段
  const handleUpdateField = useCallback((id: string, field: keyof CoursePointCardData, value: string | number) => {
    setLocalCoursePointsWithSnapshot((prev) =>
      prev.map((cp) => (cp.id === id ? { ...cp, [field]: value } : cp))
    )
  }, [setLocalCoursePointsWithSnapshot])

  const handleUpdateDraftDescription = useCallback((value: string) => {
    setDraftCoursePoint((prevDraft) => {
      if (prevDraft === null) {
        return prevDraft
      }

      return {
        ...prevDraft,
        description: value,
      }
    })
  }, [])

  const handleConfirmDraftCoursePoint = useCallback(() => {
    if (draftCoursePoint === null) {
      return
    }

    setLocalCoursePointsWithSnapshot((prev) => renameCoursePointNames([...prev, draftCoursePoint]))
    setDraftCoursePoint(null)
    setFooterMessage({ text: "已新增 1 个课点，点击暂存到画布后生效。", tone: "default" })
  }, [draftCoursePoint, setLocalCoursePointsWithSnapshot])

  const handleCancelDraftCoursePoint = useCallback(() => {
    setDraftCoursePoint(null)
  }, [])

  // 删除课点
  const handleDelete = useCallback((id: string) => {
    setLocalCoursePointsWithSnapshot((prev) => renameCoursePointNames(prev.filter((cp) => cp.id !== id)))
    setSelectedCoursePointIds((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    setFooterMessage({ text: "已删除课点，点击暂存到画布后生效。", tone: "default" })
  }, [setLocalCoursePointsWithSnapshot])

  const toggleSelectAll = useCallback((checked: boolean) => {
    if (checked) {
      setSelectedCoursePointIds(new Set(filteredCoursePoints.map((coursePoint) => coursePoint.id)))
      return
    }

    setSelectedCoursePointIds(new Set())
  }, [filteredCoursePoints])

  const toggleSelectCoursePoint = useCallback((id: string, checked: boolean) => {
    setSelectedCoursePointIds((prev) => {
      const next = new Set(prev)

      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }

      return next
    })
  }, [])

  const handleDeleteSelected = useCallback(() => {
    if (selectedCoursePointIds.size === 0) {
      return
    }

    const deleteCount = selectedCoursePointIds.size
    setLocalCoursePointsWithSnapshot((prev) =>
      renameCoursePointNames(prev.filter((coursePoint) => !selectedCoursePointIds.has(coursePoint.id)))
    )
    setSelectedCoursePointIds(new Set())
    setFooterMessage({ text: `已删除 ${deleteCount} 个课点，点击暂存到画布后生效。`, tone: "default" })
  }, [selectedCoursePointIds, setLocalCoursePointsWithSnapshot])

  const handleBatchAddCoursePoints = useCallback(() => {
    const parsedDescriptions = parseBatchCoursePointInput(batchAddInput)

    if (parsedDescriptions.length === 0) {
      setFooterMessage({ text: "请输入需要新增的课点描述。", tone: "error" })
      return
    }

    const existingDescriptions = new Set(
      localCoursePoints
        .map((coursePoint) => (typeof coursePoint.description === "string" ? coursePoint.description.trim().toLowerCase() : ""))
        .filter(Boolean)
    )
    const seenDescriptions = new Set<string>()
    const descriptionsToAdd = parsedDescriptions.filter((description) => {
      const normalizedDescription = description.toLowerCase()

      if (existingDescriptions.has(normalizedDescription) || seenDescriptions.has(normalizedDescription)) {
        return false
      }

      seenDescriptions.add(normalizedDescription)
      return true
    })

    if (descriptionsToAdd.length === 0) {
      setFooterMessage({
        text: `本次共解析 ${parsedDescriptions.length} 个课点，新增 0 个，重复 ${parsedDescriptions.length} 个。`,
        tone: "error",
      })
      return
    }

    const startIndex = getMaxCoursePointIndex(localCoursePoints) + 1
    const nextCoursePoints = descriptionsToAdd.map((description, index) => ({
      id: generateId(),
      index: startIndex + index,
      name: `课点${startIndex + index}`,
      description,
    }))

    setLocalCoursePointsWithSnapshot((prev) => renameCoursePointNames([...prev, ...nextCoursePoints]))
    setBatchAddInput("")
    setIsBatchAddExpanded(false)
    setFooterMessage({
      text: `本次共解析 ${parsedDescriptions.length} 个课点，新增 ${descriptionsToAdd.length} 个，重复 ${parsedDescriptions.length - descriptionsToAdd.length} 个。`,
      tone: "default",
    })
  }, [batchAddInput, generateId, localCoursePoints, setLocalCoursePointsWithSnapshot])

  const hasDraftCoursePoint = draftCoursePoint !== null
  const selectedCount = selectedCoursePointIds.size
  const isAllFilteredSelected = filteredCoursePoints.length > 0
    && filteredCoursePoints.every((coursePoint) => selectedCoursePointIds.has(coursePoint.id))
  const isEditingLocked = isSaving || hasDraftCoursePoint || isBatchAddExpanded
  const canReorder = localCoursePoints.length > 1 && !isSaving && searchKeyword.trim().length === 0 && !hasDraftCoursePoint
  const reorderTitle = searchKeyword.trim().length > 0
    ? "搜索结果中不可拖动排序"
    : hasDraftCoursePoint
      ? "请先确认或取消新增课点"
      : undefined
  const {
    draggedItemId,
    dragOverIndex,
    handleDragStart,
    handleDragEnd,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  } = useSortableRowReorder<CoursePointCardData>({
    items: localCoursePoints,
    setItems: setLocalCoursePointsWithSnapshot,
    getItemId: (coursePoint) => coursePoint.id,
    enabled: canReorder,
    onReorderComplete: renameCoursePointNames,
  })
  const draggedIndex = draggedItemId === null
    ? -1
    : localCoursePoints.findIndex((coursePoint) => coursePoint.id === draggedItemId)

  const commitSequence = useCallback((coursePointId: string) => {
    if (skipSequenceCommitRef.current) {
      skipSequenceCommitRef.current = false
      setSequenceDraft((current) => current?.id === coursePointId ? null : current)
      return
    }

    const draft = sequenceDraft
    setSequenceDraft((current) => current?.id === coursePointId ? null : current)
    if (draft === null || draft.id !== coursePointId) {
      return
    }

    const resolved = resolveCoursePointSequence(draft.value, localCoursePoints.length)
    if (resolved === null) {
      setFooterMessage({ text: "序号需要是正整数。", tone: "error" })
      return
    }

    const fromIndex = localCoursePoints.findIndex((coursePoint) => coursePoint.id === coursePointId)
    if (fromIndex === -1 || resolved.sequence === fromIndex + 1) {
      return
    }

    setLocalCoursePointsWithSnapshot((prev) => {
      const currentIndex = prev.findIndex((coursePoint) => coursePoint.id === coursePointId)
      const nextResolved = resolveCoursePointSequence(draft.value, prev.length)
      if (currentIndex === -1 || nextResolved === null || nextResolved.sequence === currentIndex + 1) {
        return prev
      }

      return renameCoursePointNames(moveItemToSequence(prev, currentIndex, nextResolved.sequence))
    })
    setFooterMessage({
      text: resolved.clamped
        ? "序号超过总数，已放到最后，后面的课点顺延。"
        : `已放到序号 ${resolved.sequence}，重复序号往后顺延。`,
      tone: "default",
    })
  }, [localCoursePoints, sequenceDraft, setLocalCoursePointsWithSnapshot])

  // 保存并关闭
  const handleSave = useCallback(async () => {
    if (!hasChanges) {
      onClose()
      return
    }

    const currentSnapshot = createCoursePointsSnapshot(localCoursePoints)

    if (currentSnapshot === initialSnapshotRef.current) {
      setHasChanges(false)
      onClose()
      return
    }

    const normalizedPoints = normalizeCoursePointsForSave(localCoursePoints)

    await onSave(normalizedPoints)
  }, [hasChanges, localCoursePoints, onClose, onSave])

  return (
    <div className="flex flex-col h-full">
      {/* 搜索和新增栏 */}
      <div className="px-6 py-3 flex-shrink-0 bg-background border-b border-border">
        <div className="flex items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground flex-shrink-0" />
            <input
              type="text"
              placeholder="搜索课点..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              disabled={isBatchAddExpanded}
              className="w-full pl-10 pr-4 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>
          <Button
            size="sm"
            variant="outline"
            className="gap-2 flex-shrink-0"
            onClick={handleAddNew}
            disabled={isSaving || isBatchAddExpanded}
          >
            <Plus className="w-4 h-4" />
            新增课点
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="gap-2 flex-shrink-0"
            onClick={() => {
              setDraftCoursePoint(null)
              setIsBatchAddExpanded((prev) => !prev)
              setFooterMessage(null)
            }}
            disabled={isSaving}
          >
            <Sparkles className="w-4 h-4" />
            批量新增
          </Button>
        </div>
      </div>

      {/* 课点列表 */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {isBatchAddExpanded ? (
          <div className="flex-1 px-6 pb-6 pt-3">
            <div className="flex h-full flex-col gap-3 rounded-lg border border-dashed border-border p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-muted-foreground">按换行符、英文分号或中文分号分隔，系统会按输入顺序自动生成新的课点序号。</p>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setBatchAddInput("")
                      setIsBatchAddExpanded(false)
                    }}
                    disabled={isSaving}
                  >
                    返回列表
                  </Button>
                  <Button size="sm" onClick={handleBatchAddCoursePoints} disabled={isSaving || !batchAddInput.trim()}>
                    解析并新增
                  </Button>
                </div>
              </div>
              <Textarea
                value={batchAddInput}
                onChange={(event) => setBatchAddInput(event.target.value)}
                placeholder="请输入课点描述，每行一个。"
                className="min-h-[280px] flex-1 resize-none"
                disabled={isSaving}
              />
            </div>
          </div>
        ) : (
        <div className="flex flex-col overflow-hidden flex-1">
          {/* 表头 */}
          <div className="overflow-x-auto border-b border-border flex-shrink-0">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-secondary/30">
                  <th className="px-4 py-3 text-center text-sm font-medium text-foreground w-12">
                    <input
                      type="checkbox"
                      checked={isAllFilteredSelected}
                      onChange={(event) => toggleSelectAll(event.target.checked)}
                      className="w-4 h-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      disabled={isEditingLocked || filteredCoursePoints.length === 0}
                    />
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-foreground w-28">
                    序号
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-foreground w-[200px]">
                    课点名称
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-foreground">
                    课点描述
                  </th>
                  <th className="px-4 py-3 text-center text-sm font-medium text-foreground w-16">
                    操作
                  </th>
                </tr>
              </thead>
            </table>
          </div>
          {/* 表格内容 */}
          <div className="overflow-y-auto flex-1">
            {draftCoursePoint === null && filteredCoursePoints.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                暂无课点数据
              </div>
            ) : (
              <table className="w-full">
                <tbody>
                  {draftCoursePoint ? (
                    <tr className="border-b border-primary/20 bg-primary/5">
                      <td className="px-4 py-3 text-center w-12" />
                      <td className="px-4 py-3 text-center text-sm font-medium text-primary w-16">
                        <div className="flex items-center justify-center">
                          <span className="inline-flex min-w-10 items-center justify-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary tabular-nums shadow-sm">
                            {draftCoursePoint.index}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 w-[200px]">
                        <Input
                          value={draftCoursePoint.name}
                          className="text-sm bg-secondary/20"
                          readOnly
                          tabIndex={-1}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <ExpandableTextarea
                          ref={setDraftDescriptionRef}
                          value={typeof draftCoursePoint.description === "string" ? draftCoursePoint.description : ""}
                          onChange={handleUpdateDraftDescription}
                          className="text-sm"
                          placeholder="请输入课点描述（可选）"
                          rows={2}
                          hideCounter
                          disabled={isSaving}
                        />
                      </td>
                      <td className="px-4 py-3 text-center w-16">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            size="sm"
                            onClick={handleConfirmDraftCoursePoint}
                            disabled={isSaving}
                            className="h-8 w-8 p-0"
                            title="确认新增"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={handleCancelDraftCoursePoint}
                            disabled={isSaving}
                            className="h-8 w-8 p-0 text-muted-foreground"
                            title="取消新增"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                  {filteredCoursePoints.map((coursePoint, index) => {
                    const edge = dragOverIndex === index ? insertionEdge(draggedIndex, index) : null
                    return (
                    <tr
                      key={coursePoint.id}
                      onDragOver={(event) => handleDragOver(event, index)}
                      onDragLeave={handleDragLeave}
                      onDrop={(event) => handleDrop(event, index)}
                      title={edge === "before" ? "松手后插入到这个课点前面" : edge === "after" ? "松手后插入到这个课点后面" : undefined}
                      className={cn(
                        "border-b border-border transition-colors hover:bg-secondary/20",
                        edge === "before" && "border-t-2 border-t-primary",
                        edge === "after" && "border-b-2 border-b-primary",
                      )}
                    >
                      <td className="px-4 py-3 text-center w-12">
                        <input
                          type="checkbox"
                          checked={selectedCoursePointIds.has(coursePoint.id)}
                          onChange={(event) => toggleSelectCoursePoint(coursePoint.id, event.target.checked)}
                          disabled={isEditingLocked}
                          className="w-4 h-4 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="px-4 py-3 text-center text-sm font-medium text-green-600 w-28">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            draggable={canReorder}
                            onDragStart={(event) => handleDragStart(event, coursePoint.id)}
                            onDragEnd={handleDragEnd}
                            disabled={!canReorder}
                            className={cn(
                              "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border",
                              draggedItemId === coursePoint.id
                                ? "cursor-grabbing border-primary bg-primary text-primary-foreground"
                                : canReorder
                                  ? "cursor-grab border-primary/20 bg-primary/10 text-primary"
                                  : "cursor-not-allowed border-primary/10 bg-primary/5 text-primary/50",
                            )}
                            aria-label={`拖动调整第 ${index + 1} 行课点顺序`}
                            title={reorderTitle ?? (canReorder ? "拖动调整顺序" : "当前无法拖动排序")}
                          >
                            <GripVertical className="h-4 w-4" />
                          </button>
                          <input
                            type="text"
                            inputMode="numeric"
                            data-inline-sequence-edit="true"
                            value={sequenceDraft?.id === coursePoint.id ? sequenceDraft.value : String(index + 1)}
                            disabled={!canReorder}
                            onFocus={(event) => {
                              setSequenceDraft({ id: coursePoint.id, value: String(index + 1) })
                              event.currentTarget.select()
                            }}
                            onChange={(event) => {
                              setSequenceDraft({ id: coursePoint.id, value: event.target.value })
                            }}
                            onBlur={() => commitSequence(coursePoint.id)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault()
                                event.currentTarget.blur()
                              }
                              if (event.key === "Escape") {
                                event.preventDefault()
                                event.stopPropagation()
                                event.nativeEvent.stopPropagation()
                                skipSequenceCommitRef.current = true
                                setSequenceDraft(null)
                                event.currentTarget.blur()
                              }
                            }}
                            className="h-8 w-12 rounded-md border border-border bg-background text-center text-sm tabular-nums disabled:cursor-not-allowed disabled:opacity-50"
                            aria-label={`修改第 ${index + 1} 个课点的序号`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 w-[200px]">
                        <Input
                          value={coursePoint.name}
                          className="text-sm bg-secondary/20"
                          readOnly
                          tabIndex={-1}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <ExpandableTextarea
                          ref={setDescriptionInputRef(coursePoint.id)}
                          value={typeof coursePoint.description === 'string' ? coursePoint.description : ""}
                          onChange={(value) => handleUpdateField(coursePoint.id, "description", value)}
                          className="text-sm"
                          placeholder="请输入课点描述（可选）"
                          rows={2}
                          hideCounter
                          disabled={isSaving}
                        />
                      </td>
                      <td className="px-4 py-3 text-center w-16">
                        {localCoursePoints.length > 0 && (
                          <button
                            onClick={() => handleDelete(coursePoint.id)}
                            className="p-1 text-muted-foreground hover:text-red-600 transition-colors"
                            title="删除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
        )}
      </div>

      {/* 底部按钮 */}
      <div className="flex-shrink-0 px-6 py-4 border-t border-border flex items-center justify-between gap-3">
        <Button
          size="sm"
          variant="destructive"
          onClick={handleDeleteSelected}
          disabled={selectedCount === 0 || isEditingLocked}
          className="gap-2"
        >
          <Trash2 className="w-4 h-4" />
          删除 ({selectedCount})
        </Button>
        <div className="flex-1 px-4 text-center text-sm">
          {footerMessage ? (
            <span className={footerMessage.tone === "error" ? "text-destructive" : "text-primary"}>
              {footerMessage.text}
            </span>
          ) : null}
        </div>
        <Button variant="outline" onClick={onClose} disabled={isSaving}>
          取消
        </Button>
        <Button onClick={handleSave} disabled={isSaving || hasDraftCoursePoint}>
          {isSaving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              保存中...
            </>
          ) : (
            "暂存到画布"
          )}
        </Button>
      </div>
    </div>
  )
}

export default CanvasCoursePointEditor
