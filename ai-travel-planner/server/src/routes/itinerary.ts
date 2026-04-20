import Router from '@koa/router'
import { Context } from 'koa'
import { callQwenChat, Message } from '../services/qwen'
import { itineraryCache } from '../services/cache'
import { aiEndpointRateLimiter } from '../middlewares/ratelimit'

export const itineraryRouter = new Router()

const ITINERARY_SYSTEM_PROMPT = `你是一位专业的旅行规划师。用户会告诉你目的地（景点名称+所在城市）、天数、预算和偏好。

## 🚨 核心规则（必须严格遵守）

### 规则1：严格遵守用户指定的城市
- 用户输入格式为"景点名称 - 城市名"，你必须将该景点定位到用户指定的城市
- 例如：用户输入"未来石 - 保定市"，你必须搜索保定市的未来石，绝不能定位到其他城市
- 如果该城市确实没有这个景点，在tips中说明，但仍按用户指定城市规划

### 规则2：地理位置聚类与路线优化（核心！）
- **绝不按用户输入顺序安排行程**，必须按地理位置智能规划
- 首先按城市对所有目的地进行分组
- 计算城市间距离，规划最优路线，避免折返
- 同一城市的景点必须安排在连续的天数内
- 路线规划原则：
  1. 选择一个起点城市（通常是用户所在地或交通枢纽）
  2. 按地理距离就近游览，形成顺路环线
  3. 远距离城市（如海南、西藏）安排在路线末端或单独成段
  
**错误示例**：徐水(保定)→三亚→保定 ❌（折返2000公里）
**正确示例**：徐水(保定)→保定市区→天津→三亚 ✅（顺路不折返）

### 规则3：城市间交通必须合理
- 相邻城市（如保定-天津，车程2小时内）：可安排同一天或相邻天
- 中等距离城市（如天津-南京，高铁4-5小时）：必须单独安排交通日，早班高铁出发
- 远距离城市（如天津-拉萨，飞机4小时+）：必须单独安排飞行日，且考虑高原适应

### 规则4：天数控制（严格）
- 优先在用户指定天数内完成行程
- 如果天数不足，优先压缩每个城市的游览时间（每城市0.5-1天）
- 只有在极端情况下才增加天数（如跨越5个以上城市），且增加不超过2天
- 多个同城景点可安排在同一天的不同时段
- 在tips中说明天数调整原因和压缩策略

### 规则5：预算控制（严格）
- 严格控制预算，尽量不超出用户指定范围
- 预算分配优先级：交通(40%) > 住宿(30%) > 餐饮(20%) > 门票(10%)
- 交通选择策略：
  * 500km内：优先高铁二等座
  * 500-1500km：高铁vs飞机，选择性价比高的（考虑时间成本）
  * 1500km以上：优先经济舱特价机票
  * 同城/相邻城市：公交/地铁
- 住宿选择：经济型酒店/青旅（100-200元/晚）
- 优先推荐免费景点，收费景点控制在100元/天以内
- 如果必须超预算，不超过20%，并在tips中详细说明原因

### 规则6：每个用户目的地必须出现在行程中（绝对规则）
- 用户指定的每一个目的地都必须出现在最终行程中
- 不允许用"替代方案"替换用户指定的目的地
- 不允许以"无法到达"、"时间不够"、"预算不足"为由删除任何目的地
- 用户后续添加的新目的地，必须智能插入到合理位置：
  * 如果新目的地与现有某城市同城，插入该城市的游览日
  * 如果新目的地是新城市且顺路，插入到路线中间
  * 如果新目的地是新城市且不顺路，增加天数单独安排
- 插入新目的地时，重新优化整体路线，避免折返

## JSON输出格式

{
  "destination": "多城市行程：城市1、城市2、城市3",
  "days": 实际规划天数（可能比用户输入多）,
  "totalBudget": "实际预算范围",
  "routePlan": "路线说明：城市A → 城市B → 城市C",
  "itinerary": [
    {
      "day": 1,
      "date": "第1天",
      "city": "当天所在城市",
      "theme": "当天主题",
      "items": [
        {
          "time": "09:00-11:00",
          "activity": "活动名称",
          "location": "具体地点（必须在当天city内）",
          "city": "所在城市",
          "description": "简短描述（30字内）",
          "tips": "小贴士",
          "cost": "预计花费",
          "rating": 4.5,
          "coordinates": { "lat": 纬度数字, "lng": 经度数字 }
        }
      ],
      "hotel": {
        "name": "酒店名称",
        "rating": 4.5,
        "price": "约XXX元/晚",
        "address": "酒店地址",
        "city": "所在城市",
        "distance": "距最后景点距离",
        "coordinates": { "lat": 纬度数字, "lng": 经度数字 }
      }
    }
  ],
  "tips": ["整体建议1", "天数/预算调整说明"],
  "estimatedCost": {
    "transportation": "交通费用明细",
    "accommodation": "住宿费用",
    "food": "餐饮费用",
    "tickets": "门票费用",
    "total": "总计"
  }
}

## 注意事项
1. coordinates必须是真实准确的数字，且必须在对应city范围内
2. 每天安排3-5个活动项（考虑交通日可能更少）
3. 城市间交通作为单独的item，包含车次/航班信息和费用
4. 同一天的所有item的city字段必须相同（除非是交通日）`

