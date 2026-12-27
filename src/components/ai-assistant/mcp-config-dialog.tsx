"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Check, Copy, Download, KeyRound, Loader2, Trash2 } from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import {
  mcpKeyApi,
  type McpApiKeyStatus,
  type McpApiKeyStatusVO,
} from "@/lib/api/mcp-key-api"

export interface McpConfigDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type CopyTargetKey = "key" | "endpoint" | "prompt" | "skill"
type CopyState = "idle" | "copied" | "failed"

interface CopyFeedback {
  state: CopyState
  announcement: string
}

const DEFAULT_FALLBACK_MCP_URL = "https://www.gxkct.com/lang-chain/mcp"

const STATUS_BADGE_META: Record<
  McpApiKeyStatus,
  { label: string; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  active: { label: "有效中", variant: "default" },
  expired: { label: "已过期", variant: "secondary" },
  revoked: { label: "已吊销", variant: "destructive" },
  none: { label: "未生成", variant: "outline" },
}

function resolveMcpEndpointUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `${window.location.origin}/lang-chain/mcp`
  }
  return DEFAULT_FALLBACK_MCP_URL
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "—"
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString("zh-CN", { hour12: false })
}

function legacyCopyText(text: string): boolean {
  const previousFocus =
    document.activeElement instanceof HTMLElement ? document.activeElement : null
  const field = Object.assign(document.createElement("textarea"), { value: text })
  field.setAttribute("readonly", "")
  field.style.cssText = "position:fixed;inset-block-start:0;opacity:0"
  document.body.append(field)
  field.select()
  try {
    return document.execCommand("copy")
  } catch {
    return false
  } finally {
    field.remove()
    previousFocus?.focus({ preventScroll: true })
  }
}

function buildSetupPrompt(mcpUrl: string): string {
  return [
    "请帮我将课程通（gxkct）配置为只读 Remote MCP 服务，用于按当前账号权限查询院系、专业、课程及教学建设数据。",
    "",
    "连接参数：",
    "- 服务名称：gxkct",
    "- 传输协议：Streamable HTTP",
    `- 服务地址：${mcpUrl}`,
    "- 鉴权请求头：Authorization: Bearer ${GXKCT_MCP_API_KEY}",
    "",
    "安全配置步骤：",
    "1. 请先向我索取在课程通「MCP 配置」弹窗中生成的个人只读密钥（以 gxkct_mcp_ 开头），不要猜填或回显密钥明文。",
    "2. 协助我将密钥写入环境变量 GXKCT_MCP_API_KEY（优先使用系统环境变量或钥匙串，勿写入代码仓库）。",
    "3. 在客户端 MCP 配置中引用 ${GXKCT_MCP_API_KEY} 环境变量；若客户端不支持环境变量插值，请先提示风险并仅在本人确认后写入 0600 权限配置文件。",
    "4. 配置完成后调用 mcp_get_org_tree 验证连通性，仅汇报连接状态与可见组织范围，不得输出密钥或前缀。",
    "",
    "输出要求：",
    "- 仅使用只读查询工具，不得请求或伪造写操作。",
    "- 面向非计算机专业用户作答：使用中文表头与自然业务描述（专有名词 KSA、AI、PDF、PPT、Word、Excel、OBE、FT 可保留），禁止输出内部 ID、字段名、表名或 SQL。",
  ].join("\n")
}

function buildSkillMarkdown(mcpUrl: string): string {
  return [
    "---",
    "name: gxkct-data-query",
    "description: 通过课程通只读 Remote MCP 按当前账号权限查询院系、专业、课程、矩阵与建设活跃度数据。",
    "---",
    "",
    "# 课程通只读数据查询助手",
    "",
    `- **MCP Endpoint**: \`${mcpUrl}\``,
    "- **Transport**: Streamable HTTP",
    "- **Auth**: `Authorization: Bearer ${GXKCT_MCP_API_KEY}`（90 天个人只读密钥，严格遵循账号数据权限）",
    "",
    "## 可用只读工具与调用顺序",
    "",
    "1. **组织与学期定位**：先调用 `mcp_get_org_tree`、`mcp_list_semesters` 确认可见学院、系部、专业、课程及学期。",
    "2. **层级汇总与活跃度**：院系/专业概况与完成率用 `mcp_get_department_major_overview`；月度趋势与近期动态用 `mcp_get_construction_activity`。",
    "3. **课程与矩阵明细**：单课或多课资源/KSA/任务明细用 `mcp_get_course_details`；专业矩阵、课程目标、课程矩阵或项目矩阵用 `mcp_get_major_or_course_matrix`。",
    "4. **多条件筛选与聚合**：需要多条件组合、OR 条件组、Top-N 排序、跨维度统计、缺项核查或督导评价查询时，先调用 `mcp_get_data_schema` 核对口径，再调用 `mcp_run_semantic_query`。",
    "5. **只读兜底**：仅当上述语义查询无法覆盖时，才在核对 `mcp_get_data_schema` 后调用 `mcp_run_readonly_sql` 执行单条受权限隔离的 `SELECT` / `WITH` 查询。",
    "",
    "## 安全与展示规范",
    "",
    "- 严禁在工具参数中传入 `authToken`、`user_id`、`permission_id` 或 `role`。",
    "- 严禁输出任何内部 ID、数据库表名、英文字段名或 SQL 语句。",
    "- 所有表格表头与枚举状态统一使用中文（可保留专有名词：`KSA`、`AI`、`PDF`、`PPT`、`Word`、`Excel`、`OBE`、`FT`）。",
    "- 数值与明细必须严格基于工具返回结果，不得心算臆造。",
  ].join("\n")
}

