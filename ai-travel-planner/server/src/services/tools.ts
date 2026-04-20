import { searchPlaces } from './amapService'

export interface Tool {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: {
      type: 'object'
      properties: Record<string, any>
      required: string[]
    }
  }
}

export const AVAILABLE_TOOLS: Tool[] = [
  {
    type: 'function',
    function: {
      name: 'search_poi',
      description:
        '搜索指定城市的景点、酒店、美食等POI信息。当用户询问某地有什么好玩的、好吃的、住哪里时调用此工具。',
      parameters: {
        type: 'object',
        properties: {
          keyword: {
            type: 'string',
            description: '搜索关键词，如"美食"、"景点"、"酒店"、"西湖"等'
          },
          city: {
            type: 'string',
            description: '城市名称，如"杭州"、"北京"、"上海"等'
          },
          type: {
            type: 'string',
            description: 'POI类型，可选值：景点|餐饮|酒店|购物|娱乐',
            enum: ['景点', '餐饮', '酒店', '购物', '娱乐']
          }
        },
        required: ['keyword', 'city']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: '查询指定城市的天气预报。当用户询问天气情况时调用此工具。',
      parameters: {
        type: 'object',
        properties: {
          city: {
            type: 'string',
            description: '城市名称，如"杭州"、"北京"、"上海"等'
          },
          days: {
            type: 'number',
            description: '查询天数，1-7天，默认3天'
          }
        },
        required: ['city']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_route',
      description:
        '查询两地之间的交通路线、时间和费用。当用户询问如何从A地到B地、交通方式、需要多久时调用此工具。',
      parameters: {
        type: 'object',
        properties: {
          origin: {
            type: 'string',
            description: '出发地城市名称'
          },
          destination: {
            type: 'string',
            description: '目的地城市名称'
          },
          mode: {
            type: 'string',
            description: '交通方式，可选值：driving|transit|walking',
            enum: ['driving', 'transit', 'walking']
          }
        },
        required: ['origin', 'destination']
      }
    }
  }
]

export interface ToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

export async function executeToolCall(toolCall: ToolCall): Promise<string> {
  const { name, arguments: argsStr } = toolCall.function
  let args: any

  try {
    args = JSON.parse(argsStr)
  } catch (error) {
    return JSON.stringify({ error: '参数解析失败' })
  }

  try {
    switch (name) {
      case 'search_poi':
        return await searchPOI(args.keyword, args.city, args.type)

      case 'get_weather':
        return await getWeather(args.city, args.days || 3)

      case 'get_route':
        return await getRoute(
          args.origin,
          args.destination,
          args.mode || 'transit'
        )

      default:
        return JSON.stringify({ error: `未知工具: ${name}` })
    }
  } catch (error: any) {
    return JSON.stringify({ error: error.message || '工具执行失败' })
  }
}

async function searchPOI(
  keyword: string,
  city: string,
  type?: string
): Promise<string> {
  try {
    const results = await searchPlaces(keyword, city, type)

    if (results.length === 0) {
      return JSON.stringify({
        message: `未找到"${keyword}"相关信息`,
        results: []
      })
    }

    const formatted = results.slice(0, 5).map((poi: any, index: number) => ({
      rank: index + 1,
      name: poi.name,
      address: poi.address,
      type: poi.type,
      rating: poi.rating || '暂无评分',
      location: poi.location
    }))

    return JSON.stringify(
      {
        message: `找到${results.length}个相关结果，以下是前5个：`,
        city,
        keyword,
        results: formatted
      },
      null,
      2
    )
  } catch (error: any) {
    return JSON.stringify({ error: `搜索失败: ${error.message}` })
  }
}

async function getWeather(city: string, days: number): Promise<string> {
  const weatherData = {
    city,
    updateTime: new Date().toLocaleString('zh-CN'),
    forecast: Array.from({ length: Math.min(days, 7) }, (_, i) => {
      const date = new Date()
      date.setDate(date.getDate() + i)

      const weathers = ['晴', '多云', '阴', '小雨', '雷阵雨']
      const weather = weathers[Math.floor(Math.random() * weathers.length)]
      const tempHigh = 20 + Math.floor(Math.random() * 15)
      const tempLow = tempHigh - 8 - Math.floor(Math.random() * 5)

      return {
        date: date.toLocaleDateString('zh-CN'),
        dayOfWeek: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][
          date.getDay()
        ],
        weather,
        temperature: `${tempLow}°C ~ ${tempHigh}°C`,
        wind: '东南风 2-3级',
        humidity: `${60 + Math.floor(Math.random() * 30)}%`
      }
    })
  }

  return JSON.stringify(
    {
      message: `${city}未来${days}天天气预报（模拟数据）：`,
      data: weatherData
    },
    null,
    2
  )
}

async function getRoute(
  origin: string,
  destination: string,
  mode: string
): Promise<string> {
  const modeMap: Record<string, string> = {
    driving: '自驾',
    transit: '公共交通',
    walking: '步行'
  }

  const distance = 100 + Math.floor(Math.random() * 500)
  const duration =
    mode === 'driving'
      ? Math.floor((distance / 60) * 60)
      : mode === 'transit'
        ? Math.floor((distance / 40) * 60)
        : Math.floor((distance / 5) * 60)

  const cost =
    mode === 'driving'
      ? Math.floor(distance * 0.8)
      : mode === 'transit'
        ? Math.floor(distance * 0.3)
        : 0

  const routeData = {
    origin,
    destination,
    mode: modeMap[mode],
    distance: `约${distance}公里`,
    duration:
      duration < 60
        ? `约${duration}分钟`
        : `约${Math.floor(duration / 60)}小时${duration % 60}分钟`,
    cost: cost > 0 ? `约${cost}元` : '免费',
    suggestion:
      mode === 'transit'
        ? '建议提前购买车票，高峰期可能需要排队'
        : mode === 'driving'
          ? '注意交通安全，提前规划路线避开拥堵'
          : '适合短距离出行，注意防晒和补水'
  }

  return JSON.stringify(
    {
      message: `${origin} → ${destination} 路线信息（模拟数据）：`,
      data: routeData
    },
    null,
    2
  )
}
