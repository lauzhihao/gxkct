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

// Lazy-initialized API instances so routes like /login do not eagerly construct all 16 services.
let _storageAdapter: StorageAdapter | undefined
let _tree: TreeApi | undefined
let _users: UserApi | undefined
let _matrices: MatrixApi | undefined
let _resources: ResourceApi | undefined
let _config: ConfigApi | undefined
let _preferences: PreferenceApi | undefined
let _teachingTasks: TeachingTaskApi | undefined
let _courseDetail: CourseDetailApi | undefined
let _occupation: OccupationApi | undefined
let _courseGoals: CourseGoalsApi | undefined
let _coursePoints: CoursePointsApi | undefined
let _projectTeachGoal: ProjectTeachGoalApi | undefined
let _semesters: SemesterApi | undefined
let _workshop: WorkshopApi | undefined
let _message: MessageApi | undefined
let _editHistory: EditHistoryApi | undefined

function getStorageAdapter(): StorageAdapter {
  return (_storageAdapter ??= new StorageAdapter())
}

export const api = {
  get tree(): TreeApi { return (_tree ??= new TreeApi()) },
  get users(): UserApi { return (_users ??= new UserApi()) },
  get matrices(): MatrixApi { return (_matrices ??= new MatrixApi()) },
  get resources(): ResourceApi { return (_resources ??= new ResourceApi()) },
  get config(): ConfigApi { return (_config ??= new ConfigApi()) },
  get preferences(): PreferenceApi { return (_preferences ??= new PreferenceApi()) },
  get teachingTasks(): TeachingTaskApi { return (_teachingTasks ??= new TeachingTaskApi()) },
  get courseDetail(): CourseDetailApi { return (_courseDetail ??= new CourseDetailApi()) },
  get occupation(): OccupationApi { return (_occupation ??= new OccupationApi()) },
  get courseGoals(): CourseGoalsApi { return (_courseGoals ??= new CourseGoalsApi()) },
  get coursePoints(): CoursePointsApi { return (_coursePoints ??= new CoursePointsApi(getStorageAdapter())) },
  get projectTeachGoal(): ProjectTeachGoalApi { return (_projectTeachGoal ??= new ProjectTeachGoalApi()) },
  get semesters(): SemesterApi { return (_semesters ??= new SemesterApi()) },
  get workshop(): WorkshopApi { return (_workshop ??= new WorkshopApi()) },
  get message(): MessageApi { return (_message ??= new MessageApi()) },
  get editHistory(): EditHistoryApi { return (_editHistory ??= new EditHistoryApi()) },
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
