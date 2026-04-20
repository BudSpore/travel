import Router from '@koa/router'
import { Context } from 'koa'
import axios from 'axios'

const amapRouter = new Router()

// 获取高德地图 API Key (运行时读取)
const getAmapKey = () =>
  process.env.AMAP_KEY || process.env.AMAP_WEB_API_KEY || ''

// 搜索地点
amapRouter.post('/search', async (ctx: Context) => {
  const { keywords, city, category } = ctx.request.body as {
    keywords: string
    city?: string
    category?: string
  }

  if (!keywords) {
    ctx.status = 400
    ctx.body = { success: false, error: 'keywords is required' }
    return
  }

  const AMAP_KEY = getAmapKey()
  if (!AMAP_KEY) {
    console.error('AMAP_KEY not found in environment variables')
    ctx.status = 500
    ctx.body = { success: false, error: 'AMAP_KEY not configured' }
    return
  }

  try {
    const params: any = {
      key: AMAP_KEY,
      keywords,
      offset: 30, // 获取更多结果以便筛选
      page: 1,
      extensions: 'all'
    }

    if (city && city !== '全国') params.city = city
    if (category) params.types = category

    const response = await axios.get('https://restapi.amap.com/v3/place/text', {
      params
    })

    if (response.data.status !== '1') {
      throw new Error(response.data.info || 'Search failed')
    }

    // 过滤和排序结果，优先真实景点
    const VR_KEYWORDS = [
      'VR',
      'vr',
      '虚拟',
      '沉浸',
      '体验馆',
      '数字',
      '元宇宙',
      '全息',
      '影院'
    ]
    const PRIORITY_TYPES = [
      '风景名胜',
      '旅游景点',
      '公园广场',
      '文物古迹',
      '博物馆',
      '寺庙',
      '教堂',
      '城市广场'
    ]

    let places = (response.data.pois || [])
      .map((poi: any) => {
        const [lng, lat] = (poi.location || '0,0').split(',').map(Number)
        const name = poi.name || ''
        const type = poi.type || ''
        const address = poi.address || ''

        // 检查是否是VR/虚拟场所
        const isVirtual = VR_KEYWORDS.some(
          (kw) => name.includes(kw) || type.includes(kw) || address.includes(kw)
        )

        // 检查是否是优先类型（真实景点）
        const isPriority = PRIORITY_TYPES.some((t) => type.includes(t))

        // 检查名称是否精确匹配关键词
        const isExactMatch = name === keywords || name.startsWith(keywords)

        return {
          id: poi.id,
          name,
          rating: parseFloat(poi.biz_ext?.rating) || 4.0,
          category: type.split(';')[0] || '其他',
          address: address || poi.cityname + poi.adname,
          city: poi.cityname,
          province: poi.pname,
          distance: poi.distance ? `${poi.distance}米` : '未知',
          description: poi.biz_ext?.cost
            ? `人均消费：${poi.biz_ext.cost}元`
            : '',
          coordinates: { lat, lng },
          // 排序权重：精确匹配 > 优先类型 > 非虚拟
          _sortScore:
            (isExactMatch ? 100 : 0) +
            (isPriority ? 50 : 0) +
            (isVirtual ? -80 : 0)
        }
      })
      // 按权重排序
      .sort((a: any, b: any) => b._sortScore - a._sortScore)
      // 移除排序字段
      .map(({ _sortScore, ...rest }: any) => rest)
      // 限制返回数量
      .slice(0, 15)

    ctx.body = { success: true, data: { places } }
  } catch (error: any) {
    console.error('Amap search error:', error.message)
    ctx.status = 500
    ctx.body = { success: false, error: error.message }
  }
})

// 路线规划
amapRouter.post('/route', async (ctx: Context) => {
  const {
    origin,
    destination,
    mode = 'driving'
  } = ctx.request.body as {
    origin: string
    destination: string
    mode?: 'driving' | 'transit' | 'walking'
  }

  if (!origin || !destination) {
    ctx.status = 400
    ctx.body = { success: false, error: 'origin and destination are required' }
    return
  }

  const AMAP_KEY = getAmapKey()
  if (!AMAP_KEY) {
    ctx.status = 500
    ctx.body = { success: false, error: 'AMAP_KEY not configured' }
    return
  }

  try {
    let apiUrl = ''
    const params: any = {
      key: AMAP_KEY,
      origin,
      destination
    }

    switch (mode) {
      case 'transit':
        apiUrl = 'https://restapi.amap.com/v3/direction/transit/integrated'
        params.city = '北京'
        break
      case 'walking':
        apiUrl = 'https://restapi.amap.com/v3/direction/walking'
        break
      default:
        apiUrl = 'https://restapi.amap.com/v3/direction/driving'
    }

    const response = await axios.get(apiUrl, { params })

    if (response.data.status !== '1') {
      throw new Error(response.data.info || 'Route planning failed')
    }

    ctx.body = { success: true, data: response.data.route }
  } catch (error: any) {
    console.error('Amap route error:', error.message)
    ctx.status = 500
    ctx.body = { success: false, error: error.message }
  }
})

export default amapRouter
