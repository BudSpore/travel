// 简单的请求队列，用于控制并发
class RequestQueue {
  private queue: Array<() => Promise<any>> = []
  private running = 0
  private maxConcurrent: number

  constructor(maxConcurrent: number = 3) {
    this.maxConcurrent = maxConcurrent
  }

  async add<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const task = async () => {
        try {
          const result = await fn()
          resolve(result)
        } catch (error) {
          reject(error)
        } finally {
          this.running--
          this.processNext()
        }
      }

      this.queue.push(task)
      this.processNext()
    })
  }

  private processNext() {
    if (this.running >= this.maxConcurrent || this.queue.length === 0) {
      return
    }

    const task = this.queue.shift()
    if (task) {
      this.running++
      task()
    }
  }
}

// AI 请求队列，限制并发数为 2
export const aiRequestQueue = new RequestQueue(2)

// 获取队列统计信息
export const getQueueStats = () => {
  return {
    pending: 0,
    running: 0,
    maxConcurrent: 2
  }
}
