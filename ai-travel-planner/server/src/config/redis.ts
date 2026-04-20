// Redis 配置（可选，用于缓存）
let redisClient: any = null

export const getRedisClient = () => {
  if (!process.env.REDIS_URL) {
    console.log('⚠️  REDIS_URL not configured, caching disabled')
    return null
  }
  return redisClient
}

export const closeRedis = async () => {
  if (redisClient) {
    await redisClient.quit()
    redisClient = null
  }
}
