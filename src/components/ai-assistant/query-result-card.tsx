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
  "sql:sql": "数据查询",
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
  criterionFilled: "考核标准",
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
  taskStatus: "任务状态",
  evaluationCount: "评价数",
  completedCount: "已完成",
  inProgressCount: "进行中",
  notStartedCount: "未开始",
  schoolTotalScore: "学校评分",
  deptEvaluationStatus: "院系评价",
  deptTotalScore: "院系评分",
  selfEvaluationStatus: "自评状态",
  selfTotalScore: "自评评分",
  fullScore: "满分",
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
  managers: "负责人",
  positionFilledCount: "定位已填",
  introductionFilledCount: "简介已填",
  criterionFilledCount: "考核标准已填",
  periodFilledCount: "学时已填",
  rootFolderFileCounts: "目录资源",
  latestFullScore: "满分",
  latestSubmittedAt: "最新提交时间",
  hasSyllabus: "大纲",
  hasLessonPlan: "教案",
  hasCourseware: "课件",
  isQualified: "三项达标",
  hasOwner: "有负责人",
  constructionStage: "建设阶段",
  requiredResourceFolders: "包含资源目录",
  missingResourceFolders: "缺少资源目录",
  withSyllabusCount: "有大纲",
  missingSyllabusCount: "无大纲",
  withLessonPlanCount: "有教案",
  withCoursewareCount: "有课件",
  missingLessonPlanOrCoursewareCount: "无教案或课件",
  qualifiedCount: "已达标",
  qualifiedRate: "达标率",
  zeroResourceCount: "零资源",
  withOwnerCount: "有负责人",
  withoutOwnerCount: "无负责人",
  stageNotStartedCount: "未开始",
  stageBuildingCount: "建设中",
  stageAwaitingEvaluationCount: "待评估",
  stageQualifiedCount: "阶段已达标",
  lineageInBaseSemester: "沿袭自对比学期",
  // SQL snake_case 常见字段映射
  name: "名称",
  user_name: "姓名",
  college_name: "学校",
  dept_name: "院系",
  major_name: "专业",
  course_name: "课程名称",
  display_name: "名称",
  folder_name: "资源分类",
  target_name: "评价对象",
  title: "标题",
  description: "说明",
  credits: "学分",
  main_textbook: "主教材",
  student_count: "学生数",
  children_count: "文件数",
  status: "状态",
  teacher_total: "教师数",
  distinct_total: "去重数量",
  owner_count: "负责人数",
  cnt: "数量",
  video_count: "视频数",
  ksa_count: "KSA数",
  participation_rate: "参与率",
  // 2026 新增 7 张业务表安全字段映射
  task: "工作任务",
  brief: "职业简介",
  text_pre: "职业说明",
  group_text: "职业细类",
  cur_name: "申请课程",
  apply_status: "审批状态",
  current_stage: "当前阶段",
  progress: "复制进度",
  year: "学年",
  year_period: "开课学期",
  lecturer: "授课教师",
  department: "开课院系",
  classname: "授课班级",
  students: "学生人数",
  classroom: "授课教室",
  schedule: "教学安排",
  textbooks: "选用教材",
  textreferences: "参考书目",
  attend: "考勤要求",
  assignment: "作业要求",
  practice: "实践要求",
  textgroup: "小组任务",
  paper: "论文要求",
  others: "其他说明",
  examtype: "考核类型",
  examway: "考核方式",
  examdetail: "考核细则",
  exampercent: "成绩比例",
  gbm: "国标码",
  is_current_user: "是否本人",
  isCurrentUser: "是否本人",
}

const COLUMN_LABELS_NORMALIZED: Record<string, string> = Object.entries(COLUMN_LABELS).reduce(
  (acc, [key, label]) => {
    acc[key.toLowerCase().replace(/[_\s]+/g, "")] = label
    return acc
  },
  {} as Record<string, string>
)

const ALLOWED_PROPER_NOUNS = new Map<string, string>([
  ["ksa", "KSA"],
  ["ai", "AI"],
  ["pdf", "PDF"],
  ["ppt", "PPT"],
  ["word", "Word"],
  ["excel", "Excel"],
  ["obe", "OBE"],
  ["ft", "FT"],
])

const ID_TECHNICAL_TOKENS = new Set([
  "id",
  "ids",
  "uid",
  "uids",
  "uuid",
  "guid",
  "rid",
  "pid",
  "tid",
  "cid",
  "did",
  "mid",
  "opcode",
  "opcodes",
])