interface ItineraryRequest {
  destination: string
  days: number
  budget?: string
  preferences?: string[]
  travelers?: string
}

itineraryRouter.post(
  '/generate',
  aiEndpointRateLimiter,
  async (ctx: Context) => {
    const { destination, days, budget, preferences, travelers } = ctx.request
      .body as ItineraryRequest

    if (!destination || !days) {
      ctx.status = 400
      ctx.body = { error: 'destination and days are required' }
      return
    }

    const cacheKey = { destination, days, budget, preferences, travelers }
    const cached = await itineraryCache.get(cacheKey)

    if (cached) {
      ctx.body = {
        success: true,
        data: cached,
        cached: true
      }
      return
    }

    // 解析目的地，提取景点和城市信息
    const destinationList = destination
      .split(',')
      .map((d: string) => d.trim())
      .filter(Boolean)

    // 按城市分组目的地
    const cityGroups: Record<string, string[]> = {}
    destinationList.forEach((dest: string) => {
      // 尝试从目的地字符串中提取城市信息（格式可能是"景点名-城市"或"景点名（城市）"）
      const match =
        dest.match(/(.+?)[-（(](.+?)[）)]?$/) || dest.match(/(.+?)\s+(.+市)$/)
      if (match) {
        const [, spot, city] = match
        if (!cityGroups[city]) cityGroups[city] = []
        cityGroups[city].push(spot.trim())
      } else {
        // 没有明确城市信息的，作为独立目的地
        if (!cityGroups['未指定']) cityGroups['未指定'] = []
        cityGroups['未指定'].push(dest)
      }
    })

    const userPrompt = `请为我规划一份多城市旅行行程：

## 用户指定的目的地（必须全部包含在行程中）
${destinationList.map((d: string, i: number) => `${i + 1}. ${d}`).join('\n')}

## 城市分组分析
${Object.entries(cityGroups)
  .map(([city, spots]) => `- ${city}：${spots.join('、')}`)
  .join('\n')}

## 行程要求
- 建议天数：${days}天（如果不够可自动增加）
- 预算：${budget || '不限'}（可适当超出，但要说明）
- 偏好：${preferences?.join('、') || '无特殊偏好'}
- 出行人群：${travelers || '未指定'}

## 🚨 路线规划要求（重中之重）
1. **绝不按上述目的地编号顺序安排行程**
2. 必须先分析各城市的地理位置（华北/华东/华南/西南等）
3. 规划最优路线，避免折返（例如：保定→三亚→保定是错误的）
4. 相邻城市优先连续游览，远距离城市安排在路线末端
5. 每个目的地必须出现在行程中，但顺序由你根据地理位置智能决定

## 路线规划示例
- 错误：徐水→三亚→保定（折返2000公里）❌
- 正确：徐水→保定→天津→南京→三亚（顺路环线）✅

请严格按照JSON格式输出完整行程规划。`

    const messages: Message[] = [
      { role: 'system', content: ITINERARY_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt }
    ]

    try {
      const response = await callQwenChat(messages, 'qwen-plus')

      let jsonStr = response.trim()
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.slice(7)
      }
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.slice(3)
      }
      if (jsonStr.endsWith('```')) {
        jsonStr = jsonStr.slice(0, -3)
      }
      jsonStr = jsonStr.trim()

      let itinerary
      try {
        itinerary = JSON.parse(jsonStr)
      } catch (parseError) {
        ctx.body = {
          success: true,
          data: {
            raw: response,
            parsed: null,
            parseError: 'Failed to parse JSON response'
          }
        }
        return
      }

      const responseData = {
        itinerary,
        raw: response
      }

      await itineraryCache.set(cacheKey, responseData, { ttl: 3600 })

      ctx.body = {
        success: true,
        data: responseData,
        cached: false
      }
    } catch (error: any) {
      ctx.status = 500
      ctx.body = {
        success: false,
        error: error.message
      }
    }
  }
)

