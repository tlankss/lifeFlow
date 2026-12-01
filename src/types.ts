export interface SubTask {
  id: string
  title: string
  completed: boolean
  estimated_minutes?: number
  due_date?: string
  notes?: string
  completed_at?: string
}

export interface Task {
  id: string
  title: string
  notes?: string
  priority: 'p1' | 'p2' | 'p3' | 'p4'
  project_id: string
  estimated_minutes: number
  actual_minutes: number
  due_date: string
  is_today: boolean
  status: 'todo' | 'in_progress' | 'completed' | 'cancelled'
  created_at: string
  updated_at?: string
  is_deleted?: boolean
  completed_at?: string
  output_notes?: string
  subtasks?: SubTask[]
  section_name?: string
  task_type?: 'normal' | 'reading' | 'running' | 'invest' | (string & {})
  reading_meta?: ReadingTaskMeta
  running_meta?: RunningTaskMeta
  invest_meta?: InvestTaskMeta
  domain_meta?: Record<string, unknown>
  domain_version?: number
}

export type ModuleId = 'reading' | 'running' | 'invest' | 'analytics' | (string & {})

export type InvestMarketCategory =
  | 'crypto'
  | 'a_share'
  | 'us_hk_stock'
  | 'fund'
  | 'futures_fx'
  | 'other'

export type InvestCurrency = 'CNY' | 'USD' | 'HKD'

export type InvestEmotion = 'calm' | 'anxious' | 'greedy' | 'fomo' | 'tilt'

export interface InvestTaskMeta {
  record_id?: string
  market?: InvestMarketCategory
  custom_market?: string
  pnl?: number
  currency?: InvestCurrency
  followed_plan?: boolean
  emotion?: InvestEmotion
}

export interface InvestRecord {
  id: string
  date: string // YYYY-MM-DD
  pnl: number // 负数为亏损，正数为盈利
  currency: InvestCurrency
  market: InvestMarketCategory
  custom_market?: string
  account_name?: string
  capital_base?: number
  emotion: InvestEmotion
  discipline_score: 1 | 2 | 3 | 4 | 5
  followed_plan: boolean
  tags: string[]
  notes?: string
  source?: 'manual' | 'auto'
  exchange?: CryptoExchangeId
  needs_review?: boolean
  created_at: string
  updated_at?: string
  is_deleted?: boolean
}

export type CryptoExchangeId = 'binance' | 'okx' | 'bybit'

export interface CryptoApiAccountPublic {
  id: string
  exchange: CryptoExchangeId
  label: string
  apiKeyMasked: string
  enabled: boolean
  lastSyncedAt?: string
  lastEquityUsd?: number
  lastError?: string
}

export interface InvestRiskConfig {
  daily_loss_limit: number // 单日最大亏损红线（正数，如 1000 代表 -1000）
  consecutive_loss_limit: number // 连亏警戒天数
  monthly_loss_budget: number // 月度最大回撤预算（正数）
  default_currency: InvestCurrency
  desktop_notify?: boolean // 触发红线发送系统桌面通知
  auto_cooldown_task?: boolean // 触发红线自动生成今日冷静期任务
  auto_sync_crypto?: boolean // 启动/定时自动同步币圈账户
}

export interface RunningTaskMeta {
  run_type: 'easy' | 'interval' | 'tempo' | 'long' | 'recovery'
  target_distance_km: number
  actual_distance_km?: number
  target_pace?: string
  actual_pace?: string
  actual_duration_minutes?: number
  heart_rate_avg?: number
  calories?: number
  feeling?: 'great' | 'good' | 'normal' | 'tired'
  ai_feedback?: string
  plan_id?: string
  plan_title?: string
  week_index?: number
}

export interface RunningPlan {
  id: string
  title: string
  goal_type: '5k' | '10k' | 'half_marathon' | 'fat_burn' | 'custom'
  weekly_target_km: number
  start_date: string
  target_end_date: string
  status: 'active' | 'completed' | 'paused'
  created_at: string
}

export interface ReadingTaskMeta {
  book_id: string
  plan_id: string
  book_title: string
  chapter_title: string
  start_page: number
  end_page: number
  current_page?: number
  cover_url?: string
}

