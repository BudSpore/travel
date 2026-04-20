export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

export interface Conversation {
  id: string
  title: string
  messages: Message[]
  createdAt: number
  updatedAt: number
}

export interface ItineraryItem {
  time: string
  activity: string
  location: string
  description?: string
  tips?: string
  cost?: string
  rating?: number
  coordinates?: {
    lat: number
    lng: number
  }
  isManuallyAdded?: boolean
}

export interface HotelRecommendation {
  name: string
  rating: number
  price: string
  address: string
  distance: string
  coordinates: {
    lat: number
    lng: number
  }
}

export interface DayPlan {
  day: number
  date: string
  theme: string
  items: ItineraryItem[]
  hotel?: HotelRecommendation
}

export interface EstimatedCost {
  transportation: string
  accommodation: string
  food: string
  tickets: string
  total: string
}

export interface Itinerary {
  destination: string
  days: number
  totalBudget: string
  preferences?: string[]
  travelers?: string
  itinerary: DayPlan[]
  tips: string[]
  estimatedCost: EstimatedCost
}

export interface ItineraryRequest {
  destination: string
  days: number
  budget?: string
  preferences?: string[]
  travelers?: string
}

export interface PlaceSuggestion {
  id?: string
  name: string
  rating: number
  category: string
  address: string
  city?: string // 城市名称，用于显示地点所在城市
  province?: string // 省份名称
  distance: string
  description: string
  coordinates: {
    lat: number
    lng: number
  }
}
