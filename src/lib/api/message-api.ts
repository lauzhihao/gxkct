import { HttpAdapter } from "./http-adapter"
import type { ApiResponse } from "./types"

/**
 * 提交反馈的请求体
 * - description: 富文本 HTML，内嵌图片以 OSS URL 形式呈现（由 RichTextEditor 上传后嵌入）
 */
export interface SubmitFeedbackPayload {
  unique: string
  departmentId?: number | null
  majorId?: number | null
  courseId?: number | null
  feedbackType: "system_error" | "optimization"
  description: string
}

export type FeedbackProcessStatus = "pending" | "processing" | "resolved" | "guidance"

/**
 * 教师「我的反馈」列表项
 */
export interface MyFeedbackItem {
  id: number
  unique: string | null
  feedbackType: "system_error" | "optimization" | string | null
  departmentId?: number | null
  departmentName?: string | null
  majorId?: number | null
  majorName?: string | null
  courseId?: number | null
  courseName?: string | null
  descriptionHtml: string
  processStatus: FeedbackProcessStatus
  createTime: string
  statusUpdatedAt?: string | null
  unread: boolean
}

export interface FeedbackUnreadCountResponse {
  unreadCount: number
}

export interface FeedbackMarkReadResponse {
  updatedCount: number
}

/**
 * 反馈管理（用户提交问题反馈/优化建议、查询处理状态与已读状态）
 * 对应后端 MessageController
 */
export class MessageApi {
  private http = new HttpAdapter()

  /** POST /api/message/feedback */
  submitFeedback(payload: SubmitFeedbackPayload): Promise<ApiResponse<null>> {
    return this.http.post<null>("/api/message/feedback", payload)
  }

  /** GET /api/message/feedback/my */
  getMyFeedbacks(limit: number = 50): Promise<ApiResponse<MyFeedbackItem[] | null>> {
    return this.http.get<MyFeedbackItem[]>(`/api/message/feedback/my?limit=${encodeURIComponent(String(limit))}`)
  }

  /** GET /api/message/feedback/unread-count */
  getUnreadCount(): Promise<ApiResponse<FeedbackUnreadCountResponse | null>> {
    return this.http.get<FeedbackUnreadCountResponse>("/api/message/feedback/unread-count")
  }

  /** POST /api/message/feedback/mark-read */
  markFeedbackRead(): Promise<ApiResponse<FeedbackMarkReadResponse | null>> {
    return this.http.post<FeedbackMarkReadResponse>("/api/message/feedback/mark-read")
  }
}

export const messageApi = new MessageApi()