export interface BookChapter {
  index: number
  title: string
  start_page: number
  end_page: number
  page_count: number
  difficulty?: 'easy' | 'normal' | 'hard'
}

export interface BookGuide {
  summary: string
  key_takeaways: string[]
  core_chapters: string[]
  recommended_pace: string
  target_days?: number
  daily_minutes?: number
  // 主流阅读软件（微信读书/得到）深度结构化导读字段
  core_problem?: string // 解决的现实痛点与颠覆性洞见（为什么值得读）
  reading_roadmap?: string[] // 全书认知演进与逻辑脉络（从困境到重塑）
  core_chapter_details?: { title: string; pages?: string; reason: string }[] // 核心精读章与理由
  skim_chapters?: { title: string; pages?: string; tip: string }[] // 略读/选读章与策略
  pre_reading_questions?: string[] // 读前灵魂三问（带着问题思考）
  actionable_habits?: string[] // 读完可直接落地的微行动法则
  reading_mode?: 'deep' | 'fast' | 'practical' // 用户阅读偏好模式
}

export interface Book {
  id: string
  user_id?: string
  title: string
  author?: string
  total_pages: number
  cover_url?: string
  isbn?: string
  chapters: BookChapter[]
  file_name?: string
  file_format?: 'epub' | 'pdf' | 'txt' | 'md' | 'mobi' | 'azw3' | 'other'
  file_size?: number
  cloud_file_url?: string
  cloud_synced?: boolean
  guide?: BookGuide
  reading_notes?: string
  ai_summary?: string
  is_deleted?: boolean
  created_at?: string
  updated_at?: string
}

export interface ReadingDailySchedule {
  day_index: number
  date: string
  start_page: number
  end_page: number
  page_count: number
  chapter_title: string
  is_buffer_day?: boolean
  estimated_minutes: number
  status: 'pending' | 'completed' | 'delayed'
  actual_page_reached?: number
  task_id?: string
  is_today?: boolean
}

export interface ReadingPlan {
  id: string
  user_id?: string
  book_id: string
  book_title: string
  status: 'active' | 'completed' | 'paused'
  start_date: string
  target_end_date: string
  total_pages: number
  completed_pages: number
  daily_minutes: number
  pacing_mode: 'pages' | 'chapters'
  buffer_days_enabled: boolean
  schedule: ReadingDailySchedule[]
  reading_notes?: string
  ai_summary?: string
  is_deleted?: boolean
  created_at?: string
  updated_at?: string
}

export interface Project {
  id: string
  name: string
  color: string
  icon?: string
  /** Things 3 模型：area = 长期领域分类（默认），initiative = 有明确终点的专项/一件事 */
  kind?: 'area' | 'initiative'
  status?: 'active' | 'completed'
  notes?: string
  target_date?: string
  /** Things 3 Heading：专项内的阶段分组名 */
  sections?: string[]
  created_at?: string
  completed_at?: string
}

export interface UserProfile {
  id: string
  name: string
  email: string
  avatar_url?: string
  role_title: string
  plan: 'free' | 'pro' | 'team'
  sync_enabled: boolean
  last_synced_at?: string
}

export interface UserBadge {
  id: string
  name: string
  description: string
  icon: string
  unlocked: boolean
  unlocked_at?: string
}

export interface UserStats {
  total_focus_hours: number
  completed_tasks_count: number
  streak_days: number
  badges: UserBadge[]
}

export type ViewMode =
  | 'today'
  | 'inbox'
  | 'upcoming'
  | 'completed'
  | 'project'
  | 'analytics'
  | 'reading'
  | 'running'
  | 'invest'
  | (string & {})
export type LayoutMode = 'list' | 'kanban' | 'matrix' | 'calendar'

