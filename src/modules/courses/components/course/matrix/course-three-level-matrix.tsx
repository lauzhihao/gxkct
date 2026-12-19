"use client"

import { useState, useEffect } from "react"
import dynamic from "next/dynamic"
import { Tabs, TabsContent } from "@/shared/components/ui/tabs"
import { UnderlineTabsList, UnderlineTabsTrigger } from "@/shared/components/ui/underline-tabs"
import { LoadingState } from "@/shared/components/ui/loading-state"
import type { TreeNode } from "@/types"
import type { TeachingObjectiveFilterData } from "@/modules/courses/model/course-matrix"
import { Grid3x3, LayoutGrid, Table2 } from "lucide-react"

const CourseMajorMatrix = dynamic(
  () => import("./course-major-matrix").then((mod) => mod.CourseMajorMatrix),
  { ssr: false, loading: () => <LoadingState title="加载中" /> },
)

const CourseMatrix = dynamic(
  () => import("./course-matrix").then((mod) => mod.CourseMatrix),
  { ssr: false, loading: () => <LoadingState title="加载中" /> },
)

const CourseProjectMatrix = dynamic(
  () => import("./course-project-matrix").then((mod) => mod.CourseProjectMatrix),
  { ssr: false, loading: () => <LoadingState title="加载中" /> },
)

interface CourseThreeLevelMatrixProps {
  node: TreeNode
  onUpdateNode?: (nodeId: string, updates: Partial<TreeNode>) => void
  treeData?: TreeNode
  majorId?: string | number
  refreshToken?: number
  courseEditable?: boolean
  onEditTeachingObjectives?: (filterData: TeachingObjectiveFilterData) => void
  activeMatrixTab?: string
  onActiveMatrixTabChange?: (tab: string) => void
}

export function CourseThreeLevelMatrix({ node, onUpdateNode, treeData, majorId, refreshToken, courseEditable = false, onEditTeachingObjectives, activeMatrixTab = "majorMatrix", onActiveMatrixTabChange }: CourseThreeLevelMatrixProps) {
  const [majorNode, setMajorNode] = useState<TreeNode | undefined>(undefined)

  // 处理项目矩阵更新回调（空实现，因为 metadata 已移除）
  const handleUpdateMetadata = (updates: Record<string, any>) => {
    console.log("[CourseThreeLevelMatrix] project matrix updated:", updates)
  }

  // 查找当前课程所属的专业节点
  useEffect(() => {
    if (!treeData) {
      setMajorNode(undefined)
      return
    }

    // 从 treeData 中查找第一个包含当前课程的专业
    const findMajorWithCourse = (root: TreeNode): TreeNode | undefined => {
      if (root.nodeType === "major" && root.children?.some(child => child.nodeId === node.nodeId)) {
        return root
      }
      if (root.children) {
        for (const child of root.children) {
          const found = findMajorWithCourse(child)
          if (found) return found
        }
      }
      return undefined
    }

    const found = findMajorWithCourse(treeData)
    setMajorNode(found)
  }, [node.nodeId, treeData])

  return (
    <>
      {/* Tabs for Course Matrix, Project Matrix and Major Matrix */}
      <Tabs value={activeMatrixTab} onValueChange={onActiveMatrixTabChange} className="w-full">
        <UnderlineTabsList className="grid grid-cols-3">
          <UnderlineTabsTrigger value="majorMatrix" className="inline-flex items-center justify-center gap-1.5"><Grid3x3 className="h-4 w-4 text-primary" />专业矩阵</UnderlineTabsTrigger>
          <UnderlineTabsTrigger value="courseMatrix" className="inline-flex items-center justify-center gap-1.5"><Table2 className="h-4 w-4 text-primary" />课程矩阵</UnderlineTabsTrigger>
          <UnderlineTabsTrigger value="projectMatrix" className="inline-flex items-center justify-center gap-1.5"><LayoutGrid className="h-4 w-4 text-primary" />项目矩阵</UnderlineTabsTrigger>
        </UnderlineTabsList>

        <TabsContent value="majorMatrix" className="mt-2 pb-2.5">
          {activeMatrixTab === "majorMatrix" && (
            <CourseMajorMatrix node={node} majorNode={majorNode} majorId={majorId} courseEditable={courseEditable} />
          )}
        </TabsContent>

        <TabsContent value="courseMatrix" className="mt-2 pb-2.5">
          {activeMatrixTab === "courseMatrix" && (
            <CourseMatrix node={node} onUpdateNode={onUpdateNode} majorId={majorId} refreshToken={refreshToken} courseEditable={courseEditable} onEditTeachingObjectives={onEditTeachingObjectives} />
          )}
        </TabsContent>

        <TabsContent value="projectMatrix" className="mt-2 pb-2.5">
          {activeMatrixTab === "projectMatrix" && (
            <CourseProjectMatrix node={node} onUpdate={handleUpdateMetadata} majorId={majorId} courseEditable={courseEditable} />
          )}
        </TabsContent>
      </Tabs>
    </>
  )
}