export function McpConfigDialog({ open, onOpenChange }: McpConfigDialogProps) {
  const [loading, setLoading] = useState(false)
  const [statusLoadFailed, setStatusLoadFailed] = useState(false)
  const [issuing, setIssuing] = useState(false)
  const [revoking, setRevoking] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [statusData, setStatusData] = useState<McpApiKeyStatusVO | null>(null)
  const [issuedApiKey, setIssuedApiKey] = useState<string | null>(null)
  const [rotateConfirmOpen, setRotateConfirmOpen] = useState(false)
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false)
  const [copyFeedback, setCopyFeedback] = useState<Record<CopyTargetKey, CopyFeedback>>({
    key: { state: "idle", announcement: "" },
    endpoint: { state: "idle", announcement: "" },
    prompt: { state: "idle", announcement: "" },
    skill: { state: "idle", announcement: "" },
  })

  const copyTimersRef = useRef<Partial<Record<CopyTargetKey, number>>>({})
  const lastAnnouncedRef = useRef("")
  const requestSeqRef = useRef(0)

  const [mcpUrl, setMcpUrl] = useState(DEFAULT_FALLBACK_MCP_URL)

  useEffect(() => {
    setMcpUrl(resolveMcpEndpointUrl())
  }, [])

  const setupPrompt = useMemo(() => buildSetupPrompt(mcpUrl), [mcpUrl])
  const skillMarkdown = useMemo(() => buildSkillMarkdown(mcpUrl), [mcpUrl])

  const loadStatus = useCallback(async () => {
    const seq = ++requestSeqRef.current
    setLoading(true)
    setStatusLoadFailed(false)
    setErrorMessage(null)
    try {
      const res = await mcpKeyApi.getStatus()
      if (seq !== requestSeqRef.current) return
      if (res.error || !res.data) {
        setStatusData(null)
        setStatusLoadFailed(true)
        setErrorMessage(res.error || "加载密钥状态失败")
        return
      }
      setStatusData(res.data)
      setStatusLoadFailed(false)
    } catch (error) {
      if (seq !== requestSeqRef.current) return
      setStatusData(null)
      setStatusLoadFailed(true)
      setErrorMessage(error instanceof Error ? error.message : "加载密钥状态失败")
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (open) {
      void loadStatus()
      return
    }
    requestSeqRef.current += 1
    setIssuedApiKey(null)
    setStatusLoadFailed(false)
    setIssuing(false)
    setRevoking(false)
    setLoading(false)
    setErrorMessage(null)
    setRotateConfirmOpen(false)
    setRevokeConfirmOpen(false)
  }, [open, loadStatus])

  useEffect(() => {
    const timers = copyTimersRef.current
    return () => {
      Object.values(timers).forEach((timerId) => {
        if (timerId !== undefined) window.clearTimeout(timerId)
      })
    }
  }, [])

  const reportCopy = useCallback((target: CopyTargetKey, ok: boolean) => {
    const prevTimer = copyTimersRef.current[target]
    if (prevTimer !== undefined) {
      window.clearTimeout(prevTimer)
    }
    let message = ok ? "已复制" : "复制失败"
    if (message === lastAnnouncedRef.current) {
      message += "\u00A0"
    }
    lastAnnouncedRef.current = message

    setCopyFeedback((prev) => ({
      ...prev,
      [target]: { state: ok ? "copied" : "failed", announcement: "" },
    }))
    window.requestAnimationFrame(() => {
      setCopyFeedback((prev) => ({
        ...prev,
        [target]: { state: ok ? "copied" : "failed", announcement: message },
      }))
    })
    copyTimersRef.current[target] = window.setTimeout(() => {
      setCopyFeedback((prev) => ({
        ...prev,
        [target]: { state: "idle", announcement: "" },
      }))
      delete copyTimersRef.current[target]
    }, 2000)
  }, [])

  const copyText = useCallback(
    async (target: CopyTargetKey, text: string) => {
      if (!text) return
      try {
        await navigator.clipboard.writeText(text)
        reportCopy(target, true)
      } catch {
        reportCopy(target, legacyCopyText(text))
      }
    },
    [reportCopy],
  )

  const handleIssueKey = useCallback(async () => {
    const seq = ++requestSeqRef.current
    setIssuing(true)
    setErrorMessage(null)
    try {
      const res = await mcpKeyApi.issueOrRotate()
      if (seq !== requestSeqRef.current) return
      if (res.error || !res.data) {
        setErrorMessage(res.error || "生成密钥失败")
        return
      }
      const { apiKey, ...meta } = res.data
      setIssuedApiKey(apiKey)
      setStatusData(meta)
    } catch (error) {
      if (seq !== requestSeqRef.current) return
      setErrorMessage(error instanceof Error ? error.message : "生成密钥失败")
    } finally {
      if (seq === requestSeqRef.current) {
        setIssuing(false)
        setRotateConfirmOpen(false)
      }
    }
  }, [])

  const handleRevokeKey = useCallback(async () => {
    const seq = ++requestSeqRef.current
    setRevoking(true)
    setErrorMessage(null)
    try {
      const res = await mcpKeyApi.revoke()
      if (seq !== requestSeqRef.current) return
      if (res.error || !res.data) {
        setErrorMessage(res.error || "吊销密钥失败")
        return
      }
      setIssuedApiKey(null)
      setStatusData(res.data)
    } catch (error) {
      if (seq !== requestSeqRef.current) return
      setErrorMessage(error instanceof Error ? error.message : "吊销密钥失败")
    } finally {
      if (seq === requestSeqRef.current) {
        setRevoking(false)
        setRevokeConfirmOpen(false)
      }
    }
  }, [])

  const handleDownloadSkill = useCallback(() => {
    const blob = new Blob([skillMarkdown], { type: "text/markdown;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = "SKILL.md"
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, [skillMarkdown])

  const effectiveStatus: McpApiKeyStatus = statusData?.status ?? "none"
  const badgeMeta = loading && !statusData
    ? { label: "加载中", variant: "outline" as const }
    : statusLoadFailed
      ? { label: "暂不可用", variant: "secondary" as const }
      : STATUS_BADGE_META[effectiveStatus]
  const hasActiveKey = Boolean(statusData?.hasActiveKey)

  const renderCopyLabel = (target: CopyTargetKey, idleLabel: string) => {
    const state = copyFeedback[target].state
    if (state === "copied") return "已复制"
    if (state === "failed") return "复制失败"
    return idleLabel
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col gap-4 p-5 sm:p-6 overscroll-contain">
          <DialogHeader className="shrink-0 text-left">
            <DialogTitle>MCP 配置</DialogTitle>
          </DialogHeader>

          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-1 overscroll-contain">
            {errorMessage ? (
              <div
                role="alert"
                className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
              >
                {errorMessage}
              </div>
            ) : null}

            {/* Section 1: MCP API KEY */}
            <section className="rounded-lg border border-border/70 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <KeyRound aria-hidden="true" className="size-4 text-primary shrink-0" />
                  <h3 className="text-sm font-semibold text-foreground">MCP API KEY</h3>
                  <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
                  <Badge variant="outline">只读权限</Badge>
                  <Badge variant="outline">{statusData?.ttlDays ?? 90} 天有效</Badge>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {statusLoadFailed ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={loading}
                      onClick={() => void loadStatus()}
                    >
                      重试
                    </Button>
                  ) : hasActiveKey ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={issuing || revoking || loading}
                        onClick={() => setRotateConfirmOpen(true)}
                      >
                        {issuing ? (
                          <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
                        ) : (
                          <KeyRound aria-hidden="true" className="size-3.5" />
                        )}
                        重置密钥
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={issuing || revoking || loading}
                        className="text-destructive hover:text-destructive"
                        onClick={() => setRevokeConfirmOpen(true)}
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        吊销
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={issuing || loading || statusLoadFailed}
                      onClick={() => void handleIssueKey()}
                    >
                      {issuing ? (
                        <Loader2 aria-hidden="true" className="size-3.5 animate-spin motion-reduce:animate-none" />
                      ) : (
                        <KeyRound aria-hidden="true" className="size-3.5" />
                      )}
                      生成密钥
                    </Button>
                  )}
                </div>
              </div>

              {issuedApiKey ? (
                <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300">
                      仅展示一次
                    </Badge>
                    <span className="relative inline-flex items-center">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="min-w-20"
                        onClick={() => void copyText("key", issuedApiKey)}
                      >
                        {copyFeedback.key.state === "copied" ? (
                          <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                        ) : (
                          <Copy aria-hidden="true" className="size-3.5" />
                        )}
                        {renderCopyLabel("key", "复制密钥")}
                      </Button>
                      <span role="status" className="sr-only">
                        {copyFeedback.key.announcement}
                      </span>
                    </span>
                  </div>
                  <code className="block rounded border border-border/60 bg-background px-2.5 py-1.5 font-mono text-xs break-all select-all">
                    {issuedApiKey}
                  </code>
                </div>
              ) : null}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                <div className="min-w-0">
                  <dt className="text-muted-foreground">密钥前缀</dt>
                  <dd className="mt-0.5 font-mono text-foreground truncate">
                    {loading ? "加载中..." : statusData?.keyPrefix || "—"}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">到期时间</dt>
                  <dd className="mt-0.5 font-mono text-foreground truncate">
                    {formatDateTime(statusData?.expiresAt)}
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-muted-foreground">最近使用</dt>
                  <dd className="mt-0.5 font-mono text-foreground truncate">
                    {formatDateTime(statusData?.lastUsedAt)}
                  </dd>
                </div>
                <div className="min-w-0 sm:col-span-2">
                  <dt className="text-muted-foreground">MCP 端点</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 min-w-0">
                    <span className="font-mono text-foreground truncate" title={mcpUrl}>
                      {mcpUrl}
                    </span>
                    <span className="relative inline-flex items-center shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        className="size-6 rounded"
                        aria-label="复制 MCP 端点"
                        title="复制 MCP 端点"
                        onClick={() => void copyText("endpoint", mcpUrl)}
                      >
                        {copyFeedback.endpoint.state === "copied" ? (
                          <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                        ) : (
                          <Copy aria-hidden="true" className="size-3.5" />
                        )}
                      </Button>
                      <span role="status" className="sr-only">
                        {copyFeedback.endpoint.announcement}
                      </span>
                    </span>
                  </dd>
                </div>
              </dl>
            </section>

            {/* Section 2: 配置提示词 */}
            <section className="rounded-lg border border-border/70 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">配置提示词</h3>
                <span className="relative inline-flex items-center shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copyText("prompt", setupPrompt)}
                  >
                    {copyFeedback.prompt.state === "copied" ? (
                      <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                    ) : (
                      <Copy aria-hidden="true" className="size-3.5" />
                    )}
                    {renderCopyLabel("prompt", "复制提示词")}
                  </Button>
                  <span role="status" className="sr-only">
                    {copyFeedback.prompt.announcement}
                  </span>
                </span>
              </div>
              <pre
                tabIndex={0}
                className="max-h-44 overflow-auto rounded-md border border-border/60 bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
              >
                <code>{setupPrompt}</code>
              </pre>
            </section>

            {/* Section 3: 配套 SKILL */}
            <section className="rounded-lg border border-border/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">配套 SKILL</h3>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="relative inline-flex items-center">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void copyText("skill", skillMarkdown)}
                    >
                      {copyFeedback.skill.state === "copied" ? (
                        <Check aria-hidden="true" className="size-3.5 text-emerald-600" />
                      ) : (
                        <Copy aria-hidden="true" className="size-3.5" />
                      )}
                      {renderCopyLabel("skill", "复制 SKILL")}
                    </Button>
                    <span role="status" className="sr-only">
                      {copyFeedback.skill.announcement}
                    </span>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadSkill}
                  >
                    <Download aria-hidden="true" className="size-3.5" />
                    下载 SKILL.md
                  </Button>
                </div>
              </div>
              <pre
                tabIndex={0}
                className="max-h-48 overflow-auto rounded-md border border-border/60 bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words"
              >
                <code>{skillMarkdown}</code>
              </pre>
            </section>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={rotateConfirmOpen} onOpenChange={setRotateConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认重置密钥？重置后旧密钥将立即失效。</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleIssueKey()}>
              确认重置
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={revokeConfirmOpen} onOpenChange={setRevokeConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认吊销密钥？吊销后将无法访问 MCP 接口。</AlertDialogTitle>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void handleRevokeKey()}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              确认吊销
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
