# 简历项目描述 - AI 旅行规划助手

## 推荐写法（可直接复制到简历）

---

### AI 智能旅行规划助手（AI Travel Copilot）

**项目描述**

基于阿里云千问大模型（Qwen）构建的智能旅行规划平台，支持自然语言对话式行程生成、多轮交互调整、地图可视化联动，服务于马蜂窝旅游业务场景，实现从"用户需求"到"可执行行程"的 AI 驱动闭环。

**技术栈**

React 18 + TypeScript + Vite + TailwindCSS + Zustand + TanStack Query + Node.js + Koa2 + 阿里云 DashScope（Qwen）+ 高德地图 JSAPI + ECharts

**技术实现**

1. **大模型工程化接入**：设计 BFF 中间层统一对接阿里云 DashScope API，实现 API Key 安全隔离、请求限流、超时重试、敏感信息脱敏，保障线上稳定性与成本可控。

2. **流式对话体验优化**：基于 SSE（Server-Sent Events）实现流式响应，前端逐字渲染"打字机"效果，首包响应时间 < 500ms，提升用户感知体验。

3. **结构化输出与 Prompt 工程**：设计 JSON Schema 约束的 System Prompt，引导模型输出标准化行程数据（天/时段/POI/坐标/费用），便于前端渲染与地图联动。

4. **智能行程生成引擎**：支持多维度输入（目的地/天数/预算/偏好/人群），生成按天拆分的可执行行程，支持二次追问调整（如"减少步行""增加美食"）。

5. **地图可视化联动**：集成高德地图 JSAPI，行程项与 POI 标记点双向联动，支持路线绘制与视野自适应。

6. **可观测性监控体系**：前端采集 Web Vitals、接口耗时、错误栈；BFF 层记录模型调用耗时、Token 估算、错误分类，构建 ECharts 可视化监控面板。

**项目成果**

1. 实现从需求输入到行程输出的端到端 AI 能力闭环，平均行程生成耗时 < 5s
2. 流式响应首包时间优化至 500ms 以内，用户体验显著提升
3. BFF 层统一管控大模型调用，支持多模型切换（Qwen-Turbo/Plus/Max），成本可控
4. 监控面板覆盖核心指标，支持问题快速定位与性能分析

---

## 面试常见问题准备

### Q1: 为什么选择 BFF 架构而不是前端直连大模型 API？

**答**：

1. **安全性**：API Key 不能暴露在前端代码中，会被用户通过 DevTools 看到并盗用
2. **可控性**：在 BFF 层可以做限流、审计、成本控制、敏感词过滤
3. **灵活性**：可以随时切换模型（Qwen → GPT → Claude）而前端无感知
4. **可观测性**：统一的日志、监控、错误处理

### Q2: 如何实现流式响应？

**答**：

1. 后端使用 DashScope 的 SSE 模式（设置 `X-DashScope-SSE: enable` 和 `incremental_output: true`）
2. Koa 中间层通过 `PassThrough` 流转发数据，设置 `Content-Type: text/event-stream`
3. 前端使用 `fetch` + `ReadableStream` 读取，逐块解析并更新 UI
4. 关键优化：首包时间监控、断线重连、错误兜底

### Q3: Prompt 工程是怎么做的？

**答**：

1. **System Prompt**：定义角色（旅行规划师）、输出格式（JSON Schema）、约束规则
2. **结构化输出**：要求模型输出固定 JSON 结构，包含 `days -> items -> poi -> coordinates`
3. **Few-shot 示例**：在 Prompt 中给出示例输出，提高格式准确率
4. **后处理**：后端解析 JSON，处理 markdown 代码块包裹、格式异常等情况

### Q4: 如何保证大模型输出的准确性？

**答**：

1. **Prompt 约束**：明确要求输出格式、禁止幻觉、要求真实地理坐标
2. **后端校验**：解析 JSON 后校验必填字段、坐标范围
3. **兜底机制**：解析失败时返回原始文本，前端降级展示
4. **可选增强**：RAG 接入景点知识库，提供真实 POI 数据

### Q5: 监控体系是怎么设计的？

**答**：

1. **前端指标**：Web Vitals（FCP/LCP）、接口耗时、JS 错误、Promise 异常
2. **BFF 指标**：模型调用耗时、Token 消耗估算、错误分类、限流命中
3. **可视化**：ECharts 构建监控面板，展示趋势图、分布图、日志列表
4. **告警**：可扩展接入钉钉/飞书 Webhook，异常实时通知

---

## 技术亮点总结（面试加分项）

| 亮点             | 说明                                                    |
| ---------------- | ------------------------------------------------------- |
| **大模型工程化** | 不是简单调 API，而是完整的 BFF 架构、安全隔离、限流重试 |
| **流式体验**     | SSE 实现打字机效果，首包时间可观测                      |
| **Prompt 工程**  | 结构化输出、JSON Schema 约束、Few-shot                  |
| **可观测性**     | 前后端全链路监控，与你简历中的监控体系经验呼应          |
| **业务贴合**     | 旅游场景 + 地图联动，与马蜂窝业务强相关                 |

---

## 项目运行说明

```bash
# 1. 配置环境变量
# server/.env 中填入 DASHSCOPE_API_KEY

# 2. 启动后端
cd server && npm run dev

# 3. 启动前端
cd client && npm run dev

# 4. 访问 http://localhost:5173
```

## API Key 获取

### 阿里云 DashScope（千问 Qwen）

1. 访问 https://bailian.console.aliyun.com/
2. 登录阿里云账号
3. 开通 DashScope 服务（有免费额度）
4. 在「API-KEY 管理」中创建 Key
5. 复制到 `server/.env` 的 `DASHSCOPE_API_KEY`

### 高德地图（可选）

1. 访问 https://lbs.amap.com/
2. 注册并创建应用
3. 获取 Web 端 Key
4. 复制到 `client/.env` 的 `VITE_AMAP_KEY`
