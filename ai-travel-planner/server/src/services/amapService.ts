import axios from 'axios'

export interface POIResult {
  name: string
  address: string
  type: string
  location: {
    lat: number
    lng: number
  }
  rating?: number
}

export async function searchPlaces(
  keyword: string,
  city: string,
  type?: string
): Promise<POIResult[]> {
  const apiKey = process.env.AMAP_WEB_API_KEY

  if (!apiKey) {
    console.warn('AMAP_WEB_API_KEY not configured, returning mock data')
    return getMockPOIData(keyword, city)
  }

  try {
    const response = await axios.get('https://restapi.amap.com/v5/place/text', {
      params: {
        key: apiKey,
        keywords: keyword,
        city: city,
        types: type,
        page_size: 10
      },
      timeout: 5000
    })

    if (response.data.status === '1' && response.data.pois) {
      return response.data.pois.map((poi: any) => ({
        name: poi.name,
        address: poi.address || poi.pname + poi.cityname + poi.adname,
        type: poi.type,
        location: {
          lat: parseFloat(poi.location.split(',')[1]),
          lng: parseFloat(poi.location.split(',')[0])
        },
        rating: poi.biz_ext?.rating ? parseFloat(poi.biz_ext.rating) : undefined
      }))
    }

    return getMockPOIData(keyword, city)
  } catch (error) {
    console.error('AMap API error:', error)
    return getMockPOIData(keyword, city)
  }
}

function getMockPOIData(keyword: string, city: string): POIResult[] {
  const mockData: Record<string, POIResult[]> = {
    '美食': [
      { name: '老字号餐厅', address: `${city}市中心区`, type: '餐饮', location: { lat: 30.25, lng: 120.16 }, rating: 4.5 },
      { name: '特色小吃街', address: `${city}古城区`, type: '餐饮', location: { lat: 30.26, lng: 120.17 }, rating: 4.3 },
      { name: '网红咖啡馆', address: `${city}商业区`, type: '餐饮', location: { lat: 30.27, lng: 120.18 }, rating: 4.7 }
    ],
    '景点': [
      { name: '历史文化街区', address: `${city}老城区`, type: '景点', location: { lat: 30.25, lng: 120.16 }, rating: 4.6 },
      { name: '城市公园', address: `${city}新区`, type: '景点', location: { lat: 30.26, lng: 120.17 }, rating: 4.4 },
      { name: '博物馆', address: `${city}文化区`, type: '景点', location: { lat: 30.27, lng: 120.18 }, rating: 4.8 }
    ],
    '酒店': [
      { name: '经济型酒店', address: `${city}火车站附近`, type: '酒店', location: { lat: 30.25, lng: 120.16 }, rating: 4.2 },
      { name: '商务酒店', address: `${city}CBD`, type: '酒店', location: { lat: 30.26, lng: 120.17 }, rating: 4.5 },
      { name: '精品民宿', address: `${city}古城区`, type: '酒店', location: { lat: 30.27, lng: 120.18 }, rating: 4.7 }
    ]
  }

  return mockData[keyword] || [
    { name: `${keyword}推荐地点1`, address: `${city}市区`, type: '综合', location: { lat: 30.25, lng: 120.16 }, rating: 4.5 },
    { name: `${keyword}推荐地点2`, address: `${city}郊区`, type: '综合', location: { lat: 30.26, lng: 120.17 }, rating: 4.3 }
  ]
}
