import type { ApiResponse } from "./types"
import { StorageAdapter } from "./storage-adapter"

export interface CourseNameData {
  id: number
  name: string
  major: string
  department: {
    id: number
    collegeId: number
    name: string
    type: null | string
  }
  college: {
    id: number
    name: string
    image: string
    collegeType: null | string
  }
}

export interface CourseMatrixVO {
  id?: number
  courseUnitId?: number
  courseClassId?: number
  courseTypeId?: number
  name?: string
  title?: string
  chapterName?: string
  theoryPeriod?: number | string | null
  practicePeriod?: number | string | null
  ksaIds?: number[]
  [key: string]: unknown
}

export interface CourseDetailExtendedFields {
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
  scoreTable?: any
  assessmentDescription?: string
}

export interface CourseDetailData {
  course: {
    id: number
    majorId: number
    classId: number
    typeId: number
    name: string
    position: null | string
    introduction: null | string
    criterion: null | string
    theoryPeriod: number
    practicePeriod: number
    courseMatrixVOS: CourseMatrixVO[]
    createTime: string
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
    scoreTable?: any
    assessmentDescription?: string
    openingSemesterId?: number
    openingSemesterDisplay?: string
  }
  pointksa: {
    points: any[]
    ksas: any[]
  }
}

export interface CombinedCourseDetail {
  courseNameData: CourseNameData
  courseDetailData: CourseDetailData
}

export interface MajorDetailData {
  id: number
  name: string
  majorLevel: string
  majorClass: string
  feature: string
  careerLevel: string
  demandType: string
  demandArea: string
  position: string
  requiresVOS: Array<{
    id: number
    description: string
    children: Array<{
      id: number
      description: string
      children: null
    }>
  }>
}

export interface SaveCourseUnitRequest {
  manage?: {
    id: number
    collegeId: number
    permissionId: number
    relativeId: number
  }
  current?: {
    id: number
    userId: number
    permissionId: number
    relativeId: number
    department: {
      id: number
      collegeId: number
      name: string
      type: null | string
    }
    college: {
      id: number
      name: string
      image: string
      collegeType: null | string
    }
    multiple: boolean
  }
  course: {
    id: number
    majorId: number
    classId: number
    typeId: number
    name: string
    introduction: string | null
    criterion: string | null
    theoryPeriod: number
    practicePeriod: number
    courseMatrixVOS: CourseMatrixVO[]
    position: string | null
    openingSemesterId?: number | null
    openingSemesterDisplay?: string | null
  } & CourseDetailExtendedFields
}

export interface UpdateCourseSettingsRequest {
  courseId: number
  name?: string
  teacherIds?: number[]
}

export interface DeletedSemesterCourse {
  id: number
  semesterId: number
  majorId: number
  courseUnitId: number
  updateTime?: string | null
  courseName?: string | null
}

export class CourseDetailApi {
  private storage = new StorageAdapter()

  private async runStorage<T, R = T>(
    tag: string,
    request: () => Promise<ApiResponse<T | null>>,
    options?: {
      requireData?: boolean
      missingError?: string
      transform?: (data: T | null) => R
    },
  ): Promise<ApiResponse<R>> {
    try {
      const response = await request()
      if (response.error || (options?.requireData && !response.data)) {
        console.error(`[CourseDetailApi] ${tag} failed:`, response.error)
        return {
          data: null,
          error: response.error || options?.missingError || "请求失败",
          status: response.status,
        }
      }
      const data = options?.transform
        ? options.transform(response.data)
        : (response.data as unknown as R)
      return { data, error: null, status: 200 }
    } catch (error) {
      console.error(`[CourseDetailApi] ${tag} exception:`, error)
      return {
        data: null,
        error: error instanceof Error ? error.message : String(error),
        status: 500,
      }
    }
  }

