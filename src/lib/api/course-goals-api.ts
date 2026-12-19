import type { ApiResponse } from "./types"
import { StorageAdapter } from "./storage-adapter"

export interface CourseGoal {
  id: number
  description: string
  children: CourseGoal[] | null
}

export interface CourseGoalsData {
  data: CourseGoal[]
}

export class CourseGoalsApi {
  private storage = new StorageAdapter()

  private toNumber(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) {
      return value
    }
    if (typeof value === "string") {
      const parsed = Number.parseInt(value, 10)
      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
    return null
  }

  private buildUpdatePayload(courseId: string, goals: CourseGoal[]): Array<{
    id: number
    parentId: number
    courseId: number
    description: string
  }> {
    const numericCourseId = this.toNumber(courseId)
    if (numericCourseId === null) return []

    const payload: Array<{
      id: number
      parentId: number
      courseId: number
      description: string
    }> = []

    goals.forEach((goal) => {
      const parentId = this.toNumber(goal.id)
      if (parentId === null || !Array.isArray(goal.children)) return

      goal.children.forEach((child) => {
        const description = String(child?.description ?? "").trim()
        if (!description) return

        payload.push({
          id: this.toNumber(child?.id) ?? 0,
          parentId,
          courseId: numericCourseId,
          description,
        })
      })
    })

    return payload
  }

  private async runListGet(
    tag: string,
    endpoint: string,
    fallbackError: string,
  ): Promise<ApiResponse<CourseGoal[] | null>> {
    try {
      const response = await this.storage.getFromApi<CourseGoal[]>(endpoint)
      if (response.error || !response.data) {
        console.error(`[CourseGoalsApi] ${tag} failed:`, response.error)
        return {
          data: null,
          error: response.error || fallbackError,
          status: response.status,
        }
      }
      return { data: response.data, error: null, status: 200 }
    } catch (error) {
      console.error(`[CourseGoalsApi] ${tag} exception:`, error)
      return { data: null, error: String(error), status: 500 }
    }
  }

  async getCourseGoals(courseId: string, majorId: string): Promise<ApiResponse<CourseGoal[] | null>> {
    return this.runListGet(
      "getCourseGoals",
      `/api/course/getcoursegoal?courseId=${courseId}&majorId=${majorId}`,
      "获取课程目标失败",
    )
  }

  async getCourseMatrixHeaderGoals(courseId: string): Promise<ApiResponse<CourseGoal[] | null>> {
    return this.runListGet(
      "getCourseMatrixHeaderGoals",
      `/api/v5/matrix/course-goals/${courseId}`,
      "获取课程矩阵表头目标失败",
    )
  }

  async updateCourseGoals(courseId: string, _majorId: string, goals: CourseGoal[]): Promise<ApiResponse<CourseGoal[] | null>> {
    void _majorId
    try {
      const payload = this.buildUpdatePayload(courseId, goals)
      if (payload.length === 0) {
        return { data: goals, error: null, status: 200 }
      }

      const response = await this.storage.postToApi<CourseGoal[]>("/api/course/updateCourseGoals", payload)
      if (response.error) {
        console.error("[CourseGoalsApi] updateCourseGoals failed:", response.error)
        return { data: null, error: response.error, status: response.status }
      }
      return { data: response.data ?? goals, error: null, status: 200 }
    } catch (error) {
      console.error("[CourseGoalsApi] updateCourseGoals exception:", error)
      return { data: null, error: String(error), status: 500 }
    }
  }

  async deleteCourseGoal(courseGoalId: string): Promise<ApiResponse<boolean | null>> {
    try {
      const response = await this.storage.getFromApi<boolean>(`/api/course/deletecoursegoal?courseGoalId=${courseGoalId}`)
      if (response.error) {
        console.error("[CourseGoalsApi] deleteCourseGoal failed:", response.error)
        return { data: null, error: response.error, status: response.status }
      }
      return { data: response.data ?? true, error: null, status: 200 }
    } catch (error) {
      console.error("[CourseGoalsApi] deleteCourseGoal exception:", error)
      return { data: null, error: String(error), status: 500 }
    }
  }
}
