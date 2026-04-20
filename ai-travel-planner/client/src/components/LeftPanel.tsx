import { useState, useEffect } from 'react'
import {
  MapPin,
  Calendar,
  DollarSign,
  Heart,
  Users,
  Search,
  X,
  Loader2,
  ChevronDown
} from 'lucide-react'
import { searchPOI } from '../services/api'
import { useItineraryStore } from '../store/itineraryStore'

interface LeftPanelProps {
  onGenerateItinerary: (params: {
    destinations: string[]
    days: number
    budget: string
    preferences: string[]
    travelMode: string
  }) => void
  isGenerating: boolean
}

const budgetOptions = [
  {
    value: '省钱穷游(200-500元/天)',
    label: '省钱穷游',
    desc: '200-500元/天',
    icon: '💰'
  },
  {
    value: '经济实惠(500-800元/天)',
    label: '经济实惠',
    desc: '500-800元/天',
    icon: '💵'
  },
  {
    value: '大众消费(800-1200元/天)',
    label: '大众消费',
    desc: '800-1200元/天',
    icon: '💳'
  },
  {
    value: '舒适出行(1200-1800元/天)',
    label: '舒适出行',
    desc: '1200-1800元/天',
    icon: '✨'
  },
  {
    value: '品质享受(1800-2500元/天)',
    label: '品质享受',
    desc: '1800-2500元/天',
    icon: '🌟'
  },
  {
    value: '轻奢体验(2500-4000元/天)',
    label: '轻奢体验',
    desc: '2500-4000元/天',
    icon: '💎'
  },
  {
    value: '高端奢华(4000-8000元/天)',
    label: '高端奢华',
    desc: '4000-8000元/天',
    icon: '👑'
  },
  {
    value: '顶级尊享(8000元以上/天)',
    label: '顶级尊享',
    desc: '8000元以上/天',
    icon: '🌟'
  }
]

const preferenceOptions = [
  { id: 'scenery', label: '自然风光', icon: '🏞️' },
  { id: 'culture', label: '历史文化', icon: '🏛️' },
  { id: 'food', label: '美食探索', icon: '🍜' },
  { id: 'shopping', label: '购物休闲', icon: '🛍️' },
  { id: 'adventure', label: '户外探险', icon: '🏔️' },
  { id: 'relax', label: '休闲度假', icon: '🏖️' },
  { id: 'photo', label: '摄影打卡', icon: '📸' },
  { id: 'nightlife', label: '夜生活', icon: '🌃' }
]

const travelModeOptions = [
  { id: 'solo', label: '独自出行', icon: '🧑' },
  { id: 'couple', label: '情侣出游', icon: '💑' },
  { id: 'family', label: '家庭亲子', icon: '👨‍👩‍👧' },
  { id: 'friends', label: '朋友结伴', icon: '👥' },
  { id: 'business', label: '商务出差', icon: '💼' }
]

