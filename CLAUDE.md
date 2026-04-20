# Project: AIxm - AI前端工作流

## Skills 目录
所有 Skills 同时存放在两个位置，Windsurf 和 Claude Code 均可使用：
- `.claude/skills/` — Claude Code 自动加载
- `.agents/skills/` — Windsurf/Cascade 自动加载

### 前端开发 Skills
| Skill | 用途 |
|-------|------|
| `frontend-design` | UI设计+高质量前端代码生成 |
| `react-best-practices` | React/Next.js 性能优化最佳实践（Vercel官方） |
| `react-view-transitions` | React 页面过渡动画 |
| `web-design-guidelines` | UI代码审查（可访问性、设计规范） |
| `webapp-testing` | Playwright 自动化测试 |
| `web-artifacts-builder` | 快速构建多组件 Web artifacts |
| `ui-ux-pro-max` | UI/UX 设计系统（配色、字体、布局） |

### 工具类 Skills
| Skill | 用途 |
|-------|------|
| `mcp-builder` | 构建 MCP 服务器 |
| `pdf` | PDF 文件处理 |

### 人物视角 Skills
| Skill | 用途 |
|-------|------|
| `zhangxuefeng-perspective` | 张雪峰视角（职业/教育分析） |
| `tong-jincheng-perspective` | 童锦程视角（情感/人际关系） |

## MCP 配置（.mcp.json）
| MCP Server | 状态 | 用途 |
|------------|------|------|
| `playwright` | ✓ | 浏览器自动化：打开页面、截图、点击、填表、测试 |
| `chrome-devtools` | ✓ | 浏览器调试：控制台日志、网络请求、DOM 检查 |

> **注意**：不需要 `fetch` MCP，Claude Code 自带 WebSearch/WebFetch 工具。

## 前端开发工作流
1. **阅读需求** → 直接读取文档文件
2. **UI设计稿** → Figma MCP（暂未配置，无账号）/ 截图读取
3. **写代码** → 使用 `frontend-design` + `react-best-practices` skill
4. **组件开发** → 使用 `web-artifacts-builder` skill
5. **样式优化** → 使用 `ui-ux-pro-max` skill
6. **动画/过渡** → 使用 `react-view-transitions` skill
7. **UI审查** → 使用 `web-design-guidelines` skill
8. **测试** → 使用 `webapp-testing` skill + Playwright MCP
9. **调试** → 使用 Playwright MCP 浏览器截图/日志
10. **代码审查** → 使用 `/review` workflow（Windsurf）
11. **Git操作** → 终端命令

<!-- GitHub test: push verified 2026-04-20 -->
