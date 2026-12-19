import type { TreeNodeManager, TreeNodeMenuItem } from "@/types"

export interface MajorCacheItem {
  majorId: string
  majorName: string
  btnMenus: TreeNodeMenuItem[]
  coverMenus: TreeNodeMenuItem[]
  managers: TreeNodeManager[]
  departmentId?: string
  semesterId?: number | null
  source?: string
}

const MAJOR_CACHE_KEY = "education-major-cache"
const MAX_MAJOR_CACHE_ENTRIES = 50

function isCacheRecord(value: unknown): value is Record<string, MajorCacheItem> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function normalizeSemesterId(semesterId: number | null | undefined): number | null {
  return typeof semesterId === "number" && Number.isFinite(semesterId) ? semesterId : null
}

function pruneMajorCache(cache: Record<string, MajorCacheItem>): void {
  const keys = Object.keys(cache)
  if (keys.length > MAX_MAJOR_CACHE_ENTRIES) {
    const overflow = keys.length - MAX_MAJOR_CACHE_ENTRIES
    for (let i = 0; i < overflow; i++) {
      delete cache[keys[i]]
    }
  }
}

function writeMajorItems(cache: Record<string, MajorCacheItem>, items: MajorCacheItem[]): void {
  items.forEach((item) => {
    if (!item.majorId) {
      return
    }
    if (item.majorId in cache) {
      delete cache[item.majorId]
    }
    cache[item.majorId] = item
  })
  pruneMajorCache(cache)
}

function deleteDepartmentEntries(
  cache: Record<string, MajorCacheItem>,
  departmentId: string,
  semesterId?: number | null,
): void {
  const normalizedSemesterId = normalizeSemesterId(semesterId)
  Object.entries(cache).forEach(([majorId, item]) => {
    const itemDepartmentId = typeof item.departmentId === "string" ? item.departmentId : ""
    const itemSemesterId = normalizeSemesterId(item.semesterId)

    if (itemDepartmentId === departmentId && itemSemesterId === normalizedSemesterId) {
      delete cache[majorId]
    }
  })
}

export function getAllMajorCache(): Record<string, MajorCacheItem> {
  if (typeof window === "undefined") return {}

  try {
    const cached = sessionStorage.getItem(MAJOR_CACHE_KEY)
    if (!cached) {
      return {}
    }

    const parsed = JSON.parse(cached) as unknown
    if (!isCacheRecord(parsed)) {
      return {}
    }

    return parsed
  } catch {
    return {}
  }
}

export function getMajorCache(majorId: string): MajorCacheItem | null {
  if (!majorId) {
    return null
  }

  const cache = getAllMajorCache()
  const entry = cache[majorId]
  if (!entry) {
    return null
  }

  try {
    delete cache[majorId]
    cache[majorId] = entry
    sessionStorage.setItem(MAJOR_CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Ignore storage write errors on LRU touch
  }
  return entry
}

export function setMajorCacheBatch(items: MajorCacheItem[]): void {
  if (typeof window === "undefined") return

  try {
    const cache = getAllMajorCache()
    writeMajorItems(cache, items)
    sessionStorage.setItem(MAJOR_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[MajorCache] failed to batch write cache:", error)
  }
}

export function syncMajorCacheForDepartment(
  departmentId: string,
  semesterId: number | null | undefined,
  items: MajorCacheItem[],
): void {
  if (typeof window === "undefined" || !departmentId) return

  try {
    const cache = getAllMajorCache()
    deleteDepartmentEntries(cache, departmentId, semesterId)
    writeMajorItems(cache, items)
    sessionStorage.setItem(MAJOR_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[MajorCache] failed to sync department cache:", error)
  }
}

export function clearMajorCacheForDepartment(
  departmentId: string,
  semesterId?: number | null,
): void {
  if (typeof window === "undefined" || !departmentId) return

  try {
    const cache = getAllMajorCache()
    deleteDepartmentEntries(cache, departmentId, semesterId)
    sessionStorage.setItem(MAJOR_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[MajorCache] failed to clear department cache:", error)
  }
}

export function removeMajorCache(majorId: string): void {
  if (typeof window === "undefined" || !majorId) return

  try {
    const cache = getAllMajorCache()
    if (!(majorId in cache)) {
      return
    }

    delete cache[majorId]
    sessionStorage.setItem(MAJOR_CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.error("[MajorCache] failed to remove cache:", error)
  }
}

export function clearMajorCache(): void {
  if (typeof window === "undefined") return

  try {
    sessionStorage.removeItem(MAJOR_CACHE_KEY)
  } catch (error) {
    console.error("[MajorCache] failed to clear cache:", error)
  }
}
