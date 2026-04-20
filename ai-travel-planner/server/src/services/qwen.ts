import axios, { AxiosInstance } from 'axios'
import { aiRequestQueue } from './queue'
import { Tool } from './tools'

const DASHSCOPE_API_URL =
  'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation'

export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_calls?: ToolCall[]
  tool_call_id?: string
  name?: string
}

export interface ToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

// 创建带超时的 axios 实例
let axiosInstance: AxiosInstance | null = null

const getAxiosInstance = (): AxiosInstance => {
  if (!axiosInstance) {
    axiosInstance = axios.create({
      timeout: 180000, // 180秒超时，支持长行程
      headers: {
        'Content-Type': 'application/json'
      }
    })
  }
  return axiosInstance
}

// 流式调用 Qwen（用于生成行程）
export const callQwenStream = async (
  messages: Message[],
  model: string = 'qwen-plus',
  onChunk?: (chunk: string) => void
): Promise<string> => {
  const apiKey = process.env.DASHSCOPE_API_KEY

  if (!apiKey) {
    throw new Error('DASHSCOPE_API_KEY 环境变量未设置')
  }

  // 使用队列来管理并发请求
  const response = await aiRequestQueue.add(async () => {
    const axiosClient = getAxiosInstance()
    return await axiosClient.post(
      DASHSCOPE_API_URL,
      {
        model,
        input: { messages },
        parameters: {
          result_format: 'message',
          incremental_output: true,
          temperature: 0.7,
          max_tokens: 24000
        }
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-DashScope-SSE': 'enable'
        },
        responseType: 'stream'
      }
    )
  })

  return new Promise((resolve, reject) => {
    let fullContent = ''
    const stream = response.data

    stream.on('data', (chunk: Buffer) => {
      const lines = chunk.toString().split('\n')
      for (const line of lines) {
        if (line.startsWith('data:')) {
          try {
            const data = JSON.parse(line.slice(5))
            const content = data?.output?.choices?.[0]?.message?.content || ''
            if (content) {
              fullContent = content // 百炼返回的是完整内容，不是增量
              if (onChunk) {
                onChunk(content)
              }
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    })

    stream.on('end', () => {
      resolve(fullContent)
    })

    stream.on('error', (error: Error) => {
      reject(error)
    })
  })
}

// 非流式调用 Qwen（用于地点推荐等）
export const callQwenChat = async (
  messages: Message[],
  model: string = 'qwen-plus'
): Promise<string> => {
  const apiKey = process.env.DASHSCOPE_API_KEY

  if (!apiKey) {
    throw new Error('DASHSCOPE_API_KEY 环境变量未设置')
  }

  // 使用队列来管理并发请求
  const response = await aiRequestQueue.add(async () => {
    const axiosClient = getAxiosInstance()
    return await axiosClient.post(
      DASHSCOPE_API_URL,
      {
        model,
        input: { messages },
        parameters: {
          result_format: 'message',
          temperature: 0.7,
          max_tokens: 24000
        }
      },
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        }
      }
    )
  })

  // 调试日志
  console.log('Qwen API Response:', JSON.stringify(response.data, null, 2))

  // 百炼 API 返回格式：output.text（非流式）或 output.choices[0].message.content（流式）
  const result =
    response.data?.output?.text ||
    response.data?.output?.choices?.[0]?.message?.content ||
    ''

  if (!result) {
    console.error('Unexpected API response structure:', response.data)
    throw new Error('AI 返回内容为空')
  }

  return result
}

// 流式聊天（用于AI对话）
export const streamQwenChat = async (options: {
  messages: Message[]
  model?: string
  tools?: Tool[]
  onChunk: (content: string) => void
  onToolCall?: (toolCalls: ToolCall[]) => void
  onEnd: () => void
  onError: (error: Error) => void
}): Promise<void> => {
  const {
    messages,
    model = 'qwen-turbo',
    tools,
    onChunk,
    onToolCall,
    onEnd,
    onError
  } = options
  const apiKey = process.env.DASHSCOPE_API_KEY

  if (!apiKey) {
    onError(new Error('DASHSCOPE_API_KEY 环境变量未设置'))
    return
  }

  try {
    const requestBody: any = {
      model,
      input: { messages },
      parameters: {
        result_format: 'message',
        incremental_output: true,
        temperature: 0.7,
        max_tokens: 2000
      }
    }

    if (tools && tools.length > 0) {
      requestBody.parameters.tools = tools
    }

    const response = await aiRequestQueue.add(async () => {
      const axiosClient = getAxiosInstance()
      return await axiosClient.post(DASHSCOPE_API_URL, requestBody, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'X-DashScope-SSE': 'enable'
        },
        responseType: 'stream'
      })
    })

    const stream = response.data

    stream.on('data', (chunk: Buffer) => {
      const lines = chunk.toString().split('\n')
      for (const line of lines) {
        if (line.startsWith('data:')) {
          try {
            const data = JSON.parse(line.slice(5))
            const message = data?.output?.choices?.[0]?.message

            if (message) {
              // 处理工具调用
              if (message.tool_calls && onToolCall) {
                onToolCall(message.tool_calls)
              }

              // 处理文本内容
              const content = message.content || ''
              if (content) {
                onChunk(content)
              }
            }
          } catch {
            // 忽略解析错误
          }
        }
      }
    })

    stream.on('end', () => {
      onEnd()
    })

    stream.on('error', (error: Error) => {
      onError(error)
    })
  } catch (error: any) {
    onError(error)
  }
}
