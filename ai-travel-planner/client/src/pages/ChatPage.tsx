import { useState, useRef, useEffect } from 'react'
import {
  Send,
  Plus,
  Loader2,
  Bot,
  User,
  StopCircle,
  Wrench
} from 'lucide-react'
import { useChatStore } from '../stores/chatStore'
import { streamChat } from '../services/api'
import type { Message } from '../types'
import ReactMarkdown from 'react-markdown'

function ChatPage() {
  const [input, setInput] = useState('')
  const [toolsInUse, setToolsInUse] = useState<string[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const {
    conversations,
    currentConversationId,
    isLoading,
    streamingContent,
    createConversation,
    setCurrentConversation,
    addMessage,
    updateLastMessage,
    setLoading,
    appendStreamingContent,
    clearStreamingContent,
    getCurrentConversation
  } = useChatStore()

  const currentConversation = getCurrentConversation()

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [currentConversation?.messages, streamingContent])

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
      setLoading(false)
      setToolsInUse([])
    }
  }

  const handleSend = async () => {
    if (!input.trim() || isLoading) return

    let convId = currentConversationId
    if (!convId) {
      convId = createConversation()
    }

    const userMessage: Message = {
      id: Math.random().toString(36).substring(2, 15),
      role: 'user',
      content: input.trim(),
      timestamp: Date.now()
    }

    addMessage(convId, userMessage)
    setInput('')
    setLoading(true)
    clearStreamingContent()
    setToolsInUse([])

    const assistantMessage: Message = {
      id: Math.random().toString(36).substring(2, 15),
      role: 'assistant',
      content: '',
      timestamp: Date.now()
    }
    addMessage(convId, assistantMessage)

    // 限制为最近10轮对话
    const allMessages = getCurrentConversation()?.messages.slice(0, -1) || []
    const recentMessages = allMessages.slice(-20).map((m) => ({
      role: m.role,
      content: m.content
    }))

    abortControllerRef.current = new AbortController()

    await streamChat(recentMessages, {
      onChunk: (content) => {
        appendStreamingContent(content)
        updateLastMessage(convId!, streamingContent + content)
      },
      onToolCall: (tools) => {
        setToolsInUse(tools)
      },
      onEnd: () => {
        const finalContent = useChatStore.getState().streamingContent
        updateLastMessage(convId!, finalContent)
        setLoading(false)
        clearStreamingContent()
        setToolsInUse([])
        abortControllerRef.current = null
      },
      onError: (error) => {
        if (error.includes('aborted')) {
          updateLastMessage(
            convId!,
            useChatStore.getState().streamingContent + '\n\n[已停止生成]'
          )
        } else {
          updateLastMessage(convId!, `抱歉，发生了错误：${error}`)
        }
        setLoading(false)
        clearStreamingContent()
        setToolsInUse([])
        abortControllerRef.current = null
      },
      signal: abortControllerRef.current.signal
    })
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="h-full flex">
      {/* 侧边栏 - 会话列表 */}
      <div className="w-64 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4">
          <button
            onClick={() => createConversation()}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg hover:bg-primary-600 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新对话
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((conv) => (
            <button
              key={conv.id}
              onClick={() => setCurrentConversation(conv.id)}
              className={`w-full px-4 py-3 text-left text-sm truncate hover:bg-gray-50 transition-colors ${
                conv.id === currentConversationId
                  ? 'bg-primary-50 text-primary-600'
                  : 'text-gray-700'
              }`}
            >
              {conv.title}
            </button>
          ))}
          {conversations.length === 0 && (
            <div className="px-4 py-8 text-center text-gray-400 text-sm">
              暂无对话记录
            </div>
          )}
        </div>
      </div>

      {/* 主聊天区域 */}
      <div className="flex-1 flex flex-col">
        {/* 消息列表 */}
        <div className="flex-1 overflow-y-auto p-6">
          {!currentConversation || currentConversation.messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <Bot className="w-16 h-16 mb-4 text-primary-300" />
              <h2 className="text-xl font-medium text-gray-600 mb-2">
                你好，我是小蜂
              </h2>
              <p className="text-sm">
                你的 AI 旅行规划助手，有什么可以帮你的？
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-md">
                {[
                  '帮我规划一个北京3日游',
                  '推荐一些云南的小众景点',
                  '亲子游去哪里比较好？'
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() => setInput(suggestion)}
                    className="px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg hover:border-primary-300 hover:text-primary-600 transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              {currentConversation.messages.map((message, index) => (
                <div
                  key={message.id}
                  className={`flex gap-4 ${message.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                      message.role === 'user' ? 'bg-primary-500' : 'bg-gray-100'
                    }`}
                  >
                    {message.role === 'user' ? (
                      <User className="w-4 h-4 text-white" />
                    ) : (
                      <Bot className="w-4 h-4 text-gray-600" />
                    )}
                  </div>
                  <div
                    className={`flex-1 px-4 py-3 rounded-2xl ${
                      message.role === 'user'
                        ? 'bg-primary-500 text-white'
                        : 'bg-white border border-gray-200'
                    }`}
                  >
                    {message.role === 'assistant' ? (
                      <div className="prose prose-sm max-w-none">
                        {index === currentConversation.messages.length - 1 &&
                          toolsInUse.length > 0 && (
                            <div className="flex items-center gap-2 mb-2 text-sm text-blue-600">
                              <Wrench className="w-4 h-4 animate-pulse" />
                              <span>正在调用工具: {toolsInUse.join(', ')}</span>
                            </div>
                          )}
                        <ReactMarkdown>
                          {index === currentConversation.messages.length - 1 &&
                          isLoading
                            ? streamingContent || '思考中...'
                            : message.content}
                        </ReactMarkdown>
                        {index === currentConversation.messages.length - 1 &&
                          isLoading && <span className="typing-cursor" />}
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    )}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* 输入区域 */}
        <div className="border-t border-gray-200 bg-white p-4">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-end gap-3">
              <div className="flex-1 relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="输入你的旅行需求，例如：帮我规划一个杭州2日游..."
                  className="w-full px-4 py-3 pr-12 border border-gray-200 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  rows={1}
                  disabled={isLoading}
                />
              </div>
              {isLoading ? (
                <button
                  onClick={handleStop}
                  className="px-4 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors"
                  title="停止生成"
                >
                  <StopCircle className="w-5 h-5" />
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="px-4 py-3 bg-primary-500 text-white rounded-xl hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Send className="w-5 h-5" />
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-400 text-center">
              AI 生成内容仅供参考，请以实际情况为准
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatPage
