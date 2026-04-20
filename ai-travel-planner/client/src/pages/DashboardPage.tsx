import { useState } from 'react'
import {
  Activity,
  Clock,
  AlertCircle,
  CheckCircle,
  TrendingUp
} from 'lucide-react'
import ReactECharts from 'echarts-for-react'

interface MetricCard {
  title: string
  value: string | number
  change?: string
  icon: React.ReactNode
  color: string
}

function DashboardPage() {
  const [metrics] = useState({
    totalRequests: 128,
    avgResponseTime: 2.3,
    successRate: 98.5,
    activeUsers: 42
  })

  const metricCards: MetricCard[] = [
    {
      title: '总请求数',
      value: metrics.totalRequests,
      change: '+12%',
      icon: <Activity className="w-5 h-5" />,
      color: 'bg-blue-500'
    },
    {
      title: '平均响应时间',
      value: `${metrics.avgResponseTime}s`,
      change: '-0.3s',
      icon: <Clock className="w-5 h-5" />,
      color: 'bg-green-500'
    },
    {
      title: '成功率',
      value: `${metrics.successRate}%`,
      change: '+0.5%',
      icon: <CheckCircle className="w-5 h-5" />,
      color: 'bg-emerald-500'
    },
    {
      title: '活跃用户',
      value: metrics.activeUsers,
      change: '+8',
      icon: <TrendingUp className="w-5 h-5" />,
      color: 'bg-purple-500'
    }
  ]

  const responseTimeOption = {
    title: {
      text: 'API 响应时间趋势',
      textStyle: { fontSize: 14, fontWeight: 500 }
    },
    tooltip: {
      trigger: 'axis'
    },
    xAxis: {
      type: 'category',
      data: ['10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']
    },
    yAxis: {
      type: 'value',
      name: '秒'
    },
    series: [
      {
        name: '响应时间',
        type: 'line',
        smooth: true,
        data: [2.1, 2.4, 2.8, 2.2, 1.9, 2.3, 2.1],
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(238, 117, 24, 0.3)' },
              { offset: 1, color: 'rgba(238, 117, 24, 0.05)' }
            ]
          }
        },
        lineStyle: { color: '#ee7518' },
        itemStyle: { color: '#ee7518' }
      }
    ]
  }

  const requestDistributionOption = {
    title: {
      text: '请求类型分布',
      textStyle: { fontSize: 14, fontWeight: 500 }
    },
    tooltip: {
      trigger: 'item'
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '70%'],
        data: [
          { value: 65, name: 'AI 对话', itemStyle: { color: '#ee7518' } },
          { value: 25, name: '行程生成', itemStyle: { color: '#3b82f6' } },
          { value: 10, name: '行程调整', itemStyle: { color: '#10b981' } }
        ],
        label: {
          formatter: '{b}: {d}%'
        }
      }
    ]
  }

  const errorRateOption = {
    title: {
      text: '错误类型统计',
      textStyle: { fontSize: 14, fontWeight: 500 }
    },
    tooltip: {
      trigger: 'axis'
    },
    xAxis: {
      type: 'category',
      data: ['超时', '限流', '模型错误', '参数错误', '网络错误']
    },
    yAxis: {
      type: 'value',
      name: '次数'
    },
    series: [
      {
        type: 'bar',
        data: [3, 1, 2, 1, 0],
        itemStyle: {
          color: '#ef4444',
          borderRadius: [4, 4, 0, 0]
        }
      }
    ]
  }

  return (
    <div className="h-full overflow-y-auto p-6 bg-gray-50">
      <div className="max-w-7xl mx-auto">
        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          可观测性面板
        </h2>

        {/* 指标卡片 */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          {metricCards.map((card, index) => (
            <div
              key={index}
              className="bg-white rounded-xl p-5 border border-gray-200"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500">{card.title}</span>
                <div
                  className={`w-8 h-8 ${card.color} rounded-lg flex items-center justify-center text-white`}
                >
                  {card.icon}
                </div>
              </div>
              <div className="flex items-end gap-2">
                <span className="text-2xl font-bold text-gray-900">
                  {card.value}
                </span>
                {card.change && (
                  <span
                    className={`text-sm ${card.change.startsWith('+') ? 'text-green-500' : 'text-red-500'}`}
                  >
                    {card.change}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* 图表区域 */}
        <div className="grid grid-cols-2 gap-6 mb-6">
          <div className="bg-white rounded-xl p-5 border border-gray-200">
            <ReactECharts option={responseTimeOption} style={{ height: 300 }} />
          </div>
          <div className="bg-white rounded-xl p-5 border border-gray-200">
            <ReactECharts
              option={requestDistributionOption}
              style={{ height: 300 }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-5 border border-gray-200">
            <ReactECharts option={errorRateOption} style={{ height: 300 }} />
          </div>

          {/* 最近请求日志 */}
          <div className="bg-white rounded-xl p-5 border border-gray-200">
            <h3 className="text-sm font-medium text-gray-900 mb-4">
              最近请求日志
            </h3>
            <div className="space-y-3">
              {[
                {
                  time: '16:32:15',
                  type: 'chat',
                  status: 'success',
                  duration: '2.1s'
                },
                {
                  time: '16:31:42',
                  type: 'itinerary',
                  status: 'success',
                  duration: '4.5s'
                },
                {
                  time: '16:30:18',
                  type: 'chat',
                  status: 'success',
                  duration: '1.8s'
                },
                {
                  time: '16:29:55',
                  type: 'chat',
                  status: 'error',
                  duration: '-'
                },
                {
                  time: '16:28:30',
                  type: 'itinerary',
                  status: 'success',
                  duration: '3.9s'
                }
              ].map((log, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-gray-400 font-mono">{log.time}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        log.type === 'chat'
                          ? 'bg-blue-100 text-blue-600'
                          : 'bg-purple-100 text-purple-600'
                      }`}
                    >
                      {log.type}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-gray-500">{log.duration}</span>
                    {log.status === 'success' ? (
                      <CheckCircle className="w-4 h-4 text-green-500" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-500" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 说明 */}
        <div className="mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
          <p className="text-sm text-amber-800">
            <strong>说明：</strong>
            当前展示为模拟数据。实际项目中，这些指标应从后端监控系统获取， 包括
            API 响应时间、错误率、Token 消耗等关键指标。
          </p>
        </div>
      </div>
    </div>
  )
}

export default DashboardPage
