import type {
  Message,
  Itinerary,
  ItineraryRequest,
  PlaceSuggestion
} from '../types'

const API_BASE = '/api'

export interface StreamCallbacks {
  onChunk: (content: string) => void
  onEnd: (duration: number) => void
  onError: (error: string) => void
  onToolCall?: (tools: string[]) => void
  signal?: AbortSignal
}

export async function streamChat(
  messages: Pick<Message, 'role' | 'content'>[],
  callbacks: StreamCallbacks
): Promise<void> {
  const startTime = Date.now()

  try {
    const response = await fetch(`${API_BASE}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ messages }),
      signal: callbacks.signal
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const reader = response.body?.getReader()
    if (!reader) {
      throw new Error('No response body')
    }

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const jsonStr = line.slice(6).trim()
          if (jsonStr) {
            try {
              const data = JSON.parse(jsonStr)
              if (data.type === 'content') {
                callbacks.onChunk(data.content)
              } else if (data.type === 'tool_call') {
                callbacks.onToolCall?.(data.tools)
              } else if (data.type === 'done') {
                callbacks.onEnd(data.duration || Date.now() - startTime)
              } else if (data.type === 'error') {
                callbacks.onError(data.message)
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    callbacks.onError(message)
  }
}

export async function generateItinerary(
  request: ItineraryRequest
): Promise<{ itinerary: Itinerary | null; raw: string }> {
  const response = await fetch(`${API_BASE}/itinerary/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(request)
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    throw new Error(result.error || 'Failed to generate itinerary')
  }

  return {
    itinerary: result.data.itinerary,
    raw: result.data.raw
  }
}

export async function adjustItinerary(
  currentItinerary: Itinerary,
  adjustment: string
): Promise<{ itinerary: Itinerary | null; raw: string }> {
  const response = await fetch(`${API_BASE}/itinerary/adjust`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ currentItinerary, adjustment })
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    throw new Error(result.error || 'Failed to adjust itinerary')
  }

  return {
    itinerary: result.data.itinerary,
    raw: result.data.raw
  }
}

export async function regenerateItinerary(
  currentItinerary: Itinerary
): Promise<{ itinerary: Itinerary | null; raw: string }> {
  const response = await fetch(`${API_BASE}/itinerary/regenerate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ currentItinerary })
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    throw new Error(result.error || 'Failed to regenerate itinerary')
  }

  return {
    itinerary: result.data.itinerary,
    raw: result.data.raw
  }
}

export async function suggestPlaces(
  destination: string,
  keyword?: string,
  category?: string
): Promise<PlaceSuggestion[]> {
  const response = await fetch(`${API_BASE}/itinerary/suggest-places`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ destination, keyword, category })
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    throw new Error(result.error || 'Failed to get suggestions')
  }

  return result.data.places || []
}

/**
 * 搜索地点 - 使用高德地图真实数据
 */
export async function searchPlaces(
  keywords: string,
  city?: string,
  category?: string
): Promise<PlaceSuggestion[]> {
  const response = await fetch(`${API_BASE}/amap/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ keywords, city, category })
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    throw new Error(result.error || 'Failed to search places')
  }

  return result.data.places || []
}

/**
 * POI搜索 - 用于目的地输入时的实时搜索
 */
export interface POIResult {
  id: string
  name: string
  address: string
  location: { lng: number; lat: number }
  type: string
  city: string
}

export async function searchPOI(
  keywords: string,
  city: string = '全国'
): Promise<POIResult[]> {
  const response = await fetch(`${API_BASE}/amap/search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ keywords, city })
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const result = await response.json()

  if (!result.success) {
    return []
  }

  // 转换为POI格式
  return (result.data.places || []).map((place: any) => ({
    id: place.id || `${place.name}-${place.address}`,
    name: place.name,
    address: place.address || '',
    location: place.coordinates || { lng: 0, lat: 0 },
    type: place.category || '地点',
    city: place.city || city
  }))
}
