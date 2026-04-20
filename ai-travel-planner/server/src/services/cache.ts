// 简单的内存缓存实现
class MemoryCache {
  private cache: Map<string, { value: any; expiry: number }> = new Map()

  private normalizeKey(key: any): string {
    if (typeof key === 'string') return key
    return JSON.stringify(key)
  }

  async get(key: any): Promise<any | null> {
    const item = this.cache.get(this.normalizeKey(key))
    if (!item) return null

    if (Date.now() > item.expiry) {
      this.cache.delete(this.normalizeKey(key))
      return null
    }

    return item.value
  }

  async set(
    key: any,
    value: any,
    options: number | { ttl: number } = 3600
  ): Promise<void> {
    const ttlSeconds =
      typeof options === 'number' ? options : (options?.ttl ?? 3600)
    this.cache.set(this.normalizeKey(key), {
      value,
      expiry: Date.now() + ttlSeconds * 1000
    })
  }

  async del(key: any): Promise<void> {
    this.cache.delete(this.normalizeKey(key))
  }

  // 清理过期缓存
  cleanup(): void {
    const now = Date.now()
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expiry) {
        this.cache.delete(key)
      }
    }
  }
}

// 行程缓存实例
export const itineraryCache = new MemoryCache()

// 每5分钟清理一次过期缓存
setInterval(
  () => {
    itineraryCache.cleanup()
  },
  5 * 60 * 1000
)