const NORMALIZED_TECHNICAL_KEYS = new Set([
  "adminid",
  "classid",
  "typeid",
  "key",
  "collegeid",
  "semesterid",
  "courseid",
  "majorid",
  "deptid",
  "departmentid",
  "userid",
  "taskid",
  "teacherid",
  "lecturerid",
  "parentid",
  "nodeid",
  "objectid",
  "targetid",
  "homeid",
  "permissionid",
  "relativeid",
  "lineageid",
  "sourceid",
  "relationid",
  "criterionid",
  "evaluatorid",
  "uploaderid",
  "recordid",
  "ownerid",
  "managerid",
  "uniquecode",
  "objectkey",
  "previewkey",
  "foldercode",
  "etag",
  "checksum",
  "downloadurl",
  "deleted",
  "isdeleted",
  "password",
  "passwd",
  "pwd",
  "secret",
  "token",
  "authtoken",
  "avatar",
  "email",
  "contactemail",
  "phone",
  "mobile",
  "tel",
  "errormessage",
  "code",
  "occupationcode",
  "groupcode",
  "dimensions",
  "scopemode",
  "executedtables",
  "explainguard",
])

const TECHNICAL_CN_SUBSTRINGS = [
  "主键",
  "唯一码",
  "唯一编码",
  "标识码",
  "节点标识",
  "对象键",
  "系统编号",
  "课程编号",
  "专业编号",
  "院系编号",
  "教师编号",
  "用户编号",
  "任务编号",
  "账号ID",
  "内码",
  "手机号",
  "联系电话",
  "电子邮箱",
  "邮箱",
]

const DOMAIN_WORD_LABELS: Record<string, string> = {
  course: "课程",
  courses: "课程",
  major: "专业",
  majors: "专业",
  dept: "院系",
  department: "院系",
  departments: "院系",
  college: "学校",
  school: "学校",
  teacher: "教师",
  teachers: "教师",
  user: "用户",
  users: "用户",
  owner: "负责人",
  owners: "负责人",
  manager: "负责人",
  managers: "负责人",
  student: "学生",
  students: "学生",
  class: "班级",
  chapter: "章节",
  unit: "单元",
  objective: "目标",
  point: "知识点",
  points: "知识点",
  matrix: "矩阵",
  project: "项目",
  task: "任务",
  tasks: "任务",
  eval: "评价",
  evaluation: "评价",
  self: "自评",
  criterion: "考核标准",
  syllabus: "大纲",
  lesson: "教案",
  plan: "计划",
  courseware: "课件",
  resource: "资源",
  resources: "资源",
  folder: "目录",
  folders: "目录",
  file: "文件",
  files: "文件",
  video: "视频",
  videos: "视频",
  doc: "文档",
  document: "文档",
  score: "评分",
  full: "满",
  total: "总",
  avg: "均",
  average: "均",
  min: "最低",
  max: "最高",
  sum: "合计",
  cnt: "数",
  count: "数",
  counts: "数",
  num: "数",
  number: "数",
  rate: "率",
  ratio: "比例",
  share: "占比",
  pct: "占比",
  percent: "占比",
  percentage: "占比",
  status: "状态",
  state: "状态",
  stage: "阶段",
  level: "级别",
  type: "类型",
  category: "分类",
  name: "名称",
  title: "标题",
  label: "维度",
  desc: "说明",
  description: "说明",
  intro: "简介",
  introduction: "简介",
  position: "定位",
  period: "学时",
  hour: "学时",
  hours: "学时",
  theory: "理论",
  practice: "实践",
  credit: "学分",
  credits: "学分",
  textbook: "教材",
  main: "主",
  update: "更新",
  updated: "更新",
  create: "创建",
  created: "创建",
  submit: "提交",
  submitted: "提交",
  operate: "操作",
  operated: "操作",
  operation: "操作",
  time: "时间",
  date: "日期",
  at: "时间",
  day: "天",
  days: "天",
  semester: "学期",
  term: "学期",
  year: "年度",
  week: "周",
  has: "有",
  is: "",
  with: "有",
  without: "无",
  missing: "缺失",
  zero: "零",
  complete: "完整",
  completed: "已完成",
  qualified: "达标",
  filled: "已填",
  building: "建设中",
  started: "开始",
  not: "未",
  in: "进行",
  progress: "中",
  awaiting: "待",
  distinct: "去重",
  overall: "总体",
  final: "最终",
  latest: "最新",
  base: "对比",
  lineage: "沿袭",
  participation: "参与",
  value: "数值",
  dimension: "维度",
  summary: "汇总",
  matched: "命中",
  visible: "可见",
  returned: "返回",
  required: "包含",
  applied: "应用",
  related: "关联",
  supported: "支撑",
  display: "显示",
  target: "对象",
  children: "子项",
  info: "信息",
  basic: "基本",
}

