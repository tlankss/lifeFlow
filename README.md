<div align="center">

<img src="public/icon.png" alt="lifeFlow Logo" width="96" />

# lifeFlow

**融合工作执行、深度阅读、体能律动与投资风控的全能生命心流工作台**

[![Version](https://img.shields.io/badge/version-1.0.0-emerald?style=flat-square)](https://github.com/tlankss/lifeFlow)
[![Electron](https://img.shields.io/badge/Electron-32-47848F?style=flat-square&logo=electron)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com/)
[![Platform](https://img.shields.io/badge/Platform-macOS%20%7C%20Windows-lightgrey?style=flat-square)]()

</div>

---

## 目录 (Table of Contents)

1. [项目概览与技术栈选型](#一-项目概览与技术栈选型)
2. [核心功能模块](#二-核心功能模块)
3. [进程模型与架构设计](#三-进程模型与架构设计)
4. [代码目录与模块映射表 (Sitemap)](#四-代码目录与模块映射表-sitemap)
5. [IPC 事件通讯注册表 (IPC Registry)](#五-ipc-事件通讯注册表-ipc-registry)
6. [视觉规范与 Apple Design 主题系统](#六-视觉规范与-apple-design-主题系统)
7. [快速开始与环境配置](#七-快速开始与环境配置)
8. [安全与隐私设计](#八-安全与隐私设计)

---

## 一、 项目概览与技术栈选型

* **项目名称**: `lifeFlow`
* **核心定位**: 融合工作执行、深度阅读、体能律动与投资风控的全能生命心流工作台（Local-First，支持本地文件夹快照与可选 Supabase 云端同步）
* **应用类型**: macOS / Windows 桌面端原生体验应用（Frameless + Glassmorphism Vibrancy + 场景氛围光）
* **核心技术栈**:
  * **主框架**: Electron 32（Node.js 运行时 + Chromium 渲染器）
  * **构建工具**: Vite 5 + `vite-plugin-electron`（支持 ESM 与 HMR 热更新）
  * **前端 UI**: React 18 + TypeScript 5 + Tailwind CSS 3 + Lucide Icons
  * **动效与交互**: 原生 CSS Apple Spring 物理动效系统 + `canvas-confetti`（完成粒子特效）
  * **文档与阅读引擎**: `pdfjs-dist`（PDF 渲染）+ `jszip`（EPUB 解析）
  * **云端 BaaS / 鉴权（可选）**: Supabase（`@supabase/supabase-js` - Postgres + Auth + RLS）
  * **本地数据持久化**: Node 异步 JSON 存储引擎（`electron/db.ts` -> `userData/taskflow_data.json`）与 Electron `safeStorage`（macOS Keychain 加密存储）

---

## 二、 核心功能模块

lifeFlow 采用 **Core OS + 插件化模块注册中心（`src/modules/registry.ts`）** 架构，所有业务模块遵循统一契约 `TaskFlowModuleDefinition`（`src/modules/contract.ts`），支持按需装配与数据切片备份。

### 1. 核心待办与日程执行（Core OS）
* **多视图切换**: 今天聚焦、待整理收件箱（Inbox Triage）、周/月日程表（`CalendarView`）、看板（`KanbanView`）、四象限矩阵（`MatrixView`）、归档记录（`CompletedArchiveView`）
* **AI 赋能**: 智能任务解析排期（`TodayAIPlannerModal`）、任务拆解（`SmartBreakdownModal`）、周期战报生成（`AIReportModal`）
* **全局效率工具**: `Cmd/Ctrl + K` 命令面板（`CommandPalette`）、顶部菜单栏专注计时器（`FocusTimerBar`）

### 2. 阅读与书库（`reading`）
* 内置本地 EPUB / PDF 阅读器，支持目录、高亮批注、羊皮纸日间 / 深夜黑夜间阅读主题切换
* 阅读进度追踪、在读书目管理与阅读任务联动

### 3. 跑步与体能（`running`）
* 周跑量目标环与进度追踪（10k / 15k / 20k / 30k）
* 科学训练课表一键排期，自动同步至「今天」与全局日历
* 单次跑步记录（距离、配速、消耗热量）与每日跑量分布柱状图

### 4. 投资风控（`invest`）
* **每日盈亏复盘**: 10 秒快速录入盈亏金额、情绪标签、亏损归因与市场分类，配合日历热力图直观呈现
* **币圈只读 API 自动同步**: 支持 Binance / OKX / Bybit 只读 API，定时拉取账户权益快照并计算当日浮动盈亏
* **风控熔断自动化**: 触发单日亏损红线或连续亏损警戒天数时，自动推送桌面系统通知（`invest:notifyRisk`）并生成冷静期复盘任务
* **密钥安全**: API Key / Secret / Passphrase 仅通过 Electron `safeStorage` 加密保存在本机 `userData/crypto_api_accounts.json`，绝不硬编码或写入环境变量

### 5. 成果与洞察（`analytics`）
* 通过 `collectAnalyticsContributions()` 动态聚合各已启用模块的统计指标，实现零硬编码扩展

---

## 三、 进程模型与架构设计

```mermaid
graph TD
    subgraph CloudAndExternal [外部服务与云端（可选）]
        Supa[Supabase BaaS - Auth / Postgres]
        LLM[AI 大模型 - DeepSeek / Qwen / Kimi / OpenAI / Ollama]
        CEX[交易所只读 API - Binance / OKX / Bybit]
    end

    subgraph ElectronMain [Electron 主进程]
        Main[main.ts - 窗口 / Tray / 快捷键 / 通知 / IPC]
        DB[db.ts - 本地 JSON 引擎]
        CryptoSync[cryptoSync.ts - safeStorage 加密与权益拉取]
    end

    subgraph PreloadBridge [隔离桥接层]
        Preload[preload.ts - contextBridge window.electronAPI]
    end

    subgraph Renderer [渲染进程 React 18]
        App[App.tsx - 全局状态机与路由]
        Registry[modules/registry.ts - 模块注册中心]
        UI[通用组件 - CustomSelect / DatePicker / NumberStepper]
        AIConfig[services/aiConfig.ts - 多厂商 AI 配置]
    end

    Renderer <--> Preload <--> ElectronMain
    Main --> LLM
    CryptoSync --> CEX
    App -.-> Supa
```

---

## 四、 代码目录与模块映射表 (Sitemap)

```text
lifeFlow/
├── electron/
│   ├── main.ts                  # 主进程入口：窗口管理、Tray、快捷键、AI 与系统 IPC
│   ├── preload.ts               # 预加载桥接脚本：暴露 window.electronAPI
│   ├── db.ts                    # 本地数据持久化引擎
│   └── cryptoSync.ts            # 币圈只读 API 对接与 safeStorage 密钥加密存储
├── src/
│   ├── modules/
│   │   ├── contract.ts          # 模块扩展契约 (TaskFlowModuleDefinition / ModuleContext)
│   │   ├── registry.ts          # 全局模块注册表 (reading / running / invest / analytics)
│   │   ├── reading/             # 阅读与书库模块
│   │   ├── running/             # 跑步与体能模块
│   │   ├── invest/              # 投资风控模块 (manifest / storage)
│   │   └── analytics/           # 成果与洞察模块
│   ├── components/
│   │   ├── invest/              # InvestView, InvestLogModal, CryptoApiModal
│   │   ├── reading/             # 书库与 EPUB/PDF 阅读器组件
│   │   ├── running/             # RunningView 等体能组件
│   │   ├── settings/            # AISettingsTab 等设置页标签
│   │   ├── CustomSelect.tsx     # 统一胶囊下拉选择器（禁止原生 <select>）
│   │   ├── DatePicker.tsx       # 统一自定义日期选择器（禁止原生 <input type="date">）
│   │   ├── NumberStepper.tsx    # 统一数字步进器（全局隐藏原生 number spinner）
│   │   ├── DurationPicker.tsx   # 时长选择器
│   │   ├── Sidebar.tsx          # 侧边导航栏与模块入口
│   │   └── ...                  # TaskItem, TaskModal, CalendarView, CommandPalette 等
│   ├── services/
│   │   └── aiConfig.ts          # AI 配置管理与预设厂商端点（支持 env fallback）
│   ├── types.ts                 # 全局 TypeScript 类型定义
│   ├── index.css                # 全局样式、玻璃拟态、Apple Spring 动效与氛围光
│   └── App.tsx                  # 应用根组件与全局状态协调
├── .env.example                 # 环境变量配置模板
├── tailwind.config.js           # Tailwind 颜色、字体、阴影与关键帧配置
└── package.json                 # 构建脚本与 Electron Builder 打包配置
```

---

## 五、 IPC 事件通讯注册表 (IPC Registry)

| 通道名称 | 方向 | 职责说明 |
| :--- | :--- | :--- |
| `db:getTasks` / `db:addTask` / `db:addTasks` / `db:replaceTasks` / `db:updateTask` / `db:deleteTask` | Renderer <-> Main | 任务 CRUD 与批量替换 |
| `db:getProjects` / `db:getSettings` / `db:updateSettings` | Renderer <-> Main | 项目分类与全局设置读写 |
| `db:getUserProfile` / `db:updateUserProfile` / `db:getUserStats` | Renderer <-> Main | 用户资料与统计信息 |
| `db:getAuthData` / `db:saveAuthData` / `db:clearAuthData` | Renderer <-> Main | Supabase 会话数据本地持久化 |
| `ai:generateWeeklyReport` / `ai:breakdownTask` / `ai:smartParseTasks` / `ai:testConnection` | Renderer <-> Main | 大模型周报生成、任务拆解、智能排期与连通性测试 |
| `sync:selectFolder` / `sync:readLocalSnapshot` / `sync:writeLocalSnapshot` | Renderer <-> Main | 本地同步文件夹选择与快照读写 |
| `invest:getCryptoAccounts` / `invest:saveCryptoAccount` / `invest:deleteCryptoAccount` / `invest:syncCryptoAccount` | Renderer <-> Main | 币圈只读账户增删查与权益同步 |
| `invest:notifyRisk` | Renderer -> Main | 触发桌面端风控熔断系统通知 |
| `tray:updateTitle` | Renderer -> Main | 更新 macOS 顶部菜单栏标题（专注倒计时等） |
| `action:toggleCommandPalette` | Main -> Renderer | 全局快捷键唤起命令面板 |

---

## 六、 视觉规范与 Apple Design 主题系统

lifeFlow 已彻底告别早期设计风格，全面采用 **Apple Design 流体动效 + 极简磨砂玻璃 + 动态场景氛围光** 视觉体系：

### 1. 颜色规范 (Color Tokens)
定义于 `tailwind.config.js` 与 `src/index.css`：
* **品牌主强调色 (Emerald Accent)**:
  * 主色：`#10B981` / 悬停：`#059669` / 激活：`#047857` / 柔光：`rgba(16, 185, 129, 0.14)`
* **浅色模式 (Light Mode)**:
  * 页面主底色：`#F4F5F8` | 侧边栏：`#F5F5F7` | 卡片/弹窗：`#FFFFFF`
  * 文字：`#0F172A`（主）/ `#64748B`（次）| 边框：`rgba(0, 0, 0, 0.07)`
* **深色模式 (Dark Mode)**:
  * 页面主底色：`#030303` | 侧边栏：`#09090B` | 卡片：`#121215`
  * 文字：`#FFFFFF`（主）/ `rgba(255, 255, 255, 0.58)`（次）| 边框：`rgba(255, 255, 255, 0.08)`

### 2. 深浅模式与场景氛围光 (Ambient Glow)
* **存储与响应**: 通过 `localStorage.getItem('taskflow_theme')`（支持 `light` / `dark` / `system`），实时在 `<html>` 切换 `dark` 类。
* **场景氛围光（深色模式 `.ytm-ambient-glow`）**: 根据当前所在功能区动态切换背景径向氛围光：
  * 工作执行（`.mood-work`）：翡翠绿 + 钴蓝 + 青碧
  * 深度阅读（`.mood-reading`）：天蓝 + 紫罗兰 + 冰蓝
  * 跑步体能（`.mood-running`）：活力橙 + 玫红 + 琥珀
  * 投资风控（`.mood-invest`）：绯红 + 紫红 + 暖橙

### 3. 统一控件与动效规范
* **统一基础控件**: 全应用禁用浏览器原生 `<select>`、`<input type="date">` 与 `input[type="number"]` 上下箭头，统一使用 `CustomSelect`、`DatePicker`、`NumberStepper`。
* **Apple Spring 动效**: 统一采用 `cubic-bezier(0.16, 1, 0.3, 1)` 等弹性缓动曲线（`.apple-press`、`animate-apple-spring-in`、`animate-apple-popover-in` 等）。

---

## 七、 快速开始与环境配置

### 1. 安装依赖

```bash
git clone https://github.com/tlankss/lifeFlow.git
cd lifeFlow
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env
```

按需编辑 `.env`（所有敏感参数均已外置，禁止硬编码在代码中）：

```env
# Supabase 云同步（可选）
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# 投资风控默认参数（也可在应用内随时调整）
VITE_INVEST_DAILY_LOSS_LIMIT=1000
VITE_INVEST_CONSECUTIVE_LOSS_LIMIT=3
VITE_INVEST_MONTHLY_LOSS_BUDGET=5000
VITE_INVEST_DEFAULT_CURRENCY=CNY
VITE_CRYPTO_SYNC_INTERVAL_MS=1800000

# AI 大模型默认配置（也可在应用内「设置 -> AI 大模型」配置）
VITE_AI_API_KEY=your-ai-api-key
VITE_AI_BASE_URL=https://api.deepseek.com/v1
VITE_AI_MODEL=deepseek-chat
```

### 3. 本地开发与打包

```bash
# 开发模式
npm run dev

# 类型检查与前端构建
npm run build

# 打包桌面应用
npm run build:mac:universal   # macOS Universal (arm64 + x64)
npm run build:mac:arm         # macOS Apple Silicon
npm run build:mac:intel       # macOS Intel
npm run build:win             # Windows x64
```

---

## 八、 安全与隐私设计

* **Local-First 优先**: 所有任务、阅读、跑步与投资复盘数据默认保存在本地，无强制云端依赖。
* **系统钥匙串加密**: 交易所只读 API 凭证通过 Electron `safeStorage` 加密存储于本机，不上传任何服务器。
* **AI 密钥直连**: 大模型 API Key 仅保留在本地配置或 `.env` 中，由主进程直连对应服务商接口。
* **敏感信息隔离**: `.env` 已加入 `.gitignore`，仓库中仅保留 `.env.example` 作为格式参考。

---

<div align="center">
MIT © <a href="https://github.com/tlankss">tlankss</a>
</div>