declare global {
  interface Window {
    electronAPI: {
      getTasks: () => Promise<Task[]>
      addTask: (task: Partial<Task>) => Promise<Task>
      addTasks?: (tasks: Partial<Task>[]) => Promise<Task[]>
      replaceTasks?: (tasks: Task[]) => Promise<Task[]>
      updateTask: (id: string, updates: Partial<Task>) => Promise<Task | null>
      deleteTask: (id: string) => Promise<boolean>
      getProjects: () => Promise<Project[]>
      saveProjects: (projects: Project[]) => Promise<Project[]>
      getSettings: () => Promise<any>
      updateSettings: (settings: any) => Promise<any>
      getUserProfile: () => Promise<UserProfile>
      updateUserProfile: (profile: Partial<UserProfile>) => Promise<UserProfile>
      getUserStats: () => Promise<UserStats>
      generateAIWeeklyReport: (params: { apiKey?: string; baseUrl?: string; model?: string; tasks: Task[]; userRole?: string }) => Promise<string>
      aiBreakdownTask?: (params: {
        title: string
        notes?: string
        apiKey?: string
        baseUrl?: string
        model?: string
        userRole?: string
      }) => Promise<{ title: string; estimated_minutes: number }[]>
      smartParseTasks?: (params: {
        text: string
        baseWeek?: 'current' | 'next'
        durationScope?: 'auto' | '1week' | '2weeks' | '1month' | '3months' | '6months'
        defaultProjectId?: string
        apiKey?: string
        baseUrl?: string
        model?: string
        userRole?: string
      }) => Promise<ParsedTaskItem[]>
      testAIConnection?: (params: { apiKey: string; baseUrl?: string; model?: string }) => Promise<{ success: boolean; latency?: number; error?: string }>
      generateAIRunningPlan?: (params: {
        goalType: string
        targetWeeks: number
        daysPerWeek: number
        preferredWeekdays: number[]
        currentLevel: string
        currentPace?: string
        startDate: string
        busyDates?: Record<string, number>
        apiKey?: string
        baseUrl?: string
        model?: string
      }) => Promise<{
        planTitle: string
        weeklyTargetKm: number
        workouts: Array<{
          title: string
          run_type: RunningTaskMeta['run_type']
          target_distance_km: number
          target_pace: string
          due_date: string
          week_index: number
          section_name: string
          notes?: string
        }>
        source: 'ai' | 'local'
      }>
      getRunningCoachFeedback?: (params: {
        runData: {
          title: string
          run_type: RunningTaskMeta['run_type']
          actual_distance_km: number
          actual_pace: string
          actual_duration_minutes: number
          heart_rate_avg?: number
          feeling?: RunningTaskMeta['feeling']
        }
        weeklyKmBefore: number
        weeklyKmAfter: number
        prevWeekKm: number
        apiKey?: string
        baseUrl?: string
        model?: string
      }) => Promise<{ feedback: string; source: 'ai' | 'local' }>
      updateTrayTitle: (title: string) => void
      selectSyncFolder?: () => Promise<string | null>
      readLocalSyncSnapshot?: (folderPath: string) => Promise<{ exists: boolean; content: string | null; filePath?: string }>
      writeLocalSyncSnapshot?: (params: { folderPath: string; content: string }) => Promise<{ success: boolean; filePath: string }>
      openDevTools?: () => Promise<void>
      onToggleCommandPalette?: (callback: () => void) => () => void
      getAuthData?: () => Promise<{ supabaseUrl?: string; supabaseKey?: string; supabaseSession?: any; lastSavedAt?: string }>
      saveAuthData?: (authData: { supabaseUrl?: string; supabaseKey?: string; supabaseSession?: any }) => Promise<boolean>
      clearAuthData?: () => Promise<boolean>
      getCryptoAccounts?: () => Promise<CryptoApiAccountPublic[]>
      saveCryptoAccount?: (params: {
        id?: string
        exchange: CryptoExchangeId
        label: string
        apiKey: string
        apiSecret: string
        passphrase?: string
      }) => Promise<{ success: boolean; account?: CryptoApiAccountPublic; error?: string }>
      deleteCryptoAccount?: (id: string) => Promise<boolean>
      syncCryptoAccount?: (id: string) => Promise<{
        success: boolean
        equityUsd?: number
        account?: CryptoApiAccountPublic
        error?: string
      }>
      notifyInvestRisk?: (params: { title: string; body: string }) => Promise<boolean>
    }
  }
}

export interface ParsedTaskItem {
  id?: string
  title: string
  notes?: string
  priority?: 'p1' | 'p2' | 'p3' | 'p4'
  project_id?: string
  estimated_minutes: number
  due_date: string
  is_today?: boolean
  selected?: boolean
  engine?: 'ai' | 'local'
  subtasks?: { id?: string; title: string; estimated_minutes?: number }[]
}
