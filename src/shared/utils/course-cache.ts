/**
 * 课程缓存工具
 * 用于在 sessionStorage 中维护课程基本信息缓存（LRU 上限 50 条）
 * 每次进入专业详情页时用最新接口数据更新缓存
 * 退出登录时会清空缓存
 */

export interface CourseCacheItem {
  courseId: string
  courseName: string
  majorName: string
  instructors: string[]
}

const COURSE_CACHE_KEY = "education-course-cache"
const MAX_COURSE_CACHE_ENTRIES = 50

function touchAndPruneCache(
  cache: Record<string, CourseCacheItem>,
  items: CourseCacheItem[],
): void {
  for (const item of items) {
    if (!item.courseId) continue
    if (item.courseId in cache) {
      delete cache[item.courseId]
    }
    cache[item.courseId] = item
  }

  const keys = Object.keys(cache)
  if (keys.length > MAX_COURSE_CACHE_ENTRIES) {
    const overflow = keys.length - MAX_COURSE_CACHE_ENTRIES
    for (let i = 0; i < overflow; i++) {
      delete cache[keys[i]]
    }
  }
}

export function getAllCourseCache(): Record<string, CourseCacheItem> {
  if (typeof window === "undefined") return {}
  try {
    const cached = sessionStorage.getItem(COURSE_CACHE_KEY)
    return cached ? JSON.parse(cached) : {}
  } catch {
    return {}
  }
}

export function getCourseCache(courseId: string): CourseCacheItem | null {
  if (!courseId) return null
  const cache = getAllCourseCache()
  const entry = cache[courseId]
  if (!entry) return null

  try {
    delete cache[courseId]
    cache[courseId] = entry
    sessionStorage.setItem(COURSE_CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore storage write errors on LRU touch
  }
  return entry
}

export function setCourseCache(item: CourseCacheItem): void {
  setCourseCacheBatch([item])
}

export function setCourseCacheBatch(items: CourseCacheItem[]): void {
  if (typeof window === "undefined") return
  try {
    const cache = getAllCourseCache()
    touchAndPruneCache(cache, items)
    sessionStorage.setItem(COURSE_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[CourseCache] failed to write cache:", error)
  }
}

export function removeCourseCache(courseId: string): void {
  if (typeof window === "undefined" || !courseId) return
  try {
    const cache = getAllCourseCache()
    delete cache[courseId]
    sessionStorage.setItem(COURSE_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[CourseCache] failed to remove cache:", error)
  }
}

export function clearCourseCache(): void {
  if (typeof window === "undefined") return
  try {
    sessionStorage.removeItem(COURSE_CACHE_KEY)
  } catch (error) {
    console.error("[CourseCache] failed to clear cache:", error)
  }
}
