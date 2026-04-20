import { useEffect, useRef, useState } from 'react'
import type { ItineraryItem, HotelRecommendation } from '../types'

declare global {
  interface Window {
    AMap: any
  }
}

interface MapViewProps {
  items: ItineraryItem[]
  hotel?: HotelRecommendation
  selectedIndex: number | null
  onMarkerClick?: (index: number) => void
  centerTo?: { lng: number; lat: number } | null
}

const MARKER_COLORS = [
  '#FF6B6B',
  '#4ECDC4',
  '#45B7D1',
  '#96CEB4',
  '#FFEAA7',
  '#DDA0DD',
  '#98D8C8',
  '#F7DC6F',
  '#BB8FCE',
  '#85C1E9'
]

export default function MapView({
  items,
  hotel,
  selectedIndex,
  onMarkerClick,
  centerTo
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<any>(null)
  const [markers, setMarkers] = useState<any[]>([])
  const hotelMarkerRef = useRef<any>(null)
  const polylineRef = useRef<any>(null)
  const prevItemsLengthRef = useRef<number>(0)
  const hasFitViewRef = useRef<boolean>(false)
  const lastPanIndexRef = useRef<number | null>(null)

  // 初始化地图
  useEffect(() => {
    if (!mapRef.current || !window.AMap) return

    const mapInstance = new window.AMap.Map(mapRef.current, {
      zoom: 16, // 大幅放大地图缩放级别，让用户看清目的地周边详情
      center: [116.397428, 39.90923],
      mapStyle: 'amap://styles/whitesmoke',
      animateEnable: true // 启用动画
    })

    setMap(mapInstance)

    return () => {
      mapInstance.destroy()
    }
  }, [])

  // 更新标记点
  useEffect(() => {
    if (!map || !window.AMap) return

    // 清除旧标记和路径线
    markers.forEach((marker) => marker.setMap(null))
    if (hotelMarkerRef.current) {
      hotelMarkerRef.current.setMap(null)
      hotelMarkerRef.current = null
    }
    if (polylineRef.current) {
      polylineRef.current.setMap(null)
      polylineRef.current = null
    }

    if (items.length === 0) {
      setMarkers([])
      return
    }

    const newMarkers: any[] = []
    const allMarkersForFitView: any[] = []
    const validItems = items.filter(
      (item) => item.coordinates && item.coordinates.lat && item.coordinates.lng
    )

    if (validItems.length === 0) {
      setMarkers([])
      return
    }

    validItems.forEach((item, index) => {
      const { lng, lat } = item.coordinates!
      const color = MARKER_COLORS[index % MARKER_COLORS.length]
      const isManual = item.isManuallyAdded

      const markerContent = document.createElement('div')
      markerContent.className = 'custom-marker'
      markerContent.innerHTML = `
        <div style="
          width: 56px;
          height: 56px;
          background: ${isManual ? '#F97316' : color};
          border-radius: 50% 50% 50% 0;
          transform: rotate(-45deg);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.4);
          border: 3px solid white;
          cursor: pointer;
          transition: transform 0.2s ease;
        ">
          <span style="
            transform: rotate(45deg);
            color: white;
            font-weight: bold;
            font-size: 24px;
          ">${index + 1}</span>
        </div>
      `

      const marker = new window.AMap.Marker({
        position: [lng, lat],
        content: markerContent,
        offset: new window.AMap.Pixel(-28, -56),
        title: item.activity,
        zIndex: 100
      })

      marker.on('click', () => {
        onMarkerClick?.(index)
      })

      marker.setMap(map)
      newMarkers.push(marker)
      allMarkersForFitView.push(marker)
    })

    // Hotel marker
    if (
      hotel &&
      hotel.coordinates &&
      hotel.coordinates.lat &&
      hotel.coordinates.lng
    ) {
      const hotelContent = document.createElement('div')
      hotelContent.className = 'hotel-marker'
      hotelContent.innerHTML = `
        <div style="
          width: 52px;
          height: 52px;
          background: #3B82F6;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 4px 12px rgba(59,130,246,0.5);
          border: 3px solid white;
          cursor: pointer;
        ">
          <span style="
            color: white;
            font-size: 28px;
          ">🏨</span>
        </div>
        <div style="
          position: absolute;
          top: 56px;
          left: 50%;
          transform: translateX(-50%);
          background: #3B82F6;
          color: white;
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          box-shadow: 0 2px 6px rgba(0,0,0,0.2);
        ">${hotel.name}</div>
      `

      const hMarker = new window.AMap.Marker({
        position: [hotel.coordinates.lng, hotel.coordinates.lat],
        content: hotelContent,
        offset: new window.AMap.Pixel(-26, -26),
        title: hotel.name,
        zIndex: 99
      })

      hMarker.setMap(map)
      hotelMarkerRef.current = hMarker
      allMarkersForFitView.push(hMarker)
    }

    setMarkers(newMarkers)

    // 绘制路径连接线
    if (validItems.length > 1) {
      const path = validItems.map((item) => [
        item.coordinates!.lng,
        item.coordinates!.lat
      ])

      const polyline = new window.AMap.Polyline({
        path: path,
        strokeColor: '#3B82F6',
        strokeWeight: 5,
        strokeOpacity: 0.8,
        strokeStyle: 'solid',
        lineJoin: 'round',
        lineCap: 'round',
        zIndex: 50,
        showDir: true
      })

      polyline.setMap(map)
      polylineRef.current = polyline
    }

    // Only fit view on initial load or when items count changes significantly
    const shouldFitView =
      !hasFitViewRef.current ||
      Math.abs(items.length - prevItemsLengthRef.current) > 0

    if (allMarkersForFitView.length > 0 && shouldFitView) {
      // Use setTimeout to batch the fitView call and prevent jitter
      setTimeout(() => {
        if (map && allMarkersForFitView.length > 0) {
          // 设置更大的缩放级别，让用户看清目的地周边详情
          map.setFitView(allMarkersForFitView, false, [80, 80, 80, 80], 17)
        }
      }, 100)
      hasFitViewRef.current = true
    }

    prevItemsLengthRef.current = items.length
  }, [map, items, hotel, onMarkerClick])

  // 高亮选中的标记
  useEffect(() => {
    if (!map || selectedIndex === null) return

    markers.forEach((marker, index) => {
      const content = marker.getContent()
      if (content) {
        const div = content.querySelector('div')
        if (div) {
          if (index === selectedIndex) {
            div.style.transform = 'rotate(-45deg) scale(1.2)'
            div.style.zIndex = '200'
            div.style.boxShadow = '0 6px 20px rgba(0,0,0,0.5)'
          } else {
            div.style.transform = 'rotate(-45deg) scale(1)'
            div.style.zIndex = '100'
            div.style.boxShadow = '0 4px 12px rgba(0,0,0,0.4)'
          }
        }
      }
    })

    // Only pan to marker if it's a significant change (user clicked, not scroll)
    // Debounce panTo to prevent jitter during rapid selection changes
    if (markers[selectedIndex] && lastPanIndexRef.current !== selectedIndex) {
      lastPanIndexRef.current = selectedIndex
      const position = markers[selectedIndex].getPosition()
      // Use smooth animation with longer duration to prevent jitter
      map.panTo(position, 300)
    }
  }, [map, markers, selectedIndex])

  // 平滑移动到指定位置
  useEffect(() => {
    if (!map || !centerTo) return

    // 平滑移动到新位置，并放大地图
    map.panTo([centerTo.lng, centerTo.lat], 500)
    // 移动后放大到更清晰的级别，让用户看清周边详情
    setTimeout(() => {
      if (map.getZoom() < 17) {
        map.setZoom(17, true, 300)
      }
    }, 500)
  }, [map, centerTo])

  return (
    <div className="relative w-full h-full min-h-[400px] rounded-lg overflow-hidden">
      <div ref={mapRef} className="w-full h-full" />
      {items.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
          <p className="text-gray-500">生成行程后将在地图上显示景点位置</p>
        </div>
      )}
    </div>
  )
}
