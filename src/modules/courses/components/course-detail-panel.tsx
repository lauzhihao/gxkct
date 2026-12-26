"use client"
import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import type { DetailPanelProps } from "@/components/detail-panel/types"
import { convertCourseToCanvasComplete } from "@/lib/utils/course-to-canvas"
import { Calendar, History, Pencil, Trash2, User, ClipboardCheck, FolderOpen, Grid3x3, Info } from "lucide-react"
import { Badge } from "@/shared/components/ui/badge"
import { Button } from "@/shared/components/ui/button"
import { cn } from "@/shared/utils/utils"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/components/ui/tabs"
import { Accordion } from "@/shared/components/ui/accordion"
import { LoadingState } from "@/shared/components/ui/loading-state"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog"
import { showError, showSuccess } from "@/shared/utils/toast-utils"
import AddCourseForm from "@/components/add-course-form"
import { api, type CombinedCourseDetail, type CourseGoal, type SaveCourseUnitRequest } from "@/lib/api"
import { courseApiService } from "@/modules/courses/api"
import { courseGoalsApi } from "@/modules/courses/api/courseGoalsApi"
import { CourseBasicInfo } from "@/modules/courses/components/course/course-basic-info"
import { CourseGoals } from "@/modules/courses/components/course/course-goals"
import { CoursePoints } from "@/modules/courses/components/course/course-points"
import { CourseKsa } from "@/modules/courses/components/course/course-ksa"
import { CourseChapters } from "@/modules/courses/components/course/course-chapters"
import { CourseSyllabusPreview } from "@/modules/courses/components/course/course-syllabus-preview"
import { CourseResources } from "@/modules/courses/components/course/resources/course-resources"
import { CourseSupervision } from "@/modules/courses/components/course/supervision/course-supervision"
import { CourseThreeLevelMatrix } from "@/modules/courses/components/course/matrix/course-three-level-matrix"
import { EditHistoryDialog } from "@/modules/courses/components/dialogs/edit-history-dialog"
import { TeachingObjectivesEditor } from "@/modules/courses/components/shared/teaching-objectives-editor"
import type { TeachingObjectiveFilterData } from "@/modules/courses/model/course-matrix"
import { getCourseCache } from "@/shared/utils/course-cache"
import { getCourseTypeId } from "@/shared/utils/data-transform"
import { useActivePageTracker } from "@/shared/hooks/use-active-page-tracker"
import { useAiCanvasStore } from "@/shared/stores/ai-canvas-store"
import { useCourseEditPermission } from "@/modules/courses/hooks/use-course-edit-permission"
import type { TreeNode } from "@/types"
import type { MatrixDataForCanvas, ProjectMatrixApiData } from "@/lib/utils/course-to-canvas"
import type { GraduationSupportData } from "@/components/canvas-elements/types"
import { useSemesterStore } from "@/shared/stores/semester-store"
import { useSemesterReadonly } from "@/shared/hooks/use-semester-readonly"

const COURSE_TABS = {
  info: "课程信息",
  resources: "课程资源",
  matrix: "矩阵管理",
  supervision: "质量评价",
} as const

type CourseTabKey = keyof typeof COURSE_TABS
const DEFAULT_COURSE_TAB: CourseTabKey = "info"

interface CourseFormMetadata {
  courseType?: string
  courseNatureId?: number
  introduction?: string | null
  theoryPeriod?: number
  practicePeriod?: number
  teachingClass?: string
  teachingLocation?: string
  teachingTime?: string
  studentCount?: number
  credits?: number
  mainTextbook?: string
  referenceResources?: string
  attendancePolicy?: string
  assignmentPolicy?: string
  conductRequirements?: string
  practiceRequirements?: string
  teamworkRequirements?: string
  bonusRequirements?: string
  otherSuggestions?: string
  assessmentMethod?: string
  assessmentForm?: string
  scoreType?: string
  scoreTable?: unknown
  assessmentDescription?: string
  chapters?: Array<{
    id?: string | number
    name?: string
    title?: string
    theoryHours?: number | string | null
    theoryPeriod?: number | string | null
    practiceHours?: number | string | null
    practicePeriod?: number | string | null
    courseUnitId?: number | string | null
    ksaIds?: number[]
  }>
  // [MOD] 与 course-detail-api 保持一致，补齐开课学期相关可空字段
  openingSemesterId?: number | null
  openingSemesterDisplay?: string | null
}

interface CourseFormData {
  name?: string
  metadata?: CourseFormMetadata
}

interface AcceptedCourseDetailIdentity {
  requestKey: string
  courseId: number
  data: CombinedCourseDetail
}

const VALID_COURSE_NATURE_IDS: ReadonlySet<number> = new Set([1, 2, 3, 4, 5])

const parseRequiredPositiveInteger = (value: unknown, fieldName: string): number => {
  if (typeof value === "number") {
    if (Number.isInteger(value) && value > 0) {
      return value
    }
    throw new Error(`${fieldName} must be a positive integer`)
  }

  if (typeof value === "string") {
    const trimmedValue = value.trim()
    if (/^\d+$/.test(trimmedValue)) {
      const parsedValue = Number.parseInt(trimmedValue, 10)
      if (Number.isInteger(parsedValue) && parsedValue > 0) {
        return parsedValue
      }
    }
  }

  throw new Error(`${fieldName} must be a positive integer`)
}

const parseCourseNodeId = (value: unknown, fieldName: string): number => {
  if (typeof value !== "string") {
    return parseRequiredPositiveInteger(value, fieldName)
  }

  const trimmedValue = value.trim()
  const matchedCourseId = /^(?:course_)?(\d+)$/.exec(trimmedValue)
  if (matchedCourseId === null) {
    throw new Error(`${fieldName} must be a numeric id or course-prefixed numeric id`)
  }

  return parseRequiredPositiveInteger(matchedCourseId[1], fieldName)
}

const resolveRequiredCourseName = (value: unknown): string => {
  if (typeof value !== "string") {
    throw new Error("Course name must be a string")
  }

  const trimmedName = value.trim()
  if (trimmedName === "") {
    throw new Error("Course name is required")
  }
  if (trimmedName.length > 32) {
    throw new Error("Course name must not exceed 32 characters")
  }

  return trimmedName
}

const resolveRequiredCourseNatureId = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isInteger(value) || !VALID_COURSE_NATURE_IDS.has(value)) {
    throw new Error("Course nature id is invalid")
  }

  return value
}

const resolveOptionalNonNegativeNumber = (
  value: unknown,
  fieldName: string,
  integerOnly: boolean,
): number | undefined => {
  if (value === undefined) {
    return undefined
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new Error(`${fieldName} must be a non-negative finite number`)
  }
  if (integerOnly && !Number.isInteger(value)) {
    throw new Error(`${fieldName} must be an integer`)
  }

  return value
}

const resolveOptionalIntroduction = (value: unknown): string | null => {
  if (value === undefined || value === null || value === "") {
    return null
  }
  if (typeof value !== "string") {
    throw new Error("Course introduction must be a string or null")
  }

  return value
}

const createCourseDetailRequestKey = (
  courseNodeId: string | undefined,
  semesterId: number | null,
): string => {
  const courseKey = typeof courseNodeId === "string" ? courseNodeId : "missing-course"
  const semesterKey = semesterId === null ? "current-semester" : String(semesterId)
  return `${courseKey}:${semesterKey}`
}

interface CourseOrganizationInfo {
  universityId: string
  universityName: string
  departmentId: string
  departmentName: string
  majorId: string
  majorName: string
}

const TREE_STORAGE_KEYS = ["education-api-tree-data", "education-tree-data"] as const

