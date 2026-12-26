import { getStoredAuthToken } from '@/lib/api/auth-config'

/**
 * AI 助手 API 配置
 *
 * 集中管理 API 相关的常量和请求构建函数
 */

// [MOD] 删除 RegenerateTarget 导入，重做功能改用 fill_xxx 实现

/**
 * AI API 配置常量
 */
export const AI_API_CONFIG = {
  /** 聊天完成接口路径 */
  CHAT_PATH: '/lang-chain/v1/chat/completions',
  /** 取消请求接口路径 */
  CANCEL_PATH: '/lang-chain/v1/chat/cancel',
  /** 会话基础路径（用于 DELETE 清除会话） */
  SESSION_BASE_PATH: '/lang-chain/v1/chat',
  /** 模型名称 */
  MODEL: 'course-assistant',
} as const

/**
 * 会话存储键
 */
export const STORAGE_KEYS = {
  /** 会话 ID */
  SESSION_ID: 'ai-assistant-session-id',
  /** 消息历史 */
  MESSAGES: 'ai-assistant-messages',
} as const

/**
 * 文件配置
 */
export const FILE_CONFIG = {
  /** 最大文件大小 (10MB) */
  MAX_SIZE: 10 * 1024 * 1024,
  /** 支持的 MIME 类型 */
  SUPPORTED_TYPES: [
    'text/plain',           // .txt
    'text/markdown',        // .md
    'text/csv',             // .csv
    'application/json',     // .json
    'application/pdf',      // .pdf
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',       // .xlsx
  ] as const,
  /** 支持的文件扩展名 */
  SUPPORTED_EXTENSIONS: ['.txt', '.md', '.pdf', '.docx', '.xlsx', '.csv', '.json'] as const,
} as const

/**
 * 工具名称中文映射表
 */
export const TOOL_NAME_MAP: Record<string, string> = {
  web_search: "网络搜索",
  generate_course_basic_info: "生成课程基本信息",
  generate_course_matrix: "生成课程矩阵",
  generate_project_matrix: "生成项目矩阵",
  show_stage_options: "显示阶段选项",
  analyze_document: "分析文档",
  extract_course_info: "提取课程信息",
  mcp_get_org_tree: "查询组织架构",
  mcp_list_semesters: "查询学期列表",
  mcp_get_department_major_overview: "查询院系/专业概况",
  mcp_get_construction_activity: "查询建设动态",
  mcp_get_course_details: "查询课程详情",
  mcp_get_major_or_course_matrix: "查询矩阵摘要",
  mcp_run_semantic_query: "执行智能数据查询",
  mcp_run_readonly_sql: "执行只读数据查询",
  mcp_get_data_schema: "查看数据模型",
}

/**
 * 获取 AI 请求 URL
 */
export function getAIRequestUrl(): string {
  const debugMode = process.env.NEXT_PUBLIC_AI_DEBUG === 'true'
  return `${AI_API_CONFIG.CHAT_PATH}${debugMode ? '?debug=true' : ''}`
}

/**
 * AI 请求消息
 */
export interface AIRequestMessage {
  role: string
  content: string
  type?: string
}

/**
 * AI 请求负载配置
 */
export interface AIRequestPayload {
  sessionId: string
  canvasOssKey?: string
  collegeId?: number | null
  semesterId?: number | null
  activePage?: string | null
  messages: AIRequestMessage[]
  // 可选的填充标记
  fill_course_matrix?: boolean
  fill_project_matrix?: boolean
  fill_chapter_panel?: boolean
  fill_objective_panel?: boolean
  fill_course_info?: boolean
  fill_course_point_panel?: boolean
  fill_ksa_panel?: boolean
  target_matrix_id?: string
  target_chapter_id?: string
  target_panel_id?: string
  target_course_info_id?: string
}

/**
 * 构建带可选 authToken 的 AI 请求头（仅在 token 非空时注入，绝不发送空头）
 */
export function buildAIAuthHeaders(
  baseHeaders: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = { ...baseHeaders }
  const authToken = getStoredAuthToken()?.trim()
  if (authToken) {
    headers.authToken = authToken
  }
  return headers
}

/**
 * 构建 AI 请求配置
 */
export function buildAIRequest(
  payload: AIRequestPayload,
  signal: AbortSignal
): RequestInit {
  const body: Record<string, any> = {
    model: AI_API_CONFIG.MODEL,
    stream: true,
    session_id: payload.sessionId,
    messages: payload.messages,
  }

  // 添加画布 OSS Key
  if (payload.canvasOssKey) {
    body.canvas_oss_key = payload.canvasOssKey
  }

  // 添加只读查询所需的页面与范围上下文（仅发送合法非空字段）
  if (typeof payload.collegeId === 'number' && Number.isFinite(payload.collegeId)) {
    body.college_id = payload.collegeId
  }
  if (typeof payload.semesterId === 'number' && Number.isFinite(payload.semesterId)) {
    body.semester_id = payload.semesterId
  }
  const activePage = typeof payload.activePage === 'string' ? payload.activePage.trim() : ''
  if (activePage) {
    body.active_page = activePage
  }

  // 添加各种填充标记
  if (payload.fill_course_matrix) {
    body.fill_course_matrix = true
  }
  if (payload.fill_project_matrix) {
    body.fill_project_matrix = true
  }
  if (payload.fill_chapter_panel) {
    body.fill_chapter_panel = true
  }
  if (payload.fill_objective_panel) {
    body.fill_objective_panel = true
  }
  if (payload.fill_course_info) {
    body.fill_course_info = true
  }
  if (payload.fill_course_point_panel) {
    body.fill_course_point_panel = true
  }
  if (payload.fill_ksa_panel) {
    body.fill_ksa_panel = true
  }

  // 添加目标面板 ID
  if (payload.target_matrix_id) {
    body.target_matrix_id = payload.target_matrix_id
  }
  if (payload.target_chapter_id) {
    body.target_chapter_id = payload.target_chapter_id
  }
  if (payload.target_panel_id) {
    body.target_panel_id = payload.target_panel_id
  }
  if (payload.target_course_info_id) {
    body.target_course_info_id = payload.target_course_info_id
  }

  return {
    method: 'POST',
    headers: buildAIAuthHeaders({
      'Content-Type': 'application/json',
    }),
    body: JSON.stringify(body),
    signal,
  }
}

/**
 * 根据工具状态生成友好的显示文本
 */
export interface ToolStatus {
  node: string
  event: string
  tool?: string
  args?: Record<string, unknown>
}

export function getToolStatusText(toolStatus: ToolStatus): string {
  const { node, event, tool, args } = toolStatus

  // agent 节点
  if (node === "agent") {
    if (event === "start") return "正在思考..."
    if (event === "end") return "思考完成"
  }

  // tools 节点（工具执行容器）
  if (node === "tools") {
    if (event === "start") return "正在执行工具..."
    if (event === "end") return "工具执行完成"
  }

  // tool 节点（具体工具）
  if (node === "tool" && tool) {
    const toolName = TOOL_NAME_MAP[tool] || tool

    if (event === "call") {
      // 根据不同工具提取关键参数
      if (tool === "web_search" && args?.query) {
        const query = String(args.query)
        const shortQuery = query.length > 30 ? query.slice(0, 30) + "..." : query
        return `正在搜索：${shortQuery}`
      }
      if ((tool === "generate_course_basic_info" || tool === "generate_course_matrix") && args?.course_name) {
        return `正在${toolName}：${args.course_name}`
      }
      return `正在调用 ${toolName}...`
    }

    if (event === "result") {
      return `${toolName} 执行完成`
    }
  }

  return "处理中..."
}