  async getCourseDetail(courseId: string, semesterId?: number | null): Promise<ApiResponse<CombinedCourseDetail>> {
    const numCourseId = parseInt(courseId, 10)
    if (isNaN(numCourseId)) {
      console.error(`[CourseDetailApi] invalid courseId: ${courseId}`)
      return { data: null, error: "无效的课程ID", status: 400 }
    }

    const queryParams = new URLSearchParams()
    queryParams.set("courseid", courseId)
    if (typeof semesterId === "number" && Number.isFinite(semesterId)) {
      queryParams.set("semesterId", String(semesterId))
    }

    try {
      const response = await this.storage.getFromApi<CourseDetailData>(
        `/api/major/v2.0/courseunitdetail?${queryParams.toString()}`,
      )
      if (response.error || !response.data) {
        console.error("[CourseDetailApi] getCourseDetail failed:", response.error)
        return { data: null, error: response.error || "获取课程详情失败", status: response.status }
      }

      const courseDetailData = response.data
      if (!courseDetailData?.course || typeof courseDetailData.course !== "object") {
        return { data: null, error: "该学期无课程数据", status: 404 }
      }

      const rawCourse = courseDetailData.course as unknown as Record<string, unknown>
      if (Object.keys(rawCourse).length === 0 || typeof rawCourse.id !== "number" || typeof rawCourse.name !== "string") {
        return { data: null, error: "该学期无课程数据", status: 404 }
      }

      const courseNameData: CourseNameData = {
        id: courseDetailData.course.id,
        name: courseDetailData.course.name,
        major: "",
        department: { id: 0, collegeId: 0, name: "", type: null },
        college: { id: 0, name: "", image: "", collegeType: null },
      }
      return { data: { courseNameData, courseDetailData }, error: null, status: 200 }
    } catch (error) {
      console.error("[CourseDetailApi] getCourseDetail exception:", error)
      return { data: null, error: String(error), status: 500 }
    }
  }

  /** course.id = 0 for create, course.id > 0 for update */
  async saveCourseUnit(data: SaveCourseUnitRequest): Promise<ApiResponse<any>> {
    return this.runStorage("saveCourseUnit", () => this.storage.postToApi<any>("/api/v5/matrix/courses", data))
  }

  /** @deprecated use saveCourseUnit (v5 API) */
  async createCourse(data: SaveCourseUnitRequest): Promise<ApiResponse<any>> {
    return this.saveCourseUnit(data)
  }

  async updateCourseSettings(data: UpdateCourseSettingsRequest): Promise<ApiResponse<unknown>> {
    return this.runStorage("updateCourseSettings", async () => {
      if (!Number.isFinite(data.courseId) || data.courseId <= 0) {
        throw new Error("课程ID无效")
      }
      if (data.name !== undefined && data.name.trim().length === 0) {
        throw new Error("课程名称不能为空")
      }
      if (data.teacherIds !== undefined && (!Array.isArray(data.teacherIds) || data.teacherIds.length === 0)) {
        throw new Error("任课老师不能为空")
      }
      if (data.name === undefined && data.teacherIds === undefined) {
        throw new Error("没有需要保存的课程设置")
      }

      const payload: { courseId: number; name?: string; teacherIds?: number[] } = {
        courseId: data.courseId,
      }
      if (data.name !== undefined) payload.name = data.name.trim()
      if (data.teacherIds !== undefined) payload.teacherIds = data.teacherIds

      return this.storage.putToApi<unknown>("/api/v5/tree/course", payload)
    })
  }

  async getMajorDetail(majorId: string | number): Promise<ApiResponse<MajorDetailData>> {
    return this.runStorage(
      "getMajorDetail",
      () => this.storage.getFromApi<MajorDetailData>(`/api/major/v2.0/detail?majorid=${majorId}`),
      { requireData: true, missingError: "获取专业详情失败" },
    )
  }

  async deleteCourse(
    semesterId: number | string | null | undefined,
    courseUnitId: number | string | null | undefined,
  ): Promise<ApiResponse<any>> {
    return this.runStorage("deleteCourse", async () => {
      if (!semesterId) throw new Error("学期ID不能为空")
      if (!courseUnitId) throw new Error("课程单元ID不能为空")
      return this.storage.deleteFromApi<any>(`/api/v5/matrix/semesters/${semesterId}/courses/${courseUnitId}`)
    })
  }

  async listDeletedCourses(semesterId: number, majorId: number): Promise<ApiResponse<DeletedSemesterCourse[] | null>> {
    return this.runStorage<DeletedSemesterCourse[], DeletedSemesterCourse[] | null>(
      "listDeletedCourses",
      () => this.storage.getFromApi<DeletedSemesterCourse[]>(
        `/api/v5/matrix/semesters/${semesterId}/majors/${majorId}/deleted-courses`,
      ),
      { transform: (data) => (Array.isArray(data) ? data : []) },
    )
  }

  async restoreDeletedCourse(bindingId: number): Promise<ApiResponse<null>> {
    return this.runStorage(
      "restoreDeletedCourse",
      () => this.storage.postToApi<null>(`/api/v5/matrix/semester-courses/${bindingId}/restore`),
      { transform: () => null },
    )
  }
}
