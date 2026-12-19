/** 看板请求缓存：同一会话内切换层级或下钻不重复拉取；失败的请求不缓存，重试时整体清空 */

const CACHE_TTL_MS = 5 * 60 * 1000
const MAX_CACHE_ENTRIES = 50

interface CacheEntry {
  expiresAt: number
  promise: Promise<unknown>
}

const cache = new Map<string, CacheEntry>()

function pruneCache(now: number): void {
  for (const [entryKey, entry] of cache.entries()) {
    if (entry.expiresAt <= now) {
      cache.delete(entryKey)
    }
  }
  while (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value
    if (oldestKey === undefined) break
    cache.delete(oldestKey)
  }
}

export function cachedRequest<T>(key: string, request: () => Promise<T>): Promise<T> {
  const now = Date.now()
  const hit = cache.get(key)
  if (hit !== undefined && hit.expiresAt > now) {
    // Refresh insertion order for LRU eviction.
    cache.delete(key)
    cache.set(key, hit)
    return hit.promise as Promise<T>
  }
  if (hit !== undefined) {
    cache.delete(key)
  }

  pruneCache(now)
  const promise = request()
  cache.set(key, { expiresAt: now + CACHE_TTL_MS, promise })
  promise.catch(() => {
    const current = cache.get(key)
    if (current !== undefined && current.promise === promise) cache.delete(key)
  })
  return promise
}

export function clearDashboardCache(): void {
  cache.clear()
}
