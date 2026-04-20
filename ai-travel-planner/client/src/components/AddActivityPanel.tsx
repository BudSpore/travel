import { useState, useEffect } from 'react'
import { X, Search, MapPin, Star, Clock, Loader2 } from 'lucide-react'
import { suggestPlaces } from '../services/api'
import { ItineraryItem, PlaceSuggestion } from '../types'

interface AddActivityPanelProps {
  day: number
  destination: string
  onAdd: (item: ItineraryItem) => void
  onClose: () => void
}

const AddActivityPanel = ({
  day,
  destination,
  onAdd,
  onClose
}: AddActivityPanelProps) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [error, setError] = useState<string | null>(null)

  // 获取当前天所在的城市（从目的地中提取）
  const getCityForDay = () => {
    const cities = destination
      .split(/[、,，\n]/)
      .map((c) => c.trim())
      .filter((c) => c)
    return cities[day - 1] || cities[0] || destination
  }

  const currentCity = getCityForDay()

  // 搜索地点
  const handleSearch = async () => {
    if (!searchQuery.trim()) return

    setLoading(true)
    setError(null)

    try {
      const results = await suggestPlaces(currentCity, searchQuery)
      setSuggestions(results)
    } catch (err: any) {
      setError(err.message || '搜索失败，请重试')
      setSuggestions([])
    } finally {
      setLoading(false)
    }
  }

  // 回车搜索
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch()
    }
  }

  // 添加地点到行程
  const handleAddPlace = (place: PlaceSuggestion) => {
    const newItem: ItineraryItem = {
      time: '待定',
      activity: place.name,
      location: place.address,
      description: place.description || '',
      tips: `距离：${place.distance}`,
      cost: '待定',
      rating: place.rating,
      coordinates: place.coordinates,
      isManuallyAdded: true
    }

    onAdd(newItem)
    onClose()
  }

  // 初始加载热门推荐
  useEffect(() => {
    const loadInitialSuggestions = async () => {
      setLoading(true)
      try {
        const results = await suggestPlaces(currentCity, '热门景点')
        setSuggestions(results)
      } catch {
        // 忽略初始加载错误
      } finally {
        setLoading(false)
      }
    }

    loadInitialSuggestions()
  }, [currentCity])

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden">
        {/* 头部 */}
        <div className="p-4 border-b flex items-center justify-between bg-gradient-to-r from-blue-500 to-purple-500 text-white">
          <div>
            <h3 className="text-lg font-semibold">添加地点到第 {day} 天</h3>
            <p className="text-sm opacity-80">当前城市：{currentCity}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 搜索框 */}
        <div className="p-4 border-b">
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="搜索景点、餐厅、酒店..."
                className="w-full pl-10 pr-4 py-3 border rounded-xl focus:ring-2 focus:ring-blue-200 focus:border-blue-500 transition-all"
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={loading || !searchQuery.trim()}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : '搜索'}
            </button>
          </div>
        </div>

        {/* 搜索结果 */}
        <div className="p-4 overflow-y-auto max-h-[50vh]">
          {error && (
            <div className="text-center py-8 text-red-500">{error}</div>
          )}

          {loading && (
            <div className="text-center py-8">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-500" />
              <p className="mt-2 text-gray-500">正在搜索...</p>
            </div>
          )}

          {!loading && suggestions.length === 0 && !error && (
            <div className="text-center py-8 text-gray-500">
              输入关键词搜索地点
            </div>
          )}

          {!loading && suggestions.length > 0 && (
            <div className="space-y-3">
              {suggestions.map((place, index) => (
                <div
                  key={index}
                  className="p-4 border rounded-xl hover:shadow-md hover:border-blue-300 transition-all cursor-pointer group"
                  onClick={() => handleAddPlace(place)}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h4 className="font-semibold text-gray-800">
                          {place.name}
                        </h4>
                        <span className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full">
                          {place.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                        <span className="flex items-center">
                          <Star className="w-3 h-3 text-yellow-500 fill-current mr-1" />
                          {place.rating}
                        </span>
                        <span className="flex items-center">
                          <Clock className="w-3 h-3 mr-1" />
                          {place.distance}
                        </span>
                        <span>{place.category}</span>
                      </div>

                      <p className="mt-1 text-sm text-gray-500 flex items-center">
                        <MapPin className="w-3 h-3 mr-1 flex-shrink-0" />
                        {place.address}
                      </p>

                      {place.description && (
                        <p className="mt-2 text-sm text-gray-600 line-clamp-2">
                          {place.description}
                        </p>
                      )}
                    </div>

                    <button className="ml-4 px-3 py-1.5 bg-green-500 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity">
                      添加
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 底部提示 */}
        <div className="p-3 border-t bg-gray-50 text-center text-sm text-gray-500">
          添加后可点击"重新生成规划"让 AI 优化行程安排
        </div>
      </div>
    </div>
  )
}

export default AddActivityPanel