const extractNumericId = (rawValue?: string): string => {
  if (!rawValue) return ""
  const match = rawValue.match(/\d+/)
  return match ? match[0] : rawValue
}

const getNodeNumericId = (node?: TreeNode | null): string => {
  if (!node) return ""
  return node.id || extractNumericId(node.nodeId)
}

const resolveCourseOrganizationFromSelectedPath = (params: {
  selectedNodePath?: TreeNode[]
  courseNode?: TreeNode | null
  majorIdFromDetail?: number
  majorNameFallback?: string
}): CourseOrganizationInfo | null => {
  const { selectedNodePath, courseNode, majorIdFromDetail, majorNameFallback = "" } = params
  if (!selectedNodePath || selectedNodePath.length === 0 || !courseNode) {
    return null
  }

  const pathCourseNode = selectedNodePath[selectedNodePath.length - 1]
  if (!pathCourseNode || pathCourseNode.nodeType !== "course") {
    return null
  }

  const pathCourseNodeId = pathCourseNode.nodeId
  const expectedCourseNodeId = courseNode.nodeId
  const pathCourseNumericId = getNodeNumericId(pathCourseNode)
  const expectedCourseNumericId = getNodeNumericId(courseNode)

  const isSameCourse = (pathCourseNodeId && pathCourseNodeId === expectedCourseNodeId)
    || (pathCourseNumericId && pathCourseNumericId === expectedCourseNumericId)

  if (!isSameCourse) {
    return null
  }

  const universityNode = selectedNodePath.find((item) => item.nodeType === "university")
  const departmentNode = selectedNodePath.find((item) => item.nodeType === "department")
  const majorNode = selectedNodePath.find((item) => item.nodeType === "major")

  const fallbackMajorId = majorIdFromDetail ? String(majorIdFromDetail) : ""
  const fallbackMajorName = majorNameFallback

  return {
    universityId: getNodeNumericId(universityNode),
    universityName: universityNode?.nodeName || "",
    departmentId: getNodeNumericId(departmentNode),
    departmentName: departmentNode?.nodeName || "",
    majorId: getNodeNumericId(majorNode) || fallbackMajorId,
    majorName: majorNode?.nodeName || fallbackMajorName,
  }
}

const findNodePath = (root: TreeNode, matcher: (node: TreeNode) => boolean, path: TreeNode[] = []): TreeNode[] | null => {
  const currentPath = [...path, root]
  if (matcher(root)) {
    return currentPath
  }

  const children = root.children || []
  for (const child of children) {
    const result = findNodePath(child, matcher, currentPath)
    if (result) {
      return result
    }
  }

  return null
}

const loadTreeFromLocalStorage = (): TreeNode | null => {
  for (const storageKey of TREE_STORAGE_KEYS) {
    const stored = localStorage.getItem(storageKey)
    if (!stored) continue

    try {
      const parsed = JSON.parse(stored) as TreeNode
      if (parsed && typeof parsed === "object") {
        return parsed
      }
    } catch (error) {
      console.warn(`[CourseDetail] 解析本地树数据失败，key=${storageKey}:`, error)
    }
  }

  return null
}

const resolveCourseOrganizationFromTree = (params: {
  treeRoot?: TreeNode | null
  courseNode?: TreeNode | null
  majorIdFromDetail?: number
  majorNameFallback?: string
}): CourseOrganizationInfo => {
  const { treeRoot, courseNode, majorIdFromDetail, majorNameFallback = "" } = params
  const sourceTree = treeRoot || loadTreeFromLocalStorage()

  const fallbackMajorId = majorIdFromDetail ? String(majorIdFromDetail) : ""
  const fallbackMajorName = majorNameFallback

  if (!sourceTree || !courseNode) {
    return {
      universityId: "",
      universityName: "",
      departmentId: "",
      departmentName: "",
      majorId: fallbackMajorId,
      majorName: fallbackMajorName,
    }
  }

  const expectedCourseNumericId = getNodeNumericId(courseNode)
  const expectedCourseNodeId = courseNode.nodeId

  const path = findNodePath(sourceTree, (node) => {
    if (node.nodeType !== "course") return false

    const nodeNumericId = getNodeNumericId(node)
    if (expectedCourseNumericId && nodeNumericId === expectedCourseNumericId) return true
    if (expectedCourseNodeId && node.nodeId === expectedCourseNodeId) return true
    return false
  })

  if (!path) {
    return {
      universityId: "",
      universityName: "",
      departmentId: "",
      departmentName: "",
      majorId: fallbackMajorId,
      majorName: fallbackMajorName,
    }
  }

  const universityNode = path.find((item) => item.nodeType === "university")
  const departmentNode = path.find((item) => item.nodeType === "department")
  const majorNode = path.find((item) => item.nodeType === "major")

  return {
    universityId: getNodeNumericId(universityNode),
    universityName: universityNode?.nodeName || "",
    departmentId: getNodeNumericId(departmentNode),
    departmentName: departmentNode?.nodeName || "",
    majorId: getNodeNumericId(majorNode) || fallbackMajorId,
    majorName: majorNode?.nodeName || fallbackMajorName,
  }
}

