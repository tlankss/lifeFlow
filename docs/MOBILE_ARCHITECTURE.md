# lifeFlow 全端（桌面 + 手机 + 平板）架构设计与实施蓝图

本文档为 **lifeFlow** 扩展至 **手机端（iOS / Android）** 与 **平板端（iPadOS / Android Pad）** 的权威技术架构与分阶段实施指南。

---

## 一、 总体技术架构蓝图

采用 **「保留根目录桌面端 + `packages/core` 共享纯 TS 内核 + `apps/mobile` Expo (React Native)」** 的渐进式共享架构，确保在不破坏现有 Electron 打包（`electron-builder`）的前提下，实现核心业务与数据同步逻辑 100% 跨端复用。

```mermaid
flowchart TB
    subgraph Shared ["packages/core（纯 TS 共享内核，零 DOM/Node 依赖）"]
        Types["领域模型 types.ts"]
        Parsers["quickCapture / smartText 解析器"]
        Domain["invest 风控统计 / runningAI 重排 / Things3 进度"]
        SyncSDK["DI 依赖注入版 Supabase 增量同步引擎"]
    end

    subgraph Clients ["三端应用壳"]
        Desktop["桌面端（根目录 Electron + Vite）\nSafeStorage + 本地文件 + 深度工作台"]
        Tablet["平板端（apps/mobile iPad/Pad >=768px）\nMaster-Detail 分栏 + 批注阅读"]
        Phone["手机端（apps/mobile <768px）\n4-Tab 单手流 + HealthKit/HealthConnect"]
    end

    subgraph Cloud ["Supabase 云端 BaaS"]
        Auth["Supabase Auth（邮箱/Apple/GitHub）"]
        PG[("Postgres + RLS 行级安全\n7 张增量表")]
        Storage["Supabase Storage\n（EPUB / PDF 原文件按需同步）"]
    end

    Shared --> Desktop
    Shared --> Tablet
    Shared --> Phone
    Desktop <-->|"updated_at LWW 增量同步"| Cloud
    Tablet <-->|"updated_at LWW 增量同步"| Cloud
    Phone <-->|"updated_at LWW 增量同步"| Cloud
```

---

## 二、 工程目录与隔离规范

```text
lifeFlow/
├── packages/
│   └── core/               # 纯 TypeScript（严禁出现 window / DOM / localStorage / import.meta.env / electronAPI）
│       ├── types.ts        # 全局领域模型
│       ├── parsers/        # quickCaptureParser / smartTextParser
│       ├── domain/         # invest 风控统计 / runningAI 动态重排 / Things3 进度计算
│       └── sync/           # 依赖注入版 Supabase 增量同步引擎
├── src/                    # 桌面端渲染层（通过 tsconfig paths / vite alias 引用 @lifeflow/core）
├── electron/               # 桌面端主进程（保持零改动，.dmg/.exe 打包不受影响）
├── docs/
│   └── MOBILE_ARCHITECTURE.md
└── apps/
    └── mobile/             # 独立 Expo (React Native) 工程，通过 Metro watchFolders 引用 packages/core
```

### 依赖注入（DI）适配边界
`packages/core` 暴露纯工厂函数，各端启动时注入对应适配器：
* **桌面端**：`ElectronStorageAdapter` + `safeStorage` + `import.meta.env`
* **移动端**：`MMKVStorageAdapter` + `expo-secure-store` + `process.env.EXPO_PUBLIC_*`

---

## 三、 三端产品功能矩阵（按场景分工）

| 模块 | 桌面端（Mac / Win） | 平板端（iPad / Android Pad） | 手机端（iOS / Android） |
|---|---|---|---|
| **核心待办 & 日程** | 完整视图（列表 / 看板 / 四象限 / 日历） | 左侧边栏 + 右侧列表/日历分栏 | 底部「今天」Tab + 右下角 `+` 极速采集 + 左滑完成/顺延 |
| **Things 3 专项** | 完整创建、AI 拆解打包、Heading 阶段管理 | 左侧进度环 + 右侧分阶段详情 | 专项列表（`react-native-svg` 进度环）+ 详情页勾选/加一步 |
| **跑步与体能** | AI 定制周期计划 + 动态重排 + 周报统计 | 课表浏览 + 打卡 | **核心入口**：手表健康自动同步 + 跑后打卡 + AI 点评 |
| **投资风控** | 币圈 API 配置 + 日历热力图 + 熔断配置 | 热力图复盘 + 统计 | 10 秒记一笔盈亏/情绪 + 触发红线本地通知 |
| **阅读与书库** | 本地导入 EPUB/PDF + 深度阅读器 | **核心入口**：大屏沉浸阅读 + 批注 | 通勤续读 + 查看/记录书摘（WebView 承载 `epub.js`） |

---

## 四、 移动端技术栈选型

