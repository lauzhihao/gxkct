"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Loader2,
  RefreshCw,
  Wrench,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { Label } from "@/shared/components/ui/label"
import { Input } from "@/shared/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/components/ui/select"
import { RadioGroup, RadioGroupItem } from "@/shared/components/ui/radio-group"
import { RichTextEditor } from "@/shared/components/ui/rich-text-editor"
import { SafeRichTextContent } from "@/shared/components/ui/safe-rich-text-content"
import { showError, showSuccess, showWarning } from "@/shared/utils/toast-utils"
import { api, getStoredAuthUser, type FeedbackProcessStatus, type MyFeedbackItem } from "@/lib/api"
import { canvasApi } from "@/lib/api/canvas-api"
import { getRichTextPreview, isRichTextEmpty } from "@/shared/utils/rich-text"
import { cn, extractNumericId } from "@/shared/utils/utils"
import type { TreeNode } from "@/types"

export interface FeedbackDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 当前学校树（root → university → department → major → course） */
  treeData?: TreeNode | null
  /** 当前学校 ID（用于在 root 下定位活动学校） */
  currentSchoolId?: number | null
  /** 顶部栏当前未读状态更新数量 */
  unreadCount?: number
  /** 已读清零或数量变化回调 */
  onUnreadChange?: (count: number) => void
}

type FeedbackType = "system_error" | "optimization"
type DialogTab = "submit" | "mine"

const FEEDBACK_TYPE_OPTIONS: { value: FeedbackType; label: string }[] = [
  { value: "system_error", label: "系统错误" },
  { value: "optimization", label: "优化建议" },
]

const FEEDBACK_TYPE_LABELS: Record<string, string> = {
  system_error: "系统错误",
  optimization: "优化建议",
}

const STATUS_META: Record<
  FeedbackProcessStatus,
  { label: string; icon: typeof Clock; badgeClassName: string }
> = {
  pending: {
    label: "待处理",
    icon: Clock,
    badgeClassName: "border-border bg-muted/60 text-muted-foreground",
  },
  processing: {
    label: "处理中",
    icon: Wrench,
    badgeClassName: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300",
  },
  resolved: {
    label: "已修复",
    icon: CheckCircle2,
    badgeClassName: "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300",
  },
  guidance: {
    label: "使用指导",
    icon: BookOpen,
    badgeClassName: "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-300",
  },
}

