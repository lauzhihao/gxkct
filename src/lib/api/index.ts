import { TreeApi } from "./tree-api"
import type { BinaryDownload } from "./http-adapter"
import {
  UserApi,
  type User,
  type AllAvailableCollegeData,
  type AvailableIdentityItem,
  type CurrentIdentityInfo,
  type UpdateCurrentDepartmentPayload,
  type UpdateCurrentDepartmentResult,
} from "./user-api"
import { MatrixApi, type CourseMatrix, type ProjectMatrix, type MajorMatrixData, type CourseMatrixItem, type CourseMatrixResponse, type CourseMatrixSavePayload, type CourseMatrixProject, type ClearCourseMatrixResult } from "./matrix-api"
import {
  ResourceApi,
  type ResourceFolder,
  type ResourceObjectSummary,
  type ResourceObjectDetail,
  type ResourcePreviewStatus,
  type ResourceObjectsResponse,
  type ResourcePagination,
  type ResourceBatchActionRequest,
  type ResourceBatchActionResult,
  type InitializeFoldersResponse,
  type ListResourceObjectsParams,
  type CreateFolderPayload,
  type RenameObjectPayload,
  type UploadSignatureRequest,
  type UploadSignatureResponse,
  type ConfirmUploadRequest,
} from "./resource-api"
import { ConfigApi, type ThemeConfig } from "./config-api"
import { PreferenceApi, type UserPreference } from "./preference-api"
import { TeachingTaskApi } from "./teaching-task-api"
import { CourseDetailApi, type CombinedCourseDetail, type MajorDetailData, type SaveCourseUnitRequest } from "./course-detail-api"
import { OccupationApi, type OccupationBookData } from "./occupation-api"
import { CourseGoalsApi, type CourseGoal } from "./course-goals-api"
import { CoursePointsApi, type CoursePoint } from "./course-points-api"
import { ProjectTeachGoalApi, type ProjectTeachGoalData, type Project, type ProjectTeachGoal, type TaskGoalItem } from "./project-teach-goal-api"
import { SemesterApi } from "./semester-api"
import { WorkshopApi } from "./workshop-api"
import {
  MessageApi,
  type SubmitFeedbackPayload,
  type FeedbackProcessStatus,
  type MyFeedbackItem,
  type FeedbackUnreadCountResponse,
  type FeedbackMarkReadResponse,
} from "./message-api"
import { EditHistoryApi, type EditHistoryListItem, type EditHistoryDetailItem } from "./edit-history-api"
import { initializeMockData, resetMockData } from "./data-initializer"
import { getApiConfig, buildApiUrl, type ApiConfig } from "./config"
import { StorageAdapter } from "./storage-adapter"
import {
  getStoredAuthToken,
  setStoredAuthToken,
  clearStoredAuthToken,
  getStoredAuthUser,
  getStoredSemesterContext,
  setStoredAuthUser,
  setStoredSemesterContext,
  clearStoredAuthUser,
  clearStoredSemesterContext,
  isAuthenticated,
  getCurrentUserId,
  clearAllAuthData,
  type AuthUser,
  type AuthResponse,
} from "./auth-config"

// 创建API实例
const storageAdapter = new StorageAdapter()
export const api = {
  tree: new TreeApi(),
  users: new UserApi(),
  matrices: new MatrixApi(),
  resources: new ResourceApi(),
  config: new ConfigApi(),
  preferences: new PreferenceApi(),
  teachingTasks: new TeachingTaskApi(),
  courseDetail: new CourseDetailApi(),
  occupation: new OccupationApi(),
  courseGoals: new CourseGoalsApi(),
  coursePoints: new CoursePointsApi(storageAdapter),
  projectTeachGoal: new ProjectTeachGoalApi(),
  semesters: new SemesterApi(),
  workshop: new WorkshopApi(),
  message: new MessageApi(),
  editHistory: new EditHistoryApi(),
}

// 导出API类
export { TreeApi, UserApi, MatrixApi, ResourceApi, ConfigApi, PreferenceApi, TeachingTaskApi, CourseDetailApi, OccupationApi, SemesterApi, WorkshopApi, MessageApi }

// 导出类型
export type {
  User,
  AllAvailableCollegeData,
  AvailableIdentityItem,
  CurrentIdentityInfo,
  UpdateCurrentDepartmentPayload,
  UpdateCurrentDepartmentResult,
  CourseGoal,
  CourseMatrix,
  ProjectMatrix,
  MajorMatrixData,
  CourseMatrixItem,
  CourseMatrixSavePayload,
  CourseMatrixProject,
  CourseMatrixResponse,
  ClearCourseMatrixResult,
  ResourceFolder,
  ResourceObjectSummary,
  ResourceObjectDetail,
  ResourcePreviewStatus,
  ResourceObjectsResponse,
  ResourcePagination,
  ResourceBatchActionRequest,
  ResourceBatchActionResult,
  InitializeFoldersResponse,
  ListResourceObjectsParams,
  CreateFolderPayload,
  RenameObjectPayload,
  UploadSignatureRequest,
  UploadSignatureResponse,
  ConfirmUploadRequest,
  ThemeConfig,
  UserPreference,
  CombinedCourseDetail,
  MajorDetailData,
  SaveCourseUnitRequest,
  OccupationBookData,
  CoursePoint,
  ProjectTeachGoalData,
  Project,
  ProjectTeachGoal,
  TaskGoalItem,
  SubmitFeedbackPayload,
  FeedbackProcessStatus,
  MyFeedbackItem,
  FeedbackUnreadCountResponse,
  FeedbackMarkReadResponse,
  EditHistoryListItem,
  EditHistoryDetailItem,
  BinaryDownload,
}
export type {
  CreateSemesterPayload,
  SemesterBrief,
  SemesterCopyTask,
  SemesterCopyTaskStatus,
  StoredSemesterContext,
} from "@/types"
export type { ApiResponse, BackendResponse } from "./types"

// 导出初始化函数
export { initializeMockData, resetMockData }

// 导出响应处理函数
export { handleBackendResponse, createSuccessResponse, createErrorResponse } from "./response-handler"

// 导出API配置函数
export { getApiConfig, buildApiUrl }
export type { ApiConfig }

// 导出认证相关函数
export {
  getStoredAuthToken,
  setStoredAuthToken,
  clearStoredAuthToken,
  getStoredAuthUser,
  getStoredSemesterContext,
  setStoredAuthUser,
  setStoredSemesterContext,
  clearStoredAuthUser,
  clearStoredSemesterContext,
  isAuthenticated,
  getCurrentUserId,
  clearAllAuthData,
}
export type { AuthUser, AuthResponse }