export default function LeftPanel({
  onGenerateItinerary,
  isGenerating
}: LeftPanelProps) {
  // 使用itineraryStore持久化状态
  const {
    destinations,
    days,
    budget,
    preferences,
    travelMode,
    addDestination,
    removeDestination,
    setDays,
    setBudget,
    togglePreference,
    setTravelMode
  } = useItineraryStore()

  // 本地临时状态（不需要持久化）
  const [destinationInput, setDestinationInput] = useState('')
  const [poiResults, setPoiResults] = useState<
    import('../store/itineraryStore').POIResult[]
  >([])
  const [isSearching, setIsSearching] = useState(false)
  const [showPOIDropdown, setShowPOIDropdown] = useState(false)
  const [showDaysDropdown, setShowDaysDropdown] = useState(false)
  const [showBudgetDropdown, setShowBudgetDropdown] = useState(false)

  // POI搜索防抖
  useEffect(() => {
    if (!destinationInput.trim()) {
      setPoiResults([])
      setShowPOIDropdown(false)
      return
    }

    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const results = await searchPOI(destinationInput, '全国')
        setPoiResults(results.slice(0, 8))
        setShowPOIDropdown(results.length > 0)
        if (results.length === 0) {
          // 搜索无结果时显示提示
          setPoiResults([
            {
              id: 'no-result',
              name: '未找到相关地点',
              address: '请尝试其他关键词',
              location: { lng: 0, lat: 0 },
              type: '',
              city: ''
            }
          ])
          setShowPOIDropdown(true)
        }
      } catch (error) {
        console.error('POI search failed:', error)
        setPoiResults([
          {
            id: 'error',
            name: '搜索失败',
            address: '请检查网络连接后重试',
            location: { lng: 0, lat: 0 },
            type: '',
            city: ''
          }
        ])
        setShowPOIDropdown(true)
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [destinationInput])

  const handleSelectPOI = (
    poi: import('../store/itineraryStore').POIResult
  ) => {
    // 防止选择错误提示或无结果提示
    if (poi.id === 'no-result' || poi.id === 'error') {
      return
    }
    if (!destinations.find((d) => d.id === poi.id)) {
      addDestination(poi)
    }
    setDestinationInput('')
    setShowPOIDropdown(false)
  }

  const handleRemoveDestination = (id: string) => {
    removeDestination(id)
  }

  const handleTogglePreference = (pref: string) => {
    togglePreference(pref)
  }

  const handleGenerate = () => {
    if (destinations.length === 0) {
      alert('请至少添加一个目的地')
      return
    }
    onGenerateItinerary({
      // 传递完整的"景点名-城市"格式，确保AI能正确定位
      destinations: destinations.map((d) => `${d.name}-${d.city}`),
      days,
      budget,
      preferences,
      travelMode
    })
  }

  return (
    <div className="w-80 bg-white border-r border-gray-200 flex flex-col h-full overflow-hidden">
      {/* 头部 */}
      <div className="p-4 border-b border-gray-100">
        <h2 className="text-lg font-bold text-gray-800 flex items-center">
          <MapPin className="w-5 h-5 mr-2 text-blue-500" />
          行程规划
        </h2>
        <p className="text-sm text-gray-500 mt-1">
          输入目的地，AI为您规划完美旅程
        </p>
      </div>

      {/* 可滚动内容区 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* 目的地输入 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            目的地
          </label>

          {/* 已选目的地标签 */}
          {destinations.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {destinations.map((dest, index) => (
                <div
                  key={dest.id}
                  className="group flex items-center bg-gradient-to-r from-blue-50 to-indigo-50 text-blue-700 pl-1 pr-2 py-1 rounded-full text-sm border border-blue-200 hover:border-blue-400 transition-all shadow-sm"
                >
                  <span className="w-6 h-6 bg-gradient-to-r from-blue-500 to-indigo-500 text-white rounded-full flex items-center justify-center text-xs font-bold mr-2 shadow">
                    {index + 1}
                  </span>
                  <div className="flex flex-col mr-1">
                    <span className="font-medium text-gray-800 leading-tight">
                      {dest.name}
                    </span>
                    {dest.city && (
                      <span className="text-xs text-gray-500 leading-tight">
                        {dest.city}
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => handleRemoveDestination(dest.id)}
                    className="ml-1 p-1 rounded-full hover:bg-red-100 hover:text-red-500 transition-colors"
                    title="删除"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 搜索输入框 */}
          <div className="relative">
            <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
              <Search className="w-4 h-4 text-gray-400 ml-3" />
              <input
                type="text"
                value={destinationInput}
                onChange={(e) => setDestinationInput(e.target.value)}
                placeholder="搜索城市或景点..."
                className="flex-1 px-3 py-2.5 text-sm outline-none"
              />
              {isSearching && (
                <Loader2 className="w-4 h-4 text-blue-500 animate-spin mr-3" />
              )}
            </div>

            {/* POI搜索结果下拉 */}
            {showPOIDropdown && poiResults.length > 0 && (
              <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl max-h-72 overflow-y-auto">
                <div className="sticky top-0 bg-gray-50 px-3 py-2 text-xs text-gray-500 border-b">
                  找到 {poiResults.length} 个结果，点击选择
                </div>
                {poiResults.map((poi) => (
                  <button
                    key={poi.id}
                    onClick={() => handleSelectPOI(poi)}
                    className="w-full px-3 py-3 text-left hover:bg-blue-50 flex items-start space-x-3 border-b border-gray-100 last:border-0 transition-colors"
                  >
                    <div className="w-10 h-10 bg-gradient-to-br from-orange-100 to-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-5 h-5 text-orange-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-800 truncate">
                        {poi.name}
                      </p>
                      <p className="text-xs text-gray-500 truncate mt-0.5">
                        {poi.address || '地址未知'}
                      </p>
                      {poi.city && (
                        <span className="inline-block mt-1 px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded">
                          {poi.city}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 出行天数 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <Calendar className="w-4 h-4 inline mr-1" />
            出行天数
          </label>
          <div className="relative">
            <button
              onClick={() => setShowDaysDropdown(!showDaysDropdown)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-left flex items-center justify-between hover:border-gray-300"
            >
              <span>{days} 天</span>
              <ChevronDown
                className={`w-4 h-4 text-gray-400 transition-transform ${showDaysDropdown ? 'rotate-180' : ''}`}
              />
            </button>
            {showDaysDropdown && (
              <div className="absolute z-40 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
                {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      setDays(d)
                      setShowDaysDropdown(false)
                    }}
                    className={`w-full px-4 py-2 text-left hover:bg-gray-50 ${days === d ? 'bg-blue-50 text-blue-600' : ''}`}
                  >
                    {d} 天
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 预算范围 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <DollarSign className="w-4 h-4 inline mr-1" />
            预算范围
          </label>
          <div className="relative">
            <button
              onClick={() => setShowBudgetDropdown(!showBudgetDropdown)}
              className="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-left flex items-center justify-between hover:border-gray-300"
            >
              <span>
                {budgetOptions.find((b) => b.value === budget)?.label}
              </span>
              <ChevronDown
                className={`w-4 h-4 text-gray-400 transition-transform ${showBudgetDropdown ? 'rotate-180' : ''}`}
              />
            </button>
            {showBudgetDropdown && (
              <div className="absolute z-40 w-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg max-h-64 overflow-y-auto">
                {budgetOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => {
                      setBudget(opt.value)
                      setShowBudgetDropdown(false)
                    }}
                    className={`w-full px-4 py-2.5 text-left hover:bg-gray-50 flex items-center space-x-3 border-b border-gray-50 last:border-0 ${budget === opt.value ? 'bg-blue-50' : ''}`}
                  >
                    <span className="text-lg">{opt.icon}</span>
                    <div className="flex-1">
                      <p
                        className={`font-medium ${budget === opt.value ? 'text-blue-600' : 'text-gray-800'}`}
                      >
                        {opt.label}
                      </p>
                      <p className="text-xs text-gray-500">{opt.desc}</p>
                    </div>
                    {budget === opt.value && (
                      <span className="text-blue-500">✓</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 旅行偏好 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <Heart className="w-4 h-4 inline mr-1" />
            旅行偏好（可多选）
          </label>
          <div className="grid grid-cols-2 gap-2">
            {preferenceOptions.map((pref) => (
              <button
                key={pref.id}
                onClick={() => handleTogglePreference(pref.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center ${
                  preferences.includes(pref.id)
                    ? 'bg-blue-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span className="mr-1.5">{pref.icon}</span>
                {pref.label}
              </button>
            ))}
          </div>
        </div>

        {/* 出行方式 */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <Users className="w-4 h-4 inline mr-1" />
            出行方式
          </label>
          <div className="flex flex-wrap gap-2">
            {travelModeOptions.map((mode) => (
              <button
                key={mode.id}
                onClick={() => setTravelMode(mode.id)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center ${
                  travelMode === mode.id
                    ? 'bg-orange-500 text-white shadow-md'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span className="mr-1.5">{mode.icon}</span>
                {mode.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 底部生成按钮 */}
      <div className="p-4 border-t border-gray-100">
        <button
          onClick={handleGenerate}
          disabled={destinations.length === 0 || isGenerating}
          className="w-full py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl font-medium 
                   hover:from-blue-600 hover:to-purple-600 transition-all transform hover:scale-[1.02]
                   disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none
                   shadow-lg shadow-blue-200 flex items-center justify-center"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              AI 正在规划中...
            </>
          ) : (
            <>
              <MapPin className="w-5 h-5 mr-2" />
              开始规划行程
            </>
          )}
        </button>
      </div>
    </div>
  )
}