/** 简单 UUID 生成（用于反馈 unique_code） */
function generateUniqueCode(prefix: string): string {
  const timestamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${timestamp}_${random}`
}

function getActiveCollegeNode(
  treeData: TreeNode | null | undefined,
  currentSchoolId: number | null | undefined,
): TreeNode | null {
  if (!treeData || !treeData.children || !currentSchoolId) return null
  return (
    treeData.children.find(
      (child) => extractNumericId(child.nodeId) === currentSchoolId,
    ) ?? null
  )
}

function formatDateTimeDisplay(value?: string | null): string {
  if (!value) return ""
  return value.replace("T", " ").replace(/\.\d+$/, "").slice(0, 16)
}

export function FeedbackDialog({
  open,
  onOpenChange,
  treeData,
  currentSchoolId,
  unreadCount = 0,
  onUnreadChange,
}: FeedbackDialogProps) {
  const authUser = getStoredAuthUser()
  const account = authUser?.email ?? "-"
  const userName = authUser?.userName ?? "-"

  const [activeTab, setActiveTab] = useState<DialogTab>("submit")

  // 提交表单状态
  const [departmentNodeId, setDepartmentNodeId] = useState<string>("")
  const [majorNodeId, setMajorNodeId] = useState<string>("")
  const [courseNodeId, setCourseNodeId] = useState<string>("")
  const [feedbackType, setFeedbackType] = useState<FeedbackType | "">("")
  const [description, setDescription] = useState<string>("")
  const [submitting, setSubmitting] = useState(false)

  // 「我的反馈」列表状态
  const [myFeedbacks, setMyFeedbacks] = useState<MyFeedbackItem[]>([])
  const [loadingList, setLoadingList] = useState(false)
  const [listError, setListError] = useState<string | null>(null)
  const [hasLoadedList, setHasLoadedList] = useState(false)
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})
  const [sessionUnreadIds, setSessionUnreadIds] = useState<Record<number, boolean>>({})

  const unreadCountRef = useRef(unreadCount)
  unreadCountRef.current = unreadCount
  const onUnreadChangeRef = useRef(onUnreadChange)
  onUnreadChangeRef.current = onUnreadChange
  const wasOpenRef = useRef(false)

  // 树形数据
  const collegeNode = useMemo(
    () => getActiveCollegeNode(treeData, currentSchoolId),
    [treeData, currentSchoolId],
  )

  const departmentOptions = useMemo(() => {
    return collegeNode?.children?.filter((c) => c.nodeType === "department") ?? []
  }, [collegeNode])

  const majorOptions = useMemo(() => {
    if (!departmentNodeId) return []
    const dept = departmentOptions.find((d) => d.nodeId === departmentNodeId)
    return dept?.children?.filter((c) => c.nodeType === "major") ?? []
  }, [departmentOptions, departmentNodeId])

  const courseOptions = useMemo(() => {
    if (!majorNodeId) return []
    const major = majorOptions.find((m) => m.nodeId === majorNodeId)
    return major?.children?.filter((c) => c.nodeType === "course") ?? []
  }, [majorOptions, majorNodeId])

  const resetForm = useCallback(() => {
    setDepartmentNodeId("")
    setMajorNodeId("")
    setCourseNodeId("")
    setFeedbackType("")
    setDescription("")
  }, [])

  const loadMyFeedbacks = useCallback(async (markReadOnLoad = true) => {
    setLoadingList(true)
    setListError(null)
    try {
      const response = await api.message.getMyFeedbacks(50)
      if (response.error || !response.data) {
        setListError(response.error || "加载反馈记录失败")
        return
      }

      const items = Array.isArray(response.data) ? response.data : []
      setMyFeedbacks(items)
      setHasLoadedList(true)

      const newUnreadMap: Record<number, boolean> = {}
      let hasAnyUnread = false
      for (const item of items) {
        if (item.unread) {
          newUnreadMap[item.id] = true
          hasAnyUnread = true
        }
      }
      if (hasAnyUnread) {
        setSessionUnreadIds((prev) => ({ ...prev, ...newUnreadMap }))
      }

      if (markReadOnLoad && (hasAnyUnread || unreadCountRef.current > 0)) {
        const markResp = await api.message.markFeedbackRead()
        if (!markResp.error) {
          onUnreadChangeRef.current?.(0)
        }
      }
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const initialTab: DialogTab = unreadCountRef.current > 0 ? "mine" : "submit"
      setActiveTab(initialTab)
      setHasLoadedList(false)
      setListError(null)
      setExpandedIds({})
      setSessionUnreadIds({})
      if (initialTab === "mine") {
        void loadMyFeedbacks(true)
      }
    } else if (!open && wasOpenRef.current) {
      resetForm()
      setHasLoadedList(false)
      setListError(null)
      setExpandedIds({})
      setSessionUnreadIds({})
    }
    wasOpenRef.current = open
  }, [open, resetForm, loadMyFeedbacks])

  const handleTabChange = (nextValue: string) => {
    const tab: DialogTab = nextValue === "mine" ? "mine" : "submit"
    setActiveTab(tab)
    if (tab === "mine" && (!hasLoadedList || unreadCountRef.current > 0)) {
      void loadMyFeedbacks(true)
    }
  }

  const handleDepartmentChange = (value: string) => {
    setDepartmentNodeId(value)
    setMajorNodeId("")
    setCourseNodeId("")
  }
  const handleMajorChange = (value: string) => {
    setMajorNodeId(value)
    setCourseNodeId("")
  }

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  /**
   * 富文本图片上传：调用 OSS presign → PUT 上传 → 返回可访问 URL
   * RichTextEditor 内部会把返回的 URL 作为 <img src> 嵌入到 description HTML 中
   */
  const uploadFeedbackRichTextImage = useCallback(
    async (file: File): Promise<string> => {
      if (!file.type.startsWith("image/")) {
        throw new Error("仅支持上传图片文件")
      }
      const trimmedMimeType = file.type.trim()
      if (trimmedMimeType.length === 0) {
        throw new Error("图片 MIME type 缺失，无法上传")
      }

      const now = new Date()
      const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`
      const timestamp = Date.now()
      const rawFileName =
        file.name.trim().length > 0 ? file.name : `feedback-image-${timestamp}.png`
      const safeFileName = rawFileName.replace(/[^a-zA-Z0-9._一-龥-]/g, "_")
      const fileName = `gxkct/feedback_rich_text_images/${dateStr}/${timestamp}_${safeFileName}`

      const presignResponse = await canvasApi.getPresignUrl({
        fileName,
        mimeType: trimmedMimeType,
        size: file.size,
      })

      if (presignResponse.error || !presignResponse.data) {
        throw new Error(presignResponse.error || "获取图片上传签名失败")
      }

      const responseData = presignResponse.data as unknown as Record<string, unknown>
      const uploadUrl =
        typeof responseData.uploadUrl === "string"
          ? responseData.uploadUrl
          : typeof responseData.url === "string"
            ? responseData.url
            : ""
      const ossKey =
        typeof responseData.ossKey === "string"
          ? responseData.ossKey
          : typeof responseData.uploadPath === "string"
            ? responseData.uploadPath
            : ""
      const uploadHeaders = (() => {
        const rawHeaders =
          "headers" in responseData ? responseData.headers : responseData.uploadHeaders
        if (!rawHeaders || typeof rawHeaders !== "object" || Array.isArray(rawHeaders)) {
          return {}
        }
        return Object.fromEntries(
          Object.entries(rawHeaders).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      })()

      if (uploadUrl.length === 0 || ossKey.length === 0) {
        throw new Error("上传签名响应缺少必要字段")
      }

      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": trimmedMimeType,
          ...uploadHeaders,
        },
        body: file,
      })

      if (!uploadResponse.ok) {
        throw new Error(`上传图片失败，HTTP ${uploadResponse.status}`)
      }

      const urlObj = new URL(uploadUrl)
      return `${urlObj.origin}/${ossKey}`
    },
    [],
  )

  const handleSubmit = async () => {
    if (submitting) return

    if (!feedbackType) {
      showWarning("请选择问题类型")
      return
    }
    if (isRichTextEmpty(description)) {
      showWarning("请填写问题描述")
      return
    }

    setSubmitting(true)
    try {
      const departmentId = departmentNodeId
        ? extractNumericId(departmentNodeId)
        : null
      const majorId = majorNodeId ? extractNumericId(majorNodeId) : null
      const courseId = courseNodeId ? extractNumericId(courseNodeId) : null

      const response = await api.message.submitFeedback({
        unique: generateUniqueCode("fb"),
        departmentId,
        majorId,
        courseId,
        feedbackType,
        description,
      })

      if (response.error) {
        showError(response.error || "提交反馈失败")
        return
      }

      showSuccess("反馈已提交，可在「我的反馈」中查看处理进度")
      resetForm()
      setActiveTab("mine")
      void loadMyFeedbacks(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[680px] max-h-[85vh] flex flex-col overflow-hidden"
        onInteractOutside={(e) => {
          if (submitting) e.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>问题反馈</DialogTitle>
          <DialogDescription>
            提交使用问题或优化建议，也可在「我的反馈」中随时查看处理进度。
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={handleTabChange}
          className="flex min-h-0 flex-1 flex-col gap-3"
        >
          <TabsList aria-label="问题反馈功能切换" className="grid w-full grid-cols-2">
            <TabsTrigger value="submit" disabled={submitting} className="cursor-pointer">
              提交反馈
            </TabsTrigger>
            <TabsTrigger value="mine" disabled={submitting} className="cursor-pointer">
              <span>我的反馈</span>
              {unreadCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-white"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </TabsTrigger>
          </TabsList>

          <TabsContent
            value="submit"
            className="min-h-0 flex-1 overflow-y-auto pr-1"
          >
            <div className="grid gap-4 py-1">
              {/* 用户信息（只读） */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">账号</Label>
                  <Input value={account} readOnly disabled className="bg-muted/40" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">姓名</Label>
                  <Input value={userName} readOnly disabled className="bg-muted/40" />
                </div>
              </div>

              {/* 院系/专业/课程 三级级联 */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">院系（选填）</Label>
                  <Select
                    value={departmentNodeId}
                    onValueChange={handleDepartmentChange}
                    disabled={departmentOptions.length === 0}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="请选择院系" />
                    </SelectTrigger>
                    <SelectContent>
                      {departmentOptions.map((d) => (
                        <SelectItem key={d.nodeId} value={d.nodeId}>
                          {d.nodeName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">专业（选填）</Label>
                  <Select
                    value={majorNodeId}
                    onValueChange={handleMajorChange}
                    disabled={!departmentNodeId || majorOptions.length === 0}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="请选择专业" />
                    </SelectTrigger>
                    <SelectContent>
                      {majorOptions.map((m) => (
                        <SelectItem key={m.nodeId} value={m.nodeId}>
                          {m.nodeName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">课程（选填）</Label>
                  <Select
                    value={courseNodeId}
                    onValueChange={setCourseNodeId}
                    disabled={!majorNodeId || courseOptions.length === 0}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="请选择课程" />
                    </SelectTrigger>
                    <SelectContent>
                      {courseOptions.map((c) => (
                        <SelectItem key={c.nodeId} value={c.nodeId}>
                          {c.nodeName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* 问题类型 */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  问题类型<span className="text-destructive ml-0.5">*</span>
                </Label>
                <RadioGroup
                  value={feedbackType}
                  onValueChange={(v) => setFeedbackType(v as FeedbackType)}
                  className="flex gap-6"
                >
                  {FEEDBACK_TYPE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center gap-2 cursor-pointer text-sm"
                    >
                      <RadioGroupItem value={opt.value} />
                      {opt.label}
                    </label>
                  ))}
                </RadioGroup>
              </div>

              {/* 描述（富文本，支持图片粘贴/拖入） */}
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  问题描述<span className="text-destructive ml-0.5">*</span>
                </Label>
                <div className="rounded-md border">
                  <RichTextEditor
                    value={description}
                    onChange={setDescription}
                    placeholder="请详细描述您遇到的问题或建议，可粘贴或拖入截图..."
                    onPasteImageUpload={uploadFeedbackRichTextImage}
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent
            value="mine"
            className="min-h-0 flex-1 overflow-y-auto pr-1"
          >
            {loadingList && !hasLoadedList ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                正在加载反馈记录...
              </div>
            ) : listError ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-10 text-center">
                <p className="text-sm text-destructive">{listError}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void loadMyFeedbacks(true)}
                >
                  重新加载
                </Button>
              </div>
            ) : myFeedbacks.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed py-12 text-center">
                <p className="text-sm text-muted-foreground">暂无提交记录</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveTab("submit")}
                >
                  去提交第一条反馈
                </Button>
              </div>
            ) : (
              <ul role="list" className="space-y-3 py-1">
                {myFeedbacks.map((item) => {
                  const statusInfo = STATUS_META[item.processStatus] ?? STATUS_META.pending
                  const StatusIcon = statusInfo.icon
                  const isExpanded = Boolean(expandedIds[item.id])
                  const isNewlyUpdated = Boolean(sessionUnreadIds[item.id] || item.unread)
                  const scopePath = [
                    item.departmentName,
                    item.majorName,
                    item.courseName,
                  ]
                    .filter((part): part is string => Boolean(part && part.trim().length > 0))
                    .join(" / ")
                  const previewText = getRichTextPreview(item.descriptionHtml, 110)
                  const displayPreview =
                    previewText.length > 0
                      ? previewText
                      : /<img\b/i.test(item.descriptionHtml)
                        ? "[包含截图，点击展开查看]"
                        : "(无正文)"

                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "rounded-lg border bg-card p-3.5 transition-colors",
                        isNewlyUpdated && "border-primary/45 bg-primary/[0.03]",
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={statusInfo.badgeClassName}>
                            <StatusIcon className="h-3 w-3" aria-hidden="true" />
                            <span>{statusInfo.label}</span>
                          </Badge>
                          {isNewlyUpdated ? (
                            <Badge variant="destructive" className="px-1.5 py-0 text-[10px]">
                              新更新
                            </Badge>
                          ) : null}
                          {item.feedbackType ? (
                            <span className="text-xs font-medium text-muted-foreground">
                              {FEEDBACK_TYPE_LABELS[item.feedbackType] ?? item.feedbackType}
                            </span>
                          ) : null}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          提交于 {formatDateTimeDisplay(item.createTime)}
                        </span>
                      </div>

                      {scopePath.length > 0 ? (
                        <div className="mt-1.5 text-xs text-muted-foreground">
                          关联范围：{scopePath}
                        </div>
                      ) : null}

                      {item.processStatus !== "pending" && item.statusUpdatedAt ? (
                        <div className="mt-1 text-xs text-muted-foreground">
                          状态更新：{formatDateTimeDisplay(item.statusUpdatedAt)}
                        </div>
                      ) : null}

                      <div className="mt-2.5">
                        {isExpanded ? (
                          <div className="rounded-md bg-muted/30 p-3 text-sm text-foreground">
                            <SafeRichTextContent
                              content={item.descriptionHtml}
                              className="text-sm text-foreground"
                            />
                          </div>
                        ) : (
                          <p className="text-sm text-foreground/90 leading-relaxed break-words">
                            {displayPreview}
                          </p>
                        )}
                      </div>

                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          aria-expanded={isExpanded}
                          onClick={() => toggleExpand(item.id)}
                          className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs font-medium text-primary hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {isExpanded ? (
                            <>
                              收起详情
                              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          ) : (
                            <>
                              展开详情
                              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          )}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>

        <DialogFooter>
          {activeTab === "submit" ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={submitting}
              >
                取消
              </Button>
              <Button type="button" onClick={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    提交中...
                  </>
                ) : (
                  "提交反馈"
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => void loadMyFeedbacks(true)}
                disabled={loadingList}
              >
                <RefreshCw
                  className={cn("h-3.5 w-3.5 mr-1", loadingList && "animate-spin")}
                  aria-hidden="true"
                />
                刷新
              </Button>
              <Button type="button" onClick={() => onOpenChange(false)}>
                关闭
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