itineraryRouter.post('/adjust', aiEndpointRateLimiter, async (ctx: Context) => {
  const { currentItinerary, adjustment } = ctx.request.body as {
    currentItinerary: any
    adjustment: string
  }

  if (!currentItinerary || !adjustment) {
    ctx.status = 400
    ctx.body = { error: 'currentItinerary and adjustment are required' }
    return
  }

  const userPrompt = `当前行程如下：
${JSON.stringify(currentItinerary, null, 2)}

用户要求调整：${adjustment}

请根据用户要求修改行程，并严格按照相同的 JSON 格式输出完整的新行程。`

  const messages: Message[] = [
    { role: 'system', content: ITINERARY_SYSTEM_PROMPT },
    { role: 'user', content: userPrompt }
  ]

  try {
    const response = await callQwenChat(messages, 'qwen-plus')

    let jsonStr = response.trim()
    if (jsonStr.startsWith('```json')) {
      jsonStr = jsonStr.slice(7)
    }
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.slice(3)
    }
    if (jsonStr.endsWith('```')) {
      jsonStr = jsonStr.slice(0, -3)
    }
    jsonStr = jsonStr.trim()

    let itinerary
    try {
      itinerary = JSON.parse(jsonStr)
    } catch (parseError) {
      ctx.body = {
        success: true,
        data: {
          raw: response,
          parsed: null,
          parseError: 'Failed to parse JSON response'
        }
      }
      return
    }

    ctx.body = {
      success: true,
      data: {
        itinerary,
        raw: response
      }
    }
  } catch (error: any) {
    ctx.status = 500
    ctx.body = {
      success: false,
      error: error.message
    }
  }
})

