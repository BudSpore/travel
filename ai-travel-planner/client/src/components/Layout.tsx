import { Outlet, NavLink } from 'react-router-dom'
import { MessageSquare, Map, BarChart3, Compass } from 'lucide-react'

function Layout() {
  const navItems = [
    { to: '/', icon: MessageSquare, label: 'AI 对话' },
    { to: '/itinerary', icon: Map, label: '行程规划' },
    { to: '/dashboard', icon: BarChart3, label: '数据面板' }
  ]

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-500 rounded-lg flex items-center justify-center">
              <Compass className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">
                AI 旅行规划助手
              </h1>
              <p className="text-sm text-gray-500">智能行程，轻松出发</p>
            </div>
          </div>
          <nav className="flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-600'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`
                }
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <Outlet />
      </main>
    </div>
  )
}

export default Layout