const ID_TOKEN_REGEX = /(?<![a-zA-Z])ids?(?![a-zA-Z])/i
const CONCAT_ID_KEY_RE = /(?<![a-zA-Z])(?:college|semester|course|major|dept|department|user|task|teacher|lecturer|parent|node|object|target|home|permission|relative|lineage|source|relation|criterion|evaluator|uploader|record|owner|manager|admin|class|type|unique|lark|group|school)ids?(?![a-zA-Z])/i
const INTERNAL_NODE_ID_RE = /^(?:univ|dept|major|course|user|task|college|semester|teacher)_\d+$/i
const EMBEDDED_NODE_ID_RE = /(?<![A-Za-z0-9_])(?:univ|dept|major|course|user|task|college|semester|teacher)_\d+(?![A-Za-z0-9_])/gi
const PAREN_ID_RE = /[（(]\s*(?:ID|id|编号)\s*[:：]\s*[A-Za-z0-9_-]+\s*[)）]/g
const INLINE_ID_KV_RE = /(?<![A-Za-z0-9_])(?:ID|id)\s*[:：]\s*\d+(?![A-Za-z0-9_])/g
const NUMERIC_STRING_RE = /^-?\d+(\.\d+)?%?$/
const RATE_KEY_RE = /(?:Rate|率|占比)(?:\(\d+\))?$/

const CONSTRUCTION_STAGE_LABELS: Record<string, string> = {
  notStarted: "未开始",
  building: "建设中",
  awaitingEvaluation: "待评估",
  qualified: "已达标",
}

const APPLY_STATUS_LABELS: Record<string, string> = {
  "0": "申请发起",
  "1": "邀请发起",
  "8": "已确认邀请",
  "9": "已审批通过",
  "-8": "已拒绝邀请",
  "-9": "已拒绝申请",
}

const FILTER_LABELS: Record<string, string> = {
  keyword: "关键词",
  ownerName: "负责人",
  hasKsa: "KSA",
  hasSyllabus: "大纲",
  hasLessonPlan: "教案",
  hasCourseware: "课件",
  isQualified: "三项达标",
  hasOwner: "有负责人",
  constructionStage: "建设阶段",
  requiredResourceFolders: "包含资源目录",
  missingResourceFolders: "缺少资源目录",
  basicInfoComplete: "基本信息完整",
  positionFilled: "定位",
  introductionFilled: "简介",
  criterionFilled: "考核标准",
  periodFilled: "学时",
  hasMajorMatrix: "专业矩阵",
  hasCourseMatrix: "课程矩阵",
  hasProjectMatrix: "项目矩阵",
  hasResources: "资源",
  hasSchoolEvaluation: "学校评价",
  lineageInBaseSemester: "沿袭自对比学期",
  noUpdateTime: "无更新时间",
  minFileCount: "最小文件数",
  maxFileCount: "最大文件数",
  minScore: "最低分",
  maxScore: "最高分",
  updatedBeforeDays: "未更新天数>",
  updatedWithinDays: "近几天更新",
  updatedAfter: "起始时间",
  updatedBefore: "截止时间",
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
  "departmentIds",
  "majorIds",
  "courseIds",
  "taskId",
  "opcodes",
  "entity",
  "mode",
  "groupBy",
  "groupby",
  "metrics",
])

function splitIdentifierTokens(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[_\s\-./]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
}