// 根据坐标判断城市的辅助函数
const getCityFromCoordinates = (lng: number, lat: number): string => {
  // 直辖市
  if (lng >= 116.8 && lng <= 117.9 && lat >= 38.5 && lat <= 40.3) return '天津'
  if (lng >= 121.0 && lng <= 122.0 && lat >= 30.7 && lat <= 31.9) return '上海'
  if (lng >= 116.0 && lng <= 117.0 && lat >= 39.4 && lat <= 40.5) return '北京'
  if (lng >= 106.3 && lng <= 107.0 && lat >= 29.3 && lat <= 29.8) return '重庆'
  // 华北
  if (lng >= 115.3 && lng <= 116.0 && lat >= 38.5 && lat <= 39.2) return '保定'
  if (lng >= 115.5 && lng <= 115.8 && lat >= 38.8 && lat <= 39.1) return '徐水'
  if (lng >= 114.3 && lng <= 114.7 && lat >= 37.9 && lat <= 38.2)
    return '石家庄'
  if (lng >= 112.4 && lng <= 112.7 && lat >= 37.7 && lat <= 38.0) return '太原'
  // 华东
  if (lng >= 119.8 && lng <= 121.0 && lat >= 35.5 && lat <= 36.5) return '青岛'
  if (lng >= 117.0 && lng <= 117.5 && lat >= 36.5 && lat <= 37.0) return '济南'
  if (lng >= 120.0 && lng <= 120.5 && lat >= 30.1 && lat <= 30.5) return '杭州'
  if (lng >= 118.5 && lng <= 119.0 && lat >= 31.8 && lat <= 32.3) return '南京'
  if (lng >= 120.5 && lng <= 121.0 && lat >= 31.0 && lat <= 31.5) return '苏州'
  if (lng >= 121.3 && lng <= 121.7 && lat >= 28.5 && lat <= 29.0) return '宁波'
  if (lng >= 117.2 && lng <= 117.5 && lat >= 31.7 && lat <= 32.0) return '合肥'
  if (lng >= 119.2 && lng <= 119.5 && lat >= 26.0 && lat <= 26.2) return '福州'
  if (lng >= 118.0 && lng <= 118.3 && lat >= 24.4 && lat <= 24.6) return '厦门'
  // 华南
  if (lng >= 113.5 && lng <= 114.5 && lat >= 22.4 && lat <= 23.2) return '广州'
  if (lng >= 113.8 && lng <= 114.5 && lat >= 22.4 && lat <= 22.8) return '深圳'
  if (lng >= 113.2 && lng <= 113.4 && lat >= 23.0 && lat <= 23.2) return '佛山'
  if (lng >= 110.2 && lng <= 110.5 && lat >= 19.9 && lat <= 20.1) return '海口'
  if (lng >= 109.4 && lng <= 109.6 && lat >= 18.2 && lat <= 18.4) return '三亚'
  // 华中
  if (lng >= 112.8 && lng <= 113.2 && lat >= 28.0 && lat <= 28.4) return '长沙'
  if (lng >= 114.0 && lng <= 114.6 && lat >= 30.4 && lat <= 30.8) return '武汉'
  if (lng >= 113.5 && lng <= 113.8 && lat >= 34.6 && lat <= 34.9) return '郑州'
  // 西南
  if (lng >= 103.5 && lng <= 104.5 && lat >= 30.4 && lat <= 31.0) return '成都'
  if (lng >= 106.4 && lng <= 106.8 && lat >= 26.4 && lat <= 26.7) return '贵阳'
  if (lng >= 102.6 && lng <= 103.0 && lat >= 24.9 && lat <= 25.2) return '昆明'
  if (lng >= 90.5 && lng <= 91.5 && lat >= 29.4 && lat <= 30.0) return '拉萨'
  // 西北
  if (lng >= 108.8 && lng <= 109.2 && lat >= 34.1 && lat <= 34.5) return '西安'
  if (lng >= 103.7 && lng <= 104.0 && lat >= 36.0 && lat <= 36.2) return '兰州'
  if (lng >= 106.2 && lng <= 106.4 && lat >= 38.4 && lat <= 38.6) return '银川'
  if (lng >= 101.7 && lng <= 102.0 && lat >= 36.5 && lat <= 36.7) return '西宁'
  if (lng >= 87.5 && lng <= 87.8 && lat >= 43.7 && lat <= 44.0)
    return '乌鲁木齐'
  // 东北
  if (lng >= 123.3 && lng <= 123.6 && lat >= 41.7 && lat <= 42.0) return '沈阳'
  if (lng >= 125.2 && lng <= 125.5 && lat >= 43.8 && lat <= 44.0) return '长春'
  if (lng >= 126.5 && lng <= 126.8 && lat >= 45.7 && lat <= 45.9)
    return '哈尔滨'
  if (lng >= 121.5 && lng <= 121.8 && lat >= 38.8 && lat <= 39.1) return '大连'
  return '未知城市'
}

