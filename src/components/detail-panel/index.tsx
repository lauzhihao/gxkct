"use client"

import dynamic from "next/dynamic"
import type { ComponentProps } from "react"
import type { DetailPanelProps } from "./types"
import type { MajorDetail as MajorDetailComponent } from "@/modules/majors"
import { FileText, Loader2 } from "lucide-react"

function DetailPanelLoading() {
  return (
    <div className="rounded-md border border-border bg-card p-6 flex items-center justify-center min-h-[500px]">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>加载中...</span>
      </div>
    </div>
  )
}

const UniversityDetail = dynamic(
  () => import("@/modules/universities").then((mod) => mod.UniversityDetail),
  { loading: () => <DetailPanelLoading /> },
)

const DepartmentDetail = dynamic(
  () => import("@/modules/departments").then((mod) => mod.DepartmentDetail),
  { loading: () => <DetailPanelLoading /> },
)

const MajorDetail = dynamic(
  () => import("@/modules/majors").then((mod) => mod.MajorDetail),
  { loading: () => <DetailPanelLoading /> },
)

const CourseDetail = dynamic(
  () => import("@/modules/courses").then((mod) => mod.CourseDetail),
  { loading: () => <DetailPanelLoading /> },
)

export function DetailPanel(props: DetailPanelProps) {
  const { node } = props

  if (!node) {
    return (
      <div className="rounded-md border border-border bg-card p-6 flex items-center justify-center min-h-[500px]">
        <div className="text-center text-muted-foreground">
          <FileText className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
          <p className="text-sm font-medium">选择一个节点查看详情</p>
          <p className="text-[13px] text-muted-foreground mt-1.5">点击左侧树形结构中的任意节点</p>
        </div>
      </div>
    )
  }

  // Route to appropriate detail component based on node type
  const currentUserValue = props.currentUser ?? null
  const handleUpdate = () => {
    if (node?.id) {
      props.onUpdateNode?.(node.id, {})
    }
  }
  const handleDeleteCourse = () => {
    if (node?.id) {
      props.onDeleteNode?.(node.id)
    }
  }
  switch (node.nodeType) {
    case "university":
      return <UniversityDetail {...props} currentUser={currentUserValue} />
    case "department":
      return <DepartmentDetail {...props} currentUser={currentUserValue} />
    case "major":
      return (
        <MajorDetail
          {...(props as ComponentProps<typeof MajorDetailComponent>)}
          currentUser={currentUserValue}
          onUpdate={handleUpdate}
          onDeleteCourse={handleDeleteCourse}
        />
      )
    case "course":
      return <CourseDetail {...props} currentUser={currentUserValue} />
    default:
      return (
        <div className="rounded-md border border-border bg-card p-6 flex items-center justify-center min-h-[500px]">
          <div className="text-center text-muted-foreground">
            <FileText className="w-10 h-10 mx-auto mb-4 text-muted-foreground" />
            <p className="text-sm font-medium">未知节点类型</p>
          </div>
        </div>
      )
  }
}
