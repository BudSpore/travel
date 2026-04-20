import { useState, useRef, useEffect } from 'react'
import {
  Plus,
  MoreHorizontal,
  ChevronUp,
  ChevronDown,
  Trash2,
  MoveRight,
  Star,
  MapPin,
  Clock,
  Car,
  RefreshCw,
  Search,
  X,
  Loader2,
  AlertTriangle
} from 'lucide-react'
import { Itinerary, ItineraryItem } from '../types'
import { searchPOI, POIResult } from '../services/api'

interface MiddlePanelProps {
  itinerary: Itinerary | null
  pendingItems: ItineraryItem[]
  onAddPendingItem: (item: ItineraryItem) => void
  onRemovePendingItem: (index: number) => void
  onMoveItem: (
    fromDay: number,
    itemIndex: number,
    direction: 'up' | 'down'
  ) => void
  onDeleteItem: (dayIndex: number, itemIndex: number) => void
  onRegenerate: () => void
  onScrollToItem: (item: ItineraryItem) => void
  isRegenerating: boolean
  selectedDay: number
  onSelectDay: (day: number) => void
}

export default function MiddlePanel({
  itinerary,
  pendingItems,
  onAddPendingItem,
  onRemovePendingItem,
  onMoveItem,
  onDeleteItem,
  onRegenerate,
  onScrollToItem,
  isRegenerating,
  selectedDay,
  onSelectDay
}: MiddlePanelProps) {
  const [activeTab, setActiveTab] = useState<'overview' | number | 'pending'>(
    'overview'
  )
  const [showAddModal, setShowAddModal] = useState(false)
  const [searchKeyword, setSearchKeyword] = useState('')
  const [searchResults, setSearchResults] = useState<POIResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  // 点击外部关闭菜单
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenu(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 搜索地点
  useEffect(() => {
    if (!searchKeyword.trim()) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const city = itinerary?.destination?.split(/[、,，]/)[0] || '全国'
        const results = await searchPOI(searchKeyword, city)
        setSearchResults(results.slice(0, 10))
      } catch (error) {
        console.error('Search failed:', error)
      } finally {
        setIsSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [searchKeyword, itinerary?.destination])

  const handleAddPlace = (poi: POIResult) => {
    const newItem: ItineraryItem = {
      time: '待安排',
      activity: poi.name,
      location: poi.address,
      description: '',
      cost: '待定',
      coordinates: poi.location,
      isManuallyAdded: true
    }
    onAddPendingItem(newItem)
    setShowAddModal(false)
    setSearchKeyword('')
    setSearchResults([])
  }

  const currentDayPlan = itinerary?.itinerary?.find(
    (d) => d.day === selectedDay
  )

  const renderItemCard = (
    item: ItineraryItem,
    dayIndex: number,
    itemIndex: number,
    isLast: boolean
  ) => {
    const menuId = `${dayIndex}-${itemIndex}`
    const isCrossCity = item.isManuallyAdded && (item as any).crossCityWarning

    return (
      <div
        key={itemIndex}
        className="relative"
        onMouseEnter={() => onScrollToItem(item)}
      >
        {/* 连接线 */}
        {!isLast && (
          <div className="absolute left-6 top-16 bottom-0 w-0.5 bg-gray-200" />
        )}

        <div
          className={`flex items-start space-x-4 p-4 rounded-xl transition-all hover:bg-gray-50 group
          ${item.isManuallyAdded ? 'bg-green-50/50' : ''}
          ${isCrossCity ? 'bg-yellow-50 border border-yellow-200' : ''}`}
        >
          {/* 序号 */}
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold flex-shrink-0
            ${item.isManuallyAdded ? 'bg-green-500' : 'bg-blue-500'}`}
          >
            {itemIndex + 1}
          </div>

          {/* 内容 */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center space-x-2 mb-1">
              <h4 className="font-semibold text-gray-800 truncate">
                {item.activity}
              </h4>
              {item.rating && (
                <span className="flex items-center text-orange-500 text-sm">
                  <Star className="w-3.5 h-3.5 fill-current mr-0.5" />
                  {item.rating}
                </span>
              )}
              {item.isManuallyAdded && (
                <span className="px-2 py-0.5 bg-green-100 text-green-600 text-xs rounded-full">
                  手动添加
                </span>
              )}
              {isCrossCity && (
                <span className="flex items-center px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs rounded-full">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  跨城市
                </span>
              )}
            </div>

            {item.location && (
              <p className="text-sm text-gray-500 flex items-center mb-1">
                <MapPin className="w-3.5 h-3.5 mr-1 flex-shrink-0" />
                <span className="truncate">{item.location}</span>
              </p>
            )}

            <div className="flex items-center space-x-4 text-sm text-gray-500">
              {item.time && (
                <span className="flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1" />
                  {item.time}
                </span>
              )}
              {item.cost && (
                <span className="text-blue-600 font-medium">{item.cost}</span>
              )}
            </div>

            {item.description && (
              <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                {item.description}
              </p>
            )}

            {item.tips && (
              <p className="text-sm text-blue-500 mt-1">💡 {item.tips}</p>
            )}
          </div>

          {/* 操作菜单 */}
          <div
            className="relative"
            ref={activeMenu === menuId ? menuRef : null}
          >
            <button
              onClick={() =>
                setActiveMenu(activeMenu === menuId ? null : menuId)
              }
              className="p-2 rounded-lg hover:bg-gray-200 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <MoreHorizontal className="w-5 h-5 text-gray-500" />
            </button>

            {activeMenu === menuId && (
              <div className="absolute right-0 top-10 w-40 bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1">
                {itinerary && itinerary.itinerary.length > 1 && (
                  <button
                    onClick={() => {
                      // 移动到其他天的逻辑
                      setActiveMenu(null)
                    }}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center"
                  >
                    <MoveRight className="w-4 h-4 mr-2 text-gray-400" />
                    移动到...
                  </button>
                )}
                <button
                  onClick={() => {
                    onMoveItem(dayIndex, itemIndex, 'up')
                    setActiveMenu(null)
                  }}
                  disabled={itemIndex === 0}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center disabled:opacity-50"
                >
                  <ChevronUp className="w-4 h-4 mr-2 text-gray-400" />
                  上移一位
                </button>
                <button
                  onClick={() => {
                    onMoveItem(dayIndex, itemIndex, 'down')
                    setActiveMenu(null)
                  }}
                  disabled={isLast}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center disabled:opacity-50"
                >
                  <ChevronDown className="w-4 h-4 mr-2 text-gray-400" />
                  下移一位
                </button>
                <button
                  onClick={() => {
                    onDeleteItem(dayIndex, itemIndex)
                    setActiveMenu(null)
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-red-50 text-red-600 flex items-center"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  删除
                </button>
              </div>
            )}
          </div>
        </div>

        {/* 交通信息 */}
        {!isLast && (
          <div className="ml-16 py-2 flex items-center text-sm text-gray-400">
            <Car className="w-4 h-4 mr-2" />
            <span>约15分钟 · 5公里</span>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-gray-50 overflow-hidden">
      {/* 头部标题 */}
      {itinerary && (
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-800">
                {itinerary.destination} {itinerary.days}日游
              </h1>
              <p className="text-sm text-gray-500">
                预算：{itinerary.totalBudget}
              </p>
            </div>
            <button
              onClick={onRegenerate}
              disabled={isRegenerating || pendingItems.length === 0}
              className={`flex items-center px-4 py-2 rounded-xl font-medium transition-all
                ${
                  pendingItems.length > 0
                    ? 'bg-gradient-to-r from-orange-400 to-pink-500 text-white hover:from-orange-500 hover:to-pink-600'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
            >
              {isRegenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  重新规划中...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 mr-2" />
                  重新规划行程
                  {pendingItems.length > 0 && (
                    <span className="ml-2 px-1.5 py-0.5 bg-white/20 rounded text-xs">
                      {pendingItems.length}
                    </span>
                  )}
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Day标签栏 */}
      {itinerary && (
        <div className="bg-white border-b border-gray-200 px-6 py-3">
          <div className="flex items-center space-x-2 overflow-x-auto pb-1">
            <button
              onClick={() => {
                setActiveTab('overview')
                onSelectDay(0)
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all
                ${activeTab === 'overview' ? 'bg-gray-800 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >
              总览
            </button>

            {itinerary.itinerary.map((day) => {
              const isCrossCity =
                day.theme?.includes('跨城') || day.theme?.includes('跃迁')
              return (
                <button
                  key={day.day}
                  onClick={() => {
                    setActiveTab(day.day)
                    onSelectDay(day.day)
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all
                    ${
                      activeTab === day.day
                        ? isCrossCity
                          ? 'bg-gradient-to-r from-orange-400 to-orange-500 text-white'
                          : 'bg-blue-500 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                >
                  第{day.day}天
                  {day.theme && (
                    <span className="ml-1 opacity-80">
                      {day.theme.slice(0, 6)}
                    </span>
                  )}
                </button>
              )
            })}

            <button
              onClick={() => {
                setActiveTab('pending')
                onSelectDay(0)
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all flex items-center
                ${activeTab === 'pending' ? 'bg-yellow-500 text-white' : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'}`}
            >
              待安排
              {pendingItems.length > 0 && (
                <span
                  className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs
                  ${activeTab === 'pending' ? 'bg-white/20' : 'bg-yellow-500 text-white'}`}
                >
                  {pendingItems.length}
                </span>
              )}
            </button>

            {/* 添加地点按钮 */}
            <button
              onClick={() => setShowAddModal(true)}
              className="p-2 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* 内容区域 */}
      <div className="flex-1 overflow-y-auto p-6">
        {!itinerary ? (
          <div className="h-full flex items-center justify-center text-gray-400">
            <div className="text-center">
              <MapPin className="w-16 h-16 mx-auto mb-4 opacity-30" />
              <p className="text-lg">在左侧输入目的地开始规划</p>
            </div>
          </div>
        ) : activeTab === 'pending' ? (
          /* 待安排列表 */
          <div className="space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800">
                待安排的地点
              </h3>
              <p className="text-sm text-gray-500">
                添加地点后点击"重新规划行程"整合到行程中
              </p>
            </div>
            {pendingItems.length === 0 ? (
              <div className="text-center py-12 text-gray-400">
                <Plus className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>暂无待安排地点</p>
                <button
                  onClick={() => setShowAddModal(true)}
                  className="mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                >
                  添加地点
                </button>
              </div>
            ) : (
              pendingItems.map((item, index) => (
                <div
                  key={index}
                  className="bg-white rounded-xl p-4 flex items-center justify-between shadow-sm"
                >
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 bg-yellow-100 rounded-full flex items-center justify-center">
                      <MapPin className="w-5 h-5 text-yellow-600" />
                    </div>
                    <div>
                      <h4 className="font-medium text-gray-800">
                        {item.activity}
                      </h4>
                      <p className="text-sm text-gray-500">{item.location}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => onRemovePendingItem(index)}
                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'overview' ? (
          /* 总览 */
          <div className="space-y-6">
            {itinerary.itinerary.map((day) => (
              <div
                key={day.day}
                className="bg-white rounded-2xl shadow-sm overflow-hidden"
              >
                <div
                  className="px-6 py-4 bg-gradient-to-r from-blue-500 to-purple-500 text-white cursor-pointer"
                  onClick={() => {
                    setActiveTab(day.day)
                    onSelectDay(day.day)
                  }}
                >
                  <h3 className="font-bold">
                    第{day.day}天 {day.theme && `· ${day.theme}`}
                  </h3>
                  <p className="text-sm opacity-80">
                    {day.items?.length || 0} 个活动
                  </p>
                </div>
                <div className="p-4">
                  {day.items?.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="flex items-center py-2 text-sm">
                      <span className="w-6 h-6 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center text-xs mr-3">
                        {idx + 1}
                      </span>
                      <span className="text-gray-700">{item.activity}</span>
                    </div>
                  ))}
                  {(day.items?.length || 0) > 3 && (
                    <p className="text-sm text-gray-400 mt-2">
                      还有 {(day.items?.length || 0) - 3} 个活动...
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* 具体某天的行程 */
          <div className="space-y-2">
            {currentDayPlan?.items?.map((item, index) =>
              renderItemCard(
                item,
                selectedDay,
                index,
                index === (currentDayPlan.items?.length || 0) - 1
              )
            )}

            {/* 酒店推荐 */}
            {currentDayPlan?.hotel && (
              <div className="mt-6 bg-white rounded-xl p-4">
                <h4 className="text-gray-600 mb-3 flex items-center">
                  🏨 看看今晚住在哪儿
                </h4>
                <div className="flex items-start space-x-4">
                  <div className="w-16 h-16 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-3xl">🏨</span>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <p className="font-semibold text-gray-800">
                        {currentDayPlan.hotel.name}
                      </p>
                      <span className="flex items-center text-orange-500 text-sm">
                        <Star className="w-3.5 h-3.5 fill-current mr-0.5" />
                        {currentDayPlan.hotel.rating}
                      </span>
                    </div>
                    {currentDayPlan.hotel.address && (
                      <p className="text-sm text-gray-500 mt-1">
                        📍 {currentDayPlan.hotel.address}
                      </p>
                    )}
                    {currentDayPlan.hotel.price && (
                      <p className="text-sm text-orange-600 font-medium mt-1">
                        {currentDayPlan.hotel.price}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 添加更多地点 */}
            <button
              onClick={() => setShowAddModal(true)}
              className="w-full py-4 border-2 border-dashed border-gray-300 rounded-xl text-gray-500 hover:border-blue-400 hover:text-blue-500 transition-colors flex items-center justify-center"
            >
              <Plus className="w-5 h-5 mr-2" />
              添加地点
            </button>
          </div>
        )}
      </div>

      {/* 添加地点弹窗 */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl w-full max-w-lg mx-4 max-h-[80vh] flex flex-col">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-bold">添加地点</h3>
              <button
                onClick={() => {
                  setShowAddModal(false)
                  setSearchKeyword('')
                  setSearchResults([])
                }}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4">
              <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:border-blue-500">
                <Search className="w-5 h-5 text-gray-400 ml-4" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="搜索景点、餐厅、酒店..."
                  className="flex-1 px-4 py-3 outline-none"
                  autoFocus
                />
                {isSearching && (
                  <Loader2 className="w-5 h-5 text-blue-500 animate-spin mr-4" />
                )}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-4">
              {searchResults.length > 0 ? (
                <div className="space-y-2">
                  {searchResults.map((poi) => (
                    <button
                      key={poi.id}
                      onClick={() => handleAddPlace(poi)}
                      className="w-full p-4 bg-gray-50 rounded-xl hover:bg-blue-50 transition-colors text-left flex items-start space-x-4"
                    >
                      <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <MapPin className="w-6 h-6 text-orange-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-800">{poi.name}</p>
                        <p className="text-sm text-gray-500 truncate">
                          {poi.address}
                        </p>
                        <p className="text-xs text-gray-400 mt-1">{poi.type}</p>
                      </div>
                      <Plus className="w-5 h-5 text-blue-500 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              ) : searchKeyword ? (
                <div className="text-center py-8 text-gray-400">
                  {isSearching ? '搜索中...' : '未找到相关地点'}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-400">
                  输入关键词搜索地点
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