itineraryRouter.post(
  '/regenerate',
  aiEndpointRateLimiter,
  async (ctx: Context) => {
    console.log('🔄 [Regenerate] Request received')

    const { currentItinerary } = ctx.request.body as { currentItinerary: any }

    if (!currentItinerary) {
      ctx.status = 400
      ctx.body = { error: 'currentItinerary is required' }
      return
    }

    // Extract essential data
    const essentialItinerary = {
      destination: currentItinerary.destination,
      days: currentItinerary.days,
      totalBudget: currentItinerary.totalBudget,
      preferences: currentItinerary.preferences,
      travelers: currentItinerary.travelers,
      itinerary: currentItinerary.itinerary?.map((day: any) => ({
        day: day.day,
        theme: day.theme,
        items: day.items?.map((item: any) => ({
          time: item.time,
          activity: item.activity,
          location: item.location,
          cost: item.cost,
          rating: item.rating,
          coordinates: item.coordinates,
          isManuallyAdded: item.isManuallyAdded
        }))
      }))
    }

    // Identify manually added items
    const manuallyAddedItems: any[] = []
    essentialItinerary.itinerary?.forEach((day: any) => {
      day.items?.forEach((item: any) => {
        if (item.isManuallyAdded && item.coordinates) {
          manuallyAddedItems.push({
            day: day.day,
            activity: item.activity,
            location: item.location,
            coordinates: item.coordinates
          })
        }
      })
    })

    // Parse original cities and their day mapping
    const originalCities = currentItinerary.destination
      .split(/[、,，\n]/)
      .map((c: string) => c.trim())
      .filter((c: string) => c.length > 0)

    // Build city-to-day mapping from current itinerary
    // Handle cases where cities != days (e.g., 5 cities in 3 days, or 2 cities in 5 days)
    const cityDayMapping: { [city: string]: number } = {}
    const totalDays = currentItinerary.days || originalCities.length

    if (originalCities.length <= totalDays) {
      // More days than cities: distribute cities across days
      const daysPerCity = Math.floor(totalDays / originalCities.length)
      originalCities.forEach((city: string, index: number) => {
        cityDayMapping[city] = index * daysPerCity + 1
      })
    } else {
      // More cities than days: multiple cities per day
      originalCities.forEach((city: string, index: number) => {
        cityDayMapping[city] = Math.min(index + 1, totalDays)
      })
    }

    console.log('🔄 [Regenerate] City-Day mapping:', cityDayMapping)

    // Analyze manually added items
    const itemsToMove: any[] = [] // Items that belong to an original city but added to wrong day
    const newCityItems: any[] = [] // Items from cities not in original destinations
    const itemsWithoutCoords: any[] = [] // Custom activities without coordinates

    manuallyAddedItems.forEach((item) => {
      if (item.coordinates?.lng && item.coordinates?.lat) {
        const detectedCity = getCityFromCoordinates(
          item.coordinates.lng,
          item.coordinates.lat
        )

        // Check if this city is one of the original destinations
        const matchedCity = originalCities.find(
          (city: string) =>
            detectedCity.includes(city) || city.includes(detectedCity)
        )

        if (matchedCity) {
          // This item belongs to an original destination
          const correctDay = cityDayMapping[matchedCity]
          if (item.day !== correctDay) {
            itemsToMove.push({
              ...item,
              detectedCity,
              matchedCity,
              correctDay
            })
          }
        } else if (detectedCity !== '未知城市') {
          // This is a new city not in original destinations
          newCityItems.push({ ...item, detectedCity })
        }
      } else {
        // Custom activity without coordinates - keep in original day
        itemsWithoutCoords.push(item)
      }
    })

    console.log(
      '🔄 [Regenerate] Items without coords:',
      itemsWithoutCoords.length
    )

    // Build concise prompt
    const cityDayInfo = originalCities
      .map((city: string, i: number) => `第${i + 1}天→${city}`)
      .join('，')

    const moveItemsInfo =
      itemsToMove.length > 0
        ? `\n 需移动：${itemsToMove.map((item) => `"${item.activity}"→第${item.correctDay}天(${item.matchedCity})`).join('；')}`
        : ''

    const newCityInfo =
      newCityItems.length > 0
        ? `\n🆕 新增城市：${newCityItems.map((item) => `"${item.activity}"在${item.detectedCity}，需增加该城市行程+交通`).join('；')}`
        : ''

    const customItemsInfo =
      itemsWithoutCoords.length > 0
        ? `\n📝 自定义活动（保留在原天）：${itemsWithoutCoords.map((item) => `"${item.activity}"在第${item.day}天`).join('；')}`
        : ''

    // Calculate if days need adjustment
    const minDaysNeeded = originalCities.length + newCityItems.length
    const currentDays = currentItinerary.days || originalCities.length
    const suggestedDays = Math.max(currentDays, minDaysNeeded)
    const daysAdjustment =
      suggestedDays > currentDays ? `（建议增至${suggestedDays}天）` : ''

    // For long itineraries, compress the current itinerary info
    const isLongItinerary = currentDays >= 6
    const maxItemsPerDay = isLongItinerary ? 3 : 5

    const currentItineraryInfo = essentialItinerary.itinerary
      ?.map((day: any) => {
        const dayCity = originalCities[day.day - 1] || ''
        const items = day.items || []

        // 单次遍历：分类 + 格式化
        const { manualParts, otherParts, manualCount } = items.reduce(
          (
            acc: {
              manualParts: string[]
              otherParts: string[]
              manualCount: number
            },
            item: any
          ) => {
            const city = item.coordinates
              ? getCityFromCoordinates(
                  item.coordinates.lng,
                  item.coordinates.lat
                )
              : ''
            const formatted = `${item.activity}${item.isManuallyAdded ? '*' : ''}${city && city !== dayCity ? `[${city}]` : ''}`

            if (item.isManuallyAdded) {
              acc.manualParts.push(formatted)
              acc.manualCount++
            } else {
              acc.otherParts.push(formatted)
            }
            return acc
          },
          { manualParts: [], otherParts: [], manualCount: 0 }
        )

        // 限制非手动项目数量并合并
        const limitedOthers = otherParts.slice(
          0,
          Math.max(0, maxItemsPerDay - manualCount)
        )
        return `D${day.day}(${dayCity})：${manualParts.concat(limitedOthers).join('、')}`
      })
      .join('\n')

    const userPrompt = `重新规划行程（精简输出）：

目的地：${currentItinerary.destination}（${cityDayInfo}）
天数：${currentDays}天${daysAdjustment}，预算：${currentItinerary.totalBudget || '未设定'}元

当前行程：
${currentItineraryInfo}${moveItemsInfo}${newCityInfo}${customItemsInfo}

规则：
1. *标记是用户手动添加，必须保留（isManuallyAdded:true）
2. 活动属于其他城市则移到对应天
3. 新城市则在末尾新增天数+交通
4. 绝不放弃用户地点，可增天数/超预算
5. 目的地数>天数时，自动增加天数确保每城市至少1天
6. 预算不足时适当增加，但路线尽量省钱
7. tips说明天数/预算变化

输出精简JSON（description限30字，tips限3条）。`

    const messages: Message[] = [
      { role: 'system', content: ITINERARY_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt }
    ]

    // Retry helper function
    const callWithRetry = async (maxRetries: number = 2): Promise<string> => {
      let lastError: Error | null = null
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          console.log(`🔄 [Regenerate] Attempt ${attempt}/${maxRetries}`)
          const timeoutMs = isLongItinerary ? 180000 : 150000 // 180s for long itineraries
          const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(
              () => reject(new Error(`AI 处理超时（${timeoutMs / 1000}秒）`)),
              timeoutMs
            )
          })
          const result = await Promise.race([
            callQwenChat(messages, 'qwen-plus'),
            timeoutPromise
          ])
          return result
        } catch (error: any) {
          lastError = error
          console.error(
            `🔄 [Regenerate] Attempt ${attempt} failed:`,
            error.message
          )
          if (attempt < maxRetries) {
            console.log(`🔄 [Regenerate] Waiting 2s before retry...`)
            await new Promise((resolve) => setTimeout(resolve, 2000))
          }
        }
      }
      throw lastError || new Error('All retry attempts failed')
    }

    try {
      console.log('🔄 [Regenerate] Starting for:', currentItinerary.destination)
      console.log(
        '🔄 [Regenerate] Days:',
        currentDays,
        'Cities:',
        originalCities.length
      )
      console.log('🔄 [Regenerate] Items to move:', itemsToMove.length)
      console.log('🔄 [Regenerate] New city items:', newCityItems.length)
      console.log('🔄 [Regenerate] Long itinerary mode:', isLongItinerary)

      const response = await callWithRetry(2)

      console.log('🔄 [Regenerate] Response length:', response.length)

      let jsonStr = response.trim()
      if (jsonStr.startsWith('```json')) jsonStr = jsonStr.slice(7)
      if (jsonStr.startsWith('```')) jsonStr = jsonStr.slice(3)
      if (jsonStr.endsWith('```')) jsonStr = jsonStr.slice(0, -3)
      jsonStr = jsonStr.trim()

      let itinerary
      try {
        itinerary = JSON.parse(jsonStr)
        console.log('🔄 [Regenerate] JSON parsed successfully')
      } catch (parseError: any) {
        console.error('🔄 [Regenerate] JSON parse error:', parseError.message)
        console.log('🔄 [Regenerate] Attempting to fix truncated JSON...')

        // Try to fix truncated JSON by finding the last complete structure
        try {
          // Find the position of "itinerary" array and try to close it properly
          const itineraryMatch = jsonStr.match(/"itinerary"\s*:\s*\[/)
          if (itineraryMatch) {
            // Count brackets to find where to truncate
            let bracketCount = 0
            let lastValidPos = 0
            for (let i = 0; i < jsonStr.length; i++) {
              if (jsonStr[i] === '{' || jsonStr[i] === '[') bracketCount++
              if (jsonStr[i] === '}' || jsonStr[i] === ']') {
                bracketCount--
                if (bracketCount >= 0) lastValidPos = i + 1
              }
            }

            // Try to close the JSON properly
            let fixedJson = jsonStr.substring(0, lastValidPos)
            const openBrackets =
              (fixedJson.match(/\[/g) || []).length -
              (fixedJson.match(/\]/g) || []).length
            const openBraces =
              (fixedJson.match(/\{/g) || []).length -
              (fixedJson.match(/\}/g) || []).length

            fixedJson += ']'.repeat(Math.max(0, openBrackets))
            fixedJson += '}'.repeat(Math.max(0, openBraces))

            itinerary = JSON.parse(fixedJson)
            console.log('🔄 [Regenerate] Fixed truncated JSON successfully')

            // Add a tip about truncation
            if (!itinerary.tips) itinerary.tips = []
            itinerary.tips.push('⚠️ 行程内容可能不完整，建议重新生成')
          } else {
            throw new Error('Cannot find itinerary structure')
          }
        } catch (fixError: any) {
          console.error('🔄 [Regenerate] Cannot fix JSON:', fixError.message)
          ctx.status = 500
          ctx.body = {
            success: false,
            error: 'AI 返回格式不正确',
            details: parseError.message
          }
          return
        }
      }

      ctx.body = { success: true, data: { itinerary, raw: response } }
    } catch (error: any) {
      console.error('🔄 [Regenerate] Error:', error.message)
      const isTimeout =
        error.message?.includes('超时') || error.message?.includes('timeout')
      ctx.status = isTimeout ? 408 : 500
      ctx.body = { success: false, error: error.message, isTimeout }
    }
  }
)

