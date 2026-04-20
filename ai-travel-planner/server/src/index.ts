import Koa from 'koa'
import Router from '@koa/router'
import { bodyParser } from '@koa/bodyparser'
import cors from '@koa/cors'
import dotenv from 'dotenv'
import { chatRouter } from './routes/chat'
import { itineraryRouter } from './routes/itinerary'
import amapRouter from './routes/amap'
import { loggerMiddleware } from './middlewares/logger'
import { errorMiddleware } from './middlewares/error'
import { globalRateLimiter } from './middlewares/ratelimit'
import { getRedisClient, closeRedis } from './config/redis'
import { getQueueStats } from './services/queue'
import { qwenCircuitBreaker } from './services/circuitBreaker'

dotenv.config()

const app = new Koa()
const router = new Router()

getRedisClient()

// 中间件
app.use(
  cors({
    origin: '*',
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposeHeaders: [
      'X-Request-Id',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset'
    ]
  })
)
app.use(bodyParser())
app.use(loggerMiddleware)
app.use(errorMiddleware)
app.use(globalRateLimiter)

// 健康检查
router.get('/health', (ctx) => {
  const redis = getRedisClient()
  ctx.body = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    redis: redis ? 'connected' : 'disconnected'
  }
})

router.get('/metrics', (ctx) => {
  const queueStats = getQueueStats()
  const circuitStats = qwenCircuitBreaker.getStats()

  ctx.body = {
    queue: queueStats,
    circuitBreaker: circuitStats,
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    timestamp: new Date().toISOString()
  }
})

// API 路由
router.use('/api/chat', chatRouter.routes(), chatRouter.allowedMethods())
router.use(
  '/api/itinerary',
  itineraryRouter.routes(),
  itineraryRouter.allowedMethods()
)
router.use('/api/amap', amapRouter.routes(), amapRouter.allowedMethods())

app.use(router.routes())
app.use(router.allowedMethods())

const PORT = process.env.PORT || 3001

const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`)
  console.log(`📝 Health check: http://localhost:${PORT}/health`)
  console.log(`📊 Metrics: http://localhost:${PORT}/metrics`)
  console.log(`⚡ High-concurrency optimizations enabled`)
  console.log(
    `🔧 Debug: Environment=${process.env.NODE_ENV || 'development'}, Redis=${getRedisClient() ? 'connected' : 'disconnected'}`
  )
})

process.on('SIGTERM', async () => {
  console.log('\n🛑 SIGTERM received, shutting down gracefully...')
  server.close(async () => {
    console.log('✅ HTTP server closed')
    await closeRedis()
    console.log('✅ Redis connection closed')
    process.exit(0)
  })

  setTimeout(() => {
    console.error('⚠️  Forced shutdown after timeout')
    process.exit(1)
  }, 30000)
})

process.on('SIGINT', async () => {
  console.log('\n🛑 SIGINT received, shutting down gracefully...')
  server.close(async () => {
    console.log('✅ HTTP server closed')
    await closeRedis()
    console.log('✅ Redis connection closed')
    process.exit(0)
  })
})

process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error)
  process.exit(1)
})

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason)
})
