import { Context, Next } from 'koa'

// 简单的内存限流器
class RateLimiter {
  private requests: Map<string, number[]> = new Map()
  private windowMs: number
  private maxRequests: number

  constructor(windowMs: number = 60000, maxRequests: number = 10) {
    this.windowMs = windowMs
    this.maxRequests = maxRequests
  }

  isAllowed(key: string): boolean {
    const now = Date.now()
    const windowStart = now - this.windowMs

    let timestamps = this.requests.get(key) || []
    timestamps = timestamps.filter((t) => t > windowStart)

    if (timestamps.length >= this.maxRequests) {
      return false
    }

    timestamps.push(now)
    this.requests.set(key, timestamps)
    return true
  }

  // 定期清理过期记录
  cleanup(): void {
    const now = Date.now()
    const windowStart = now - this.windowMs

    for (const [key, timestamps] of this.requests.entries()) {
      const valid = timestamps.filter((t) => t > windowStart)
      if (valid.length === 0) {
        this.requests.delete(key)
      } else {
        this.requests.set(key, valid)
      }
    }
  }
}

// AI 端点限流器：每分钟最多 5 次请求
const aiLimiter = new RateLimiter(60000, 5)

// 每分钟清理一次
setInterval(() => {
  aiLimiter.cleanup()
}, 60000)

export const aiEndpointRateLimiter = async (ctx: Context, next: Next) => {
  const ip = ctx.ip || 'unknown'

  if (!aiLimiter.isAllowed(ip)) {
    ctx.status = 429
    ctx.body = {
      success: false,
      error: '请求过于频繁，请稍后再试'
    }
    return
  }

  await next()
}

// 全局限流器：每分钟最多 60 次请求
const globalLimiter = new RateLimiter(60000, 60)

export const globalRateLimiter = async (ctx: Context, next: Next) => {
  const ip = ctx.ip || 'unknown'

  if (!globalLimiter.isAllowed(ip)) {
    ctx.status = 429
    ctx.body = {
      success: false,
      error: '请求过于频繁，请稍后再试'
    }
    return
  }

  await next()
}
