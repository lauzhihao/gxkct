import { buildApiUrl } from "@/lib/api"
import { getStoredAuthToken } from "@/lib/api/auth-config"
import type {
  AdditionalInfoResponse,
  GraduateRequireNode,
  MajorMatrixItem,
  PointMatrixItem,
  ProjectListItem,
  ProjectMatrixItem,
  TaskGoalGroup,
} from "./types"

function createHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extra,
  }
  const authToken = getStoredAuthToken()
  if (authToken) {
    headers.authToken = authToken
  }
  return headers
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  const payload = await response.json() as unknown

  if (payload && typeof payload === "object" && "code" in payload) {
    const wrappedPayload = payload as { code?: string | number; data?: unknown; message?: string }
    if (String(wrappedPayload.code) !== "0") {
      throw new Error(wrappedPayload.message || "API request failed")
    }
    return wrappedPayload.data as T
  }

  return payload as T
}

function withQuery(endpoint: string, params: Record<string, string | number | boolean>): string {
  const url = new URL(buildApiUrl(endpoint), typeof window !== "undefined" ? window.location.origin : "http://localhost")
  Object.entries(params).forEach(([key, value]) => {
    url.searchParams.set(key, String(value))
  })
  const cleanPath = url.pathname + (url.search ? url.search : "")
  if (url.origin === "http://localhost") {
    return cleanPath
  }
  return url.toString()
}

function getReport<T>(endpoint: string, courseId?: number): Promise<T> {
  const url = courseId !== undefined
    ? withQuery(endpoint, { courseid: courseId })
    : buildApiUrl(endpoint)
  return requestJson<T>(url, {
    method: "GET",
    headers: createHeaders(),
  })
}

export const getCourseIntro = (courseId: number): Promise<string> =>
  getReport<string>("/api/beginreport/getcourseintro", courseId)

export const getAdditionalInfo = (courseId: number): Promise<AdditionalInfoResponse> =>
  getReport<AdditionalInfoResponse>("/api/beginreport/getadditionalinfo", courseId)

export const getGraduateRequires = (courseId: number): Promise<GraduateRequireNode[]> =>
  getReport<GraduateRequireNode[]>("/api/beginreport/getrequires", courseId)

export const getMajorMatrix = (courseId: number): Promise<MajorMatrixItem[]> =>
  getReport<MajorMatrixItem[]>("/api/beginreport/getmajormatrix", courseId)

export const getProjectList = (courseId: number): Promise<ProjectListItem[]> =>
  getReport<ProjectListItem[]>("/api/beginreport/projects", courseId)

export async function getProjectMatrix(courseId: number): Promise<ProjectMatrixItem[]> {
  return requestJson<ProjectMatrixItem[]>(buildApiUrl(`/api/v5/matrix/project-matrix/${courseId}`), {
    method: "GET",
    headers: createHeaders(),
  })
}

export const getCourseMatrixGoals = (courseId: number): Promise<GraduateRequireNode[]> =>
  getReport<GraduateRequireNode[]>(`/api/v5/matrix/course-goals/${courseId}`)

export const getCourseMatrixItems = (courseId: number): Promise<ProjectMatrixItem[]> =>
  getReport<ProjectMatrixItem[]>(`/api/v5/matrix/course-matrix/${courseId}`)

export const getPointMatrix = (courseId: number): Promise<PointMatrixItem[]> =>
  getReport<PointMatrixItem[]>("/api/beginreport/getpointmatrix", courseId)

export const getTaskGoal = (courseId: number): Promise<TaskGoalGroup[]> =>
  getReport<TaskGoalGroup[]>("/api/beginreport/gettaskgoal", courseId)

export interface SaveAdditionalInfoPayload {
  id: number
  courseUnitId: number
  score: string
  year: string
  yearPeriod: string
  lecturer: string
  phone: string
  email: string
  department: string
  classname: string
  students: string
  classroom: string
  schedule: unknown
  textbooks: string
  textreferences: string
  attend: string
  assignment: string
  criterion: string
  practice: string
  textgroup: string
  paper: string
  others: string
  examtype: number
  examway: string
  examdetail: string
  exampercent: unknown
}

export async function saveAdditionalInfo(payload: SaveAdditionalInfoPayload): Promise<unknown> {
  return requestJson<unknown>(buildApiUrl("/api/beginreport/saveadditionalinfo"), {
    method: "POST",
    headers: createHeaders(),
    body: JSON.stringify(payload),
  })
}

export async function exportReport(courseId: number): Promise<Response> {
  const url = withQuery(`/api/v5/courses/${courseId}/syllabus/export-docx`, {})
  const response = await fetch(url, {
    method: "GET",
    headers: createHeaders(),
  })
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }
  return response
}
