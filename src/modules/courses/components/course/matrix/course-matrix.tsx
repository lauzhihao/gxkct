"use client"

import dynamic from "next/dynamic"
import type { TreeNode } from "@/types"
import { CourseMatrixHeader } from "./course-matrix/course-matrix-header"
import { ProjectMatrixTable } from "./course-matrix/project-matrix-table"
import { CourseMatrixProvider, useCourseMatrixData } from "@/modules/courses/hooks/use-course-matrix-data"
import type { TeachingObjectiveFilterData } from "@/modules/courses/model/course-matrix"

const CoursePointManagerDialog = dynamic(
  () => import("../../dialogs/course-point-manager-dialog").then((mod) => mod.CoursePointManagerDialog),
  { ssr: false },
)

const CoursePointSelectionDialog = dynamic(
  () => import("../../dialogs/course-point-selection-dialog").then((mod) => mod.CoursePointSelectionDialog),
  { ssr: false },
)

interface CourseMatrixProps {
  node: TreeNode
  onUpdateNode?: (nodeId: string, updates: Partial<TreeNode>) => void
  majorId?: string | number
  refreshToken?: number
  courseEditable?: boolean
  onEditTeachingObjectives?: (filterData: TeachingObjectiveFilterData) => void
}

export function CourseMatrix({ node, onUpdateNode, majorId, refreshToken, courseEditable = false, onEditTeachingObjectives }: CourseMatrixProps) {
  const courseMatrix = useCourseMatrixData({ node, onUpdateNode, majorId, refreshToken })

  return (
    <CourseMatrixProvider value={courseMatrix}>
      <CourseMatrixHeader courseEditable={courseEditable} onEditTeachingObjectives={onEditTeachingObjectives} />
      <ProjectMatrixTable courseEditable={courseEditable} />
      {courseMatrix.isShowCoursePointsDialog && <CoursePointManagerDialog />}
      {courseMatrix.isAddCoursePointDialogOpen && <CoursePointSelectionDialog />}
    </CourseMatrixProvider>
  )
}