| 层级 | 选型 | 说明 |
|---|---|---|
| **框架** | Expo SDK 52+ (Development Build) | 支持自定义原生模块（HealthKit / Health Connect） |
| **路由** | Expo Router | 手机底部 Tabs 与平板 Split View（`width >= 768px`）自适应 |
| **样式** | NativeWind v4 | 沿用 Tailwind CSS 类名与 lifeFlow 色彩规范 |
| **手势与动效** | Reanimated 3 + Gesture Handler + `@gorhom/bottom-sheet` | 左滑完成/顺延、物理阻尼 Bottom Sheet |
| **本地存储** | MMKV / `expo-sqlite` | 毫秒级本地读写（Local-First） |
| **安全存储** | `expo-secure-store` | iOS Keychain / Android Keystore 加密存储敏感凭据 |
| **手表健康直连** | `react-native-health` (iOS) / `react-native-health-connect` (Android) | 直接读取苹果健康 / 安卓健康中的手表跑步数据 |
| **本地推送与反馈** | `expo-notifications` + `expo-haptics` | 训练提醒、风控红线通知、原生震动反馈 |

---

## 五、 云端数据底座（Supabase 7 张增量同步表）

所有表强制统一字段：`id (text/uuid PK)`、`user_id (uuid FK + RLS)`、`created_at`、`updated_at`、`is_deleted (boolean)`，通过 `updated_at > last_synced_at` 实现 **LWW（Last-Write-Wins）行级增量同步**（严禁整包 JSON 覆盖）：

1. `tasks`（补全 `section_name`、`task_type`、`running_meta`、`invest_meta`、`reading_meta`）
2. `projects`（Things 3 专项与领域：`kind`、`status`、`color`、`target_date`、`sections`）
3. `invest_records`（投资盈亏与情绪记录）
4. `invest_risk_configs`（单日红线、连亏警戒等风控参数）
5. `running_plans`（跑步周期计划元数据）
6. `books`（书目元数据 + Storage 文件路径）
7. `reading_plans`（阅读计划与每日进度）

> **安全边界**：币圈只读 API Key、AI 大模型 API Key **不上云**，分别保存在桌面 `safeStorage` 与手机 `expo-secure-store`。

---

## 六、 五阶段实施路线图

### Phase 1：抽离 `packages/core` 共享内核
* 新建 `packages/core/`，迁入 `types.ts`、`quickCaptureParser.ts`、`smartTextParser.ts`、`invest/storage.ts` 纯计算函数、`runningAI.ts` 重排算法。
* 定义 `StorageAdapter` 与 `EnvConfig` 接口，消除 `window` / `localStorage` / `import.meta.env` / `electronAPI` 耦合。
* 在根目录 `tsconfig.json` 与 `vite.config.ts` 配置 `@lifeflow/core` 别名，确保桌面端 `npm run build` 与 `npm run build:mac:arm` 无回归。

### Phase 2：补齐 Supabase 全量行级增量同步
* 执行 `projects`、`invest_records`、`invest_risk_configs`、`running_plans` 等建表 SQL 与 RLS 策略。
* 在 `packages/core/sync/` 实现统一增量拉取与批量 `upsert`。
* 桌面端验证多设备并发修改无覆盖丢失。

### Phase 3：搭建 `apps/mobile` Expo 工程骨架
* 初始化 `Expo SDK 52+` + `Expo Router` + `NativeWind v4` + `MMKV` + `expo-secure-store`。
* 配置 `metro.config.js` 的 `watchFolders` 引用 `../../packages/core`。
* 实现响应式导航壳：`width < 768` 底部 4-Tab，`width >= 768`（平板）左侧边栏 + 右侧分栏。

### Phase 4：移动端高频业务页面落地
* **今天 & 极速采集**：左滑完成/右滑顺延 + 悬浮 `+` 唤起 Bottom Sheet。
* **Things 3 专项**：`react-native-svg` 进度圆环 + `sections` 分组详情。
* **跑步与投资**：跑步打卡 + AI 教练点评；投资 10 秒记一笔 + 热力图。
* **书库与阅读**：书摘记录 + `react-native-webview` 承载 `epub.js`。

### Phase 5：原生能力打通与发布
* 接入 `react-native-health`（HealthKit）/ `react-native-health-connect`，前台自动同步手表跑步记录并核销课表 + 触发 AI 点评。
* 接入 `expo-notifications` 与 `expo-haptics`。
* 通过 `EAS Build` 打包 iOS TestFlight / Android APK。

---

## 七、 非目标声明（Non-Goals）

* 不在移动端做复杂的表格配置与交易所密钥深度管理（保留在桌面端）。
* 不在第一版做后台静默长驻抓取手表（改为打开 App 前台时增量同步 HealthKit / Health Connect）。
* 不把大体积 PDF/EPUB 塞进 Postgres 数据库（原文件走 Supabase Storage + 本地按需缓存）。