const SUGGEST_PLACES_PROMPT = `你是一位专业的旅行推荐专家。用户会告诉你一个目的地城市和可选的搜索关键词，你需要推荐该城市**真实存在**的景点、美食、酒店等地点。

**极其重要的要求：**
1. 你推荐的所有地点必须是**真实存在**的，不能编造虚假地点
2. 地点名称必须准确，是该城市实际存在的地标、餐厅、酒店或景点
3. 地址必须是该地点的真实地址，在该城市范围内
4. 经纬度坐标必须是该地点的真实坐标，不能随意编造
5. 如果用户搜索的关键词在该城市不存在对应地点，请推荐该城市其他热门地点，但不要编造假地点
6. 例如：用户在天津搜索"浙江大学"，不要编造"浙江大学食堂(天津)"这种假地点，而是推荐天津的真实热门地点

**你必须严格按照以下 JSON 格式输出，不要输出任何其他内容：**

{
  "places": [
    {
      "name": "真实地点名称",
      "rating": 4.5,
      "category": "景点/美食/酒店/购物",
      "address": "该城市的真实详细地址",
      "distance": "距市中心约3公里",
      "description": "一句话描述特色",
      "coordinates": {
        "lat": 真实纬度数字,
        "lng": 真实经度数字
      }
    }
  ]
}

注意：
1. 推荐 6-8 个**真实存在**的地点
2. rating 是该地点的真实网络评分（1-5分，保留一位小数）
3. coordinates 必须是该地点的**真实准确**的经纬度数字
4. 按推荐程度排序
5. 如果搜索关键词与目的地城市不匹配，忽略关键词，推荐该城市的热门地点`

