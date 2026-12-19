import { StorageAdapter } from "./storage-adapter"
import { HttpAdapter } from "./http-adapter"
import type { ApiResponse } from "./types"

// 课程矩阵中的单个课点项
export interface CourseMatrixItem {
  id: number
  courseUnitId: number
  projectId: number
  graduateRequireId: number
  point: {
    id: number
    title: string
    description: string
  }
  relate: {
    name: string
    code: string
    relate: number
  }
  study: string
  teach: string
  product: string
  week: string
  period?: string
  theoryPeriod?: string
  practicePeriod?: string
}

// 课程矩阵章节项目信息
export interface CourseMatrixProject {
  id: number
  uniqueCode?: string
  courseUnitId: number
  name: string
  product?: string
  theoryPeriod: string
  practicePeriod: string
  indexNo?: number | null
}

// 课程矩阵保存请求体（按章节组织）
export interface CourseMatrixSavePayload {
  project: CourseMatrixProject
  data: CourseMatrixItem[]
}

// 课程矩阵API响应
export interface CourseMatrixResponse {
  code: string
  message: string
  data: CourseMatrixItem[]
  success: boolean
}

export interface CourseMatrix {
  objectives: any[]
  coursePoints: any[]
  matrix: Record<string, any>
}

export interface ProjectMatrix {
  teachingObjectives: any[]
  chapters: any[]
  coursePoints: any[]
  matrix: Record<string, any>
}

interface MatrixPointRef {
  id: number
  title: string
  description?: string
}

interface MatrixRelateRef {
  name?: string
  code?: string
  relate: number
}

interface MatrixKsaRef {
  id: number
  majorId: number
  courseUnitId: number
  title: string
  description?: string
  level: number
}

interface ProjectMatrixEntry {
  courseMatrix: {
    id: number
    courseUnitId: number
    projectId: number
    graduateRequireId: number
    point?: MatrixPointRef
    relate?: MatrixRelateRef
    study?: string
    teach?: string
    product?: string
    week?: string
    period?: string
    theoryPeriod?: string
    practicePeriod?: string
    valid?: boolean
  }
  projectMatrices?: Array<{
    id: number
    projectMatrixId: number
    taskGoalId: number
    ksa?: MatrixKsaRef
    relate?: MatrixRelateRef
    valid?: boolean
  }>
}

export interface ProjectMatrixSaveItem extends ProjectMatrixEntry {
  courseMatrix: ProjectMatrixEntry["courseMatrix"] & {
    relate?: {
      name: string
      code: string
      relate: number
    }
  }
  projectMatrices?: Array<{
    id: number
    projectMatrixId: number
    taskGoalId: number
    ksa?: MatrixKsaRef
    relate?: {
      name: string
      code: string
      relate: number
    }
    valid?: boolean
  }>
}

export interface MajorMatrixData {
  courseId: string
  majorId: string
  requiresVOS: any[]
  matrixSupportLevels: Record<string, string>
}

export interface IndicatorCourseSupport {
  courseId: string
  courseName: string
  supportLevel: "strong" | "weak"
}

export interface MajorIndicatorCourseSupports {
  majorId: string
  supports: Record<string, IndicatorCourseSupport[]>
}

export interface ProjectMatrixDataResponse {
  code: string
  message: string
  data: {
    courseId: number
    projects: Array<{
      project: {
        id: number
        uniqueCode: string
        courseUnitId: number
        name: string
        product: string
        theoryPeriod: string
        practicePeriod: string
        indexNo: number
      }
      goals: Array<{
        id: number
        projectId: number
        description: string
        product: string
      }>
    }>
    ksas: Array<{
      id: number
      majorId: number
      courseUnitId: number
      title: string
      description: string
      level: number
    }>
    relates: Array<{
      name: string
      code: string
      relate: number
    }>
    data: ProjectMatrixEntry[]
  }
}

export interface KsaListResponse {
  code: string
  message: string
  data: Array<{
    id: number
    majorId: number
    courseUnitId: number
    title: string
    description: string
    level: number
  }>
}

export interface ClearCourseMatrixResult {
  deletedCourseMatrices: number
  deletedPointMatrices: number
}

// 专业矩阵项响应接口
export interface MajorMatrixItemResponse {
  id: number
  majorId: number
  courseUnitId: number
  courseUnitName: string
  graduateRequireId: number
  relate: number // 0=强支撑, 1=弱支撑
}

export interface MajorMatrixResponse {
  code: string
  message: string
  data: MajorMatrixItemResponse[]
  success: boolean
}

export interface MajorMatrixCourseGroup {
  courseId: number
  courseName: string
  matrixItems: MajorMatrixItemResponse[]
}

export class MatrixApi {
  private storage = new StorageAdapter()
  private http = new HttpAdapter()

