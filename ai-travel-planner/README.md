# AI 旅行规划助手 (AI Travel Copilot)

基于阿里云千问 Qwen + 高德地图的智能行程生成与可视化平台。

## 技术栈

### 前端

- React 18 + TypeScript + Vite
- TailwindCSS + shadcn/ui
- React Router + Zustand + TanStack Query
- 高德地图 JSAPI
- ECharts

### 后端 (BFF)

- Node.js + Koa2 + TypeScript
- 阿里云 DashScope (Qwen) API
- SSE 流式响应
- **高并发优化**: Redis缓存 + 请求队列 + 熔断器 + 连接池

## 项目结构

```
ai-travel-planner/
├── client/                 # React 前端
│   ├── src/
│   │   ├── components/     # 通用组件
│   │   ├── pages/          # 页面组件
│   │   ├── services/       # API 请求
│   │   ├── stores/         # Zustand 状态
│   │   ├── hooks/          # 自定义 Hooks
│   │   ├── types/          # TypeScript 类型
│   │   └── utils/          # 工具函数
│   └── package.json
├── server/                 # Node BFF
│   ├── src/
│   │   ├── routes/         # 路由
│   │   ├── services/       # 业务逻辑
│   │   ├── middlewares/    # 中间件
│   │   └── utils/          # 工具函数
│   └── package.json
└── README.md
```

## 快速开始

### 1. 获取 API Key

#### 阿里云 DashScope (千问 Qwen)

1. 访问 [阿里云百炼控制台](https://bailian.console.aliyun.com/)
2. 登录/注册阿里云账号
3. 开通 DashScope 服务
4. 在「API-KEY 管理」中创建 API Key

#### 高德地图

项目需要两种不同的高德地图 Key：

1. **Web 服务 API Key**（服务端地点搜索）
   - 访问 [高德开放平台控制台](https://console.amap.com/dev/key/app)
   - 创建应用，添加 Key，选择 **Web 服务** 类型
   - 用于服务端调用地点搜索 API

2. **Web 端(JS API) Key**（客户端地图组件）
   - 同样在控制台创建，选择 **Web 端(JS API)** 类型
   - 用于前端展示地图组件

详细配置说明请查看 [AMAP_SETUP.md](./AMAP_SETUP.md)

### 2. 配置环境变量

```bash
# server/.env
DASHSCOPE_API_KEY=your_dashscope_api_key
AMAP_WEB_API_KEY=43753bbe4ecd2dc0ad69a2b9c7379de4  # Web 服务 API Key
PORT=3001

# client/.env
VITE_AMAP_KEY=1d777368095b68c1718106bc1e80aa23  # Web 端(JS API) Key
VITE_API_BASE_URL=http://localhost:3001
```

### 3. 安装依赖

```bash
# 安装后端依赖
cd server && npm install

# 安装前端依赖
cd ../client && npm install
```

### 4. 启动项目

```bash
# 启动后端 (端口 3001)
cd server && npm run dev

# 启动前端 (端口 5173)
cd client && npm run dev
```

## 核心功能

- ✅ AI 智能对话（流式输出）
- ✅ 智能行程生成（结构化输出）
- ✅ 高德地图可视化（POI + 路线）
- ✅ 多轮对话调整行程
- ✅ 可观测性监控面板

## 🚀 生产环境特性

### 高并发优化

- **速率限制**: 全局100 req/min, AI接口20 req/min per IP
- **请求队列**: 并发控制 + 流量整形，防止API限流
- **熔断器**: 自动故障检测与恢复，防止雪崩
- **连接池**: HTTP Keep-Alive，减少TCP握手开销
- **智能缓存**: Redis缓存，减少60%+重复AI调用
- **监控指标**: `/health` 和 `/metrics` 端点实时监控
- **优雅关闭**: 零停机部署，数据完整性保障

### 性能指标

- 并发能力: **100+ req/s**
- 缓存命中响应: **<100ms**
- 错误率: **<1%**
- API成本降低: **60%+**

### 快速开始（生产环境）

```bash
# 1. 安装Redis（推荐）
docker run -d -p 6379:6379 redis:7-alpine

# 2. 配置环境变量
cp server/.env.example server/.env
# 编辑 server/.env，添加:
# DASHSCOPE_API_KEY=your_api_key
# REDIS_URL=redis://localhost:6379

# 3. 启动服务
cd server && npm install && npm run dev

# 4. 验证优化
curl http://localhost:3001/health
curl http://localhost:3001/metrics

# 5. 运行压力测试
npm install -g artillery
artillery run load-test.yml
```

### 📚 详细文档

- **[优化总结报告](./OPTIMIZATION_SUMMARY.md)** - 优化措施、性能对比、架构改进
- **[生产环境优化详解](./PRODUCTION_OPTIMIZATION.md)** - 部署配置、监控告警、故障排查
- **[测试指南](./TESTING_GUIDE.md)** - 完整测试清单、压力测试、上线检查

### 监控端点

- `GET /health` - 健康检查（系统状态 + Redis连接）
- `GET /metrics` - 性能指标（队列、熔断器、内存、运行时间）

## License

MIT
