import { useCallback, useState } from 'react'
import { generateItinerary, regenerateItinerary } from '../services/api'
import LeftPanel from '../components/LeftPanel'
import MiddlePanel from '../components/MiddlePanel'
import MapView from '../components/MapView'
import { useItineraryStore } from '../store/itineraryStore'
import { Plus, History, Trash2, Clock } from 'lucide-react'

export default function ItineraryPage() {
  const [showHistory, setShowHistory] = useState(false)

  // 使用Zustand store持久化状态
  const {
    itinerary,
    pendingItems,
    selectedDay,
    isGenerating,
    isRegenerating,
    highlightedItem,
    mapCenter,
    historyItineraries,
    setItinerary,
    addPendingItem,
    removePendingItem,
    clearPendingItems,
    setSelectedDay,
    setIsGenerating,
    setIsRegenerating,
    setHighlightedItem,
    setMapCenter,
    moveItem,
    deleteItem,
    saveToHistory,
    loadFromHistory,
    deleteFromHistory,
    createNewItinerary
  } = useItineraryStore()
  // 生成行程
  const handleGenerateItinerary = useCallback(
    async (params: {
      destinations: string[]
      days: number
      budget: string
      preferences: string[]
      travelMode: string
    }) => {
      setIsGenerating(true)
      try {
        const result = await generateItinerary({
          destination: params.destinations.join(','),
          days: params.days,
          budget: params.budget,
          preferences: params.preferences,
          travelers: params.travelMode
        })
        if (result.itinerary) {
          setItinerary(result.itinerary)
          clearPendingItems()
          // 自动保存到历史
          setTimeout(() => saveToHistory(), 500)
        } else {
          alert('行程生成失败，请重试')
        }
      } catch (error) {
        console.error('Failed to generate itinerary:', error)
        alert(
          '行程生成失败：' +
            (error instanceof Error
              ? error.message
              : '网络错误，请检查网络连接后重试')
        )
      } finally {
        setIsGenerating(false)
      }
    },
    [setItinerary, clearPendingItems, setIsGenerating, saveToHistory]
  )

  // 重新规划行程
  const handleRegenerate = useCallback(async () => {
    if (!itinerary) return
    setIsRegenerating(true)
    try {
      // 将待安排项目添加到行程中
      const updatedItinerary = { ...itinerary }
      if (pendingItems.length > 0 && updatedItinerary.itinerary.length > 0) {
        // 将待安排项目添加到第一天
        updatedItinerary.itinerary[0].items = [
          ...(updatedItinerary.itinerary[0].items || []),
          ...pendingItems
        ]
      }

      const result = await regenerateItinerary(updatedItinerary)
      if (result.itinerary) {
        setItinerary(result.itinerary)
        clearPendingItems()
        // 重新规划后自动保存到历史
        setTimeout(() => saveToHistory(), 500)
      } else {
        alert('重新规划失败，请重试')
      }
    } catch (error) {
      console.error('Failed to regenerate itinerary:', error)
      alert(
        '重新规划失败：' +
          (error instanceof Error
            ? error.message
            : '网络错误，请检查网络连接后重试')
      )
    } finally {
      setIsRegenerating(false)
    }
  }, [
    itinerary,
    pendingItems,
    setItinerary,
    clearPendingItems,
    setIsRegenerating,
    saveToHistory
  ])

  // 添加待安排项目，并移动地图到该位置
  const handleAddPendingItem = useCallback(
    (item: import('../types').ItineraryItem) => {
      addPendingItem(item)
      // 如果有坐标，移动地图到该位置
      if (item.coordinates) {
        setMapCenter({ lng: item.coordinates.lng, lat: item.coordinates.lat })
        setHighlightedItem(item)
      }
    },
    [addPendingItem, setMapCenter, setHighlightedItem]
  )

  // 移除待安排项目
  const handleRemovePendingItem = useCallback(
    (index: number) => {
      removePendingItem(index)
    },
    [removePendingItem]
  )

  // 移动行程项目
  const handleMoveItem = useCallback(
    (dayIndex: number, itemIndex: number, direction: 'up' | 'down') => {
      moveItem(dayIndex, itemIndex, direction)
    },
    [moveItem]
  )

  // 删除行程项目
  const handleDeleteItem = useCallback(
    (dayIndex: number, itemIndex: number) => {
      deleteItem(dayIndex, itemIndex)
    },
    [deleteItem]
  )

  // 滚动到地图标记
  const handleScrollToItem = useCallback(
    (item: import('../types').ItineraryItem) => {
      setHighlightedItem(item)
    },
    [setHighlightedItem]
  )

  return (
    <div className="flex h-screen bg-gray-50">
      {/* 历史行程侧边栏 */}
      {showHistory && (
        <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-semibold text-gray-800 flex items-center">
              <History className="w-4 h-4 mr-2" />
              历史行程
            </h3>
            <button
              onClick={() => setShowHistory(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              ✕
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {historyItineraries.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-8">
                暂无历史行程
              </p>
            ) : (
              historyItineraries.map((history) => (
                <div
                  key={history.id}
                  className="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer group"
                >
                  <div
                    onClick={() => {
                      loadFromHistory(history.id)
                      setShowHistory(false)
                    }}
                  >
                    <h4 className="font-medium text-gray-800 text-sm mb-1">
                      {history.name}
                    </h4>
                    <div className="flex items-center text-xs text-gray-500 mb-2">
                      <Clock className="w-3 h-3 mr-1" />
                      {new Date(history.createdAt).toLocaleDateString('zh-CN')}
                    </div>
                    <div className="text-xs text-gray-600">
                      {history.days}天 · {history.budget}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      deleteFromHistory(history.id)
                    }}
                    className="mt-2 text-xs text-red-500 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity flex items-center"
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    删除
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      <LeftPanel
        onGenerateItinerary={handleGenerateItinerary}
        isGenerating={isGenerating}
      />

      {/* 中间内容区 */}
      <div className="flex-1 flex flex-col">
        {/* 顶部工具栏 */}
        <div className="h-12 bg-white border-b border-gray-200 flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                // 如果当前有行程，先保存到历史再创建新行程
                if (itinerary) {
                  saveToHistory()
                }
                createNewItinerary()
              }}
              className="px-3 py-1.5 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center text-sm font-medium"
            >
              <Plus className="w-4 h-4 mr-1" />
              新建行程
            </button>
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center text-sm font-medium"
            >
              <History className="w-4 h-4 mr-1" />
              历史记录
            </button>
          </div>
          {itinerary && (
            <div className="text-sm text-gray-600">
              {itinerary.destination} · {itinerary.days}天
            </div>
          )}
        </div>

        {/* 中间面板 */}
        <div className="flex-1 flex overflow-hidden">
          <MiddlePanel
            itinerary={itinerary}
            pendingItems={pendingItems}
            onAddPendingItem={handleAddPendingItem}
            onRemovePendingItem={handleRemovePendingItem}
            onMoveItem={handleMoveItem}
            onDeleteItem={handleDeleteItem}
            onRegenerate={handleRegenerate}
            onScrollToItem={handleScrollToItem}
            isRegenerating={isRegenerating}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
          />

          {/* 右侧地图 */}
          <div className="flex-1">
            <MapView
              items={
                itinerary
                  ? selectedDay > 0
                    ? itinerary.itinerary.find((d) => d.day === selectedDay)
                        ?.items || []
                    : itinerary.itinerary.flatMap((d) => d.items || [])
                  : []
              }
              hotel={
                itinerary && selectedDay > 0
                  ? itinerary.itinerary.find((d) => d.day === selectedDay)
                      ?.hotel
                  : undefined
              }
              selectedIndex={
                highlightedItem && selectedDay > 0
                  ? (itinerary?.itinerary
                      .find((d) => d.day === selectedDay)
                      ?.items.findIndex((item) => item === highlightedItem) ??
                    null)
                  : null
              }
              onMarkerClick={(index) => {
                if (selectedDay > 0) {
                  const item = itinerary?.itinerary.find(
                    (d) => d.day === selectedDay
                  )?.items[index]
                  if (item) setHighlightedItem(item)
                } else if (itinerary) {
                  const allItems = itinerary.itinerary.flatMap(
                    (d) => d.items || []
                  )
                  const item = allItems[index]
                  if (item) setHighlightedItem(item)
                }
              }}
              centerTo={mapCenter}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
