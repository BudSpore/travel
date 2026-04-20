import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { Itinerary, ItineraryItem } from '../types'

export interface POIResult {
  id: string
  name: string
  address: string
  location: { lng: number; lat: number }
  type: string
  city: string
}

export interface ItineraryHistory {
  id: string
  name: string
  itinerary: Itinerary
  createdAt: number
  destinations: POIResult[]
  days: number
  budget: string
}

interface ItineraryState {
  // 当前行程
  itinerary: Itinerary | null
  // 待安排项目
  pendingItems: ItineraryItem[]
  // 选中的天
  selectedDay: number
  // 生成/重新规划状态
  isGenerating: boolean
  isRegenerating: boolean
  // 高亮的地点（用于地图联动）
  highlightedItem: ItineraryItem | null
  // 地图中心点
  mapCenter: { lng: number; lat: number } | null

  // LeftPanel表单状态
  destinations: POIResult[]
  days: number
  budget: string
  preferences: string[]
  travelMode: string

  // 历史行程列表
  historyItineraries: ItineraryHistory[]

  // Actions
  setItinerary: (itinerary: Itinerary | null) => void
  addPendingItem: (item: ItineraryItem) => void
  removePendingItem: (index: number) => void
  clearPendingItems: () => void
  setSelectedDay: (day: number) => void
  setIsGenerating: (value: boolean) => void
  setIsRegenerating: (value: boolean) => void
  setHighlightedItem: (item: ItineraryItem | null) => void
  setMapCenter: (center: { lng: number; lat: number } | null) => void

  // LeftPanel表单Actions
  setDestinations: (destinations: POIResult[]) => void
  addDestination: (destination: POIResult) => void
  removeDestination: (id: string) => void
  setDays: (days: number) => void
  setBudget: (budget: string) => void
  setPreferences: (preferences: string[]) => void
  togglePreference: (preference: string) => void
  setTravelMode: (mode: string) => void

  // 行程操作
  moveItem: (
    dayIndex: number,
    itemIndex: number,
    direction: 'up' | 'down'
  ) => void
  deleteItem: (dayIndex: number, itemIndex: number) => void
  moveItemToDay: (fromDay: number, itemIndex: number, toDay: number) => void

  // 历史行程管理
  saveToHistory: (name?: string) => void
  loadFromHistory: (id: string) => void
  deleteFromHistory: (id: string) => void
  createNewItinerary: () => void

  // 重置
  reset: () => void
}

const initialState = {
  itinerary: null,
  pendingItems: [],
  selectedDay: 0,
  isGenerating: false,
  isRegenerating: false,
  highlightedItem: null,
  mapCenter: null,
  // LeftPanel表单初始值
  destinations: [],
  days: 3,
  budget: '大众消费(800-1200元/天)',
  preferences: [],
  travelMode: 'solo',
  // 历史行程
  historyItineraries: []
}