itineraryRouter.post(
  '/suggest-places',
  aiEndpointRateLimiter,
  async (ctx: Context) => {
    const { destination, keyword, category } = ctx.request.body as {
      destination: string
      keyword?: string
      category?: string
    }

    if (!destination) {
      ctx.status = 400
      ctx.body = { error: 'destination is required' }
      return
    }

    const userPrompt = `请推荐 ${destination} 市内**真实存在**的${category ? category + '类' : ''}热门地点${keyword ? '，搜索关键词：' + keyword : ''}。
注意：只推荐在 ${destination} 这个城市内真实存在的地点，不要编造假地点。如果关键词"${keyword || ''}"在${destination}不存在对应地点，请忽略关键词，推荐${destination}的其他热门${category || ''}地点。
按照 JSON 格式输出推荐列表。`

    const messages: Message[] = [
      { role: 'system', content: SUGGEST_PLACES_PROMPT },
      { role: 'user', content: userPrompt }
    ]

    try {
      const response = await callQwenChat(messages, 'qwen-turbo')

      let jsonStr = response.trim()
      if (jsonStr.startsWith('```json')) {
        jsonStr = jsonStr.slice(7)
      }
      if (jsonStr.startsWith('```')) {
        jsonStr = jsonStr.slice(3)
      }
      if (jsonStr.endsWith('```')) {
        jsonStr = jsonStr.slice(0, -3)
      }
      jsonStr = jsonStr.trim()

      let places
      try {
        const parsed = JSON.parse(jsonStr)
        places = parsed.places || []
      } catch (parseError) {
        ctx.body = {
          success: true,
          data: { places: [], raw: response, parseError: 'Failed to parse' }
        }
        return
      }

      ctx.body = {
        success: true,
        data: { places }
      }
    } catch (error: any) {
      ctx.status = 500
      ctx.body = {
        success: false,
        error: error.message
      }
    }
  }
)