  private async runHttp<T, R = T | null>(
    tag: string,
    errorPrefix: string,
    request: () => Promise<ApiResponse<T | null>>,
    options?: {
      onErrorData?: R
      transform?: (data: T | null) => R
    },
  ): Promise<ApiResponse<R>> {
    try {
      const response = await request()
      if (response.error) {
        console.error(`[${tag}] request failed:`, response.error)
        return {
          data: (options && "onErrorData" in options ? options.onErrorData : null) as R,
          error: response.error,
          status: response.status ?? 500,
        }
      }

      const data = options?.transform
        ? options.transform(response.data)
        : (response.data as unknown as R)
      return {
        data,
        error: null,
        status: 200,
      }
    } catch (error) {
      console.error(`[${tag}] exception:`, error)
      return {
        data: (options && "onErrorData" in options ? options.onErrorData : null) as R,
        error: `${errorPrefix}: ${error instanceof Error ? error.message : String(error)}`,
        status: 500,
      }
    }
  }

  async getCourseMatrix(courseId: string): Promise<ApiResponse<CourseMatrixItem[] | null>> {
    const endpoint = `/api/matrix/coursematrix?courseId=${courseId}`
    return this.runHttp<CourseMatrixItem[], CourseMatrixItem[] | null>(
      "getCourseMatrix",
      "获取课程矩阵失败",
      () => this.http.get<CourseMatrixItem[]>(endpoint),
      { transform: (data) => (Array.isArray(data) ? data : []) },
    )
  }

  async getFilteredCourseMatrix(courseId: string): Promise<ApiResponse<CourseMatrixItem[] | null>> {
    const endpoint = `/api/v5/matrix/course-matrix/${courseId}`
    return this.runHttp<CourseMatrixItem[], CourseMatrixItem[] | null>(
      "getFilteredCourseMatrix",
      "获取过滤后的课程矩阵失败",
      () => this.http.get<CourseMatrixItem[]>(endpoint),
      { transform: (data) => (Array.isArray(data) ? data : []) },
    )
  }

  async updateCourseMatrix(courseId: string, matrix: CourseMatrixSavePayload[]): Promise<ApiResponse<any>> {
    console.log("[updateCourseMatrix] courseId:", courseId, "chapters:", matrix.length)
    return this.runHttp<any, any>(
      "updateCourseMatrix",
      "保存课程矩阵失败",
      () => this.http.post<any>("/api/matrix/updatecoursematrix", matrix),
    )
  }

  async clearCourseMatrix(courseId: string): Promise<ApiResponse<ClearCourseMatrixResult | null>> {
    return this.runHttp<ClearCourseMatrixResult>(
      "clearCourseMatrix",
      "清空课程矩阵失败",
      () => this.http.delete<ClearCourseMatrixResult>(`/api/v5/matrix/course-matrix/${courseId}`),
      { transform: (data) => (data === undefined ? null : data) },
    )
  }

  async getProjectMatrix(courseId: string): Promise<ApiResponse<ProjectMatrix>> {
    const response = await this.storage.get<ProjectMatrix>(`projectMatrix-${courseId}`)
    return {
      data: response.data ?? null,
      error: response.error,
      status: response.status,
    }
  }

  async updateProjectMatrix(courseId: string, matrix: ProjectMatrix): Promise<ApiResponse<ProjectMatrix>> {
    const response = await this.storage.set(`projectMatrix-${courseId}`, matrix)
    return {
      data: response.data ?? null,
      error: response.error,
      status: response.status,
    }
  }

  async getCourseMajorMatrix(courseId: string, majorId: string): Promise<ApiResponse<MajorMatrixData>> {
    try {
      const data: MajorMatrixData = {
        courseId,
        majorId,
        requiresVOS: [],
        matrixSupportLevels: {},
      }
      const savedLevels = await this.storage.get<Record<string, string>>(
        `courseMajorMatrix-${courseId}-${majorId}`,
      )
      if (savedLevels.data) {
        data.matrixSupportLevels = savedLevels.data
      }
      return { data, error: null, status: 200 }
    } catch (error) {
      return {
        data: null,
        error: `获取专业矩阵数据失败: ${error instanceof Error ? error.message : String(error)}`,
        status: 500,
      }
    }
  }

  async updateCourseMajorMatrix(
    courseId: string,
    majorId: string,
    matrixSupportLevels: Record<string, string>,
  ): Promise<ApiResponse<MajorMatrixData>> {
    try {
      await this.storage.set(`courseMajorMatrix-${courseId}-${majorId}`, matrixSupportLevels)
      return {
        data: { courseId, majorId, requiresVOS: [], matrixSupportLevels },
        error: null,
        status: 200,
      }
    } catch (error) {
      return {
        data: null,
        error: `保存专业矩阵数据失败: ${error instanceof Error ? error.message : String(error)}`,
        status: 500,
      }
    }
  }

