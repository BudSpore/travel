import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Message } from '../types'

interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
}

interface ChatState {
  conversations: Conversation[]
  currentConversationId: string | null
  isLoading: boolean
  streamingContent: string

  // Actions
  createConversation: () => string
  setCurrentConversation: (id: string) => void
  addMessage: (conversationId: string, message: Message) => void
  updateLastMessage: (conversationId: string, content: string) => void
  setLoading: (loading: boolean) => void
  appendStreamingContent: (content: string) => void
  clearStreamingContent: () => void
  getCurrentConversation: () => Conversation | undefined
  deleteConversation: (id: string) => void
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      currentConversationId: null,
      isLoading: false,
      streamingContent: '',

      createConversation: () => {
        const id = Math.random().toString(36).substring(2, 15)
        const newConversation: Conversation = {
          id,
          title: '新对话',
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        set((state) => ({
          conversations: [newConversation, ...state.conversations],
          currentConversationId: id,
        }))
        return id
      },

      setCurrentConversation: (id) => {
        set({ currentConversationId: id })
      },

      addMessage: (conversationId, message) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id === conversationId) {
              // 更新标题（使用第一条用户消息）
              let title = conv.title
              if (conv.messages.length === 0 && message.role === 'user') {
                title = message.content.slice(0, 20) + (message.content.length > 20 ? '...' : '')
              }
              return {
                ...conv,
                title,
                messages: [...conv.messages, message],
                updatedAt: Date.now(),
              }
            }
            return conv
          }),
        }))
      },

      updateLastMessage: (conversationId, content) => {
        set((state) => ({
          conversations: state.conversations.map((conv) => {
            if (conv.id === conversationId && conv.messages.length > 0) {
              const messages = [...conv.messages]
              messages[messages.length - 1] = {
                ...messages[messages.length - 1],
                content,
              }
              return { ...conv, messages, updatedAt: Date.now() }
            }
            return conv
          }),
        }))
      },

      setLoading: (loading) => {
        set({ isLoading: loading })
      },

      appendStreamingContent: (content) => {
        set((state) => ({
          streamingContent: state.streamingContent + content,
        }))
      },

      clearStreamingContent: () => {
        set({ streamingContent: '' })
      },

      getCurrentConversation: () => {
        const state = get()
        return state.conversations.find((c) => c.id === state.currentConversationId)
      },

      deleteConversation: (id) => {
        set((state) => {
          const newConversations = state.conversations.filter((c) => c.id !== id)
          return {
            conversations: newConversations,
            currentConversationId:
              state.currentConversationId === id
                ? newConversations[0]?.id || null
                : state.currentConversationId,
          }
        })
      },
    }),
    {
      name: 'chat-storage',
      partialize: (state) => ({
        conversations: state.conversations,
        currentConversationId: state.currentConversationId,
      }),
    }
  )
)