function stripEmbeddedIds(text: string): string {
  return text
    .replace(PAREN_ID_RE, "")
    .replace(INLINE_ID_KV_RE, "")
    .replace(EMBEDDED_NODE_ID_RE, "")
    .replace(/\(\s*\)|（\s*）/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

function sanitizeMixedCjkLabel(text: string): string {
  const stripped = text
    .replace(/[A-Za-z][A-Za-z0-9_]*/g, (token) => {
      const proper = ALLOWED_PROPER_NOUNS.get(token.toLowerCase())
      return proper || ""
    })
    .replace(/\(\s*\)|（\s*）/g, "")
    .replace(/[_/]+(?=\s|$)/g, "")
    .replace(/^\s*[_/\-:：]+|\s*[_/\-:：]+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim()
  return /[\u4e00-\u9fff]/.test(stripped) ? stripped : ""
}

function isIdOrTechnicalColumn(col: string): boolean {
  const cleaned = col.trim().replace(/`/g, "")
  if (!cleaned) return true
  if (cleaned === "序号") return false

  const tokens = splitIdentifierTokens(cleaned)
  if (tokens.some((token) => ID_TECHNICAL_TOKENS.has(token))) {
    return true
  }

  const normalized = cleaned.toLowerCase().replace(/[_\s]+/g, "")
  if (NORMALIZED_TECHNICAL_KEYS.has(normalized)) {
    return true
  }

  if (ID_TOKEN_REGEX.test(cleaned) || CONCAT_ID_KEY_RE.test(cleaned)) {
    return true
  }

  if (TECHNICAL_CN_SUBSTRINGS.some((sub) => cleaned.includes(sub))) {
    return true
  }

  return false
}

function translateColumnLabel(col: string): string {
  const cleaned = col.trim().replace(/`/g, "")
  if (!cleaned) return "统计指标"

  if (COLUMN_LABELS[cleaned]) {
    return COLUMN_LABELS[cleaned]
  }

  const normalized = cleaned.toLowerCase().replace(/[_\s]+/g, "")
  if (COLUMN_LABELS_NORMALIZED[normalized]) {
    return COLUMN_LABELS_NORMALIZED[normalized]
  }

  if (/[\u4e00-\u9fff]/.test(cleaned)) {
    return sanitizeMixedCjkLabel(cleaned) || "统计指标"
  }

  const exactProper = ALLOWED_PROPER_NOUNS.get(cleaned.toLowerCase())
  if (exactProper) {
    return exactProper
  }

  const tokens = splitIdentifierTokens(cleaned)
  if (tokens.length === 0) return "统计指标"

  const translatedParts: string[] = []
  let hasSemanticContent = false
  for (const token of tokens) {
    const proper = ALLOWED_PROPER_NOUNS.get(token)
    if (proper) {
      translatedParts.push(proper)
      hasSemanticContent = true
      continue
    }
    if (Object.prototype.hasOwnProperty.call(DOMAIN_WORD_LABELS, token)) {
      const piece = DOMAIN_WORD_LABELS[token]
      if (piece) {
        translatedParts.push(piece)
        hasSemanticContent = true
      }
      continue
    }
    if (/^\d+$/.test(token)) {
      translatedParts.push(token)
      continue
    }
    // 任意未翻译的英文单词兜底为通用中文标签，禁止透出原始英文字段名
    return "统计指标"
  }

  const joined = translatedParts.join("")
  return hasSemanticContent && joined ? joined : "统计指标"
}

function resolveHeaderLabel(payload: QueryResultPayload): string {
  if (payload.mode === "sql") return ENTITY_MODE_LABELS["sql:sql"]
  const entity = payload.entity || "course"
  const mode = payload.mode || "list"
  return ENTITY_MODE_LABELS[`${entity}:${mode}`] || ENTITY_MODE_LABELS[`${entity}:list`] || "查询结果"
}

function formatRate(value: number): string {
  const pct = Math.abs(value) <= 1 ? value * 100 : value
  return `${pct.toFixed(1)}%`
}

function unwrapDisplayText(item: unknown): string {
  if (item === null || item === undefined) return ""
  if (typeof item === "string") {
    const cleaned = stripEmbeddedIds(item)
    return !cleaned || INTERNAL_NODE_ID_RE.test(cleaned) ? "" : cleaned
  }
  if (typeof item === "number") {
    return Number.isInteger(item) ? String(item) : String(Number(item.toFixed(2)))
  }
  if (typeof item === "boolean") return item ? "是" : "否"
  if (typeof item === "object") {
    const record = item as Record<string, unknown>
    const raw = record.name ?? record.userName ?? record.label ?? record.title ?? record.value
    if (raw === null || raw === undefined) return ""
    if (typeof raw === "string") {
      const cleaned = stripEmbeddedIds(raw)
      return !cleaned || INTERNAL_NODE_ID_RE.test(cleaned) ? "" : cleaned
    }
    if (typeof raw === "number") {
      return Number.isInteger(raw) ? String(raw) : String(Number(raw.toFixed(2)))
    }
    if (typeof raw === "boolean") return raw ? "是" : "否"
    return ""
  }
  return ""
}

function formatOwnerNames(value: unknown): string {
  if (!Array.isArray(value)) return ""
  return value.map(unwrapDisplayText).filter(Boolean).join("、")
}

function formatConstructionStage(value: unknown): string {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  return CONSTRUCTION_STAGE_LABELS[trimmed] || trimmed
}

function formatApplyStatus(value: unknown): string {
  if (typeof value === "number" && Number.isInteger(value)) {
    return APPLY_STATUS_LABELS[String(value)] || String(value)
  }
  if (typeof value === "string") {
    const trimmed = value.trim()
    return APPLY_STATUS_LABELS[trimmed] || trimmed
  }
  return ""
}

function formatRootFolderFileCounts(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ""
  return Object.entries(value as Record<string, unknown>)
    .map(([folder, count]) => {
      const name = stripEmbeddedIds(folder)
      if (!name || count === null || count === undefined || count === "") return ""
      if (typeof count === "number") {
        return `${name}:${Number.isInteger(count) ? count : Number(count.toFixed(2))}`
      }
      if (typeof count === "string") {
        const cleaned = stripEmbeddedIds(count)
        return cleaned ? `${name}:${cleaned}` : ""
      }
      return ""
    })
    .filter(Boolean)
    .join("、")
}

function formatGroupLabel(value: string): string {
  const cleaned = stripEmbeddedIds(value)
  if (!cleaned || INTERNAL_NODE_ID_RE.test(cleaned)) return ""
  if (cleaned === "true") return "是"
  if (cleaned === "false") return "否"
  if (cleaned.includes(" / ")) {
    const parts = cleaned
      .split(" / ")
      .map((segment) => {
        const part = stripEmbeddedIds(segment)
        if (!part || INTERNAL_NODE_ID_RE.test(part)) return ""
        if (part === "true") return "是"
        if (part === "false") return "否"
        return part
      })
      .filter(Boolean)
    return parts.join(" / ")
  }
  return cleaned
}

function formatCellValue(key: string, value: unknown, isSqlMode = false): string {
  if (value === null || value === undefined || value === "") return "—"
  if (typeof value === "boolean") return value ? "是" : "否"
  if ((key === "owners" || key === "managers" || key === "负责人") && Array.isArray(value)) {
    return formatOwnerNames(value) || "—"
  }
  if ((key === "constructionStage" || key === "建设阶段") && typeof value === "string") {
    const cleaned = stripEmbeddedIds(value)
    return cleaned ? formatConstructionStage(cleaned) || "—" : "—"
  }
  if (
    (key === "apply_status" || key === "applyStatus" || key === "审批状态") &&
    (typeof value === "number" || typeof value === "string")
  ) {
    return formatApplyStatus(value) || "—"
  }
  if (
    (key === "rootFolderFileCounts" || key === "目录资源") &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return formatRootFolderFileCounts(value) || "—"
  }
  if ((key === "label" || key === "key" || key === "维度") && typeof value === "string") {
    return formatGroupLabel(value) || "—"
  }
  if (typeof value === "string") {
    const cleaned = stripEmbeddedIds(value)
    return !cleaned || INTERNAL_NODE_ID_RE.test(cleaned) ? "—" : cleaned
  }
  if (typeof value === "number") {
    if (
      !isSqlMode &&
      (RATE_KEY_RE.test(key) || key === "matchedShareOfVisibleCourses")
    ) {
      return formatRate(value)
    }
    if (Number.isInteger(value)) return String(value)
    return String(Number(value.toFixed(2)))
  }
  if (Array.isArray(value)) {
    return value.map(unwrapDisplayText).filter(Boolean).join("、") || "—"
  }
  if (typeof value === "object") return "—"
  const fallback = stripEmbeddedIds(String(value))
  return fallback || "—"
}

function isNumericValue(
  key: string,
  rows: Array<Record<string, unknown>>,
  isSqlMode = false
): boolean {
  if (
    !isSqlMode &&
    (key.endsWith("Count") ||
      RATE_KEY_RE.test(key) ||
      key.endsWith("Score") ||
      key.endsWith("数") ||
      key === "count")
  ) {
    return true
  }
  for (const row of rows) {
    const val = row[key]
    if (val === null || val === undefined || val === "") continue
    if (typeof val === "number") return true
    if (typeof val === "string") return NUMERIC_STRING_RE.test(val.trim())
    return false
  }
  return false
}

const STAT_METRIC_KEY_RE = /^统计指标(?:\(\d+\))?$/

function getActiveFilterTags(appliedFilters?: Record<string, unknown>): string[] {
  if (!appliedFilters) return []
  const tags: string[] = []
  for (const [key, value] of Object.entries(appliedFilters)) {
    const cleanedKey = key.trim().replace(/`/g, "")
    if (
      !cleanedKey ||
      SKIPPED_FILTER_KEYS.has(cleanedKey) ||
      STAT_METRIC_KEY_RE.test(cleanedKey) ||
      isIdOrTechnicalColumn(cleanedKey)
    ) {
      continue
    }
    if (value === null || value === undefined || value === "") continue
    if (Array.isArray(value) && value.length === 0) continue

    const label =
      FILTER_LABELS[cleanedKey] ||
      (/[\u4e00-\u9fff]/.test(cleanedKey) ? sanitizeMixedCjkLabel(cleanedKey) : "")
    if (!label) continue

    if (cleanedKey === "constructionStage" || cleanedKey === "建设阶段") {
      if (typeof value === "string") {
        const cleaned = stripEmbeddedIds(value)
        if (cleaned) {
          tags.push(`${label}: ${formatConstructionStage(cleaned)}`)
        }
      } else if (Array.isArray(value)) {
        const names = value
          .map((item) => (typeof item === "string" ? stripEmbeddedIds(item) : ""))
          .map(formatConstructionStage)
          .filter(Boolean)
        if (names.length > 0) {
          tags.push(`${label}: ${names.length <= 3 ? names.join("、") : `${names.length}项`}`)
        }
      }
      continue
    }
    if (
      (cleanedKey === "requiredResourceFolders" ||
        cleanedKey === "missingResourceFolders" ||
        cleanedKey === "包含资源目录" ||
        cleanedKey === "缺少资源目录") &&
      Array.isArray(value)
    ) {
      const names = value.map(unwrapDisplayText).filter(Boolean)
      if (names.length > 0) {
        tags.push(`${label}: ${names.length <= 3 ? names.join("、") : `${names.length}项`}`)
      } else {
        tags.push(`${label}: ${value.length}项`)
      }
      continue
    }

    if (typeof value === "boolean") {
      tags.push(`${label}: ${value ? "是" : "否"}`)
    } else if (Array.isArray(value)) {
      tags.push(`${label}: ${value.length}项`)
    } else if (typeof value === "string") {
      const cleaned = stripEmbeddedIds(value)
      if (cleaned && !INTERNAL_NODE_ID_RE.test(cleaned)) {
        tags.push(`${label}: ${cleaned}`)
      }
    } else if (typeof value === "number") {
      tags.push(`${label}: ${value}`)
    }
  }
  return tags
}

function getColumnsForGroups(groups: Array<Record<string, unknown>>): string[] {
  const cols: string[] = []
  const hasDim = groups.some(
    (g) => g["维度"] !== undefined && g["维度"] !== null && g["维度"] !== ""
  )
  const hasLabel = groups.some((g) => g.label !== undefined && g.label !== null && g.label !== "")
  const hasKey = groups.some(
    (g) => typeof g.key === "string" && formatGroupLabel(g.key) !== ""
  )
  if (hasDim || (!hasLabel && hasKey)) {
    cols.push("维度")
  } else if (hasLabel) {
    cols.push("label")
  }
  if (groups.some((g) => g.count !== undefined)) {
    cols.push("count")
  }
  const seen = new Set(cols)
  for (const group of groups) {
    for (const [key, val] of Object.entries(group)) {
      if (
        key === "key" ||
        key === "label" ||
        key === "维度" ||
        key === "dimensions" ||
        seen.has(key)
      ) {
        continue
      }
      if (isIdOrTechnicalColumn(key)) continue
      if (typeof val === "number" || typeof val === "string") {
        seen.add(key)
        cols.push(key)
      }
    }
  }
  return cols
}

function getColumnsForRows(
  rows: Array<Record<string, unknown>>,
  payload?: QueryResultPayload
): string[] {
  if (payload?.mode === "sql" && Array.isArray(payload.columns) && payload.columns.length > 0) {
    const ordered: string[] = []
    const seen = new Set<string>()
    for (const col of payload.columns) {
      if (typeof col === "string" && col.length > 0 && !seen.has(col) && !isIdOrTechnicalColumn(col)) {
        seen.add(col)
        ordered.push(col)
      }
    }
    return ordered
  }
  const allKeys: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        if (!isIdOrTechnicalColumn(key)) {
          allKeys.push(key)
        }
      }
    }
  }
  return allKeys
}

function sanitizeWarningMessage(message: string): string {
  const cleaned = stripEmbeddedIds(message)
    .replace(/(?<![A-Za-z0-9_])is_deleted\s*=\s*\d+(?![A-Za-z0-9_])/gi, "删除标记")
    .replace(/(?<![A-Za-z0-9_])deleted\s*=\s*\d+(?![A-Za-z0-9_])/gi, "删除标记")
    .replace(/(?<![A-Za-z0-9_])status\s*=\s*\d+(?![A-Za-z0-9_])/gi, "状态条件")
    .replace(/(?<![A-Za-z0-9_])matchedShareOfVisibleCourses(?![A-Za-z0-9_])/g, "占可见课程比例")
    .replace(/(?<![A-Za-z0-9_])scanTruncated(?![A-Za-z0-9_])/g, "扫描上限")
    .replace(/(?<![A-Za-z0-9_])returnedCount(?![A-Za-z0-9_])/g, "返回数量")
    .replace(/(?<![A-Za-z0-9_])collegeId(?![A-Za-z0-9_])/gi, "学校范围")
    .replace(/(?<![A-Za-z0-9_])semesterId(?![A-Za-z0-9_])/gi, "学期范围")
    .replace(/(?<![A-Za-z0-9_])executedTables(?![A-Za-z0-9_])/gi, "数据表")
    .replace(/(?<![A-Za-z0-9_])scopeMode(?![A-Za-z0-9_])/gi, "统计范围")
    .replace(/(?<![A-Za-z0-9_])explainGuard(?![A-Za-z0-9_])/gi, "查询校验")
    .replace(/(?<![A-Za-z0-9_])GROUP\s+BY(?![A-Za-z0-9_])/gi, "分组统计")
    .replace(/(?<![A-Za-z0-9_])EXPLAIN(?![A-Za-z0-9_])/gi, "查询校验")
    .replace(/(?<![A-Za-z0-9_])MySQL(?![A-Za-z0-9_])/gi, "数据库")
    .replace(/(?<![A-Za-z0-9_])SQL(?![A-Za-z0-9_])/gi, "数据查询")
    .replace(/(?<![A-Za-z0-9_])DSL(?![A-Za-z0-9_])/gi, "统计规则")
    .replace(/(?<![A-Za-z0-9_])MCP(?![A-Za-z0-9_])/gi, "数据服务")
    .replace(/(?<![A-Za-z0-9_])API(?![A-Za-z0-9_])/gi, "接口")
    .replace(/(?<![A-Za-z0-9_])JSON(?![A-Za-z0-9_])/gi, "数据")
    .replace(/(?<![A-Za-z0-9_])JOIN(?![A-Za-z0-9_])/gi, "关联")
    .replace(/(?<![A-Za-z0-9_])NULL(?![A-Za-z0-9_])/gi, "空值")
    .replace(/(?<![A-Za-z0-9_])limit(?![A-Za-z0-9_])/gi, "数量上限")
    .replace(/(?<![A-Za-z0-9_])summary(?![A-Za-z0-9_])/gi, "汇总")
    .replace(/(?<![A-Za-z0-9_])[a-z]+_[a-z0-9_]+(?![A-Za-z0-9_])/gi, "数据项")
    .replace(/查询校验(?:\s*校验)+/g, "查询校验")
    .replace(/数据查询(?:\s*查询)+/g, "数据查询")
    .replace(/\s+/g, " ")
    .trim()

  if (!cleaned) return ""
  const leftoverAscii = cleaned.match(/[A-Za-z][A-Za-z0-9_]*/g)
  if (
    leftoverAscii &&
    leftoverAscii.some((token) => !ALLOWED_PROPER_NOUNS.has(token.toLowerCase()))
  ) {
    return "部分数据受范围或系统限制，已按当前可用范围返回。"
  }
  return cleaned
}

function getWarningMessages(payload: QueryResultPayload): string[] {
  const result = new Set<string>()
  if (Array.isArray(payload.warnings)) {
    for (const w of payload.warnings) {
      const sanitized = typeof w === "string" ? sanitizeWarningMessage(w.trim()) : ""
      if (sanitized) result.add(sanitized)
    }
  }
  if (payload.scanTruncated && !Array.from(result).some((m) => m.includes("扫描") || m.includes("上限"))) {
    result.add("数据量达到扫描上限，统计结果可能不完整。")
  }
  if (
    payload.mode !== "sql" &&
    payload.truncated &&
    !payload.scanTruncated &&
    !Array.from(result).some((m) => m.includes("截断") || m.includes("上限") || m.includes("仅显示"))
  ) {
    const groups = Array.isArray(payload.groups) ? payload.groups : []
    const rows = Array.isArray(payload.rows) ? payload.rows : []
    const actualShown =
      payload.mode === "aggregate" && groups.length > 0
        ? groups.length
        : rows.length > 0
          ? rows.length
          : (payload.returnedCount ?? 0)
    if (payload.totalMatched === undefined || actualShown < payload.totalMatched) {
      result.add(`仅展示前 ${actualShown} 条，共命中 ${payload.totalMatched ?? actualShown} 条。`)
    }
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

  const isSqlMode = payload.mode === "sql"
  const groups = Array.isArray(payload.groups) ? payload.groups : []
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  const isAggregateTable = payload.mode === "aggregate" && groups.length > 0
  const tableRows = isAggregateTable ? groups : rows
  const columns = isAggregateTable ? getColumnsForGroups(groups) : getColumnsForRows(rows, payload)

  const summaryEntries =
    tableRows.length === 0 && payload.summary
      ? Object.entries(payload.summary).filter(
          ([key, val]) =>
            !isIdOrTechnicalColumn(key) && val !== null && val !== undefined && val !== ""
        )
      : []

  if (
    (tableRows.length === 0 && summaryEntries.length === 0) ||
    (tableRows.length > 0 && columns.length === 0 && summaryEntries.length === 0)
  ) {
    return null
  }

  const sqlCountText = isSqlMode
    ? `返回 ${rows.length} 行${payload.truncated ? "（已截断）" : ""}`
    : null
  const hasCounts =
    !isSqlMode &&
    (typeof payload.totalMatched === "number" || typeof payload.totalVisibleCourses === "number")
  const shareText =
    !isSqlMode &&
    payload.entity === "course" &&
    typeof payload.matchedShareOfVisibleCourses === "number" &&
    Number.isFinite(payload.matchedShareOfVisibleCourses)
      ? `${(payload.matchedShareOfVisibleCourses * 100).toFixed(2)}%`
      : null

  return (
    <div className="min-w-0 max-w-full rounded-lg border border-border/70 bg-card/80 text-xs overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 border-b border-border/50 bg-muted/30">
        <span className="font-medium text-foreground whitespace-nowrap">{title}</span>
        {sqlCountText && (
          <span className="tabular-nums text-muted-foreground whitespace-nowrap">
            {sqlCountText}
          </span>
        )}
        {hasCounts && (
          <span className="tabular-nums text-muted-foreground whitespace-nowrap">
            命中 {payload.totalMatched ?? 0} / 可见 {payload.totalVisibleCourses ?? 0}
          </span>
        )}
        {shareText && (
          <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground whitespace-nowrap">
            占比 {shareText}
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
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                {columns.map((col) => {
                  const numeric = isNumericValue(col, tableRows, isSqlMode)
                  return (
                    <th
                      key={col}
                      scope="col"
                      className={`px-2.5 py-1.5 font-medium text-muted-foreground border-b border-border/60 whitespace-nowrap min-w-fit ${
                        numeric ? "text-right" : "text-left"
                      }`}
                    >
                      {translateColumnLabel(col)}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {tableRows.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-muted/20">
                  {columns.map((col) => {
                    const numeric = isNumericValue(col, tableRows, isSqlMode)
                    const cellValue =
                      isAggregateTable && col === "维度"
                        ? (row["维度"] ?? row.label ?? row.key)
                        : row[col]
                    const formatted = formatCellValue(col, cellValue, isSqlMode)
                    return (
                      <td
                        key={col}
                        className={`px-2.5 py-1.5 text-foreground whitespace-nowrap min-w-fit ${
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
                {translateColumnLabel(key)}
              </div>
              <div className="mt-0.5 text-sm font-medium text-foreground tabular-nums truncate">
                {formatCellValue(key, val, isSqlMode)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