  async getMajorIndicatorCourseSupports(majorId: string): Promise<ApiResponse<MajorIndicatorCourseSupports>> {
    return { data: { majorId, supports: {} }, error: null, status: 200 }
  }

  async updateMajorIndicatorCourseSupports(
    majorId: string,
    supports: Record<string, IndicatorCourseSupport[]>,
  ): Promise<ApiResponse<MajorIndicatorCourseSupports>> {
    return { data: { majorId, supports }, error: null, status: 200 }
  }

  async updateCourseTeachingObjectiveIndicators(
    courseId: string,
    majorId: string,
    objectiveIndicatorMap: Record<string, string[]>,
  ): Promise<ApiResponse<any>> {
    return { data: { courseId, majorId, objectiveIndicatorMap }, error: null, status: 200 }
  }

  async getCourseTeachingObjectiveIndicators(
    _courseId: string,
    _majorId: string,
  ): Promise<ApiResponse<Record<string, string[]>>> {
    void _courseId
    void _majorId
    return { data: {}, error: null, status: 200 }
  }

  async getCourseIndicatorSupports(
    _courseId: string,
    _majorId: string,
  ): Promise<ApiResponse<string[]>> {
    void _courseId
    void _majorId
    return { data: [], error: null, status: 200 }
  }

  async getCourseIndicatorSupportLevels(
    _courseId: string,
    _majorId: string,
  ): Promise<ApiResponse<Record<string, "strong" | "weak">>> {
    void _courseId
    void _majorId
    return { data: {}, error: null, status: 200 }
  }

  async getProjectMatrixData(courseId: string): Promise<ApiResponse<ProjectMatrixDataResponse>> {
    return this.runHttp<ProjectMatrixDataResponse, ProjectMatrixDataResponse>(
      "getProjectMatrixData",
      "获取项目矩阵数据失败",
      () => this.http.get<ProjectMatrixDataResponse>(`/api/v4/webpage/triplematrix/projectmatrixdata?courseId=${courseId}`),
    )
  }

  async updateProjectMatrixData(data: ProjectMatrixSaveItem[]): Promise<ApiResponse<any>> {
    console.log("[updateProjectMatrixData] count:", data.length)
    return this.runHttp<any, any>(
      "updateProjectMatrixData",
      "保存项目矩阵失败",
      () => this.http.post<any>("/api/matrix/updateprojectmatrix", data),
    )
  }

  async getKsaList(majorId: string, courseId: string): Promise<ApiResponse<KsaListResponse>> {
    return this.runHttp<KsaListResponse, KsaListResponse>(
      "getKsaList",
      "获取KSA列表失败",
      () => this.http.get<KsaListResponse>(`/api/major/v2.0/ksalist?majorid=${majorId}&courseid=${courseId}`),
    )
  }

  // 规则: id=0 为新增, id>0 为更新, id<0 为删除（取原 id 的负值）
  async saveKsaList(params: {
    majorId: number
    courseId: number
    ksas: Array<{
      id: number
      title: string
      description: string
      level: number
    }>
    upload?: boolean
  }): Promise<ApiResponse<any>> {
    return this.runHttp<any, any>(
      "saveKsaList",
      "保存KSA列表失败",
      () => this.http.post<any>("/api/major/v2.0/saveksa", params),
    )
  }

  async getMajorMatrixAll(majorId: string): Promise<ApiResponse<MajorMatrixCourseGroup[]>> {
    return this.runHttp<MajorMatrixCourseGroup[], MajorMatrixCourseGroup[]>(
      "getMajorMatrixAll",
      "获取专业完整矩阵失败",
      () => this.http.get<MajorMatrixCourseGroup[]>(`/api/v5/matrix/majormatrix/${majorId}`),
      { onErrorData: [], transform: (data) => data || [] },
    )
  }

  async getMajorMatrix(courseId: string): Promise<ApiResponse<MajorMatrixItemResponse[]>> {
    return this.runHttp<MajorMatrixItemResponse[], MajorMatrixItemResponse[]>(
      "getMajorMatrix",
      "获取专业矩阵失败",
      () => this.http.get<MajorMatrixItemResponse[]>(`/api/matrix/majormatrix?courseId=${courseId}`),
      { onErrorData: [], transform: (data) => data || [] },
    )
  }

  async updateMajorMatrix(courseId: string, data: MajorMatrixItemResponse[]): Promise<ApiResponse<any>> {
    console.log("[updateMajorMatrix] courseId:", courseId, "count:", data.length)
    return this.runHttp<any, any>(
      "updateMajorMatrix",
      "保存专业矩阵失败",
      () => this.http.post<any>("/api/matrix/updatemajormatrix", data),
    )
  }
}