export function CourseDetail({
  node,
  onUpdateNode,
  treeData,
  selectedNodePath,
  onNodeSelect,
  onTreeRefresh
}: DetailPanelProps) {
  const courseNode = node?.nodeType === "course" ? node : null
  const hasCourseEditPermission = useCourseEditPermission(courseNode)
  const selectedSemesterId = useSemesterStore((state) => state.selectedSemesterId)
  const isSemesterReadonly = useSemesterReadonly()
  const courseEditable = hasCourseEditPermission && !isSemesterReadonly
  const courseNodeId = courseNode?.id
  // 课程数字ID：用于修改记录查询（node.id 形如 "course_2334"）。
  // 解析失败/非正整数时显式取 0，按钮不展示——不向接口传入非法ID。
  const courseIdDigits = courseNodeId ? extractNumericId(courseNodeId) : ""
  const parsedCourseId = Number.parseInt(courseIdDigits, 10)
  const numericCourseId = Number.isInteger(parsedCourseId) && parsedCourseId > 0 ? parsedCourseId : 0
  const [isEditingCourse, setIsEditingCourse] = useState(false)
  const [showEditHistory, setShowEditHistory] = useState(false)
  const [contentView, setContentView] = useState<"detail" | "syllabus">("detail")
  const [isEditingTeachingObjectives, setIsEditingTeachingObjectives] = useState(false)
  const [courseDetailData, setCourseDetailData] = useState<CombinedCourseDetail | null>(null)
  const [courseLoadError, setCourseLoadError] = useState<string | null>(null)
  const [courseGoals, setCourseGoals] = useState<CourseGoal[]>([])
  const [hasLoadedCourseGoals, setHasLoadedCourseGoals] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("info")
  const [activeMatrixTab, setActiveMatrixTab] = useState("courseMatrix")
  const [matrixRefreshToken, setMatrixRefreshToken] = useState(0)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [teachingObjectiveFilterData, setTeachingObjectiveFilterData] = useState<TeachingObjectiveFilterData>({
    majorIndicators: [],
    isLoadingMajorIndicators: false,
    teachingObjectiveIndicatorMap: {},
    isLoadingTeachingObjectiveIndicators: false,
  })
  const { setActivePage } = useActivePageTracker()
  const {
    registerPrepareCanvasData,
    unregisterPrepareCanvasData,
    prefetchCanvasData,
    clearPreparedCanvasData,
  } = useAiCanvasStore()
  const prefetchedCanvasCourseIdRef = useRef<string | null>(null)
  const courseDetailRequestSequenceRef = useRef(0)
  const courseGoalsRequestSequenceRef = useRef(0)
  const acceptedCourseDetailIdentityRef = useRef<AcceptedCourseDetailIdentity | null>(null)
  const currentCourseNodeIdRef = useRef(courseNodeId)
  const currentCourseDetailRequestKeyRef = useRef("")
  const courseEditableRef = useRef(courseEditable)
  const semesterReadonlyRef = useRef(isSemesterReadonly)
  const currentCourseDetailRequestKey = createCourseDetailRequestKey(courseNodeId, selectedSemesterId)

  currentCourseNodeIdRef.current = courseNodeId
  currentCourseDetailRequestKeyRef.current = currentCourseDetailRequestKey
  courseEditableRef.current = courseEditable
  semesterReadonlyRef.current = isSemesterReadonly

  // [MOD] 开课学期：从后端返回的 courseDetail 中直接获取，不再前端计算
  const semesterDisplay = useMemo(() => {
    return courseDetailData?.courseDetailData?.course?.openingSemesterDisplay || "-"
  }, [courseDetailData])

  useEffect(() => {
    if (!courseNode) return
    setActivePage(DEFAULT_COURSE_TAB, COURSE_TABS[DEFAULT_COURSE_TAB])
  }, [courseNodeId, courseNode, setActivePage])

  useEffect(() => {
    prefetchedCanvasCourseIdRef.current = null
    setHasLoadedCourseGoals(false)
    clearPreparedCanvasData()
  }, [clearPreparedCanvasData, courseNodeId])

  useEffect(() => {
    setTeachingObjectiveFilterData({
      majorIndicators: [],
      isLoadingMajorIndicators: false,
      teachingObjectiveIndicatorMap: {},
      isLoadingTeachingObjectiveIndicators: false,
    })
  }, [courseNode?.nodeId])

  const handleTabChange = (value: string) => {
    setActiveTab(value)
    const tabKey = value as CourseTabKey
    const label = COURSE_TABS[tabKey] ?? value
    setActivePage(value, label)
  }

  // 当节点改变时，退出编辑模式
  useEffect(() => {
    setIsEditingCourse(false)
    setContentView("detail")
  }, [courseNode?.nodeId])

  useEffect(() => {
    if (!courseEditable) {
      setIsEditingCourse(false)
    }
  }, [courseEditable])

  useEffect(() => {
    const handleOpenResources = () => setActiveTab("resources")
    window.addEventListener("open-course-resources-tab", handleOpenResources)
    return () => window.removeEventListener("open-course-resources-tab", handleOpenResources)
  }, [])

  const loadCourseDetail = useCallback(async (options?: { silent?: boolean }) => {
    const requestKey = createCourseDetailRequestKey(courseNodeId, selectedSemesterId)
    if (currentCourseDetailRequestKeyRef.current !== requestKey) {
      return false
    }

    const requestSequence = courseDetailRequestSequenceRef.current + 1
    courseDetailRequestSequenceRef.current = requestSequence
    acceptedCourseDetailIdentityRef.current = null
    const isLatestRequest = () => (
      courseDetailRequestSequenceRef.current === requestSequence
      && currentCourseDetailRequestKeyRef.current === requestKey
    )
    const silent = options?.silent ?? false
    if (!silent) {
      setIsLoading(true)
    }

    try {
      const courseId = courseNodeId
      if (!courseId) {
        console.error("[CourseDetail] 无法获取课程ID")
        setCourseDetailData(null)
        setCourseLoadError("无法获取课程ID")
        return false
      }

      const requestedCourseId = parseCourseNodeId(courseId, "Current course id")
      console.log(`[CourseDetail] 开始加载课程详情，courseId: ${requestedCourseId}`)
      const response = await courseApiService.getCourseDetail(String(requestedCourseId), selectedSemesterId)
      if (response.data) {
        const responseCourseId = parseRequiredPositiveInteger(
          response.data.courseDetailData.course.id,
          "Response course id",
        )
        if (responseCourseId !== requestedCourseId) {
          throw new Error("Course detail response does not match the current course")
        }
        if (!isLatestRequest()) {
          return false
        }

        console.log("[CourseDetail] 课程详情加载成功")
        acceptedCourseDetailIdentityRef.current = {
          requestKey,
          courseId: responseCourseId,
          data: response.data,
        }
        setCourseDetailData(response.data)
        setCourseLoadError(null)
        return true
      }

      if (!isLatestRequest()) {
        return false
      }

      console.error("[CourseDetail] 课程详情返回为空")
      setCourseDetailData(null)
      setCourseGoals([])
      setHasLoadedCourseGoals(false)
      setCourseLoadError(response.error || "该学期无课程数据")
      return false
    } catch (error) {
      if (!isLatestRequest()) {
        return false
      }

      console.error("[CourseDetail] 加载课程详情失败:", error)
      acceptedCourseDetailIdentityRef.current = null
      setCourseDetailData(null)
      setCourseGoals([])
      setHasLoadedCourseGoals(false)
      setCourseLoadError(error instanceof Error ? error.message : "加载课程详情失败")
      return false
    } finally {
      if (!silent && isLatestRequest()) {
        setIsLoading(false)
      }
    }
  }, [courseNodeId, selectedSemesterId])

  // 加载课程详情数据
  useEffect(() => {
    if (!courseNodeId) return
    void loadCourseDetail()
  }, [courseNodeId, loadCourseDetail, selectedSemesterId])

  // 加载教学目标数据（课程详情加载完成后即加载）
  const loadCourseGoals = useCallback(async (options?: { refreshMatrix?: boolean }) => {
    const requestKey = createCourseDetailRequestKey(courseNodeId, selectedSemesterId)
    if (currentCourseDetailRequestKeyRef.current !== requestKey) {
      return false
    }

    const requestSequence = courseGoalsRequestSequenceRef.current + 1
    courseGoalsRequestSequenceRef.current = requestSequence
    const isLatestGoalsRequest = () => (
      courseGoalsRequestSequenceRef.current === requestSequence
      && currentCourseDetailRequestKeyRef.current === requestKey
    )

    try {
      const courseId = courseNodeId
      const majorId = courseDetailData?.courseDetailData?.course?.majorId
      const acceptedCourseDetailIdentity = acceptedCourseDetailIdentityRef.current

      if (
        !courseId
        || !majorId
        || acceptedCourseDetailIdentity === null
        || acceptedCourseDetailIdentity.requestKey !== requestKey
        || acceptedCourseDetailIdentity.data !== courseDetailData
      ) {
        console.warn("[CourseDetail] 无法获取课程ID或专业ID")
        if (isLatestGoalsRequest()) {
          setHasLoadedCourseGoals(false)
        }
        return false
      }

      const requestedCourseId = parseCourseNodeId(courseId, "Current course id")
      console.log(`[CourseDetail] 开始加载教学目标，courseId: ${requestedCourseId}, majorId: ${majorId}`)
      const response = await courseGoalsApi.getCourseMatrixHeaderGoals(String(requestedCourseId))
      if (!isLatestGoalsRequest()) {
        return false
      }

      if (response.data) {
        console.log(`[CourseDetail] 教学目标加载成功:`, response.data.length)
        setCourseGoals(response.data)
        setHasLoadedCourseGoals(true)
        if (options?.refreshMatrix) {
          setMatrixRefreshToken((prev) => prev + 1)
        }
        return true
      }

      setHasLoadedCourseGoals(false)
      return false
    } catch (error) {
      if (!isLatestGoalsRequest()) {
        return false
      }

      console.error("[CourseDetail] 加载教学目标失败:", error)
      setHasLoadedCourseGoals(false)
      return false
    }
  }, [courseNodeId, courseDetailData, selectedSemesterId])

  useEffect(() => {
    // 当课程详情加载完成后，加载教学目标数据
    if (courseDetailData) {
      void loadCourseGoals()
    }
  }, [courseDetailData, loadCourseGoals])

  const handleEditCourseFormSubmit = async (courseData: CourseFormData, isAutoSave: boolean = false) => {
    if (!courseNode) {
      throw new Error("Course node is required for server edit")
    }

    try {
      // 构建保存请求数据
      if (!courseDetailData) {
        throw new Error("Course detail is required for server edit")
      }
      const persistedCourse = courseDetailData.courseDetailData.course
      const courseId = parseRequiredPositiveInteger(persistedCourse.id, "Course id")
      const acceptedCourseDetailIdentity = acceptedCourseDetailIdentityRef.current
      const isCurrentCourseSaveContext = () => {
        if (
          !courseEditableRef.current
          || semesterReadonlyRef.current
          || acceptedCourseDetailIdentity === null
          || acceptedCourseDetailIdentity.requestKey !== currentCourseDetailRequestKeyRef.current
        ) {
          return false
        }

        try {
          return parseCourseNodeId(currentCourseNodeIdRef.current, "Current course id") === courseId
        } catch {
          return false
        }
      }
      const assertCurrentCourseEditContext = () => {
        if (!courseEditableRef.current || semesterReadonlyRef.current) {
          throw new Error("Course is read-only and cannot be saved")
        }

        const currentCourseId = parseCourseNodeId(
          currentCourseNodeIdRef.current,
          "Current course id",
        )
        if (currentCourseId !== courseId) {
          throw new Error("Course detail does not match the current course")
        }
        if (
          acceptedCourseDetailIdentity === null
          || acceptedCourseDetailIdentity.data !== courseDetailData
          || acceptedCourseDetailIdentity.courseId !== courseId
          || acceptedCourseDetailIdentity.requestKey !== currentCourseDetailRequestKeyRef.current
          || acceptedCourseDetailIdentityRef.current !== acceptedCourseDetailIdentity
        ) {
          throw new Error("Course detail is stale and must be reloaded before saving")
        }
      }

      assertCurrentCourseEditContext()
      const majorId = parseRequiredPositiveInteger(
        persistedCourse.majorId,
        "Major id",
      )
      const submittedClassId = getCourseTypeId(courseData.metadata?.courseType)
      if (submittedClassId === undefined) {
        throw new Error("Course type is invalid")
      }
      const classId = submittedClassId
      const typeId = resolveRequiredCourseNatureId(courseData.metadata?.courseNatureId)
      const courseName = resolveRequiredCourseName(courseData.name)
      const studentCount = resolveOptionalNonNegativeNumber(
        courseData.metadata?.studentCount,
        "Student count",
        true,
      )
      const credits = resolveOptionalNonNegativeNumber(courseData.metadata?.credits, "Credits", false)
      const introduction = resolveOptionalIntroduction(courseData.metadata?.introduction)
      const normalizeChapterId = (value: unknown): number | null => {
        const parsed = Number.parseInt(String(value ?? ""), 10)
        return Number.isFinite(parsed) ? parsed : null
      }
      const normalizeChapterPeriod = (value: unknown): string => {
        const parsed = Number(value)
        return Number.isFinite(parsed) ? String(parsed) : "0"
      }
      const sourceCourseMatrix = Array.isArray(courseDetailData?.courseDetailData?.course?.courseMatrixVOS)
        ? courseDetailData?.courseDetailData?.course?.courseMatrixVOS
        : []
      const sourceCourseMatrixById = new Map<number, {
        id?: unknown
        courseUnitId?: unknown
        courseClassId?: unknown
        courseTypeId?: unknown
        name?: unknown
        theoryPeriod?: unknown
        practicePeriod?: unknown
        ksaIds?: unknown
      }>()
      const sourceCourseUnitIdMap = new Map<number, number>()
      sourceCourseMatrix.forEach((item) => {
        const itemId = normalizeChapterId((item as { id?: unknown })?.id)
        const unitId = normalizeChapterId((item as { courseUnitId?: unknown })?.courseUnitId)
        if (itemId !== null && unitId !== null) {
          sourceCourseUnitIdMap.set(itemId, unitId)
        }
        if (itemId !== null) {
          sourceCourseMatrixById.set(itemId, item as {
            id?: unknown
            courseUnitId?: unknown
            courseClassId?: unknown
            courseTypeId?: unknown
            name?: unknown
            theoryPeriod?: unknown
            practicePeriod?: unknown
            ksaIds?: unknown
          })
        }
      })
      const chaptersFromForm = Array.isArray(courseData.metadata?.chapters) ? courseData.metadata.chapters : []
      const courseMatrixVOS = Array.isArray(courseData.metadata?.chapters)
        ? (() => {
          const submittedExistingIds = new Set<number>()
          const upsertItems = chaptersFromForm.map((chapter, index) => {
            const parsedId = normalizeChapterId(chapter.id)
            const sourceItem = parsedId !== null ? sourceCourseMatrixById.get(parsedId) : undefined
            const isExistingRow = parsedId !== null && sourceItem !== undefined
            if (isExistingRow && parsedId !== null) {
              submittedExistingIds.add(parsedId)
            }

            const fallbackCourseUnitId = parsedId !== null ? sourceCourseUnitIdMap.get(parsedId) : undefined
            const normalizedCourseUnitId = normalizeChapterId(chapter.courseUnitId)

            return {
              id: isExistingRow && parsedId !== null ? parsedId : 0,
              courseUnitId: normalizedCourseUnitId ?? fallbackCourseUnitId ?? courseId,
              courseClassId: normalizeChapterId((sourceItem as { courseClassId?: unknown } | undefined)?.courseClassId) ?? 0,
              courseTypeId: normalizeChapterId((sourceItem as { courseTypeId?: unknown } | undefined)?.courseTypeId) ?? 0,
              name: chapter.name || chapter.title || `章节${index + 1}`,
              theoryPeriod: normalizeChapterPeriod(chapter.theoryHours ?? chapter.theoryPeriod),
              practicePeriod: normalizeChapterPeriod(chapter.practiceHours ?? chapter.practicePeriod),
              ...((Array.isArray(chapter.ksaIds) || Array.isArray((sourceItem as { ksaIds?: unknown } | undefined)?.ksaIds))
                ? { ksaIds: Array.isArray(chapter.ksaIds) ? chapter.ksaIds : (sourceItem as { ksaIds: number[] }).ksaIds }
                : {}),
            }
          })

          const deletedItems = sourceCourseMatrix
            .filter((item) => {
              const existingId = normalizeChapterId((item as { id?: unknown })?.id)
              return existingId !== null && existingId > 0 && !submittedExistingIds.has(existingId)
            })
            .map((item) => {
              const existing = item as {
                id?: unknown
                name?: unknown
                courseClassId?: unknown
                courseTypeId?: unknown
                theoryPeriod?: unknown
                practicePeriod?: unknown
              }

              return {
                id: normalizeChapterId(existing.id) ?? 0,
                courseUnitId: -1,
                courseClassId: normalizeChapterId(existing.courseClassId) ?? 0,
                courseTypeId: normalizeChapterId(existing.courseTypeId) ?? 0,
                name: typeof existing.name === "string" ? existing.name : "",
                theoryPeriod: normalizeChapterPeriod(existing.theoryPeriod),
                practicePeriod: normalizeChapterPeriod(existing.practicePeriod),
              }
            })

          return [...upsertItems, ...deletedItems]
        })()
        : (sourceCourseMatrix)
      const summarizedPeriods = courseMatrixVOS.reduce<{ theoryPeriod: number; practicePeriod: number }>(
        (totals, chapter) => ({
          theoryPeriod: totals.theoryPeriod + Number(normalizeChapterPeriod(chapter.theoryPeriod)),
          practicePeriod: totals.practicePeriod + Number(normalizeChapterPeriod(chapter.practicePeriod)),
        }),
        { theoryPeriod: 0, practicePeriod: 0 },
      )
      if (
        !Number.isFinite(summarizedPeriods.theoryPeriod)
        || summarizedPeriods.theoryPeriod < 0
        || !Number.isFinite(summarizedPeriods.practicePeriod)
        || summarizedPeriods.practicePeriod < 0
      ) {
        throw new Error("Course period totals must be non-negative finite numbers")
      }

      const saveRequest: SaveCourseUnitRequest = {
        course: {
          id: courseId,
          majorId: majorId,
          classId: classId,
          typeId: typeId,
          name: courseName,
          introduction,
          criterion: null,
          theoryPeriod: summarizedPeriods.theoryPeriod,
          practicePeriod: summarizedPeriods.practicePeriod,
          courseMatrixVOS,
          position: null,
          // 扩展字段
          teachingClass: courseData.metadata?.teachingClass,
          teachingLocation: courseData.metadata?.teachingLocation,
          teachingTime: courseData.metadata?.teachingTime,
          studentCount,
          credits,
          mainTextbook: courseData.metadata?.mainTextbook,
          referenceResources: courseData.metadata?.referenceResources,
          attendancePolicy: courseData.metadata?.attendancePolicy,
          assignmentPolicy: courseData.metadata?.assignmentPolicy,
          conductRequirements: courseData.metadata?.conductRequirements,
          practiceRequirements: courseData.metadata?.practiceRequirements,
          teamworkRequirements: courseData.metadata?.teamworkRequirements,
          bonusRequirements: courseData.metadata?.bonusRequirements,
          otherSuggestions: courseData.metadata?.otherSuggestions,
          assessmentMethod: courseData.metadata?.assessmentMethod,
          assessmentForm: courseData.metadata?.assessmentForm,
          scoreType: courseData.metadata?.scoreType,
          scoreTable: courseData.metadata?.scoreTable,
          assessmentDescription: courseData.metadata?.assessmentDescription,
          // 开课学期字段
          openingSemesterId: courseData.metadata?.openingSemesterId,
          openingSemesterDisplay: courseData.metadata?.openingSemesterDisplay,
        }
      }

      console.log("[CourseDetail] Saving course data", saveRequest)

      // 调用保存接口
      const response = await api.courseDetail.saveCourseUnit(saveRequest)

      if (response.error !== null) {
        throw new Error(response.error)
      }

      if (!isCurrentCourseSaveContext()) {
        console.warn("[CourseDetail] Course save succeeded after context changed; skipping local synchronization")
        return
      }

      console.log("[CourseDetail] Course save succeeded")

      // 更新本地节点数据
      if (onUpdateNode) {
        onUpdateNode(courseNode.nodeId, courseData as Partial<TreeNode>)
      }

      // 手动保存后刷新详情数据，避免返回详情页显示旧数据
      if (!isAutoSave) {
        const refreshed = await loadCourseDetail({ silent: false })
        if (!refreshed) {
          console.warn("[CourseDetail] Course detail refresh failed after save")
        }
        if (!isCurrentCourseSaveContext()) {
          console.warn("[CourseDetail] Course context changed during post-save refresh; skipping edit-state update")
          return
        }
        setIsEditingCourse(false)
      }
    } catch (error) {
      console.error("[CourseDetail] Course save failed:", error)
      throw error
    }
  }

  const handleStartEditCourse = () => {
    if (!courseEditable) {
      console.warn("[CourseDetail] edit course blocked by permission or ownership")
      return
    }

    setIsEditingCourse(true)
  }

  const handleOpenCourseSyllabus = () => {
    if (!courseEditable) {
      console.warn("[CourseDetail] open course syllabus blocked by permission or ownership")
      return
    }

    setContentView("syllabus")
  }

  const handleDeleteCourse = async () => {
    if (!courseEditable) {
      console.warn("[CourseDetail] delete course blocked by permission or ownership")
      return
    }

    setShowDeleteConfirm(true)
  }

  const handleConfirmDelete = async () => {
    // 参数验证
    if (!selectedSemesterId) {
      showError("学期ID缺失，无法删除", "删除失败")
      return
    }

    if (!courseNodeId) {
      showError("课程单元ID缺失，无法删除", "删除失败")
      return
    }

    setIsDeleting(true)
    try {
      const response = await api.courseDetail.deleteCourse(selectedSemesterId, courseNodeId)

      if (response.error) {
        showError(response.error, "删除课程失败")
        return
      }

      showSuccess("课程已删除", "删除成功")
      setShowDeleteConfirm(false)

      // 重新加载树
      if (onTreeRefresh) {
        await onTreeRefresh()
      }

      // 找到课程所在的专业，关闭详情面板并导航到该专业的课程列表
      if (selectedNodePath && selectedNodePath.length > 0 && onNodeSelect) {
        const majorNode = selectedNodePath.find((node) => node.nodeType === "major")
        if (majorNode) {
          // 先关闭详情面板
          onNodeSelect(null)
          // 使用 setTimeout 保证面板关闭动画完成后再选择专业
          setTimeout(() => {
            onNodeSelect(majorNode)
          }, 300)
        }
      } else {
        // 如果找不到专业，就直接关闭面板
        onNodeSelect(null)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "删除课程失败"
      console.error("[CourseDetail] delete course error:", error)
      showError(message, "删除课程失败")
    } finally {
      setIsDeleting(false)
    }
  }

  // 注册画布数据准备回调到全局 store，供 Header AI 按钮调用
  useEffect(() => {
    if (!courseEditable || !courseDetailData || !courseNodeId) {
      unregisterPrepareCanvasData()
      return
    }

    const prepareCanvasData = async () => {
      const courseId = courseNodeId
      const majorId = courseDetailData.courseDetailData.course.majorId
      const courseCache = getCourseCache(courseNode?.id || "")
      const organizationFromSelectedPath = resolveCourseOrganizationFromSelectedPath({
        selectedNodePath,
        courseNode,
        majorIdFromDetail: majorId,
        majorNameFallback: courseCache?.majorName || courseDetailData.courseNameData.major || "",
      })
      const organizationInfo = organizationFromSelectedPath || resolveCourseOrganizationFromTree({
        treeRoot: treeData,
        courseNode,
        majorIdFromDetail: majorId,
        majorNameFallback: courseCache?.majorName || courseDetailData.courseNameData.major || "",
      })
      const prepareStart = performance.now()
      const matrixFetchStart = performance.now()

      // 并行获取课程矩阵、项目矩阵和专业指标点信息
      let matrixData: MatrixDataForCanvas | undefined
      try {
        const [courseMatrixSeedRes, projectMatrixRes, majorMatrixRes, majorDetailRes, indicatorSupportLevelsRes] = await Promise.all([
          api.matrices.getFilteredCourseMatrix(String(courseId)),
          api.matrices.getProjectMatrixData(String(courseId)),
          api.matrices.getMajorMatrix(String(courseId)),
          majorId
            ? api.tree.getMajorDetail(String(majorId))
            : Promise.resolve({ data: null, error: null, status: 200 }),
          majorId
            ? api.matrices.getCourseIndicatorSupportLevels(String(courseId), String(majorId))
            : Promise.resolve({ data: {}, error: null, status: 200 }),
        ])

        const courseMatrixRes = courseMatrixSeedRes.status === 404
          ? await api.matrices.getCourseMatrix(String(courseId))
          : courseMatrixSeedRes

        const courseMatrixItems = courseMatrixRes.data && Array.isArray(courseMatrixRes.data)
          ? courseMatrixRes.data
          : undefined
        const projectMatrixApiData = projectMatrixRes.data
          ? (projectMatrixRes.data as unknown as ProjectMatrixApiData)
          : undefined
        const indicatorSupportLevels: Record<string, "strong" | "weak"> = indicatorSupportLevelsRes.data || {}
        const supportedIndicatorLevelById = new Map<number, "strong" | "weak">()
        const majorMatrixItems = Array.isArray(majorMatrixRes.data) ? majorMatrixRes.data : []

        console.log("[CourseDetail][Debug] 矩阵原始数据摘要:", {
          courseId: String(courseId),
          majorId: String(majorId || ""),
          courseMatrixCount: courseMatrixItems?.length || 0,
          graduateRequireIds: (courseMatrixItems || []).map((item) => Number(item.graduateRequireId)),
          relates: (courseMatrixItems || []).map((item) => item.relate?.relate),
          majorMatrixCount: majorMatrixItems.length,
          majorMatrixGraduateRequireIds: majorMatrixItems.map((item) => Number(item.graduateRequireId)),
          majorMatrixRelates: majorMatrixItems.map((item) => Number(item.relate)),
        })

        // 主路径：使用专业矩阵中的 graduateRequireId（即指标点ID）识别已建立支撑关系
        majorMatrixItems.forEach((item) => {
          const indicatorId = Number(item.graduateRequireId)
          if (!Number.isFinite(indicatorId) || indicatorId <= 0) return

          const level = Number(item.relate) === 0 ? "strong" : "weak"
          const existing = supportedIndicatorLevelById.get(indicatorId)
          if (level === "strong" || !existing) {
            supportedIndicatorLevelById.set(indicatorId, level)
          }
        })
        const hasLegacySupportKeys = Object.keys(indicatorSupportLevels).length > 0

        // 严格校验：未配置任何毕业要求支撑关系时，禁止进入画布
        if (supportedIndicatorLevelById.size === 0 && !hasLegacySupportKeys) {
          console.warn("[CourseDetail] 当前课程未配置毕业要求支撑关系，阻止进入画布")
          return null
        }

        console.log("[CourseDetail][Debug] 支撑指标点映射(按 indicatorId):", {
          size: supportedIndicatorLevelById.size,
          entries: Array.from(supportedIndicatorLevelById.entries()).map(([indicatorId, supportLevel]) => ({
            indicatorId,
            supportLevel,
          })),
          legacyKeyCount: Object.keys(indicatorSupportLevels).length,
        })

        let graduationSupportData: GraduationSupportData | undefined
        const majorRequirements = majorDetailRes.data?.requiresVOS
        if (Array.isArray(majorRequirements)) {
          console.log("[CourseDetail][Debug] 专业毕业要求摘要:", {
            requirementCount: majorRequirements.length,
            requirements: majorRequirements.map((req: { id?: number; children?: Array<{ id?: number }> }) => ({
              requirementId: Number(req.id) || 0,
              childCount: req.children?.length || 0,
              indicatorIds: (req.children || []).map((child) => Number(child.id)).filter(id => Number.isFinite(id) && id > 0),
            })),
          })
        } else {
          console.log("[CourseDetail][Debug] 专业毕业要求为空或非数组")
        }

        if (Array.isArray(majorRequirements) && majorRequirements.length > 0 && (supportedIndicatorLevelById.size > 0 || hasLegacySupportKeys)) {
          let matchedByIndicatorId = 0
          let matchedByLegacyKey = 0
          let unmatchedCount = 0
          const unmatchedExamples: number[] = []

          const requirements = majorRequirements
            .map((req: { id?: number; description?: string; children?: Array<{ id?: number; description?: string }> }) => ({
              id: Number(req.id) || 0,
              content: req.description || "",
              indicators: (req.children || [])
                .map((indicator, index) => {
                  const requirementId = Number(req.id)
                  const indicatorId = Number(indicator.id)
                  if (!Number.isFinite(requirementId) || requirementId <= 0) return null
                  if (!Number.isFinite(indicatorId) || indicatorId <= 0) return null

                  // 新数据路径：按指标点 ID 直接匹配
                  let supportLevel = supportedIndicatorLevelById.get(indicatorId)
                  let matchedFrom: "indicatorId" | "legacyKey" | "none" = "none"
                  if (supportLevel) {
                    matchedFrom = "indicatorId"
                  }

                  // 旧数据兼容：若未命中，再按 requirementId-indicatorIndex 匹配
                  if (!supportLevel) {
                    const supportKey = `${requirementId}-${index}`
                    supportLevel = indicatorSupportLevels[supportKey]
                    if (supportLevel) {
                      matchedFrom = "legacyKey"
                    }
                  }

                  if (supportLevel !== "strong" && supportLevel !== "weak") {
                    unmatchedCount++
                    if (unmatchedExamples.length < 20) {
                      unmatchedExamples.push(indicatorId)
                    }
                    return null
                  }

                  if (matchedFrom === "indicatorId") {
                    matchedByIndicatorId++
                  } else if (matchedFrom === "legacyKey") {
                    matchedByLegacyKey++
                  }

                  return {
                    id: indicatorId,
                    description: indicator.description || "",
                    supportLevel,
                  }
                })
                .filter((indicator): indicator is { id: number; description: string; supportLevel: "strong" | "weak" } => indicator !== null),
            }))
            .filter((req: { indicators: Array<unknown> }) => req.indicators.length > 0)

          console.log("[CourseDetail][Debug] 指标点匹配结果:", {
            matchedByIndicatorId,
            matchedByLegacyKey,
            unmatchedCount,
            unmatchedExamples,
          })

          if (requirements.length > 0) {
            graduationSupportData = {
              id: "graduation_support_loaded",
              universityId: organizationInfo.universityId,
              universityName: organizationInfo.universityName,
              departmentId: organizationInfo.departmentId,
              departmentName: organizationInfo.departmentName,
              majorId: organizationInfo.majorId,
              majorName: organizationInfo.majorName,
              requirements,
            }

            console.log("[CourseDetail][Debug] 写入画布前专业矩阵数据摘要:", {
              organizationSource: organizationFromSelectedPath ? "selectedNodePath" : "treeTraversalFallback",
              organizationInfo,
              requirementCount: requirements.length,
              indicatorCount: requirements.reduce((sum: number, req: { indicators?: Array<unknown> }) => sum + (req.indicators?.length || 0), 0),
              indicatorsPreview: requirements
                .flatMap((req: { id: number; indicators: Array<{ id: number; supportLevel: "strong" | "weak" }> }) =>
                  req.indicators.map((ind) => ({
                    requirementId: req.id,
                    indicatorId: ind.id,
                    supportLevel: ind.supportLevel,
                  }))
                )
                .slice(0, 20),
            })
          } else {
            console.log("[CourseDetail][Debug] 未生成 graduationSupportData: 匹配后 requirements 为空")
          }
        } else {
          console.log("[CourseDetail][Debug] 跳过生成 graduationSupportData:", {
            hasMajorRequirements: Array.isArray(majorRequirements) && majorRequirements.length > 0,
            supportedIndicatorByIdSize: supportedIndicatorLevelById.size,
            hasLegacySupportKeys,
          })
        }

        const matrixFetchDurationMs = performance.now() - matrixFetchStart

        if (courseMatrixItems || projectMatrixApiData || graduationSupportData) {
          matrixData = { courseMatrixItems, projectMatrixApiData, graduationSupportData }
          console.log("[CourseDetail] 矩阵数据加载完成:", {
            fetchDurationMs: Number(matrixFetchDurationMs.toFixed(1)),
            courseMatrixCount: courseMatrixItems?.length || 0,
            projectCount: projectMatrixApiData?.projects?.length || 0,
            projectRowsCount: projectMatrixApiData?.data?.length || 0,
            ksaCount: projectMatrixApiData?.ksas?.length || 0,
            graduationIndicatorCount: graduationSupportData?.requirements?.reduce((sum, req) => sum + req.indicators.length, 0) || 0,
          })
        } else {
          console.log("[CourseDetail] 矩阵数据为空:", {
            fetchDurationMs: Number(matrixFetchDurationMs.toFixed(1)),
          })
        }
      } catch (error) {
        console.error("[CourseDetail] 加载矩阵数据失败，将继续不带矩阵数据:", error)
      }

      const convertStart = performance.now()
      const canvasData = convertCourseToCanvasComplete(courseDetailData, courseGoals, matrixData)
      const convertDurationMs = performance.now() - convertStart
      const totalDurationMs = performance.now() - prepareStart
      const objectiveCount = (courseGoals || []).reduce((sum, goal) => sum + (goal.children?.length || 0), 0)
      const hitIndicatorCount = matrixData?.graduationSupportData?.requirements?.reduce((sum, req) => sum + req.indicators.length, 0) || 0
      const renderedSupportData = canvasData.elements.find(el => el.type === "graduation_support")?.data as GraduationSupportData | undefined
      const renderedIndicatorCount = renderedSupportData?.requirements?.reduce((sum, req) => sum + req.indicators.length, 0) || 0

      console.log("[CourseDetail] 转换课程数据到画布格式:", {
        convertDurationMs: Number(convertDurationMs.toFixed(1)),
        totalDurationMs: Number(totalDurationMs.toFixed(1)),
        elementsCount: canvasData.elements.length,
        edgesCount: canvasData.edges.length,
        objectiveCount,
        hitIndicatorCount,
        renderedIndicatorCount,
      })

      return canvasData
    }

    registerPrepareCanvasData(prepareCanvasData, String(courseNodeId))

    if (hasLoadedCourseGoals && prefetchedCanvasCourseIdRef.current !== String(courseNodeId)) {
      prefetchedCanvasCourseIdRef.current = String(courseNodeId)
      // 在课程详情页数据完整就绪后仅预热一次，避免重复请求矩阵相关接口
      prefetchCanvasData()
    }

    return () => unregisterPrepareCanvasData()
  }, [
    courseEditable,
    courseDetailData,
    courseGoals,
    hasLoadedCourseGoals,
    courseNodeId,
    courseNode,
    prefetchCanvasData,
    registerPrepareCanvasData,
    selectedNodePath,
    treeData,
    unregisterPrepareCanvasData,
  ])

  if (!courseNode) return null

  const renderCourseEditError = (title: string, description: string) => (
    <div
      className="flex min-h-[500px] items-center justify-center rounded-md border border-border bg-card p-6"
      role="alert"
    >
      <div className="max-w-lg text-center">
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button type="button" variant="outline" onClick={() => setIsEditingCourse(false)}>
            返回课程详情
          </Button>
          <Button type="button" onClick={() => void loadCourseDetail()}>
            重试
          </Button>
        </div>
      </div>
    </div>
  )

  if (isEditingCourse) {
    // 如果courseDetailData已加载，使用其中的majorId；否则等待加载
    if (isLoading) {
      return <LoadingState />
    }
    if (!courseDetailData) {
      const errorDescription =
        typeof courseLoadError === "string" && courseLoadError.trim() !== ""
          ? courseLoadError
          : "无法获取课程详情，请检查网络连接或刷新重试"
      return renderCourseEditError(
        courseLoadError === "该学期无课程数据" ? "该学期无课程数据" : "加载失败",
        errorDescription,
      )
    }

    const serverMajorId = courseDetailData.courseDetailData.course.majorId
    if (!Number.isInteger(serverMajorId) || serverMajorId <= 0) {
      return renderCourseEditError(
        "课程数据错误",
        "课程所属专业 ID 无效，无法进入编辑模式",
      )
    }

    return (
      <AddCourseForm
        majorId={String(serverMajorId)}
        onCancel={() => setIsEditingCourse(false)}
        onSubmit={handleEditCourseFormSubmit}
        initialData={courseNode}
        isEditMode={true}
        enableAutoSaveInEdit={false}
        courseDetailData={courseDetailData}
        validationMode="serverEdit"
      />
    )
  }

  if (isLoading) {
    return <LoadingState variant="card" />
  }

  if (!courseDetailData) {
    return (
      <LoadingState
        variant="card"
        title={courseLoadError === "该学期无课程数据" ? "该学期无课程数据" : "加载失败"}
        description={courseLoadError === "该学期无课程数据" ? "" : (courseLoadError || "无法获取课程详情，请检查网络连接或刷新重试")}
      />
    )
  }

  const courseNameData = courseDetailData.courseNameData
  const courseDetailInfo = courseDetailData.courseDetailData
  const collegeId = courseNameData.college.id
  const createTime = courseDetailInfo.course.createTime
  const majorId = courseDetailInfo.course.majorId
  const courseCache = getCourseCache(courseNode.id || '')
  const instructorNames = courseCache?.instructors && courseCache.instructors.length > 0 ? courseCache.instructors : ["未设置"]
  const organizationFromSelectedPath = resolveCourseOrganizationFromSelectedPath({
    selectedNodePath,
    courseNode,
    majorIdFromDetail: majorId,
    majorNameFallback: courseCache?.majorName || courseNameData.major || "",
  })
  const organizationInfo = organizationFromSelectedPath || resolveCourseOrganizationFromTree({
    treeRoot: treeData,
    courseNode,
    majorIdFromDetail: majorId,
    majorNameFallback: courseCache?.majorName || courseNameData.major || "",
  })

  if (contentView === "syllabus") {
    return (
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-md border border-border bg-card">
        <CourseSyllabusPreview
          courseId={Number(courseNode.id)}
          courseName={courseNameData.name}
          instructorNames={instructorNames}
          departmentName={organizationInfo.departmentName || courseNameData.department?.name || courseNameData.college?.name || ""}
          courseDetail={courseDetailInfo.course}
          onBack={() => setContentView("detail")}
        />
      </div>
    )
  }

  // 从课程详情中获取专业名称，优先从缓存获取
  const majorName = courseCache?.majorName || courseNameData.major || "未设置"

  // 获取讲师数组 - 从缓存中读取
  const getInstructors = () => {
    return instructorNames
  }

  // 判断讲师是否已设置
  const isInstructorSet = () => {
    return courseCache?.instructors && courseCache.instructors.length > 0
  }

  // 如果正在编辑教学目标，显示TeachingObjectivesEditor
  if (isEditingTeachingObjectives) {
    return (
        <TeachingObjectivesEditor
          isOpen={true}
          onClose={() => {
            void loadCourseGoals({ refreshMatrix: true })
            setIsEditingTeachingObjectives(false)
            setActiveTab("matrix")
          }}
        courseGoals={courseGoals}
        node={courseNode}
        majorId={majorId}
        majorIndicators={teachingObjectiveFilterData.majorIndicators}
        teachingObjectiveIndicatorMap={teachingObjectiveFilterData.teachingObjectiveIndicatorMap}
        isLoadingMajorIndicators={teachingObjectiveFilterData.isLoadingMajorIndicators}
        isLoadingTeachingObjectiveIndicators={teachingObjectiveFilterData.isLoadingTeachingObjectiveIndicators}
      />
    )
  }

  return (
    <>
      <div
        className={cn(
          "rounded-md border border-border bg-card overflow-hidden",
          activeTab === "resources" &&
            "has-[[data-resource-view=list]]:flex has-[[data-resource-view=list]]:h-full has-[[data-resource-view=list]]:min-h-0 has-[[data-resource-view=list]]:flex-col",
        )}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-border bg-card px-6 py-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="truncate text-xl font-semibold leading-tight text-foreground">
                    {courseNameData.name}
                  </h2>
                  <div className="flex flex-wrap gap-1 items-center">
                    {getInstructors().map((instructor, index) => (
                      <div
                        key={index}
                        className={cn(
                          "flex items-center gap-1 px-1.5 py-0.5 rounded-[3px] border text-[11.5px]",
                          isInstructorSet()
                            ? "bg-primary border-primary"
                            : "bg-muted border-muted-foreground/30",
                        )}
                      >
                        <User className={cn(
                          "w-3 h-3",
                          isInstructorSet() ? "text-white" : "text-muted-foreground",
                        )} />
                        <span className={cn(
                          "font-medium",
                          isInstructorSet() ? "text-white" : "text-muted-foreground",
                        )}>
                          {instructor}
                        </span>
                      </div>
                    ))}
                    {majorName && (
                      <Badge variant="secondary" className="rounded-[3px] px-2 py-0.5 text-[11.5px] w-fit">@{majorName}</Badge>
                    )}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {courseNameData.department?.name && (
                  <Badge variant="outline" className="rounded-[3px] text-[11.5px]">{courseNameData.department.name}</Badge>
                )}
                {courseNameData.college?.name && (
                  <Badge variant="outline" className="rounded-[3px] text-[11.5px]">
                    <Calendar className="w-3 h-3 mr-1" />
                    {courseNameData.college.name}
                  </Badge>
                )}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
              {numericCourseId > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setShowEditHistory(true)}
                  className="h-[30px] gap-2 px-3 whitespace-nowrap hover:bg-accent"
                  title="查看课程修改记录"
                >
                  <History className="w-4 h-4 text-primary" />
                  <span className="text-primary font-medium">修改记录</span>
                </Button>
              )}
              {onUpdateNode && courseEditable && (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleStartEditCourse}
                    className="h-[30px] gap-2 px-3 whitespace-nowrap hover:bg-accent"
                    title="编辑课程"
                  >
                    <Pencil className="w-4 h-4 text-primary" />
                    <span className="text-primary font-medium">编辑课程</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleDeleteCourse}
                    disabled={isDeleting}
                    className="h-[30px] gap-2 px-3 whitespace-nowrap hover:bg-destructive/10"
                    title="删除课程"
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                    <span className="text-destructive font-medium">删除课程</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>

        {numericCourseId > 0 && (
          <EditHistoryDialog
            open={showEditHistory}
            onOpenChange={setShowEditHistory}
            courseId={numericCourseId}
            courseName={courseNameData.name}
          />
        )}

        {/* Content */}
        <div
          className={cn(
            activeTab === "resources" &&
              "has-[[data-resource-view=list]]:flex has-[[data-resource-view=list]]:min-h-0 has-[[data-resource-view=list]]:flex-1 has-[[data-resource-view=list]]:flex-col",
          )}
        >
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className={cn(
              "w-full",
              activeTab === "resources" &&
                "has-[[data-resource-view=list]]:min-h-0 has-[[data-resource-view=list]]:flex-1",
            )}
          >
            <TabsList className="w-full h-10 shrink-0 bg-secondary/50 border-b border-border rounded-none p-0">
              <TabsTrigger value="info" className="flex-1 cursor-pointer hover:bg-accent hover:text-primary data-[state=active]:text-primary transition-colors"><Info className="h-4 w-4 text-primary" />课程信息</TabsTrigger>
              <TabsTrigger value="resources" className="flex-1 cursor-pointer hover:bg-accent hover:text-primary data-[state=active]:text-primary transition-colors"><FolderOpen className="h-4 w-4 text-primary" />课程资源</TabsTrigger>
              <TabsTrigger value="matrix" className="flex-1 cursor-pointer hover:bg-accent hover:text-primary data-[state=active]:text-primary transition-colors"><Grid3x3 className="h-4 w-4 text-primary" />矩阵管理</TabsTrigger>
              <TabsTrigger value="supervision" className="flex-1 cursor-pointer hover:bg-accent hover:text-primary data-[state=active]:text-primary transition-colors"><ClipboardCheck className="h-4 w-4 text-primary" />质量评价</TabsTrigger>
            </TabsList>

            <TabsContent value="info" className="space-y-6 mt-4 px-6">
              <CourseBasicInfo
                name={courseNameData.name}
                courseDetail={courseDetailInfo.course}
                courseNameData={courseNameData}
                createTime={createTime}
                semesterDisplay={semesterDisplay}
                courseEditable={courseEditable}
                onOpenCourseSyllabus={handleOpenCourseSyllabus}
              />

              <Accordion type="multiple" className="space-y-4 pb-4">
                {courseGoals && courseGoals.length > 0 && (
                  <CourseGoals courseGoals={courseGoals} />
                )}

                {courseDetailInfo.pointksa.points && courseDetailInfo.pointksa.points.length > 0 && (
                  <CoursePoints objectives={courseDetailInfo.pointksa.points} />
                )}

                {courseDetailInfo.pointksa.ksas && courseDetailInfo.pointksa.ksas.length > 0 && (
                  <CourseKsa coursePoints={courseDetailInfo.pointksa.ksas} />
                )}

                {courseDetailInfo.course.courseMatrixVOS && courseDetailInfo.course.courseMatrixVOS.length > 0 && (
                  <CourseChapters chapters={courseDetailInfo.course.courseMatrixVOS} ksas={courseDetailInfo.pointksa.ksas} />
                )}
              </Accordion>
            </TabsContent>

            <TabsContent
              value="resources"
              className="space-y-4 mt-4 px-6 data-[state=active]:has-[[data-resource-view=list]]:flex data-[state=active]:has-[[data-resource-view=list]]:min-h-0 data-[state=active]:has-[[data-resource-view=list]]:flex-col"
            >
              <CourseResources nodeId={courseNode.id || courseNode.nodeId} courseEditable={courseEditable} />
            </TabsContent>

            <TabsContent value="matrix" className="space-y-4 mt-2 px-6">
              <CourseThreeLevelMatrix
                node={courseNode}
                onUpdateNode={onUpdateNode}
                treeData={treeData}
                majorId={majorId}
                refreshToken={matrixRefreshToken}
                courseEditable={courseEditable}
                onEditTeachingObjectives={(filterData) => {
                  setTeachingObjectiveFilterData(filterData)
                  setIsEditingTeachingObjectives(true)
                }}
                activeMatrixTab={activeMatrixTab}
                onActiveMatrixTabChange={setActiveMatrixTab}
              />
            </TabsContent>

            <TabsContent value="supervision" className="space-y-4 mt-4 px-6">
              <CourseSupervision courseId={courseNode.id || courseNode.nodeId} collegeId={collegeId} semesterId={selectedSemesterId} />
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* 删除课程确认对话框 */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>删除课程</AlertDialogTitle>
            <AlertDialogDescription>
              您确定要删除课程"<span className="font-semibold text-foreground">{courseDetailData?.courseNameData?.name || "未命名"}</span>"吗？删除后可以在该专业的课程管理回收站里恢复。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>
              取消
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? "删除中..." : "确认删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