export const useItineraryStore = create<ItineraryState>()(
  persist(
    (set, get) => ({
      ...initialState,

      setItinerary: (itinerary) =>
        set({ itinerary, selectedDay: itinerary ? 1 : 0 }),

      addPendingItem: (item) =>
        set((state) => ({
          pendingItems: [...state.pendingItems, item]
        })),

      removePendingItem: (index) =>
        set((state) => ({
          pendingItems: state.pendingItems.filter((_, i) => i !== index)
        })),

      clearPendingItems: () => set({ pendingItems: [] }),

      setSelectedDay: (day) => set({ selectedDay: day }),

      setIsGenerating: (value) => set({ isGenerating: value }),

      setIsRegenerating: (value) => set({ isRegenerating: value }),

      setHighlightedItem: (item) => {
        set({ highlightedItem: item })
        // 如果有坐标，更新地图中心
        if (item?.coordinates) {
          set({
            mapCenter: { lng: item.coordinates.lng, lat: item.coordinates.lat }
          })
        }
      },

      setMapCenter: (center) => set({ mapCenter: center }),

      // LeftPanel表单Actions实现
      setDestinations: (destinations) => set({ destinations }),

      addDestination: (destination) =>
        set((state) => ({
          destinations: [...state.destinations, destination]
        })),

      removeDestination: (id) =>
        set((state) => ({
          destinations: state.destinations.filter((d) => d.id !== id)
        })),

      setDays: (days) => set({ days }),

      setBudget: (budget) => set({ budget }),

      setPreferences: (preferences) => set({ preferences }),

      togglePreference: (preference) =>
        set((state) => ({
          preferences: state.preferences.includes(preference)
            ? state.preferences.filter((p) => p !== preference)
            : [...state.preferences, preference]
        })),

      setTravelMode: (mode) => set({ travelMode: mode }),

      // 历史行程管理实现
      saveToHistory: (name) => {
        const { itinerary, destinations, days, budget, historyItineraries } =
          get()
        if (!itinerary) return

        // 检查是否已存在相同目的地的行程，如果存在则更新而不是新建
        const existingIndex = historyItineraries.findIndex(
          (h) => h.itinerary.destination === itinerary.destination
        )

        const historyItem: ItineraryHistory = {
          id:
            existingIndex >= 0
              ? historyItineraries[existingIndex].id
              : Date.now().toString(),
          name: name || `${itinerary.destination} ${days}日游`,
          itinerary,
          createdAt: Date.now(),
          destinations,
          days,
          budget
        }

        let newHistory: ItineraryHistory[]
        if (existingIndex >= 0) {
          // 更新已存在的行程
          newHistory = [...historyItineraries]
          newHistory[existingIndex] = historyItem
          // 将更新的行程移到最前面
          newHistory.unshift(newHistory.splice(existingIndex, 1)[0])
        } else {
          // 新增行程
          newHistory = [historyItem, ...historyItineraries].slice(0, 10)
        }

        set({ historyItineraries: newHistory })
      },

      loadFromHistory: (id) => {
        const { historyItineraries } = get()
        const history = historyItineraries.find((h) => h.id === id)
        if (!history) return

        set({
          itinerary: history.itinerary,
          destinations: history.destinations,
          days: history.days,
          budget: history.budget,
          selectedDay: 1
        })
      },

      deleteFromHistory: (id) => {
        const { historyItineraries } = get()
        set({
          historyItineraries: historyItineraries.filter((h) => h.id !== id)
        })
      },

      createNewItinerary: () => {
        set({
          itinerary: null,
          pendingItems: [],
          selectedDay: 0,
          destinations: [],
          days: 3,
          budget: '大众消费(800-1200元/天)',
          preferences: [],
          travelMode: 'solo',
          highlightedItem: null,
          mapCenter: null
        })
      },

      moveItem: (dayIndex, itemIndex, direction) => {
        const { itinerary } = get()
        if (!itinerary) return

        const newItinerary = { ...itinerary }
        const dayPlan = newItinerary.itinerary.find((d) => d.day === dayIndex)
        if (!dayPlan?.items) return

        const newIndex = direction === 'up' ? itemIndex - 1 : itemIndex + 1
        if (newIndex < 0 || newIndex >= dayPlan.items.length) return

        const items = [...dayPlan.items]
        const [removed] = items.splice(itemIndex, 1)
        items.splice(newIndex, 0, removed)
        dayPlan.items = items

        set({ itinerary: newItinerary })
      },

      deleteItem: (dayIndex, itemIndex) => {
        const { itinerary } = get()
        if (!itinerary) return

        const newItinerary = { ...itinerary }
        const dayPlan = newItinerary.itinerary.find((d) => d.day === dayIndex)
        if (!dayPlan?.items) return

        dayPlan.items = dayPlan.items.filter((_, i) => i !== itemIndex)
        set({ itinerary: newItinerary })
      },

      moveItemToDay: (fromDay, itemIndex, toDay) => {
        const { itinerary } = get()
        if (!itinerary) return

        const newItinerary = { ...itinerary }
        const fromDayPlan = newItinerary.itinerary.find(
          (d) => d.day === fromDay
        )
        const toDayPlan = newItinerary.itinerary.find((d) => d.day === toDay)
        if (!fromDayPlan?.items || !toDayPlan) return

        const [item] = fromDayPlan.items.splice(itemIndex, 1)
        if (!toDayPlan.items) toDayPlan.items = []
        toDayPlan.items.push(item)

        set({ itinerary: newItinerary })
      },

      reset: () => set(initialState)
    }),
    {
      name: 'itinerary-storage',
      partialize: (state) => ({
        itinerary: state.itinerary,
        pendingItems: state.pendingItems,
        selectedDay: state.selectedDay,
        // LeftPanel表单状态持久化
        destinations: state.destinations,
        days: state.days,
        budget: state.budget,
        preferences: state.preferences,
        travelMode: state.travelMode,
        // 历史行程持久化
        historyItineraries: state.historyItineraries
      })
    }
  )
)
