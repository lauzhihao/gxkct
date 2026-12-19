import { StorageAdapter } from "./storage-adapter"
import type { ApiResponse } from "./types"

export interface CoursePoint {
  id: number
  uniqueCode: string
  majorId: number
  courseUnitId: number
  title: string
  description: string
  relate: number
  createTime: string
  updateTime: string
  deleted: number
}

export class CoursePointsApi {
  private storage: StorageAdapter

  constructor(storage: StorageAdapter) {
    this.storage = storage
  }

  private async runStorage<T>(
    tag: string,
    fallbackError: string,
    request: () => Promise<ApiResponse<T>>,
    requireData: boolean,
  ): Promise<ApiResponse<T | null>> {
    try {
      const response = await request()
      if (response.error || (requireData && !response.data)) {
        console.error(`[CoursePointsApi] ${tag} failed:`, response.error)
        return {
          data: null,
          error: response.error || fallbackError,
          status: response.status,
        }
      }
      return { data: response.data, error: null, status: 200 }
    } catch (error) {
      console.error(`[CoursePointsApi] ${tag} exception:`, error)
      return {
        data: null,
        error: error instanceof Error ? error.message : fallbackError,
        status: 500,
      }
    }
  }

  async getCoursePoints(majorId: number, courseId: number): Promise<ApiResponse<CoursePoint[] | null>> {
    return this.runStorage(
      "getCoursePoints",
      "获取课点列表失败",
      () => this.storage.getFromApi<CoursePoint[]>(`/api/major/v2.0/pointlist?majorid=${majorId}&courseid=${courseId}`),
      true,
    )
  }

  async saveCoursePoints(
    majorId: number,
    courseId: number,
    points: Array<{ id: number; title: string; description: string }>,
    upload = false,
  ): Promise<ApiResponse<any>> {
    return this.runStorage(
      "saveCoursePoints",
      "批量保存课点失败",
      () => this.storage.postToApi<any>("/api/major/v2.0/savepoints", { majorId, courseId, points, upload }),
      false,
    )
  }

  /** @deprecated 请使用 saveCoursePoints 批量保存 */
  async createCoursePoint(data: Partial<CoursePoint>): Promise<ApiResponse<CoursePoint | null>> {
    return this.runStorage(
      "createCoursePoint",
      "创建课点失败",
      () => this.storage.postToApi<CoursePoint>("/api/major/v2.0/addpoint", data),
      true,
    )
  }

  async updateCoursePoint(
    majorId: number,
    courseId: number,
    coursePointId: number,
    data: Partial<CoursePoint>,
  ): Promise<ApiResponse<CoursePoint | null>> {
    const response = await this.runStorage(
      "updateCoursePoint",
      "更新课点异常",
      () => this.saveCoursePoints(majorId, courseId, [
        { id: coursePointId, title: data.title || "", description: data.description || "" },
      ]),
      false,
    )
    return { data: null, error: response.error, status: response.status }
  }

  async deleteCoursePoint(
    majorId: number,
    courseId: number,
    coursePointId: number,
  ): Promise<ApiResponse<void>> {
    // 后端约定：负 ID 表示删除
    const response = await this.runStorage(
      "deleteCoursePoint",
      "删除课点异常",
      () => this.saveCoursePoints(majorId, courseId, [
        { id: -Math.abs(coursePointId), title: "", description: "" },
      ]),
      false,
    )
    return { data: null, error: response.error, status: response.status }
  }
}
