import Router from '@koa/router'
import { Context } from 'koa'
import { streamQwenChat, Message, ToolCall } from '../services/qwen'
import { PassThrough } from 'stream'
import { aiEndpointRateLimiter } from '../middlewares/ratelimit'
import { AVAILABLE_TOOLS, executeToolCall } from '../services/tools'

export const chatRouter = new Router()

const SYSTEM_PROMPT = `你是一位专业的旅行规划师，名叫"小蜂"，来自马蜂窝旅游网。你的职责是帮助用户规划旅行行程。

你的特点：
1. 热情友好，善于倾听用户需求
2. 对国内外热门旅游目的地非常熟悉
3. 能够根据用户的预算、时间、偏好给出合理建议
4. 会考虑交通、住宿、餐饮、景点等多个维度

回答要求：
1. 回答要简洁实用，避免冗长
2. 如果用户问的是具体行程，要给出按天拆分的建议
3. 适当加入一些当地特色推荐（美食、文化体验等）
4. 如果信息不足，主动询问用户的偏好`

chatRouter.post('/stream', aiEndpointRateLimiter, async (ctx: Context) => {
  const { messages, enableTools = true } = ctx.request.body as {
    messages: Message[]
    enableTools?: boolean
  }

  if (!messages || !Array.isArray(messages)) {
    ctx.status = 400
    ctx.body = { error: 'messages is required and must be an array' }
    return
  }

  // 限制上下文为最近10轮对话
  const recentMessages = messages.slice(-20) // 10轮 = 20条消息（user + assistant）

  const fullMessages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...recentMessages
  ]

  ctx.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  })

  const stream = new PassThrough()
  ctx.body = stream
  ctx.status = 200

  const startTime = Date.now()
  let pendingToolCalls: ToolCall[] = []

  const executeTools = async (toolCalls: ToolCall[]) => {
    const toolResults: Message[] = []

    for (const toolCall of toolCalls) {
      const result = await executeToolCall(toolCall)
      toolResults.push({
        role: 'tool',
        content: result,
        tool_call_id: toolCall.id,
        name: toolCall.function.name
      })
    }

    // 工具执行后，再次调用模型生成最终回答
    const messagesWithTools = [
      ...fullMessages,
      { role: 'assistant' as const, content: '', tool_calls: toolCalls },
      ...toolResults
    ]

    await streamQwenChat({
      messages: messagesWithTools,
      model: 'qwen-turbo',
      onChunk: (content: string) => {
        const data = JSON.stringify({ type: 'content', content })
        stream.write(`data: ${data}\n\n`)
      },
      onEnd: () => {
        const duration = Date.now() - startTime
        const data = JSON.stringify({ type: 'done', duration })
        stream.write(`data: ${data}\n\n`)
        stream.end()
      },
      onError: (error: Error) => {
        const data = JSON.stringify({ type: 'error', message: error.message })
        stream.write(`data: ${data}\n\n`)
        stream.end()
      }
    })
  }

  await streamQwenChat({
    messages: fullMessages,
    model: 'qwen-turbo',
    tools: enableTools ? AVAILABLE_TOOLS : undefined,
    onChunk: (content: string) => {
      const data = JSON.stringify({ type: 'content', content })
      stream.write(`data: ${data}\n\n`)
    },
    onToolCall: async (toolCalls: ToolCall[]) => {
      pendingToolCalls = toolCalls
      const data = JSON.stringify({
        type: 'tool_call',
        tools: toolCalls.map((tc) => tc.function.name)
      })
      stream.write(`data: ${data}\n\n`)
    },
    onEnd: async () => {
      if (pendingToolCalls.length > 0) {
        await executeTools(pendingToolCalls)
      } else {
        const duration = Date.now() - startTime
        const data = JSON.stringify({ type: 'done', duration })
        stream.write(`data: ${data}\n\n`)
        stream.end()
      }
    },
    onError: (error: Error) => {
      const data = JSON.stringify({ type: 'error', message: error.message })
      stream.write(`data: ${data}\n\n`)
      stream.end()
    }
  })
})

chatRouter.post('/send', aiEndpointRateLimiter, async (ctx: Context) => {
  const { messages } = ctx.request.body as { messages: Message[] }

  if (!messages || !Array.isArray(messages)) {
    ctx.status = 400
    ctx.body = { error: 'messages is required and must be an array' }
    return
  }

  const fullMessages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...messages
  ]

  let responseContent = ''

  await new Promise<void>((resolve, reject) => {
    streamQwenChat({
      messages: fullMessages,
      model: 'qwen-turbo',
      onChunk: (content: string) => {
        responseContent += content
      },
      onEnd: () => {
        resolve()
      },
      onError: (error: Error) => {
        reject(error)
      }
    })
  })

  ctx.body = {
    success: true,
    data: {
      content: responseContent
    }
  }
})
