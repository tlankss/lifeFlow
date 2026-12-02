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
  date: string
  pnl: number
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
  daily_loss_limit: number
  consecutive_loss_limit: number
  monthly_loss_budget: number
  default_currency: InvestCurrency
  desktop_notify?: boolean
  auto_cooldown_task?: boolean
  auto_sync_crypto?: boolean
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
  updated_at?: string
  is_deleted?: boolean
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
  core_problem?: string
  reading_roadmap?: string[]
  core_chapter_details?: { title: string; pages?: string; reason: string }[]
  skim_chapters?: { title: string; pages?: string; tip: string }[]
  pre_reading_questions?: string[]
  actionable_habits?: string[]
  reading_mode?: 'deep' | 'fast' | 'practical'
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
  kind?: 'area' | 'initiative'
  status?: 'active' | 'completed'
  notes?: string
  target_date?: string
  sections?: string[]
  created_at?: string
  updated_at?: string
  completed_at?: string
  is_deleted?: boolean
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
