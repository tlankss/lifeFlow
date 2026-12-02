import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Plus, Sun, Moon, Monitor, Sparkles, Search, LayoutList, AlignJustify, Kanban, Grid, Calendar as CalendarIcon, Command, Inbox, ArrowRight, CheckCircle2, BookOpen, ChevronLeft, ChevronRight, ChevronDown, RotateCcw, Clock, X, Activity, Blocks } from 'lucide-react'
import { Sidebar } from './components/Sidebar'
import { TaskItem } from './components/TaskItem'
import { TaskModal } from './components/TaskModal'
import { InitiativeModal } from './components/InitiativeModal'
import { ProjectDetailView } from './components/ProjectDetailView'
import { SmartBreakdownModal } from './components/SmartBreakdownModal'
import { AIReportModal } from './components/AIReportModal'
import { FocusTimerBar } from './components/FocusTimerBar'
import { CommandPalette } from './components/CommandPalette'
import { AnalyticsView } from './components/AnalyticsView'
import { KanbanView } from './components/KanbanView'
import { MatrixView } from './components/MatrixView'
import { CalendarView } from './components/CalendarView'
import { CompletedArchiveView } from './components/CompletedArchiveView'
import { WeekGroupedList } from './components/WeekGroupedList'
import { UserProfileModal, type SettingsTabId } from './components/UserProfileModal'
import { ModuleStoreModal } from './components/ModuleStoreModal'
import { ReadingView } from './components/reading/ReadingView'
import { ReadingPlanModal } from './components/reading/ReadingPlanModal'
import { ReadingProgressModal } from './components/reading/ReadingProgressModal'
import { BookNotesModal } from './components/reading/BookNotesModal'
import { BookReaderModal } from './components/reading/BookReaderModal'
import { RunningView } from './components/running/RunningView'
import { RunningLogModal } from './components/running/RunningLogModal'
import { AIRunningPlanModal } from './components/running/AIRunningPlanModal'
import { buildRescheduleUpdates, getRunningCoachFeedbackService } from './services/runningAI'
import { InvestView } from './components/invest/InvestView'
import { InvestLogModal } from './components/invest/InvestLogModal'
import { CryptoApiModal } from './components/invest/CryptoApiModal'
import {
  computeInvestStats,
  CRYPTO_SYNC_INTERVAL_MS,
  formatSignedPnl,
  INVEST_RISK_NOTIFIED_DATE_KEY,
  loadEquitySnapshots,
  loadInvestRecords,
  loadInvestRiskConfig,
  saveEquitySnapshots,
  saveInvestRecords,
  saveInvestRiskConfig,
} from './modules/invest/storage'
import { TodayAIPlannerModal } from './components/TodayAIPlannerModal'
import { InboxTriageModal } from './components/InboxTriageModal'
import type { InboxTriageSuggestion, ShutdownDisposition } from './services/taskAI'
import { Task, SubTask, Project, ViewMode, LayoutMode, UserProfile, UserStats, Book, ReadingPlan, ReadingDailySchedule, ModuleId, RunningPlan, InvestRecord, InvestRiskConfig, CryptoApiAccountPublic, CryptoExchangeId } from './types'
import { useSlidingIndicator } from './hooks/useSlidingIndicator'
import { ModuleContext } from './modules/contract'
import {
  getEnabledModuleDefs,
  getModuleById,
  collectModuleBackupSlices,
  restoreModuleBackupSlices,
} from './modules/registry'
import {
  loadLocalSyncConfig,
  saveLocalSyncConfig,
  mergeLocalSnapshots,
  parseLocalSnapshot,
  serializeLocalSnapshot,
  type LocalSyncConfig,
  type LocalSyncSnapshot,
} from './services/localSync'
import { parseQuickTaskInput } from './lib/quickCaptureParser'
import {
  tasksApi,
  cloudAddTask,
  cloudUpdateTask,
  cloudDeleteTask,
  cloudBatchAddTasks,
  cloudBatchDeleteTasks,
  cloudAddBook,
  cloudBatchAddBooks,
  cloudUpdateBook,
  cloudDeleteBook,
  cloudAddReadingPlan,
  cloudBatchAddReadingPlans,
  cloudUpdateReadingPlan,
  cloudDeleteReadingPlan,
  cloudPullDelta,
  cloudPullTasksDelta,
  cloudPullReadingDelta,
  cleanRemoteTasksBloatedMeta,
  cleanRemoteBooksBloatedCovers,
  uploadBookCoverToStorage,
  getCurrentUser,
  restoreAuthSessionIfAvailable,
  ensureFreshSession,
  uploadBookFileToStorage,
} from './lib/supabase'
import { getBookBinary, saveBookBinary, deleteBookBinary } from './lib/bookStorage'

// 针对不同视图，严格克制地展示符合当前使用场景的布局模式：
// - 今天: 纯粹清单执行态（移除容易挤压顶栏的看板/四象限图标）
// - 待整理: 漏斗分流清单（零干扰清空收集箱）
// - 日程表: 周/月历网格、日程清单
// - 分类项目: 列表、看板、四象限（项目规划专用）
const allowedLayoutsByView: Record<ViewMode, LayoutMode[]> = {
  today: ['list'],
  inbox: ['list'],
  upcoming: ['calendar', 'list'],
  project: ['list', 'kanban', 'matrix'],
  completed: [],
  analytics: [],
  reading: [],
  running: [],
  invest: [],
}

const getTodayDateStr = (): string => {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getOffsetDateStr = (offsetDays: number): string => {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const DEFAULT_WEB_PROJECTS: Project[] = [
  { id: 'work', name: '工作与项目', color: '#10B981' },
  { id: 'life', name: '个人与成长', color: '#38BDF8' },
]

const WEB_TASKS_STORAGE_KEY = 'taskflow_web_tasks'
const WEB_PROJECTS_STORAGE_KEY = 'taskflow_web_projects'
const WEB_PROFILE_STORAGE_KEY = 'taskflow_web_user_profile'

const sanitizeTasks = (taskList: Task[]): Task[] => {
  const todayStr = getTodayDateStr()
  return (taskList || []).map((t) => {
    let cleaned = t
    if (
      t.reading_meta?.cover_url &&
      (t.reading_meta.cover_url.startsWith('data:') || t.reading_meta.cover_url.length > 500)
    ) {
      const { cover_url, ...restMeta } = t.reading_meta
      cleaned = { ...cleaned, reading_meta: restMeta }
    }
    // 自动清理历史已完成任务的 is_today 标志（前面/历史完成的任务绝不保留在 Today）
    if (cleaned.status === 'completed' && cleaned.is_today) {
      const compDate = cleaned.completed_at
        ? cleaned.completed_at.slice(0, 10)
        : cleaned.updated_at
        ? cleaned.updated_at.slice(0, 10)
        : ''
      if (compDate !== todayStr) {
        cleaned = { ...cleaned, is_today: false }
        window.electronAPI?.updateTask(cleaned.id, { is_today: false })
      }
    }
    return cleaned
  })
}

export const App: React.FC = () => {
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [userStats, setUserStats] = useState<UserStats | null>(null)

  // Theme mode: light | dark | system
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(() => {
    return (localStorage.getItem('taskflow_theme') as 'light' | 'dark' | 'system') || 'system'
  })

  const [currentView, setCurrentView] = useState<ViewMode>('today')
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('list')
  const [selectedProjectId, setSelectedProjectId] = useState<string | undefined>()

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [targetDateForNewTask, setTargetDateForNewTask] = useState<string | undefined>()
  const [taskModalDefaultSectionName, setTaskModalDefaultSectionName] = useState<string | undefined>()
  const [isInitiativeModalOpen, setIsInitiativeModalOpen] = useState(false)
  const [editingInitiative, setEditingInitiative] = useState<Project | null>(null)

  const [isAIReportOpen, setIsAIReportOpen] = useState(false)
  const [isSmartBreakdownOpen, setIsSmartBreakdownOpen] = useState(false)
  const [isTodayPlannerOpen, setIsTodayPlannerOpen] = useState(false)
  const [todayPlannerMode, setTodayPlannerMode] = useState<'planner' | 'shutdown'>('planner')
  const [isInboxTriageOpen, setIsInboxTriageOpen] = useState(false)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)
  const [isUserProfileModalOpen, setIsUserProfileModalOpen] = useState(false)
  const [userProfileTab, setUserProfileTab] = useState<SettingsTabId>('sync')
  const [cloudUser, setCloudUser] = useState<any | null>(null)
  const [syncConfig, setSyncConfig] = useState<LocalSyncConfig>(() => loadLocalSyncConfig())

  const persistProjects = async (nextProjects: Project[]) => {
    setProjects(nextProjects)
    if (window.electronAPI?.saveProjects) {
      await window.electronAPI.saveProjects(nextProjects)
    } else {
      localStorage.setItem(WEB_PROJECTS_STORAGE_KEY, JSON.stringify(nextProjects))
    }
  }

  const handleSaveInitiative = async (savedProj: Project) => {
    const exists = projects.some((p) => p.id === savedProj.id)
    const next = exists
      ? projects.map((p) => (p.id === savedProj.id ? savedProj : p))
      : [...projects, savedProj]
    await persistProjects(next)
    setCurrentView('project')
    setSelectedProjectId(savedProj.id)
  }

  const handleToggleCompleteInitiative = async (proj: Project) => {
    const isCompleting = proj.status !== 'completed'
    const updated: Project = {
      ...proj,
      status: isCompleting ? 'completed' : 'active',
      completed_at: isCompleting ? new Date().toISOString() : undefined,
    }
    await persistProjects(projects.map((p) => (p.id === proj.id ? updated : p)))
    if (isCompleting) {
      try {
        const confetti = (await import('canvas-confetti')).default
        confetti({ particleCount: 70, spread: 75, origin: { y: 0.6 } })
      } catch {}
    }
  }

  const handleDeleteInitiative = async (proj: Project) => {
    await persistProjects(projects.filter((p) => p.id !== proj.id))
    if (selectedProjectId === proj.id) {
      setCurrentView('today')
      setSelectedProjectId(undefined)
    }
  }

  const handleAddProjectSection = async (projectId: string, sectionName: string) => {
    const target = projects.find((p) => p.id === projectId)
    if (!target) return
    const existing = target.sections || []
    if (existing.includes(sectionName)) return
    const updated: Project = { ...target, sections: [...existing, sectionName] }
    await persistProjects(projects.map((p) => (p.id === projectId ? updated : p)))
  }

  const handleQuickAddProjectStep = async (projectId: string, title: string, sectionName?: string) => {
    const now = new Date().toISOString()
    const newTask: Task = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      notes: '',
      priority: 'p2',
      project_id: projectId,
      section_name: sectionName,
      estimated_minutes: 30,
      actual_minutes: 0,
      due_date: '',
      is_today: false,
      status: 'todo',
      task_type: 'normal',
      created_at: now,
      updated_at: now,
    }
    if (window.electronAPI?.addTask) {
      const created = await window.electronAPI.addTask(newTask)
      if (created) {
        setTasks((prev) => [created, ...prev])
        cloudAddTask(created)
        return
      }
    }
    setTasks((prev) => [newTask, ...prev])
  }

  const handleCreateInitiativeFromAI = (name: string): Project => {
    const colors = ['#10B981', '#3B82F6', '#8B5CF6', '#F59E0B', '#F43F5E', '#06B6D4']
    const newProj: Project = {
      id: `init-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      color: colors[projects.length % colors.length],
      kind: 'initiative',
      status: 'active',
      created_at: new Date().toISOString(),
    }
    const next = [...projects, newProj]
    void persistProjects(next)
    return newProj
  }

  const handleUpdateSyncConfig = (partial: Partial<LocalSyncConfig>) => {
    setSyncConfig(saveLocalSyncConfig(partial))
  }

  const [activeTimerTask, setActiveTimerTask] = useState<Task | null>(null)
  const hasRestoredFocusRef = useRef(false)

  useEffect(() => {
    if (hasRestoredFocusRef.current || tasks.length === 0) return
    hasRestoredFocusRef.current = true
    const savedActiveId = localStorage.getItem('taskflow_focus_active_task_id')
    if (!savedActiveId) return
    const target = tasks.find((t) => !t.is_deleted && t.id === savedActiveId && t.status !== 'completed')
    if (target) {
      setActiveTimerTask(target)
    } else {
      localStorage.removeItem('taskflow_focus_active_task_id')
    }
  }, [tasks])

  useEffect(() => {
    if (activeTimerTask) {
      localStorage.setItem('taskflow_focus_active_task_id', activeTimerTask.id)
    }
  }, [activeTimerTask])
  const [searchQuery, setSearchQuery] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)

  // Reading Domain State
  const [books, setBooks] = useState<Book[]>(() => {
    try {
      const saved = localStorage.getItem('taskflow_books')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [readingPlans, setReadingPlans] = useState<ReadingPlan[]>(() => {
    try {
      const saved = localStorage.getItem('taskflow_reading_plans')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [isReadingPlanModalOpen, setIsReadingPlanModalOpen] = useState(false)
  const [editingBookForPlan, setEditingBookForPlan] = useState<Book | null>(null)
  const [activeProgressTask, setActiveProgressTask] = useState<Task | null>(null)
  const [activeNotesBook, setActiveNotesBook] = useState<{ book: Book; plan?: ReadingPlan } | null>(null)
  const [activeReadingSession, setActiveReadingSession] = useState<{
    book: Book
    plan?: ReadingPlan | null
  } | null>(null)

  // 模块化工作台配置 (用户可按需装载/卸载功能区)
  const [enabledModules, setEnabledModules] = useState<ModuleId[]>(() => {
    try {
      const saved = localStorage.getItem('taskflow_enabled_modules')
      const base: ModuleId[] = saved ? JSON.parse(saved) : ['reading', 'running', 'invest', 'analytics']
      if (!localStorage.getItem('taskflow_invest_auto_enabled')) {
        localStorage.setItem('taskflow_invest_auto_enabled', 'true')
        if (!base.includes('invest')) {
          return [...base, 'invest']
        }
      }
      return base
    } catch {
      return ['reading', 'running', 'invest', 'analytics']
    }
  })
  const [isModuleStoreOpen, setIsModuleStoreOpen] = useState(false)
  const [todayDomainFilter, setTodayDomainFilter] = useState<'all' | 'normal' | 'reading' | 'running' | 'invest'>('all')

  // Invest Domain State (投资盈亏与风控复盘)
  const [investRecords, setInvestRecords] = useState<InvestRecord[]>(() => loadInvestRecords())
  const [investRiskConfig, setInvestRiskConfig] = useState<InvestRiskConfig>(() => loadInvestRiskConfig())
  const [isInvestLogModalOpen, setIsInvestLogModalOpen] = useState(false)
  const [editingInvestRecord, setEditingInvestRecord] = useState<InvestRecord | null>(null)
  const [activeInvestTask, setActiveInvestTask] = useState<Task | null>(null)
  const [investInitialDate, setInvestInitialDate] = useState<string | undefined>(undefined)
  const [cryptoAccounts, setCryptoAccounts] = useState<CryptoApiAccountPublic[]>([])
  const [isCryptoModalOpen, setIsCryptoModalOpen] = useState(false)
  const [syncingCryptoId, setSyncingCryptoId] = useState<string | null>(null)
  const [isSyncingAllCrypto, setIsSyncingAllCrypto] = useState(false)

  // Running Domain State (跑步与体能空间)
  const [runningPlans, setRunningPlans] = useState<RunningPlan[]>(() => {
    try {
      const saved = localStorage.getItem('taskflow_running_plans')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })
  const [weeklyGoalKm, setWeeklyGoalKm] = useState<number>(() => {
    const saved = localStorage.getItem('taskflow_weekly_goal_km')
    return saved ? Number(saved) || 20 : 20
  })
  const [isRunningLogModalOpen, setIsRunningLogModalOpen] = useState(false)
  const [isAIRunningPlanOpen, setIsAIRunningPlanOpen] = useState(false)
  const [activeRunningTask, setActiveRunningTask] = useState<Task | null>(null)
  const [quickAddTitle, setQuickAddTitle] = useState('')
  const [isTodayDoneExpanded, setIsTodayDoneExpanded] = useState(false)
  const [isOnboardingDismissed, setIsOnboardingDismissed] = useState<boolean>(() => {
    return localStorage.getItem('taskflow_onboarding_dismissed') === 'true'
  })
  const [toastState, setToastState] = useState<{
    id: number
    message: string
    onUndo?: () => void
  } | null>(null)
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingDeletesRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  const showUndoToast = (message: string, onUndo?: () => void) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    const id = Date.now()
    setToastState({ id, message, onUndo })
    toastTimerRef.current = setTimeout(() => {
      setToastState((cur) => (cur?.id === id ? null : cur))
    }, 5000)
  }

  const parsedQuickPreview = useMemo(
    () => (quickAddTitle.trim() ? parseQuickTaskInput(quickAddTitle) : null),
    [quickAddTitle]
  )

  useEffect(() => {
    localStorage.setItem('taskflow_enabled_modules', JSON.stringify(enabledModules))
  }, [enabledModules])

  useEffect(() => {
    localStorage.setItem('taskflow_running_plans', JSON.stringify(runningPlans))
  }, [runningPlans])

  useEffect(() => {
    localStorage.setItem('taskflow_weekly_goal_km', String(weeklyGoalKm))
  }, [weeklyGoalKm])

  useEffect(() => {
    saveInvestRecords(investRecords)
  }, [investRecords])

  useEffect(() => {
    saveInvestRiskConfig(investRiskConfig)
  }, [investRiskConfig])

  // 加载已绑定的币圈只读 API 账户
  useEffect(() => {
    if (!window.electronAPI?.getCryptoAccounts) return
    window.electronAPI
      .getCryptoAccounts()
      .then((list) => setCryptoAccounts(list || []))
      .catch(() => {})
  }, [])

  const todayDateStr = getTodayDateStr()

  // 根据交易所最新净值快照自动计算当日盈亏并写入 InvestRecord
  const applyCryptoEquitySnapshot = (acc: CryptoApiAccountPublic, equityUsd: number) => {
    const snapshots = loadEquitySnapshots()
    // 寻找昨日或更早最近一次快照作为基准；若今日首次绑定，则以今日首次净值为基准
    const previousSnapshots = snapshots
      .filter((s) => s.accountId === acc.id && s.date < todayDateStr)
      .sort((a, b) => b.date.localeCompare(a.date))
    const todayExistingSnap = snapshots.find(
      (s) => s.accountId === acc.id && s.date === todayDateStr
    )

    const baselineEquity =
      previousSnapshots[0]?.equityUsd ?? todayExistingSnap?.equityUsd ?? equityUsd
    const deltaUsd = Number((equityUsd - baselineEquity).toFixed(2))

    // 更新今日快照（保留首次基准不变，仅当没有昨日快照时保留今日最早基准）
    const nowIso = new Date().toISOString()
    const nextSnapshots = snapshots.filter(
      (s) => !(s.accountId === acc.id && s.date === todayDateStr)
    )
    nextSnapshots.push({
      accountId: acc.id,
      date: todayDateStr,
      equityUsd: previousSnapshots.length > 0 ? equityUsd : baselineEquity,
      updatedAt: nowIso,
    })
    saveEquitySnapshots(nextSnapshots)

    const autoRecordId = `auto_${acc.id}_${todayDateStr}`
    setInvestRecords((prev) => {
      const existing = prev.find((r) => r.id === autoRecordId)
      if (existing) {
        return prev.map((r) =>
          r.id === autoRecordId
            ? {
                ...r,
                pnl: deltaUsd,
                capital_base: equityUsd,
                needs_review: deltaUsd < 0 && (!r.tags || r.tags.length === 0),
                updated_at: nowIso,
              }
            : r
        )
      }
      const created: InvestRecord = {
        id: autoRecordId,
        date: todayDateStr,
        pnl: deltaUsd,
        currency: 'USD',
        market: 'crypto',
        account_name: acc.label,
        capital_base: equityUsd,
        emotion: 'calm',
        discipline_score: 4,
        followed_plan: true,
        tags: [],
        notes: `API 自动同步净值 $${equityUsd.toLocaleString('en-US')}`,
        source: 'auto',
        exchange: acc.exchange,
        needs_review: deltaUsd < 0,
        created_at: nowIso,
        updated_at: nowIso,
      }
      return [created, ...prev]
    })
  }

  const handleSyncSingleCrypto = async (id: string) => {
    if (!window.electronAPI?.syncCryptoAccount) return
    setSyncingCryptoId(id)
    try {
      const res = await window.electronAPI.syncCryptoAccount(id)
      if (res.account) {
        setCryptoAccounts((prev) => prev.map((a) => (a.id === id ? res.account! : a)))
      }
      if (res.success && typeof res.equityUsd === 'number' && res.account) {
        applyCryptoEquitySnapshot(res.account, res.equityUsd)
        showUndoToast(`${res.account.label} 同步完成：$${res.equityUsd.toLocaleString('en-US')}`)
      } else if (res.error) {
        showUndoToast(`同步失败：${res.error}`)
      }
    } finally {
      setSyncingCryptoId(null)
    }
  }

  const handleSyncAllCrypto = async (silent = false) => {
    if (!window.electronAPI?.syncCryptoAccount || cryptoAccounts.length === 0) return
    setIsSyncingAllCrypto(true)
    try {
      for (const acc of cryptoAccounts) {
        const res = await window.electronAPI.syncCryptoAccount(acc.id)
        if (res.account) {
          setCryptoAccounts((prev) => prev.map((a) => (a.id === acc.id ? res.account! : a)))
        }
        if (res.success && typeof res.equityUsd === 'number' && res.account) {
          applyCryptoEquitySnapshot(res.account, res.equityUsd)
        }
      }
      if (!silent) {
        showUndoToast('已完成全部币圈账户净值同步')
      }
    } finally {
      setIsSyncingAllCrypto(false)
    }
  }

  // 启动自动同步 + 定时轮询（间隔从环境变量 VITE_CRYPTO_SYNC_INTERVAL_MS 读取）
  useEffect(() => {
    if (!investRiskConfig.auto_sync_crypto || cryptoAccounts.length === 0) return
    const timer = setInterval(() => {
      handleSyncAllCrypto(true)
    }, CRYPTO_SYNC_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [investRiskConfig.auto_sync_crypto, cryptoAccounts.length])

  // 风控联动自动化：触及单日红线或连亏警戒线时，发送系统通知 + 自动生成今日冷静期任务
  useEffect(() => {
    if (!enabledModules.includes('invest')) return
    const active = investRecords.filter((r) => !r.is_deleted)
    if (active.length === 0) return
    const stats = computeInvestStats(active, investRiskConfig, todayDateStr)
    if (!stats.todayBreachedLimit && !stats.streakBreachedLimit) return

    const alreadyNotifiedDate = localStorage.getItem(INVEST_RISK_NOTIFIED_DATE_KEY)
    if (alreadyNotifiedDate === todayDateStr) return
    localStorage.setItem(INVEST_RISK_NOTIFIED_DATE_KEY, todayDateStr)

    const cur = investRiskConfig.default_currency || 'CNY'
    const reason = stats.todayBreachedLimit
      ? `今日亏损已达 ${formatSignedPnl(stats.todayPnl, cur)}（触及单日红线）`
      : `已连续亏损 ${stats.consecutiveLossDays} 天（触及连亏警戒线）`

    if (investRiskConfig.desktop_notify !== false) {
      window.electronAPI?.notifyInvestRisk?.({
        title: '⚠️ lifeFlow 投资风控熔断警告',
        body: `${reason}。请立即停止开新仓，强制进入冷静期复盘！`,
      })
      showUndoToast(`风控熔断：${reason}，已触发冷静期保护`)
    }

    if (investRiskConfig.auto_cooldown_task !== false) {
      const hasCooldownToday = tasks.some(
        (t) =>
          !t.is_deleted &&
          t.due_date === todayDateStr &&
          t.task_type === 'invest' &&
          t.title.includes('风控熔断')
      )
      if (!hasCooldownToday) {
        const nowIso = new Date().toISOString()
        const cooldownTask: Task = {
          id: `task_cooldown_${Date.now()}`,
          title: '🛡️ 触发风控熔断：停止开新仓 · 强制冷静复盘',
          notes: `${reason}。远离盘面 2 小时，记录亏损归因标签或去跑步/阅读转移注意力。`,
          priority: 'p1',
          project_id: 'inbox',
          estimated_minutes: 15,
          actual_minutes: 0,
          due_date: todayDateStr,
          is_today: true,
          status: 'todo',
          created_at: nowIso,
          updated_at: nowIso,
          task_type: 'invest',
          invest_meta: {
            pnl: stats.todayPnl,
            currency: cur,
            followed_plan: false,
          },
        }
        if (window.electronAPI?.addTask) {
          window.electronAPI
            .addTask(cooldownTask)
            .then((created) => setTasks((prev) => [created, ...prev]))
            .catch(() => setTasks((prev) => [cooldownTask, ...prev]))
        } else {
          setTasks((prev) => [cooldownTask, ...prev])
        }
      }
    }
  }, [investRecords, investRiskConfig, enabledModules, todayDateStr])

  const handleToggleModule = (moduleId: ModuleId) => {
    setEnabledModules((prev) => {
      const exists = prev.includes(moduleId)
      const modDef = getModuleById(moduleId)
      if (exists) {
        modDef?.onDisable?.()
      } else {
        modDef?.onEnable?.()
      }
      const next = exists ? prev.filter((m) => m !== moduleId) : [...prev, moduleId]
      if (exists && currentView === moduleId) {
        setCurrentView('today')
      }
      return next
    })
  }

  useEffect(() => {
    localStorage.setItem('taskflow_books', JSON.stringify(books))
  }, [books])

  useEffect(() => {
    localStorage.setItem('taskflow_reading_plans', JSON.stringify(readingPlans))
  }, [readingPlans])

  // 视口精准按需加载与分页状态 (Inbox 分页、已完成分页、日历月度缓存)
  const [inboxPage, setInboxPage] = useState(1)
  const [inboxPageSize] = useState(15)
  const [inboxTotal, setInboxTotal] = useState(0)

  // 紧凑卡片列表视图模式偏好 & 侧边栏折叠状态
  const [isCompactView, setIsCompactView] = useState<boolean>(() => {
    return localStorage.getItem('taskflow_compact_view') === 'true'
  })
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('taskflow_sidebar_collapsed') === 'true'
  })
  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('taskflow_sidebar_collapsed', String(next))
      return next
    })
  }
  const handleToggleCompact = () => {
    setIsCompactView((prev) => {
      const next = !prev
      localStorage.setItem('taskflow_compact_view', String(next))
      return next
    })
  }

  // 规划仪式感条关闭状态（支持会话级记忆）
  const [isGreetingDismissed, setIsGreetingDismissed] = useState<boolean>(() => {
    return sessionStorage.getItem('taskflow_greeting_dismissed') === 'true'
  })

  const [completedPage, setCompletedPage] = useState(1)
  const [completedPageSize] = useState(20)
  const [completedTotal, setCompletedTotal] = useState(0)

  const calendarFetchedMonthsRef = useRef<Set<string>>(new Set())


  // 当前视图所支持的布局模式
  const availableLayouts = allowedLayoutsByView[currentView] || []

  // 当切换视图导致当前 layoutMode 不在支持的列表中时，自动回退到该视图默认支持的第一个模式
  useEffect(() => {
    if (availableLayouts.length > 0 && !availableLayouts.includes(layoutMode)) {
      setLayoutMode(availableLayouts[0])
    }
  }, [currentView, availableLayouts, layoutMode])

  // 全局快捷键监听: ⌘K 指令面板 · ⌘N 新建任务 · ⌘1/2/3 切换视图 · / 聚焦筛选
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      const isMod = (e.metaKey || e.ctrlKey) && !e.altKey
      const keyLower = e.key.toLowerCase()

      if (isMod && (keyLower === 'k' || e.code === 'KeyK')) {
        e.preventDefault()
        e.stopPropagation()
        setIsCommandPaletteOpen((prev) => !prev)
        return
      }

      if (isMod && (keyLower === 'n' || e.code === 'KeyN')) {
        e.preventDefault()
        e.stopPropagation()
        setIsCommandPaletteOpen(false)
        setEditingTask(null)
        setTargetDateForNewTask(undefined)
        setIsTaskModalOpen(true)
        return
      }

      if (isMod && (e.key === '1' || e.key === '2' || e.key === '3')) {
        e.preventDefault()
        e.stopPropagation()
        const viewMap: Record<string, ViewMode> = { '1': 'today', '2': 'inbox', '3': 'upcoming' }
        const nextView = viewMap[e.key]
        if (nextView) {
          setCurrentView(nextView)
          setSelectedProjectId(undefined)
          if (nextView === 'upcoming') {
            setLayoutMode('calendar')
          } else {
            setLayoutMode('list')
          }
        }
        return
      }

      if (isMod && (keyLower === 'b' || e.code === 'KeyB')) {
        e.preventDefault()
        e.stopPropagation()
        handleToggleSidebar()
        return
      }

      if (!isMod && !isTyping && e.key === '/') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }

    // 使用捕获阶段 (capture: true)，确保即使输入框或子组件获得焦点时也能优先响应
    window.addEventListener('keydown', handleGlobalKeyDown, true)

    // 监听 Electron 主进程 / 系统菜单派发的快捷指令，彻底杜绝系统/浏览器冲突
    let unsubscribeIpc: (() => void) | undefined
    if (window.electronAPI?.onToggleCommandPalette) {
      unsubscribeIpc = window.electronAPI.onToggleCommandPalette(() => {
        setIsCommandPaletteOpen((prev) => !prev)
      })
    }

    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown, true)
      if (unsubscribeIpc) unsubscribeIpc()
    }
  }, [])

  // Theme effect: synchronize document.documentElement class & native color-scheme
  useEffect(() => {
    const root = document.documentElement
    const applyTheme = () => {
      const isDark =
        theme === 'system'
          ? window.matchMedia('(prefers-color-scheme: dark)').matches
          : theme === 'dark'
      root.classList.toggle('dark', isDark)
      root.style.colorScheme = isDark ? 'dark' : 'light'
    }

    applyTheme()
    localStorage.setItem('taskflow_theme', theme)

    if (theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)')
      const listener = (e: MediaQueryListEvent) => {
        root.classList.toggle('dark', e.matches)
        root.style.colorScheme = e.matches ? 'dark' : 'light'
      }
      media.addEventListener('change', listener)
      return () => media.removeEventListener('change', listener)
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme((prev) => {
      if (prev === 'light') return 'dark'
      if (prev === 'dark') return 'system'
      return 'light'
    })
  }

  // 挂载与同步并发锁 (杜绝 React 18 StrictMode 双次触发与高频请求并发)
  const initialTasksSyncFiredRef = useRef(false)
  const isTasksSyncingRef = useRef(false)
  const isReadingSyncingRef = useRef(false)
  const lastReadingSyncTimeRef = useRef<number>(0)
  // SWR 视口数据缓存记录 (60秒内切回相同视图直接复用内存数据，0ms 极速响应，杜绝多余远程网络等待)
  const lastScopedFetchRef = useRef<Record<string, number>>({})

  // Load initial data and run silent tasks delta sync (guarded against React 18 StrictMode double-fire)
  useEffect(() => {
    const initData = async () => {
      // 1. 跨版本登录自愈：从本地 Native 文件无感恢复登录会话，并执行 Token 提前静默续期
      await restoreAuthSessionIfAvailable()
      await loadData()
      if (initialTasksSyncFiredRef.current) return
      initialTasksSyncFiredRef.current = true

      try {
        const u = await getCurrentUser()
        setCloudUser(u)
        if (u) {
          await performTasksDeltaSync(false)
        }
      } catch (e) {
        console.warn('Initial silent tasks delta sync skipped:', e)
      }
    }
    initData()

    // 窗口重新聚焦或从系统睡眠唤醒时，静默检测并刷新 Token，杜绝长时间放置后掉登录
    const handleWindowFocus = () => {
      ensureFreshSession()
        .then(() => getCurrentUser())
        .then((u) => setCloudUser(u))
        .catch(() => {})
    }
    window.addEventListener('focus', handleWindowFocus)
    return () => {
      window.removeEventListener('focus', handleWindowFocus)
    }
  }, [])

  // 1. 仅按需拉取今日聚焦任务 (首屏极速加载，本地优先 + SWR 缓存)
  const loadTodayTasksScoped = async (force = false) => {
    const now = Date.now()
    if (!force && lastScopedFetchRef.current['today'] && now - lastScopedFetchRef.current['today'] < 60000) {
      return
    }
    lastScopedFetchRef.current['today'] = now
    try {
      const res = await tasksApi.getTodayTasks()
      if (res.success && res.data) {
        setTasks((prev) => {
          const tMap = new Map(prev.map((t) => [t.id, t]))
          res.data.forEach((t) => tMap.set(t.id, t))
          return Array.from(tMap.values())
        })
      }
    } catch (e) {
      console.warn('loadTodayTasksScoped skipped:', e)
    }
  }

  // 2. 收集箱按需分页拉取 (按页请求，带内存 SWR 缓存)
  const loadInboxTasksScoped = async (page: number, force = false) => {
    const cacheKey = `inbox_${page}_${searchQuery || ''}`
    const now = Date.now()
    if (!force && lastScopedFetchRef.current[cacheKey] && now - lastScopedFetchRef.current[cacheKey] < 60000) {
      return
    }
    lastScopedFetchRef.current[cacheKey] = now
    try {
      const res = await tasksApi.getInboxTasks({ page, pageSize: inboxPageSize, keyword: searchQuery })
      if (res.success && res.data) {
        setInboxTotal(res.data.total)
        setTasks((prev) => {
          const tMap = new Map(prev.map((t) => [t.id, t]))
          res.data.items.forEach((t) => tMap.set(t.id, t))
          return Array.from(tMap.values())
        })
      }
    } catch (e) {
      console.warn('loadInboxTasksScoped skipped:', e)
    }
  }

  // 3. 日历按月精准拉取 (带当前月缓存池，翻到哪个月拉取哪个月)
  const loadCalendarMonthTasksScoped = async (year: number, month: number, force = false) => {
    const key = `${year}-${String(month).padStart(2, '0')}`
    if (!force && calendarFetchedMonthsRef.current.has(key)) {
      return
    }
    try {
      const res = await tasksApi.getMonthCalendarTasks(year, month)
      if (res.success && res.data) {
        calendarFetchedMonthsRef.current.add(key)
        setTasks((prev) => {
          const tMap = new Map(prev.map((t) => [t.id, t]))
          res.data.forEach((t) => tMap.set(t.id, t))
          return Array.from(tMap.values())
        })
      }
    } catch (e) {
      console.warn('loadCalendarMonthTasksScoped skipped:', e)
    }
  }

  // 4. 已完成归档按需分页拉取 (带内存 SWR 缓存)
  const loadCompletedTasksScoped = async (page: number, force = false) => {
    const cacheKey = `completed_${page}_${searchQuery || ''}`
    const now = Date.now()
    if (!force && lastScopedFetchRef.current[cacheKey] && now - lastScopedFetchRef.current[cacheKey] < 60000) {
      return
    }
    lastScopedFetchRef.current[cacheKey] = now
    try {
      const res = await tasksApi.getCompletedTasks({ page, pageSize: completedPageSize, keyword: searchQuery })
      if (res.success && res.data) {
        setCompletedTotal(res.data.total)
        setTasks((prev) => {
          const tMap = new Map(prev.map((t) => [t.id, t]))
          res.data.items.forEach((t) => tMap.set(t.id, t))
          return Array.from(tMap.values())
        })
      }
    } catch (e) {
      console.warn('loadCompletedTasksScoped skipped:', e)
    }
  }

  // 视口驱动的精准按需加载体系 (View-Driven Scoped Data Fetching)
  useEffect(() => {
    if (currentView === 'today') {
      loadTodayTasksScoped()
    } else if (currentView === 'inbox') {
      loadInboxTasksScoped(inboxPage)
    } else if (currentView === 'upcoming') {
      const now = new Date()
      loadCalendarMonthTasksScoped(now.getFullYear(), now.getMonth() + 1)
    } else if (currentView === 'completed') {
      loadCompletedTasksScoped(completedPage)
    } else if (currentView === 'reading') {
      performReadingDeltaSync(false)
    }
  }, [currentView])

  useEffect(() => {
    if (currentView === 'inbox') {
      loadInboxTasksScoped(inboxPage)
    }
  }, [inboxPage])

  useEffect(() => {
    if (currentView === 'completed') {
      loadCompletedTasksScoped(completedPage)
    }
  }, [completedPage])

  useEffect(() => {
    if (currentView === 'inbox') {
      setInboxPage(1)
      loadInboxTasksScoped(1, true)
    } else if (currentView === 'completed') {
      setCompletedPage(1)
      loadCompletedTasksScoped(1, true)
    }
  }, [searchQuery])

  const hasLoadedWebStorageRef = useRef(false)

  // Web 模式下自动将最新任务与项目同步至 localStorage，刷新页面不丢失
  useEffect(() => {
    if (window.electronAPI || !hasLoadedWebStorageRef.current) return
    try {
      localStorage.setItem(WEB_TASKS_STORAGE_KEY, JSON.stringify(tasks))
      localStorage.setItem(WEB_PROJECTS_STORAGE_KEY, JSON.stringify(projects))
    } catch (err) {
      console.error('Failed to persist web state:', err)
    }
  }, [tasks, projects])

  const loadData = async () => {
    if (window.electronAPI) {
      try {
        const fetchedTasks = await window.electronAPI.getTasks()
        const fetchedProjects = await window.electronAPI.getProjects()
        const fetchedProfile = await window.electronAPI.getUserProfile()
        const fetchedStats = await window.electronAPI.getUserStats()

        // 自动净化历史残留脏数据，并自动归档清理过往天已完成任务的 is_today 标志
        const cleanedTasks = sanitizeTasks(fetchedTasks || [])

        setTasks(cleanedTasks)
        setProjects(fetchedProjects || [])
        setUserProfile(fetchedProfile || null)
        setUserStats(fetchedStats || null)
      } catch (err) {
        console.error('Failed to load initial data:', err)
      }
    } else {
      try {
        const rawTasks = localStorage.getItem(WEB_TASKS_STORAGE_KEY)
        const rawProjects = localStorage.getItem(WEB_PROJECTS_STORAGE_KEY)
        const rawProfile = localStorage.getItem(WEB_PROFILE_STORAGE_KEY)
        const parsedTasks: Task[] = rawTasks ? JSON.parse(rawTasks) : []
        const parsedProjects: Project[] = rawProjects ? JSON.parse(rawProjects) : []
        const parsedProfile: UserProfile | null = rawProfile ? JSON.parse(rawProfile) : null

        setTasks(sanitizeTasks(Array.isArray(parsedTasks) ? parsedTasks : []))
        setProjects(Array.isArray(parsedProjects) && parsedProjects.length > 0 ? parsedProjects : DEFAULT_WEB_PROJECTS)
        setUserProfile(parsedProfile)
      } catch (err) {
        console.error('Failed to load web localStorage data:', err)
        setProjects(DEFAULT_WEB_PROJECTS)
      } finally {
        hasLoadedWebStorageRef.current = true
      }
    }
  }

  // 1. 核心待办清单层增量同步 (仅单次接口请求 tasks，不进入 book 不请求多余接口)
  const performTasksDeltaSync = async (isManual = false) => {
    if (isTasksSyncingRef.current) return
    isTasksSyncingRef.current = true
    if (isManual) {
      setIsSyncing(true)
      setSyncMessage('清单同步中...')
    }
    try {
      const u = await getCurrentUser()
      if (!u) {
        if (isManual) {
          setIsUserProfileModalOpen(true)
          setSyncMessage('请先登录云端账号')
          setTimeout(() => setSyncMessage(null), 3000)
        }
        return
      }

      // 异步主动清洗远端历史可能误存的 3.5MB Base64 脏数据，一键将网络请求体积由几百 KB 恢复至几百字节
      cleanRemoteTasksBloatedMeta()

      // 提取任务同步时间戳
      const localLastSync = localStorage.getItem('taskflow_tasks_last_synced_at') || localStorage.getItem('taskflow_last_synced_at')
      const lastSyncTimestamp = localLastSync || userProfile?.last_synced_at || undefined

      // 仅当从未执行过清单初次上报且云端无同步时间戳时，批量上报 1 次本地任务
      const hasInitialTasksPushed = localStorage.getItem('taskflow_tasks_has_initial_pushed') === 'true'
      if (!lastSyncTimestamp && !hasInitialTasksPushed) {
        if (tasks.length > 0) {
          await cloudBatchAddTasks(tasks)
        }
        localStorage.setItem('taskflow_tasks_has_initial_pushed', 'true')
      }

      // 仅拉取 tasks 变更 (严格保证仅 1 次 HTTP 请求)
      const delta = await cloudPullTasksDelta(lastSyncTimestamp)

      // 1. 处理删除任务
      if (delta.deletedTaskIds.length > 0) {
        if (window.electronAPI) {
          for (const id of delta.deletedTaskIds) {
            await window.electronAPI.deleteTask(id)
          }
        }
      }

      // 2. 处理增量插入与更新任务
      if (delta.upsertedTasks.length > 0) {
        if (window.electronAPI) {
          const currentLocal = (await window.electronAPI.getTasks()) || []
          const localMap = new Map(currentLocal.map((t) => [t.id, t]))
          for (const ut of delta.upsertedTasks) {
            if (localMap.has(ut.id)) {
              await window.electronAPI.updateTask(ut.id, ut)
            } else {
              await window.electronAPI.addTask(ut)
            }
          }
        }
      }

      // 刷新本地最新任务
      if (window.electronAPI) {
        const refreshed = (await window.electronAPI.getTasks()) || []
        setTasks(sanitizeTasks(refreshed))
      } else {
        const delSet = new Set(delta.deletedTaskIds)
        const tMap = new Map<string, Task>()
        tasks.filter((t) => !delSet.has(t.id)).forEach((t) => tMap.set(t.id, t))
        delta.upsertedTasks.forEach((t) => tMap.set(t.id, t))
        setTasks(Array.from(tMap.values()))
      }

      // 记录任务层同步时间戳
      localStorage.setItem('taskflow_tasks_last_synced_at', delta.newSyncTimestamp)
      localStorage.setItem('taskflow_last_synced_at', delta.newSyncTimestamp)
      localStorage.setItem('taskflow_tasks_has_initial_pushed', 'true')
      if (window.electronAPI) {
        const updatedProfile = await window.electronAPI.updateUserProfile({
          last_synced_at: delta.newSyncTimestamp,
        })
        if (updatedProfile) {
          setUserProfile(updatedProfile)
        }
      }

      if (isManual) {
        const totalChanges = delta.upsertedTasks.length + delta.deletedTaskIds.length
        setSyncMessage(totalChanges > 0 ? `清单同步完成 (${totalChanges} 项变更)` : '清单已是最新')
        setTimeout(() => setSyncMessage(null), 2500)
      }
    } catch (err: any) {
      console.error('Tasks delta sync error:', err)
      if (isManual) {
        setSyncMessage('清单同步失败，请检查网络')
        setTimeout(() => setSyncMessage(null), 3000)
      }
    } finally {
      isTasksSyncingRef.current = false
      if (isManual) {
        setIsSyncing(false)
      }
    }
  }

  // 2. 阅读与书架层按需增量同步 (仅在进入阅读视图或阅读操作时按需调用，杜绝刷新时多余请求)
  const performReadingDeltaSync = async (isManual = false) => {
    // 若非手动点击同步且 60 秒内已同步过，直接跳过静默请求，防止频繁切视图带来的无谓网络开销
    if (!isManual && Date.now() - lastReadingSyncTimeRef.current < 60000) {
      return
    }

    if (isReadingSyncingRef.current) return
    isReadingSyncingRef.current = true
    if (isManual) {
      setIsSyncing(true)
      setSyncMessage('书籍与排期同步中...')
    }
    try {
      const u = await getCurrentUser()
      if (!u) {
        if (isManual) {
          setIsUserProfileModalOpen(true)
          setSyncMessage('请先登录云端账号')
          setTimeout(() => setSyncMessage(null), 3000)
        }
        return
      }

      const localLastSync = localStorage.getItem('taskflow_reading_last_synced_at')
      const lastSyncTimestamp = localLastSync || undefined

      const hasInitialReadingPushed = localStorage.getItem('taskflow_reading_has_initial_pushed') === 'true'
      if (!lastSyncTimestamp && !hasInitialReadingPushed) {
        if (books.length > 0) {
          await cloudBatchAddBooks(books)
        }
        if (readingPlans.length > 0) {
          await cloudBatchAddReadingPlans(readingPlans)
        }
        localStorage.setItem('taskflow_reading_has_initial_pushed', 'true')
      }

      // 异步主动清洗云端历史残留的 Base64 封面，自动压缩并迁移至 Supabase Storage 静态资源桶
      cleanRemoteBooksBloatedCovers().catch(() => {})

      // 异步主动清洗云端历史残留的 Base64 封面，自动压缩并迁移至 Supabase Storage 静态资源桶
      cleanRemoteBooksBloatedCovers().catch(() => {})

      // 仅在阅读模块请求 books 和 reading_plans
      const delta = await cloudPullReadingDelta(lastSyncTimestamp)

      // 处理书籍增量与物理删除对账
      setBooks((prevBooks) => {
        const delSet = new Set(delta.deletedBookIds)
        const activeSet = delta.allActiveBookIds ? new Set(delta.allActiveBookIds) : null
        const bMap = new Map<string, Book>()
        prevBooks
          .filter((b) => !delSet.has(b.id) && (!activeSet || activeSet.has(b.id)))
          .forEach((b) => bMap.set(b.id, b))
        delta.upsertedBooks.forEach((b) => bMap.set(b.id, b))
        return Array.from(bMap.values())
      })

      // 处理阅读排期增量与物理删除对账
      setReadingPlans((prevPlans) => {
        const delSet = new Set(delta.deletedPlanIds)
        const activeSet = delta.allActivePlanIds ? new Set(delta.allActivePlanIds) : null
        const pMap = new Map<string, ReadingPlan>()
        prevPlans
          .filter((p) => !delSet.has(p.id) && (!activeSet || activeSet.has(p.id)))
          .forEach((p) => pMap.set(p.id, p))
        delta.upsertedPlans.forEach((p) => pMap.set(p.id, p))
        return Array.from(pMap.values())
      })

      localStorage.setItem('taskflow_reading_last_synced_at', delta.newSyncTimestamp)
      localStorage.setItem('taskflow_reading_has_initial_pushed', 'true')
      lastReadingSyncTimeRef.current = Date.now()
      lastReadingSyncTimeRef.current = Date.now()

      if (isManual) {
        const totalChanges =
          delta.upsertedBooks.length +
          delta.deletedBookIds.length +
          delta.upsertedPlans.length +
          delta.deletedPlanIds.length
        setSyncMessage(totalChanges > 0 ? `书籍同步完成 (${totalChanges} 项变更)` : '书籍已是最新')
        setTimeout(() => setSyncMessage(null), 2500)
      }
    } catch (err: any) {
      console.error('Reading delta sync error:', err)
      if (isManual) {
        setSyncMessage('书籍同步失败，请检查网络')
        setTimeout(() => setSyncMessage(null), 3000)
      }
    } finally {
      isReadingSyncingRef.current = false
      if (isManual) {
        setIsSyncing(false)
      }
    }
  }

  const buildCurrentSnapshotData = (): Omit<LocalSyncSnapshot, 'version' | 'exported_at' | 'app'> => ({
    tasks,
    books,
    readingPlans,
    runningPlans,
    enabledModules,
    moduleSlices: collectModuleBackupSlices(),
  })

  const applyMergedSnapshot = async (merged: LocalSyncSnapshot) => {
    if (merged.moduleSlices) restoreModuleBackupSlices(merged.moduleSlices)
    setEnabledModules(merged.enabledModules)
    setBooks(merged.books)
    setReadingPlans(merged.readingPlans)
    setRunningPlans(merged.runningPlans)
    setTasks(merged.tasks)
    if (window.electronAPI?.replaceTasks) {
      await window.electronAPI.replaceTasks(merged.tasks)
    } else if (window.electronAPI?.addTasks && merged.tasks.length > 0) {
      await window.electronAPI.addTasks(merged.tasks)
    }
  }

  const handleMergeSnapshot = async (remoteSnapshot: LocalSyncSnapshot) => {
    const localSnapshot: LocalSyncSnapshot = {
      version: '2.2.0',
      exported_at: new Date().toISOString(),
      ...buildCurrentSnapshotData(),
    }
    const { snapshot, syncedAt, stats } = mergeLocalSnapshots(localSnapshot, remoteSnapshot)
    await applyMergedSnapshot(snapshot)
    handleUpdateSyncConfig({ lastSyncedAt: syncedAt })
    return stats
  }

  const handleTriggerLocalFolderSync = async (overrideFolderPath?: string) => {
    const folder = overrideFolderPath || syncConfig.folderPath
    if (!folder) {
      throw new Error('尚未选择本地同步目录')
    }
    if (!window.electronAPI?.readLocalSyncSnapshot || !window.electronAPI?.writeLocalSyncSnapshot) {
      throw new Error('当前环境不支持直接读写本地目录，请使用快照导入/导出')
    }

    const localSnapshot: LocalSyncSnapshot = {
      version: '2.2.0',
      exported_at: new Date().toISOString(),
      ...buildCurrentSnapshotData(),
    }

    const existing = await window.electronAPI.readLocalSyncSnapshot(folder)
    let resultSnapshot = localSnapshot
    let stats = { totalTasks: localSnapshot.tasks.length, addedTasks: 0, updatedTasks: 0 }
    let syncedAt = new Date().toISOString()

    if (existing.exists && existing.content) {
      const remoteSnapshot = parseLocalSnapshot(existing.content)
      const merged = mergeLocalSnapshots(localSnapshot, remoteSnapshot)
      resultSnapshot = merged.snapshot
      stats = merged.stats
      syncedAt = merged.syncedAt
      await applyMergedSnapshot(resultSnapshot)
    }

    const content = serializeLocalSnapshot(resultSnapshot)
    await window.electronAPI.writeLocalSyncSnapshot({ folderPath: folder, content })
    handleUpdateSyncConfig({ folderPath: folder, lastSyncedAt: syncedAt })
    return stats
  }

  // 自动本地同步（仅当选择本地模式 + 开启自动同步 + 已绑定目录时防抖写入）
  useEffect(() => {
    if (syncConfig.mode !== 'local' || !syncConfig.autoSyncOnChange || !syncConfig.folderPath) return
    if (!window.electronAPI?.writeLocalSyncSnapshot) return
    const timer = setTimeout(() => {
      const content = serializeLocalSnapshot(buildCurrentSnapshotData())
      window.electronAPI
        ?.writeLocalSyncSnapshot?.({ folderPath: syncConfig.folderPath, content })
        .then(() => {
          setSyncConfig(saveLocalSyncConfig({ lastSyncedAt: new Date().toISOString() }))
        })
        .catch((err) => console.warn('Auto local sync error:', err))
    }, 1500)
    return () => clearTimeout(timer)
  }, [tasks, books, readingPlans, runningPlans, enabledModules, syncConfig.mode, syncConfig.autoSyncOnChange, syncConfig.folderPath])

  // 手动触发双向同步（根据当前同步模式分发：本地目录同步 / 私有云 Supabase 增量同步）
  const handleManualSync = async () => {
    if (syncConfig.mode === 'local') {
      if (!syncConfig.folderPath || !window.electronAPI?.readLocalSyncSnapshot) {
        setUserProfileTab('sync')
        setIsUserProfileModalOpen(true)
        setSyncMessage('请先配置本地同步目录或快照')
        setTimeout(() => setSyncMessage(null), 2800)
        return
      }
      setIsSyncing(true)
      setSyncMessage('正在本地双向同步...')
      try {
        const stats = await handleTriggerLocalFolderSync()
        setSyncMessage(
          stats.addedTasks + stats.updatedTasks > 0
            ? `本地同步完成 (+${stats.addedTasks}/↻${stats.updatedTasks})`
            : '本地同步完成'
        )
        setTimeout(() => setSyncMessage(null), 2500)
      } catch (err) {
        console.error('Local folder sync error:', err)
        setSyncMessage('本地同步失败')
        setTimeout(() => setSyncMessage(null), 3000)
      } finally {
        setIsSyncing(false)
      }
      return
    }

    lastScopedFetchRef.current = {}
    const u = await getCurrentUser()
    if (!u) {
      setUserProfileTab('sync')
      setIsUserProfileModalOpen(true)
      setSyncMessage('请先登录云端账号')
      setTimeout(() => setSyncMessage(null), 3000)
      return
    }
    setCloudUser(u)
    if (currentView === 'reading') {
      await performReadingDeltaSync(true)
    } else {
      await performTasksDeltaSync(true)
    }
  }

  // --- 阅读规划与书籍管理 Handlers ---
  const handleSaveBookOnly = (newBook: Book) => {
    const existingIdx = books.findIndex((b) => b.id === newBook.id)
    const isExisting = existingIdx >= 0
    let updatedBooks: Book[]
    if (isExisting) {
      updatedBooks = books.map((b) => (b.id === newBook.id ? newBook : b))
    } else {
      updatedBooks = [newBook, ...books]
    }
    setBooks(updatedBooks)

    // 1. 同步更新当前正在阅读会话中的图书对象
    setActiveReadingSession((prev) => {
      if (prev && prev.book.id === newBook.id) {
        return { ...prev, book: newBook }
      }
      return prev
    })

    // 2. 检查是否有与该书籍绑定的活动阅读计划，同步更新排期与待办任务中的章节名称
    if (newBook.chapters && newBook.chapters.length > 0) {
      const associatedPlans = readingPlans.filter((p) => p.book_id === newBook.id)
      if (associatedPlans.length > 0) {
        let tasksUpdated = false
        const nextTasks = [...tasks]

        const updatedPlans = readingPlans.map((plan) => {
          if (plan.book_id !== newBook.id) return plan

          const newSchedule = plan.schedule.map((item) => {
            if (item.is_buffer_day) return item

            // 依据章节序号或页码范围查找匹配的矫正后新章节
            const matchedCh =
              newBook.chapters.find((c) => c.index === item.day_index) ||
              newBook.chapters.find((c) => {
                return (
                  (item.start_page >= c.start_page && item.end_page <= c.end_page) ||
                  (c.start_page >= item.start_page && c.start_page <= item.end_page)
                )
              })

            if (matchedCh && matchedCh.title && matchedCh.title !== item.chapter_title) {
              const oldTitle = item.chapter_title
              const newTitle = matchedCh.title

              // 同步更新 tasks 中对应的待办任务标题与元数据
              for (let i = 0; i < nextTasks.length; i++) {
                const t = nextTasks[i]
                if (
                  t.reading_meta?.plan_id === plan.id &&
                  (t.reading_meta.chapter_title === oldTitle ||
                    (t.reading_meta.start_page === item.start_page && t.reading_meta.end_page === item.end_page))
                ) {
                  const newTaskTitle = `📖《${newBook.title}》${newTitle} (P${item.start_page}-P${item.end_page})`
                  const updatedTask: Task = {
                    ...t,
                    title: newTaskTitle,
                    reading_meta: {
                      ...t.reading_meta,
                      chapter_title: newTitle,
                      book_title: newBook.title,
                    },
                  }
                  nextTasks[i] = updatedTask
                  tasksUpdated = true
                  if (window.electronAPI) {
                    window.electronAPI.updateTask(t.id, updatedTask)
                  }
                  cloudUpdateTask(t.id, updatedTask)
                }
              }

              return {
                ...item,
                chapter_title: newTitle,
              }
            }
            return item
          })

          const updatedPlan: ReadingPlan = {
            ...plan,
            schedule: newSchedule,
            updated_at: new Date().toISOString(),
          }
          cloudUpdateReadingPlan(plan.id, updatedPlan)
          return updatedPlan
        })

        setReadingPlans(updatedPlans)
        if (tasksUpdated) {
          setTasks(nextTasks)
        }
      }
    }

    // 3. 原子级云端同步
    if (isExisting) {
      cloudUpdateBook(newBook.id, newBook)
    } else {
      cloudAddBook(newBook)
    }

    // 4. 若封面为 Base64 Data URL，自动后台压缩并上传至 Supabase Storage 静态资源桶，降低数据库体积
    if (newBook.cover_url && newBook.cover_url.startsWith('data:image')) {
      uploadBookCoverToStorage(newBook.id, newBook.cover_url)
        .then((res) => {
          if (res.success && res.url) {
            const cdnUrl = res.url
            setBooks((prev) => prev.map((b) => (b.id === newBook.id ? { ...b, cover_url: cdnUrl } : b)))
            cloudUpdateBook(newBook.id, { cover_url: cdnUrl })
          }
        })
        .catch(() => {})
    }
  }

  const handleDeleteBook = async (bookId: string) => {
    // 1. 本地书库状态移除
    const updatedBooks = books.filter((b) => b.id !== bookId)
    setBooks(updatedBooks)

    // 2. 云端 Supabase 物理彻底删除 (books 表 + 级联 reading_plans + Storage 文件)
    cloudDeleteBook(bookId)

    // 3. 本地 IndexedDB 缓存文件彻底清理
    deleteBookBinary(bookId)

    // 4. 清除该书所有的排期计划及生成的关联待办任务
    const associatedPlans = readingPlans.filter((p) => p.book_id === bookId)
    if (associatedPlans.length > 0) {
      const planIds = associatedPlans.map((p) => p.id)
      const updatedPlans = readingPlans.filter((p) => !planIds.includes(p.id))
      setReadingPlans(updatedPlans)
      for (const pid of planIds) {
        cloudDeleteReadingPlan(pid)
      }

      const tasksToDelete = tasks.filter(
        (t) => t.reading_meta?.plan_id && planIds.includes(t.reading_meta.plan_id)
      )
      if (tasksToDelete.length > 0) {
        const taskIds = tasksToDelete.map((t) => t.id)
        if (window.electronAPI) {
          for (const id of taskIds) {
            await window.electronAPI.deleteTask(id)
          }
        }
        const remainingTasks = tasks.filter(
          (t) => !t.reading_meta?.plan_id || !planIds.includes(t.reading_meta.plan_id)
        )
        setTasks(remainingTasks)
        cloudBatchDeleteTasks(taskIds)
      }
    }
  }

  const handlePlanCreated = async (newBook: Book, newPlan: ReadingPlan, newTasksData: Partial<Task>[]) => {
    const existingBookIdx = books.findIndex((b) => b.id === newBook.id)
    const updatedBooks = existingBookIdx >= 0
      ? books.map((b) => (b.id === newBook.id ? newBook : b))
      : [newBook, ...books]

    const updatedPlans = [newPlan, ...readingPlans.filter((p) => p.id !== newPlan.id)]
    setBooks(updatedBooks)
    setReadingPlans(updatedPlans)

    // 原子增量同步书籍与计划
    if (existingBookIdx >= 0) {
      cloudUpdateBook(newBook.id, newBook)
    } else {
      cloudAddBook(newBook)
    }
    cloudAddReadingPlan(newPlan)

    // 若封面为 Base64 Data URL，自动后台压缩并上传至 Supabase Storage 静态资源桶
    if (newBook.cover_url && newBook.cover_url.startsWith('data:image')) {
      uploadBookCoverToStorage(newBook.id, newBook.cover_url)
        .then((res) => {
          if (res.success && res.url) {
            const cdnUrl = res.url
            setBooks((prev) => prev.map((b) => (b.id === newBook.id ? { ...b, cover_url: cdnUrl } : b)))
            cloudUpdateBook(newBook.id, { cover_url: cdnUrl })
          }
        })
        .catch(() => {})
    }

    // 若封面为 Base64 Data URL，自动后台压缩并上传至 Supabase Storage 静态资源桶
    if (newBook.cover_url && newBook.cover_url.startsWith('data:image')) {
      uploadBookCoverToStorage(newBook.id, newBook.cover_url)
        .then((res) => {
          if (res.success && res.url) {
            const cdnUrl = res.url
            setBooks((prev) => prev.map((b) => (b.id === newBook.id ? { ...b, cover_url: cdnUrl } : b)))
            cloudUpdateBook(newBook.id, { cover_url: cdnUrl })
          }
        })
        .catch(() => {})
    }

    const createdTasks: Task[] = []
    for (const t of newTasksData) {
      try {
        if (window.electronAPI) {
          const added = await window.electronAPI.addTask(t)
          if (added) createdTasks.push(added)
        } else {
          createdTasks.push({
            id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            title: t.title || '阅读任务',
            priority: t.priority || 'p2',
            project_id: t.project_id || 'reading',
            estimated_minutes: t.estimated_minutes || 25,
            actual_minutes: 0,
            due_date: t.due_date || '',
            is_today: t.is_today || false,
            status: 'todo',
            created_at: new Date().toISOString(),
            task_type: 'reading',
            reading_meta: t.reading_meta,
            notes: t.notes,
          })
        }
      } catch (e) {
        console.error('Failed to add reading task:', e)
      }
    }

    const updatedTasks = [...createdTasks, ...tasks]
    setTasks(updatedTasks)

    // 批量分块切片极速上报生成的海量排期任务
    if (createdTasks.length > 0) {
      cloudBatchAddTasks(createdTasks)
    }
  }

  const handleDeleteReadingPlan = async (planId: string, bookId: string) => {
    const updatedPlans = readingPlans.filter((p) => p.id !== planId)
    // 仅删除排期计划和关联生成的待办任务，书籍仍完整保留在书架中供以后再次开启阅读
    setReadingPlans(updatedPlans)
    cloudDeleteReadingPlan(planId)

    const tasksToDelete = tasks.filter((t) => t.reading_meta?.plan_id === planId)
    if (tasksToDelete.length > 0) {
      const taskIds = tasksToDelete.map((t) => t.id)
      if (window.electronAPI) {
        for (const id of taskIds) {
          await window.electronAPI.deleteTask(id)
        }
      }
      const remainingTasks = tasks.filter((t) => t.reading_meta?.plan_id !== planId)
      setTasks(remainingTasks)
      cloudBatchDeleteTasks(taskIds)
    }
  }

  const handleSaveReadingProgress = async (taskId: string, actualPage: number, notes?: string) => {
    const targetTask = tasks.find((t) => t.id === taskId)
    if (!targetTask) return

    const updatedMeta = targetTask.reading_meta
      ? { ...targetTask.reading_meta, current_page: actualPage }
      : undefined

    const now = new Date().toISOString()
    const updates: Partial<Task> = {
      status: 'completed',
      output_notes: notes || targetTask.output_notes,
      reading_meta: updatedMeta,
      completed_at: now,
      updated_at: now,
    }

    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, updates)
    }

    const updatedTasks = tasks.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    setTasks(updatedTasks)
    cloudUpdateTask(taskId, updates)

    if (targetTask.reading_meta?.plan_id) {
      const planId = targetTask.reading_meta.plan_id
      let planUpdates: Partial<ReadingPlan> | null = null
      const updatedPlans = readingPlans.map((p) => {
        if (p.id === planId) {
          const completedPageMax = Math.max(p.completed_pages || 0, actualPage)
          const isAllCompleted = completedPageMax >= p.total_pages
          planUpdates = {
            completed_pages: completedPageMax,
            status: (isAllCompleted ? 'completed' : p.status) as ReadingPlan['status'],
            updated_at: now,
          }
          return {
            ...p,
            ...planUpdates,
          }
        }
        return p
      })
      setReadingPlans(updatedPlans)
      if (planUpdates) {
        cloudUpdateReadingPlan(planId, planUpdates)
      }
    }
  }

  // 阅读排期具体日期调整联动
  const handleUpdateScheduleDate = async (planId: string, scheduleIndex: number, newDate: string) => {
    const now = new Date().toISOString()
    let updatedTasks = [...tasks]
    let planScheduleUpdates: Partial<ReadingPlan> | null = null

    const updatedPlans = readingPlans.map((plan) => {
      if (plan.id !== planId) return plan
      const updatedSched = [...(plan.schedule || [])]
      const oldItem = updatedSched[scheduleIndex]
      if (!oldItem) return plan
      const oldDate = oldItem.date
      updatedSched[scheduleIndex] = { ...oldItem, date: newDate }

      // 联动更新关联的待办任务由于日期
      updatedTasks = updatedTasks.map((t) => {
        if (
          t.reading_meta?.plan_id === planId &&
          (t.due_date === oldDate ||
            t.reading_meta?.chapter_title === oldItem.chapter_title ||
            t.title.includes(oldItem.chapter_title))
        ) {
          const updated = { ...t, due_date: newDate, updated_at: now }
          window.electronAPI?.updateTask(t.id, updated)
          cloudUpdateTask(t.id, { due_date: newDate, updated_at: now })
          return updated
        }
        return t
      })

      planScheduleUpdates = {
        schedule: updatedSched,
        updated_at: now,
      }

      return {
        ...plan,
        ...planScheduleUpdates,
      }
    })

    setReadingPlans(updatedPlans)
    setTasks(updatedTasks)
    if (planScheduleUpdates) {
      cloudUpdateReadingPlan(planId, planScheduleUpdates)
    }
  }

  // 从阅读排期节点一键加入/移出 Today 今日聚焦
  const handleToggleTodayFromSchedule = async (planId: string, item: ReadingDailySchedule) => {
    const matchingTask = tasks.find(
      (t) =>
        t.reading_meta?.plan_id === planId &&
        (t.due_date === item.date ||
          t.reading_meta?.chapter_title === item.chapter_title ||
          t.title.includes(item.chapter_title))
    )

    if (matchingTask) {
      const nextIsToday = !matchingTask.is_today
      const now = new Date().toISOString()
      const updatedTask: Task = {
        ...matchingTask,
        is_today: nextIsToday,
        updated_at: now,
      }
      const updatedTasks = tasks.map((t) => (t.id === matchingTask.id ? updatedTask : t))
      setTasks(updatedTasks)
      window.electronAPI?.updateTask(matchingTask.id, updatedTask)
      cloudUpdateTask(matchingTask.id, { is_today: nextIsToday, updated_at: now })

      let planScheduleUpdates: Partial<ReadingPlan> | null = null
      const updatedPlans = readingPlans.map((plan) => {
        if (plan.id !== planId) return plan
        const updatedSched = (plan.schedule || []).map((s) =>
          s.day_index === item.day_index ? { ...s, is_today: nextIsToday } : s
        )
        planScheduleUpdates = { schedule: updatedSched, updated_at: now }
        return { ...plan, ...planScheduleUpdates }
      })
      setReadingPlans(updatedPlans)
      if (planScheduleUpdates) {
        cloudUpdateReadingPlan(planId, planScheduleUpdates)
      }
    }
  }

  // 保存读后感与 AI 总结
  const handleSaveBookNotes = async (bookId: string, notes: string, aiSummary?: string) => {
    const now = new Date().toISOString()
    const bookUpdates: Partial<Book> = {
      reading_notes: notes,
      ai_summary: aiSummary,
      updated_at: now,
    }

    const updatedBooks = books.map((b) =>
      b.id === bookId
        ? {
            ...b,
            reading_notes: notes,
            ai_summary: aiSummary || b.ai_summary,
            updated_at: now,
          }
        : b
    )
    setBooks(updatedBooks)
    cloudUpdateBook(bookId, bookUpdates)

    const updatedPlans = readingPlans.map((p) => {
      if (p.book_id === bookId) {
        cloudUpdateReadingPlan(p.id, {
          reading_notes: notes,
          ai_summary: aiSummary || p.ai_summary,
          updated_at: now,
        })
        return {
          ...p,
          reading_notes: notes,
          ai_summary: aiSummary || p.ai_summary,
          updated_at: now,
        }
      }
      return p
    })
    setReadingPlans(updatedPlans)

    if (activeNotesBook) {
      const refreshedBook = updatedBooks.find((b) => b.id === bookId)
      if (refreshedBook) {
        setActiveNotesBook((prev) => (prev ? { ...prev, book: refreshedBook } : null))
      }
    }
  }

  // 手动备份书籍原文件及元数据至云端书库
  const handleUploadBookToCloud = async (book: Book) => {
    const user = await getCurrentUser()
    if (!user) {
      setUserProfileTab('sync')
      setIsUserProfileModalOpen(true)
      return
    }

    setSyncMessage(`正在检查《${book.title}》本地文件...`)

    // 1. 尝试从本地 IndexedDB 取出该书籍二进制文件
    let buffer = await getBookBinary(book.id)

    // 2. 如果本地已缓存该文件，直接上传二进制至 Supabase Storage
    if (buffer) {
      setSyncMessage(`正在将《${book.title}》原书上传至云端书库...`)
      const fileName = book.file_name || `${book.title}.${book.file_format || 'epub'}`
      const blob = new Blob([buffer])
      const res = await uploadBookFileToStorage(blob, fileName, book.id)

      const now = new Date().toISOString()
      const updatedBook: Book = {
        ...book,
        cloud_file_url: res.url || book.cloud_file_url,
        cloud_synced: res.success ? true : book.cloud_synced,
        updated_at: now,
      }
      const updatedBooks = books.map((b) => (b.id === book.id ? updatedBook : b))
      setBooks(updatedBooks)
      cloudUpdateBook(book.id, updatedBook)

      if (res.success) {
        setSyncMessage(`✅ 《${book.title}》原书与元数据已成功同步至云端书库！`)
      } else {
        setSyncMessage(`⚠️ 云端提示: ${res.error}`)
      }
      setTimeout(() => setSyncMessage(null), 4000)
      return
    }

    // 3. 如果本地尚未缓存该书二进制（例如历史仅录入大纲），弹出文件选择器供用户选取原书文件
    const fileInput = document.createElement('input')
    fileInput.type = 'file'
    fileInput.accept = '.epub,.pdf,.txt,.md,.mobi,.azw3'
    fileInput.onchange = async (e: any) => {
      const file = e.target?.files?.[0]
      if (!file) return
      setSyncMessage(`正在保存《${book.title}》并同步至云端...`)
      try {
        await saveBookBinary(book.id, file, file.name)
        const res = await uploadBookFileToStorage(file, file.name, book.id)
        const ext = file.name.split('.').pop()?.toLowerCase() || book.file_format || 'epub'
        const now = new Date().toISOString()
        const updatedBook: Book = {
          ...book,
          file_name: file.name,
          file_size: file.size,
          file_format: (ext as any) || book.file_format,
          cloud_file_url: res.url || book.cloud_file_url,
          cloud_synced: res.success ? true : false,
          updated_at: now,
        }
        const updatedBooks = books.map((b) => (b.id === book.id ? updatedBook : b))
        setBooks(updatedBooks)
        cloudUpdateBook(book.id, updatedBook)

        if (res.success) {
          setSyncMessage(`✅ 《${book.title}》原书已存入本地并同步至云端书库！`)
        } else {
          setSyncMessage(`✅ 本地已就绪！云端提示: ${res.error}`)
        }
      } catch (err: any) {
        setSyncMessage(`上传失败: ${err.message}`)
      }
      setTimeout(() => setSyncMessage(null), 4000)
    }
    fileInput.click()
  }

  // 沉浸阅读器退出时自动同步进度与专注时长
  const handleReaderProgressUpdate = async (
    bookId: string,
    completedPages: number,
    elapsedMinutes: number
  ) => {
    let updatedTasks = [...tasks]
    let updatedPlans = [...readingPlans]
    const now = new Date().toISOString()

    // 1. 若有关联阅读计划，更新计划的已读页数与状态
    const planIndex = updatedPlans.findIndex((p) => p.book_id === bookId && p.status === 'active')
    if (planIndex !== -1) {
      const plan = updatedPlans[planIndex]
      const newCompletedPages = Math.max(plan.completed_pages || 0, completedPages)
      const isPlanAllDone = newCompletedPages >= plan.total_pages

      const updatedPlanItem = {
        ...plan,
        completed_pages: newCompletedPages,
        status: isPlanAllDone ? 'completed' : plan.status,
        updated_at: now,
      }
      updatedPlans[planIndex] = updatedPlanItem
      cloudUpdateReadingPlan(plan.id, updatedPlanItem)

      // 2. 联动更新该计划下待办任务的完成状态
      updatedTasks = updatedTasks.map((t) => {
        if (t.reading_meta?.plan_id === plan.id) {
          if (t.reading_meta.end_page <= newCompletedPages && t.status !== 'completed') {
            const finishedTask: Task = {
              ...t,
              status: 'completed',
              actual_minutes: (t.actual_minutes || 0) + elapsedMinutes,
              completed_at: now,
              updated_at: now,
            }
            window.electronAPI?.updateTask(t.id, finishedTask)
            cloudUpdateTask(t.id, finishedTask)
            return finishedTask
          }
        }
        return t
      })
    }

    setReadingPlans(updatedPlans)
    setTasks(updatedTasks)

    if (activeReadingSession?.book.id === bookId && planIndex !== -1) {
      setActiveReadingSession((prev) =>
        prev ? { ...prev, plan: updatedPlans[planIndex] } : null
      )
    }
  }

  // 从待办任务直接唤起全屏沉浸阅读器
  const handleOpenReaderFromTask = (task: Task) => {
    if (!task.reading_meta) return
    let book = books.find((b) => b.id === task.reading_meta?.book_id)
    if (!book) {
      book = books.find((b) => b.title === task.reading_meta?.chapter_title || task.title.includes(b.title))
    }
    const plan = task.reading_meta.plan_id
      ? readingPlans.find((p) => p.id === task.reading_meta?.plan_id)
      : null

    if (book) {
      setActiveReadingSession({ book, plan })
    } else {
      const tempBook: Book = {
        id: task.reading_meta.book_id || `book_${Date.now()}`,
        title: task.title.replace(/^《|》.*$/g, '') || task.title,
        total_pages: task.reading_meta.end_page,
        chapters: [],
      }
      setActiveReadingSession({ book: tempBook, plan })
    }
  }

  const isTaskInToday = (t: Task) => {
    if (t.task_type === 'reading' || t.task_type === 'running' || t.task_type === 'invest') {
      // 领域专项待办（按天排期生成的未来章节或训练课表）：
      // 只有排期刚好是今日到期，或用户手动置为今天（且排期已到或在今天之前）才进入 Today 聚焦
      return (
        (Boolean(t.due_date) && t.due_date === todayDateStr) ||
        (Boolean(t.is_today) && (!t.due_date || t.due_date <= todayDateStr))
      )
    }
    return Boolean(t.is_today) || (Boolean(t.due_date) && t.due_date === todayDateStr)
  }

  // Filter tasks based on current view & search query (3-State Orthogonal Core OS)
  const filteredTasks = tasks.filter((t) => {
    if (t.is_deleted) return false
    if (searchQuery) {
      const matchSearch =
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(searchQuery.toLowerCase()))
      if (!matchSearch) return false
    }

    if (currentView === 'today') {
      if (todayDomainFilter !== 'all') {
        const tDomain = t.task_type || 'normal'
        if (tDomain !== todayDomainFilter) return false
      }
      // 今天：手动加入今天 OR 今日到期；历史完成绝不混入
      if (t.status === 'completed') {
        if (layoutMode !== 'kanban') return false
        const compDate = t.completed_at
          ? t.completed_at.slice(0, 10)
          : (t.updated_at ? t.updated_at.slice(0, 10) : '')
        return isTaskInToday(t) && compDate === todayDateStr
      }
      return isTaskInToday(t)
    } else if (currentView === 'inbox') {
      // 待整理：严格仅放“未安排具体日期且非独立领域任务”的待办
      const isUnscheduledNormal =
        !t.is_today && (!t.due_date || t.due_date === '') && (!t.task_type || t.task_type === 'normal')
      if (layoutMode === 'kanban') {
        return isUnscheduledNormal
      }
      return isUnscheduledNormal && t.status !== 'completed'
    } else if (currentView === 'upcoming') {
      // 日程表：所有已排定日期的未来/待办计划
      if (layoutMode === 'kanban') {
        return Boolean(t.due_date)
      }
      return Boolean(t.due_date) && t.status !== 'completed'
    } else if (currentView === 'completed') {
      return t.status === 'completed'
    } else if (currentView === 'project' && selectedProjectId) {
      if (layoutMode === 'kanban') {
        return t.project_id === selectedProjectId
      }
      return t.project_id === selectedProjectId && t.status !== 'completed'
    }
    return true
  })

  // 是否包含多周计划结构（如文本拆解自动生成的周度计划、阶段任务）
  const hasMultiWeekStructure = useMemo(() => {
    if (filteredTasks.length <= 1) return false
    return filteredTasks.some((t) =>
      /第\s*(\d+|[一二三四五六七八九十百]+)\s*周/i.test(`${t.title} ${t.notes || ''}`)
    )
  }, [filteredTasks])

  // 视口与分页精准切片计算 (Inbox 分页、已完成分页)
  const totalInboxFiltered = currentView === 'inbox' ? filteredTasks.length : 0
  const effectiveInboxTotal = Math.max(inboxTotal, totalInboxFiltered)
  const totalInboxPages = Math.max(1, Math.ceil(effectiveInboxTotal / inboxPageSize))

  const totalCompletedFiltered = currentView === 'completed' ? filteredTasks.length : 0
  const effectiveCompletedTotal = Math.max(completedTotal, totalCompletedFiltered)
  const totalCompletedPages = Math.max(1, Math.ceil(effectiveCompletedTotal / completedPageSize))

  const displayedTasks = useMemo(() => {
    if (layoutMode === 'kanban' || layoutMode === 'matrix') {
      return filteredTasks
    }
    if (currentView === 'inbox') {
      const from = (inboxPage - 1) * inboxPageSize
      return filteredTasks.slice(from, from + inboxPageSize)
    }
    if (currentView === 'completed') {
      const from = (completedPage - 1) * completedPageSize
      return filteredTasks.slice(from, from + completedPageSize)
    }
    return filteredTasks
  }, [filteredTasks, currentView, layoutMode, inboxPage, inboxPageSize, completedPage, completedPageSize])

  // 状态流转（用于看板拖拽/流转至不同状态或上一状态）
  const handleUpdateTaskStatus = async (taskId: string, newStatus: Task['status']) => {
    const now = new Date().toISOString()
    const updates: Partial<Task> = {
      status: newStatus,
      updated_at: now,
      ...(newStatus === 'completed' ? { completed_at: now } : {}),
    }
    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, updates)
    }
    if (activeTimerTask?.id === taskId && (newStatus === 'completed' || newStatus === 'todo')) {
      setActiveTimerTask(null)
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t)))
    cloudUpdateTask(taskId, updates)
  }

  // 子任务清单就地勾选联动
  const handleToggleSubTask = async (taskId: string, subtaskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId)
    if (!targetTask || !targetTask.subtasks) return
    const now = new Date().toISOString()
    const updatedSubtasks = targetTask.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, completed: !st.completed } : st
    )
    const updates: Partial<Task> = {
      subtasks: updatedSubtasks,
      updated_at: now,
    }
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, ...updates } : t
    )
    setTasks(updatedTasks)
    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, updates)
    }
    cloudUpdateTask(taskId, updates)
  }

  // 子任务清单编辑（标题、用时等）——主任务总用时直接按子任务用时合集同步
  const handleUpdateSubTask = async (taskId: string, subtaskId: string, updates: Partial<SubTask>) => {
    const targetTask = tasks.find((t) => t.id === taskId)
    if (!targetTask || !targetTask.subtasks) return
    const now = new Date().toISOString()
    const updatedSubtasks = targetTask.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, ...updates } : st
    )
    const newEstimatedMinutes = updatedSubtasks.reduce(
      (sum, st) => sum + (st.estimated_minutes || 15),
      0
    )
    const taskUpdates: Partial<Task> = {
      subtasks: updatedSubtasks,
      estimated_minutes: newEstimatedMinutes,
      updated_at: now,
    }
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, ...taskUpdates } : t
    )
    setTasks(updatedTasks)
    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, taskUpdates)
    }
    cloudUpdateTask(taskId, taskUpdates)
  }

  // 子任务删除——主任务用时重新求和
  const handleDeleteSubTask = async (taskId: string, subtaskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId)
    if (!targetTask || !targetTask.subtasks) return
    const now = new Date().toISOString()
    const updatedSubtasks = targetTask.subtasks.filter((st) => st.id !== subtaskId)
    const newEstimatedMinutes =
      updatedSubtasks.length > 0
        ? updatedSubtasks.reduce((sum, st) => sum + (st.estimated_minutes || 15), 0)
        : targetTask.estimated_minutes || 30
    const updates: Partial<Task> = {
      subtasks: updatedSubtasks,
      estimated_minutes: newEstimatedMinutes,
      updated_at: now,
    }
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, ...updates } : t
    )
    setTasks(updatedTasks)
    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, updates)
    }
    cloudUpdateTask(taskId, updates)
  }

  // 子任务在卡片中快速添加——主任务用时重新求和
  const handleAddSubTask = async (taskId: string, subtaskData: Omit<SubTask, 'id'>) => {
    const targetTask = tasks.find((t) => t.id === taskId)
    if (!targetTask) return
    const now = new Date().toISOString()
    const newSubTask: SubTask = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `st_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ...subtaskData,
    }
    const currentSubtasks = targetTask.subtasks || []
    const updatedSubtasks = [...currentSubtasks, newSubTask]
    const newEstimatedMinutes = updatedSubtasks.reduce(
      (sum, st) => sum + (st.estimated_minutes || 15),
      0
    )
    const updates: Partial<Task> = {
      subtasks: updatedSubtasks,
      estimated_minutes: newEstimatedMinutes,
      updated_at: now,
    }
    const updatedTasks = tasks.map((t) =>
      t.id === taskId ? { ...t, ...updates } : t
    )
    setTasks(updatedTasks)
    if (window.electronAPI) {
      await window.electronAPI.updateTask(taskId, updates)
    }
    cloudUpdateTask(taskId, updates)
  }

  // 1. 完成状态切换（附带即时撤回保护）
  const handleToggleComplete = async (task: Task) => {
    const prevStatus = task.status
    const prevCompletedAt = task.completed_at
    const nextStatus: Task['status'] = task.status === 'completed' ? 'todo' : 'completed'
    const now = new Date().toISOString()
    const updates: Partial<Task> = {
      status: nextStatus,
      completed_at: nextStatus === 'completed' ? now : undefined,
      updated_at: now,
    }
    if (window.electronAPI) {
      await window.electronAPI.updateTask(task.id, updates)
    }
    if (activeTimerTask?.id === task.id && nextStatus === 'completed') {
      setActiveTimerTask(null)
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
    cloudUpdateTask(task.id, updates)

    if (nextStatus === 'completed') {
      showUndoToast(`已完成「${task.title}」`, async () => {
        const revert: Partial<Task> = {
          status: prevStatus,
          completed_at: prevCompletedAt,
          updated_at: new Date().toISOString(),
        }
        if (window.electronAPI) await window.electronAPI.updateTask(task.id, revert)
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...revert } : t)))
        cloudUpdateTask(task.id, revert)
      })
    }
  }

  // 2. 一键流转到 今天 / 移回 待整理（保持三态正交边界 + 撤回闭环）
  const handleToggleToday = async (task: Task) => {
    const todayStr = getTodayDateStr()
    const prevIsToday = task.is_today
    const prevDueDate = task.due_date
    const currentlyInToday = Boolean(task.is_today) || task.due_date === todayStr
    const now = new Date().toISOString()
    const updates: Partial<Task> = currentlyInToday
      ? {
          is_today: false,
          due_date: task.due_date === todayStr ? '' : task.due_date,
          updated_at: now,
        }
      : {
          is_today: true,
          due_date: task.due_date || todayStr,
          updated_at: now,
        }
    if (window.electronAPI) {
      await window.electronAPI.updateTask(task.id, updates)
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
    cloudUpdateTask(task.id, updates)

    showUndoToast(
      currentlyInToday ? `已将「${task.title}」移回待整理` : `已将「${task.title}」加入今天`,
      async () => {
        const revert: Partial<Task> = {
          is_today: prevIsToday,
          due_date: prevDueDate,
          updated_at: new Date().toISOString(),
        }
        if (window.electronAPI) await window.electronAPI.updateTask(task.id, revert)
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...revert } : t)))
        cloudUpdateTask(task.id, revert)
      }
    )
  }

  // 2.1 从已完成成果中恢复误勾选任务为待办
  const handleRestoreTask = async (task: Task) => {
    const now = new Date().toISOString()
    const updates: Partial<Task> = {
      status: 'todo',
      completed_at: undefined,
      updated_at: now,
    }
    if (window.electronAPI) {
      await window.electronAPI.updateTask(task.id, updates)
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
    cloudUpdateTask(task.id, updates)
  }

  // 2.2 一键将逾期未完成任务顺延到今天（附带批量撤回保护）
  const handleDeferOverdueToToday = async (overdueList: Task[]) => {
    if (overdueList.length === 0) return
    const todayStr = getTodayDateStr()
    const now = new Date().toISOString()
    const snapshots = overdueList.map((t) => ({
      id: t.id,
      is_today: t.is_today,
      due_date: t.due_date,
    }))
    const overdueIds = new Set(overdueList.map((t) => t.id))
    setTasks((prev) =>
      prev.map((t) => (overdueIds.has(t.id) ? { ...t, is_today: true, due_date: todayStr, updated_at: now } : t))
    )
    for (const item of overdueList) {
      const updates: Partial<Task> = { is_today: true, due_date: todayStr, updated_at: now }
      if (window.electronAPI) {
        await window.electronAPI.updateTask(item.id, updates)
      }
      cloudUpdateTask(item.id, updates)
    }

    showUndoToast(`已将 ${overdueList.length} 项逾期任务顺延到今天`, async () => {
      const revertNow = new Date().toISOString()
      const snapMap = new Map(snapshots.map((s) => [s.id, s]))
      setTasks((prev) =>
        prev.map((t) => {
          const snap = snapMap.get(t.id)
          return snap ? { ...t, is_today: snap.is_today, due_date: snap.due_date, updated_at: revertNow } : t
        })
      )
      for (const snap of snapshots) {
        const revert: Partial<Task> = {
          is_today: snap.is_today,
          due_date: snap.due_date,
          updated_at: revertNow,
        }
        if (window.electronAPI) await window.electronAPI.updateTask(snap.id, revert)
        cloudUpdateTask(snap.id, revert)
      }
    })
  }

  // 2.3 为任务排期指定日期（拖拽调期 / 推到明天 / 待整理一键排期）
  const handleScheduleTaskDate = async (task: Task, targetDateStr: string) => {
    const todayStr = getTodayDateStr()
    const prevDueDate = task.due_date
    const prevIsToday = task.is_today
    const now = new Date().toISOString()
    const updates: Partial<Task> = {
      due_date: targetDateStr,
      is_today: targetDateStr === todayStr,
      updated_at: now,
    }
    if (window.electronAPI) {
      await window.electronAPI.updateTask(task.id, updates)
    }
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
    cloudUpdateTask(task.id, updates)

    const tomorrowStr = getOffsetDateStr(1)
    const msg =
      targetDateStr === todayStr
        ? `已将「${task.title}」排入今天`
        : targetDateStr === tomorrowStr
        ? `已将「${task.title}」推迟到明天 · 日程表`
        : `已将「${task.title}」排期至 ${targetDateStr}`

    showUndoToast(msg, async () => {
      const revert: Partial<Task> = {
        due_date: prevDueDate,
        is_today: prevIsToday,
        updated_at: new Date().toISOString(),
      }
      if (window.electronAPI) await window.electronAPI.updateTask(task.id, revert)
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...revert } : t)))
      cloudUpdateTask(task.id, revert)
    })
  }

  // 2.4 一键推迟到明天（退出今天、精准落入明日日程）
  const handleDeferToTomorrow = async (task: Task) => {
    await handleScheduleTaskDate(task, getOffsetDateStr(1))
  }

  // 2.4.1 直接拖拽任务到侧栏目标入口（今天 / 待整理 / 明天日程）
  const handleDropTaskToTarget = async (taskId: string, target: 'today' | 'inbox' | 'tomorrow') => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return
    if (target === 'today') {
      await handleScheduleTaskDate(task, getTodayDateStr())
    } else if (target === 'tomorrow') {
      await handleDeferToTomorrow(task)
    } else {
      const prevDueDate = task.due_date
      const prevIsToday = task.is_today
      const now = new Date().toISOString()
      const updates: Partial<Task> = { is_today: false, due_date: '', updated_at: now }
      if (window.electronAPI) await window.electronAPI.updateTask(task.id, updates)
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
      cloudUpdateTask(task.id, updates)
      showUndoToast(`已将「${task.title}」拖入待整理`, async () => {
        const revert: Partial<Task> = {
          due_date: prevDueDate,
          is_today: prevIsToday,
          updated_at: new Date().toISOString(),
        }
        if (window.electronAPI) await window.electronAPI.updateTask(task.id, revert)
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...revert } : t)))
        cloudUpdateTask(task.id, revert)
      })
    }
  }

  // 2.5 极速回车录入（零弹窗一键入表：支持口语 NLP 解析时长 / !1 / 明天 / 今天）
  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault()
    const raw = quickAddTitle.trim()
    if (!raw) return
    const parsed = parseQuickTaskInput(raw)
    const now = new Date().toISOString()
    const todayStr = getTodayDateStr()

    const defaultIsToday = currentView === 'today'
    const finalIsToday = parsed.isToday !== undefined ? parsed.isToday : defaultIsToday
    const finalDueDate =
      parsed.dueDate !== undefined ? parsed.dueDate : finalIsToday ? todayStr : ''

    const payload: Partial<Task> = {
      title: parsed.cleanTitle,
      priority: parsed.priority,
      project_id: selectedProjectId || projects[0]?.id || 'work',
      estimated_minutes: parsed.estimatedMinutes,
      actual_minutes: 0,
      due_date: finalDueDate,
      is_today: finalIsToday,
      status: 'todo',
      task_type: 'normal',
      updated_at: now,
    }
    setQuickAddTitle('')
    if (window.electronAPI) {
      const created = await window.electronAPI.addTask(payload)
      if (created) {
        setTasks((prev) => [created, ...prev])
        cloudAddTask(created)
      }
    } else {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
      const newTask: Task = {
        id,
        title: parsed.cleanTitle,
        priority: parsed.priority,
        project_id: payload.project_id || 'work',
        estimated_minutes: parsed.estimatedMinutes,
        actual_minutes: 0,
        due_date: finalDueDate,
        is_today: finalIsToday,
        status: 'todo',
        created_at: now,
        updated_at: now,
        task_type: 'normal',
      }
      setTasks((prev) => [newTask, ...prev])
      cloudAddTask(newTask)
    }

    if (parsed.dueDate && parsed.dueDate !== todayStr && currentView !== 'upcoming') {
      showUndoToast(`已智能识别日期：将「${parsed.cleanTitle}」存入日程表 (${parsed.dueDate})`)
    } else if (parsed.isToday && currentView === 'inbox') {
      showUndoToast(`已智能识别「今天」：直达今日待办`)
    }
  }

  // 2.6 新手流程教育：一键生成 3 条示范数据体验闭环心流
  const handleSeedSampleTasks = async () => {
    const todayStr = getTodayDateStr()
    const samples: Partial<Task>[] = [
      {
        title: '整理本周核心汇报提纲',
        priority: 'p1',
        project_id: projects[0]?.id || 'work',
        estimated_minutes: 45,
        due_date: todayStr,
        is_today: true,
        status: 'todo',
        task_type: 'normal',
      },
      {
        title: '轻松有氧慢跑 5.0 km',
        priority: 'p2',
        project_id: projects[1]?.id || projects[0]?.id || 'life',
        estimated_minutes: 35,
        due_date: todayStr,
        is_today: true,
        status: 'todo',
        task_type: 'running',
        running_meta: {
          run_type: 'easy',
          target_distance_km: 5,
          target_pace: "6'00\"",
        },
      },
      {
        title: '周末调研智能日程灵感清单（待分配日期）',
        priority: 'p3',
        project_id: projects[0]?.id || 'work',
        estimated_minutes: 20,
        due_date: '',
        is_today: false,
        status: 'todo',
        task_type: 'normal',
      },
    ]
    await handleBatchAddTasks(samples)
    showUndoToast('已为你准备好 3 条示例任务（含日间、今晚体能与待整理灵感）')
  }

  // 3. 删除任务（乐观移除 + 5 秒可撤回保护，防止误删不可逆）
  const handleDeleteTask = async (id: string) => {
    const targetIndex = tasks.findIndex((t) => t.id === id)
    const targetTask = targetIndex >= 0 ? tasks[targetIndex] : null

    if (activeTimerTask?.id === id) {
      setActiveTimerTask(null)
    }
    setTasks((prev) => prev.filter((t) => t.id !== id))

    const existingTimer = pendingDeletesRef.current.get(id)
    if (existingTimer) clearTimeout(existingTimer)

    const commitDelete = async () => {
      pendingDeletesRef.current.delete(id)
      if (window.electronAPI) {
        await window.electronAPI.deleteTask(id)
      }
      cloudDeleteTask(id)
    }

    if (!targetTask) {
      await commitDelete()
      return
    }

    const timer = setTimeout(() => {
      commitDelete()
    }, 5200)
    pendingDeletesRef.current.set(id, timer)

    showUndoToast(`已删除「${targetTask.title}」`, () => {
      const pending = pendingDeletesRef.current.get(id)
      if (pending) {
        clearTimeout(pending)
        pendingDeletesRef.current.delete(id)
      }
      setTasks((prev) => {
        if (prev.some((t) => t.id === id)) return prev
        const next = [...prev]
        const insertAt = Math.min(targetIndex, next.length)
        next.splice(insertAt, 0, targetTask)
        return next
      })
    })
  }

  // 4. 保存/新建任务
  const handleSaveTask = async (taskData: Partial<Task>) => {
    try {
      const now = new Date().toISOString()
      if (window.electronAPI) {
        if (editingTask) {
          const updates = { ...taskData, updated_at: now }
          const updated = await window.electronAPI.updateTask(editingTask.id, updates)
          const finalTask = updated || { ...editingTask, ...updates }
          setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? finalTask : t)))
          cloudUpdateTask(editingTask.id, updates)
        } else {
          const newTask = await window.electronAPI.addTask({ ...taskData, updated_at: now })
          if (newTask) {
            setTasks((prev) => [newTask, ...prev])
            cloudAddTask(newTask)
          }
        }
      } else {
        if (editingTask) {
          const updates: Partial<Task> = { ...taskData, updated_at: now }
          const finalTask: Task = { ...editingTask, ...updates }
          setTasks((prev) => prev.map((t) => (t.id === editingTask.id ? finalTask : t)))
          cloudUpdateTask(editingTask.id, updates)
        } else {
          const id =
            typeof crypto !== 'undefined' && crypto.randomUUID
              ? crypto.randomUUID()
              : `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
          const newTask: Task = {
            id,
            title: taskData.title || '未命名任务',
            priority: taskData.priority || 'p2',
            project_id: taskData.project_id || 'work',
            estimated_minutes: taskData.estimated_minutes ?? 30,
            actual_minutes: taskData.actual_minutes ?? 0,
            due_date: taskData.due_date ?? (taskData.is_today ? getTodayDateStr() : ''),
            is_today: taskData.is_today ?? currentView === 'today',
            status: taskData.status || 'todo',
            created_at: now,
            updated_at: now,
            output_notes: taskData.output_notes,
            notes: taskData.notes,
            subtasks: taskData.subtasks,
            task_type: taskData.task_type || 'normal',
            reading_meta: taskData.reading_meta,
            running_meta: taskData.running_meta,
          }
          setTasks((prev) => [newTask, ...prev])
          cloudAddTask(newTask)
        }
      }
    } catch (err) {
      console.error('Save task error:', err)
    }
  }

  // 4.1 批量导入与排期任务 (由智能文本拆解器触发，本地即时乐观更新 + 静默云端同步)
  const handleBatchAddTasks = async (newTasksData: Partial<Task>[]) => {
    try {
      const now = new Date().toISOString()
      const formattedTasks = newTasksData.map((td) => ({
        ...td,
        updated_at: now,
      }))

      if (window.electronAPI?.addTasks) {
        const created = await window.electronAPI.addTasks(formattedTasks)
        if (created && created.length > 0) {
          setTasks((prev) => [...created, ...prev])
          cloudBatchAddTasks(created)
        }
      } else if (window.electronAPI?.addTask) {
        const addedList: Task[] = []
        for (const item of formattedTasks) {
          const added = await window.electronAPI.addTask(item)
          if (added) addedList.push(added)
        }
        if (addedList.length > 0) {
          setTasks((prev) => [...addedList, ...prev])
          cloudBatchAddTasks(addedList)
        }
      } else {
        const fallbackTasks: Task[] = formattedTasks.map((t, idx) => ({
          ...t,
          id: `task_${Date.now()}_${idx}`,
          created_at: now,
          status: 'todo',
        } as Task))
        setTasks((prev) => [...fallbackTasks, ...prev])
        cloudBatchAddTasks(fallbackTasks)
      }
    } catch (err) {
      console.error('Batch add tasks error:', err)
    }
  }

  // 5. 专注计时器状态联动 (开始专注时将任务自动标记为 in_progress)
  const handleToggleTimer = async (task: Task) => {
    const now = new Date().toISOString()
    if (activeTimerTask?.id === task.id) {
      setActiveTimerTask(null)
      // 暂停专注时恢复为 todo
      if (task.status === 'in_progress') {
        const updates: Partial<Task> = { status: 'todo', updated_at: now }
        await window.electronAPI?.updateTask(task.id, updates)
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
        cloudUpdateTask(task.id, updates)
      }
    } else {
      setActiveTimerTask(task)
      // 开启专注时自动标记为 in_progress
      if (task.status === 'todo') {
        const updates: Partial<Task> = { status: 'in_progress', updated_at: now }
        await window.electronAPI?.updateTask(task.id, updates)
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...updates } : t)))
        cloudUpdateTask(task.id, updates)
      }
    }
  }

  const handleSaveProfile = async (profileData: Partial<UserProfile>) => {
    if (window.electronAPI) {
      const updated = await window.electronAPI.updateUserProfile(profileData)
      if (updated) {
        setUserProfile(updated)
      }
    } else {
      setUserProfile((prev) => {
        const merged: UserProfile = {
          id: prev?.id || 'local-user',
          name: profileData.name ?? prev?.name ?? 'Alex 职场极客',
          email: profileData.email ?? prev?.email ?? '',
          avatar_url: profileData.avatar_url ?? prev?.avatar_url,
          role_title: profileData.role_title ?? prev?.role_title ?? '高级产品专家 / 技术架构师',
          plan: profileData.plan ?? prev?.plan ?? 'free',
          sync_enabled: profileData.sync_enabled ?? prev?.sync_enabled ?? false,
          last_synced_at: profileData.last_synced_at ?? prev?.last_synced_at,
        }
        try {
          localStorage.setItem(WEB_PROFILE_STORAGE_KEY, JSON.stringify(merged))
        } catch (err) {
          console.error('Failed to save web profile:', err)
        }
        return merged
      })
    }
  }

  const triggerPostRunAIFeedback = async (savedTaskId: string, taskData: Partial<Task>) => {
    if (taskData.status !== 'completed' || !taskData.running_meta) return
    const meta = taskData.running_meta
    const nowD = new Date()
    const dayIdx = nowD.getDay() === 0 ? 6 : nowD.getDay() - 1
    const weekStart = new Date(nowD)
    weekStart.setDate(nowD.getDate() - dayIdx)
    weekStart.setHours(0, 0, 0, 0)
    const prevWeekStart = new Date(weekStart)
    prevWeekStart.setDate(weekStart.getDate() - 7)

    const weekStartStr = `${weekStart.getFullYear()}-${String(weekStart.getMonth() + 1).padStart(2, '0')}-${String(weekStart.getDate()).padStart(2, '0')}`
    const prevWeekStartStr = `${prevWeekStart.getFullYear()}-${String(prevWeekStart.getMonth() + 1).padStart(2, '0')}-${String(prevWeekStart.getDate()).padStart(2, '0')}`

    let weeklyKmBefore = 0
    let prevWeekKm = 0
    for (const t of tasks) {
      if (t.id === savedTaskId || t.task_type !== 'running' || t.status !== 'completed' || t.is_deleted) continue
      const d = (t.completed_at ? t.completed_at.slice(0, 10) : t.due_date) || ''
      const km = t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0
      if (d >= weekStartStr) weeklyKmBefore += km
      else if (d >= prevWeekStartStr && d < weekStartStr) prevWeekKm += km
    }
    const thisKm = meta.actual_distance_km || meta.target_distance_km || 0

    try {
      const res = await getRunningCoachFeedbackService({
        runData: {
          title: taskData.title || '跑步训练',
          run_type: meta.run_type,
          actual_distance_km: thisKm,
          actual_pace: meta.actual_pace || meta.target_pace || "6'00\"",
          actual_duration_minutes: meta.actual_duration_minutes || taskData.actual_minutes || 30,
          heart_rate_avg: meta.heart_rate_avg,
          feeling: meta.feeling,
        },
        weeklyKmBefore,
        weeklyKmAfter: weeklyKmBefore + thisKm,
        prevWeekKm,
      })
      if (res.feedback) {
        const nextMeta = { ...meta, ai_feedback: res.feedback }
        if (window.electronAPI?.updateTask) {
          await window.electronAPI.updateTask(savedTaskId, { running_meta: nextMeta })
        }
        setTasks((prev) =>
          prev.map((t) =>
            t.id === savedTaskId
              ? { ...t, running_meta: { ...(t.running_meta || meta), ai_feedback: res.feedback } }
              : t
          )
        )
      }
    } catch {}
  }

  // 跑步模块：新增或完成单次跑步打卡
  const handleSaveRunningTask = async (taskData: Partial<Task>, existingTaskId?: string) => {
    const now = new Date().toISOString()
    if (existingTaskId) {
      const updates: Partial<Task> = { ...taskData, updated_at: now }
      if (window.electronAPI) {
        await window.electronAPI.updateTask(existingTaskId, updates)
      }
      setTasks((prev) => prev.map((t) => (t.id === existingTaskId ? { ...t, ...updates } : t)))
      cloudUpdateTask(existingTaskId, updates)
      void triggerPostRunAIFeedback(existingTaskId, taskData)
    } else {
      const newTaskPayload: Partial<Task> = {
        ...taskData,
        created_at: now,
        updated_at: now,
        task_type: 'running',
      }
      if (window.electronAPI) {
        const created = await window.electronAPI.addTask(newTaskPayload)
        const fullCreated: Task = { ...created, ...newTaskPayload, id: created.id }
        setTasks((prev) => [fullCreated, ...prev])
        cloudAddTask(fullCreated)
        void triggerPostRunAIFeedback(fullCreated.id, fullCreated)
      } else {
        const fallback: Task = {
          id: `run_${Date.now()}`,
          title: newTaskPayload.title || '跑步训练',
          priority: newTaskPayload.priority || 'p2',
          project_id: newTaskPayload.project_id || 'life',
          estimated_minutes: newTaskPayload.estimated_minutes || 30,
          actual_minutes: newTaskPayload.actual_minutes || 0,
          due_date: newTaskPayload.due_date || getTodayDateStr(),
          is_today: Boolean(newTaskPayload.is_today),
          status: newTaskPayload.status || 'todo',
          created_at: now,
          updated_at: now,
          completed_at: newTaskPayload.completed_at,
          output_notes: newTaskPayload.output_notes,
          notes: newTaskPayload.notes,
          task_type: 'running',
          running_meta: newTaskPayload.running_meta,
        }
        setTasks((prev) => [fallback, ...prev])
        cloudAddTask(fallback)
        void triggerPostRunAIFeedback(fallback.id, fallback)
      }
    }
  }

  const handleConfirmAIRunningPlan = async (params: {
    planTitle: string
    weeklyTargetKm: number
    workouts: Array<{
      title: string
      run_type: any
      target_distance_km: number
      target_pace: string
      due_date: string
      week_index: number
      section_name: string
      notes?: string
    }>
    createThingsProject: boolean
  }) => {
    const now = new Date().toISOString()
    let targetProjectId = 'personal'

    if (params.createThingsProject) {
      const uniqueSections = Array.from(new Set(params.workouts.map((w) => w.section_name).filter(Boolean)))
      const newInitiative: Project = {
        id: `init-run-${Date.now()}`,
        name: params.planTitle,
        color: '#F97316',
        kind: 'initiative',
        status: 'active',
        target_date: params.workouts[params.workouts.length - 1]?.due_date,
        sections: uniqueSections,
        created_at: now,
      }
      await persistProjects([...projects, newInitiative])
      targetProjectId = newInitiative.id
    }

    const planId = `rplan_${Date.now()}`
    const newPlan: RunningPlan = {
      id: planId,
      title: params.planTitle,
      goal_type: '5k',
      weekly_target_km: params.weeklyTargetKm,
      start_date: params.workouts[0]?.due_date || getTodayDateStr(),
      target_end_date: params.workouts[params.workouts.length - 1]?.due_date || getTodayDateStr(),
      status: 'active',
      created_at: now,
    }
    setRunningPlans((prev) => [newPlan, ...prev])
    setWeeklyGoalKm(params.weeklyTargetKm)

    const todayStr = getTodayDateStr()
    const payloadTasks: Partial<Task>[] = params.workouts.map((w) => ({
      title: w.title,
      notes: w.notes || `建议配速 ${w.target_pace}/km`,
      priority: 'p2',
      project_id: targetProjectId,
      section_name: w.section_name,
      estimated_minutes: Math.max(20, Math.round(w.target_distance_km * 6.5)),
      actual_minutes: 0,
      due_date: w.due_date,
      is_today: w.due_date === todayStr,
      status: 'todo',
      task_type: 'running',
      running_meta: {
        run_type: w.run_type,
        target_distance_km: w.target_distance_km,
        target_pace: w.target_pace,
        plan_id: planId,
        plan_title: params.planTitle,
        week_index: w.week_index,
      },
    }))

    await handleBatchAddTasks(payloadTasks)
  }

  const handleRescheduleRunningTasks = async (): Promise<number> => {
    const todayStr = getTodayDateStr()
    const pendingRuns = tasks.filter(
      (t) => !t.is_deleted && t.task_type === 'running' && t.status !== 'completed' && t.status !== 'cancelled'
    )
    const lastCompleted = tasks
      .filter((t) => !t.is_deleted && t.task_type === 'running' && t.status === 'completed')
      .sort((a, b) => (b.completed_at || b.due_date || '').localeCompare(a.completed_at || a.due_date || ''))[0]

    const updatesList = buildRescheduleUpdates(
      pendingRuns,
      tasks,
      todayStr,
      lastCompleted?.running_meta?.feeling
    )
    if (updatesList.length === 0) return 0

    const updateMap = new Map(updatesList.map((u) => [u.id, u.updates]))
    for (const u of updatesList) {
      if (window.electronAPI?.updateTask) {
        await window.electronAPI.updateTask(u.id, u.updates)
      }
      cloudUpdateTask(u.id, u.updates)
    }
    setTasks((prev) =>
      prev.map((t) => (updateMap.has(t.id) ? { ...t, ...updateMap.get(t.id)! } : t))
    )
    return updatesList.length
  }

  // 跑步模块：一键生成科学跑步周课表并同步至 Today 与日历
  const handleGenerateRunningPlanTasks = async (planTitle: string, workouts: Partial<Task>[]) => {
    const now = new Date().toISOString()
    const newPlan: RunningPlan = {
      id: `rplan_${Date.now()}`,
      title: planTitle,
      goal_type: '5k',
      weekly_target_km: weeklyGoalKm,
      start_date: getTodayDateStr(),
      target_end_date: workouts[workouts.length - 1]?.due_date || getTodayDateStr(),
      status: 'active',
      created_at: now,
    }
    setRunningPlans((prev) => [newPlan, ...prev])
    await handleBatchAddTasks(workouts)
  }

  // 私有数据保险箱：导入全量 JSON 备份恢复（走 replaceTasks 避免重复写入）
  const handleImportBackup = async (backup: {
    tasks?: Task[]
    books?: Book[]
    readingPlans?: ReadingPlan[]
    runningPlans?: RunningPlan[]
    enabledModules?: ModuleId[]
  }) => {
    if (backup.enabledModules) setEnabledModules(backup.enabledModules)
    if (backup.books) setBooks(backup.books)
    if (backup.readingPlans) setReadingPlans(backup.readingPlans)
    if (backup.runningPlans) setRunningPlans(backup.runningPlans)
    if (backup.tasks && backup.tasks.length > 0) {
      setTasks(backup.tasks)
      if (window.electronAPI?.replaceTasks) {
        await window.electronAPI.replaceTasks(backup.tasks)
      } else if (window.electronAPI?.addTasks) {
        await window.electronAPI.addTasks(backup.tasks)
      }
    }
  }

  const todayAllActiveTasks = tasks.filter(
    (t) => !t.is_deleted && t.status !== 'completed' && isTaskInToday(t)
  )
  const todayCompletedTasks = tasks.filter((t) => {
    if (t.is_deleted || t.status !== 'completed') return false
    const compDate = t.completed_at
      ? t.completed_at.slice(0, 10)
      : t.updated_at
      ? t.updated_at.slice(0, 10)
      : ''
    return isTaskInToday(t) && compDate === todayDateStr
  })
  const todayEstimatedMinutes = todayAllActiveTasks.reduce(
    (sum, t) => sum + (t.estimated_minutes || 30),
    0
  )
  const overdueTasks = tasks.filter(
    (t) =>
      !t.is_deleted &&
      t.status !== 'completed' &&
      !isTaskInToday(t) &&
      Boolean(t.due_date) &&
      t.due_date < todayDateStr
  )
  const todayCount = todayAllActiveTasks.length
  const todayNormalCount = todayAllActiveTasks.filter((t) => !t.task_type || t.task_type === 'normal').length

  const inboxCount = tasks.filter(
    (t) =>
      !t.is_deleted &&
      !t.is_today &&
      (!t.due_date || t.due_date === '') &&
      t.status !== 'completed' &&
      (!t.task_type || t.task_type === 'normal')
  ).length
  const completedTasks = tasks.filter((t) => !t.is_deleted && t.status === 'completed')

  const handleSaveInvestRecord = (
    recordData: Omit<InvestRecord, 'id' | 'created_at' | 'updated_at'>,
    existingRecordId?: string,
    linkedTaskId?: string
  ) => {
    const now = new Date().toISOString()
    let savedId = existingRecordId || `inv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
    if (existingRecordId) {
      setInvestRecords((prev) =>
        prev.map((r) =>
          r.id === existingRecordId ? { ...r, ...recordData, updated_at: now } : r
        )
      )
    } else {
      const newRecord: InvestRecord = {
        ...recordData,
        id: savedId,
        created_at: now,
        updated_at: now,
      }
      setInvestRecords((prev) => [newRecord, ...prev])
    }

    if (linkedTaskId) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === linkedTaskId
            ? {
                ...t,
                status: 'completed',
                completed_at: now,
                updated_at: now,
                actual_minutes: Math.max(t.actual_minutes || 0, 10),
                output_notes: recordData.notes || t.output_notes,
                invest_meta: {
                  ...t.invest_meta,
                  record_id: savedId,
                  market: recordData.market,
                  custom_market: recordData.custom_market,
                  pnl: recordData.pnl,
                  currency: recordData.currency,
                  followed_plan: recordData.followed_plan,
                  emotion: recordData.emotion,
                },
              }
            : t
        )
      )
    }
  }

  const handleDeleteInvestRecord = (id: string) => {
    const now = new Date().toISOString()
    setInvestRecords((prev) =>
      prev.map((r) => (r.id === id ? { ...r, is_deleted: true, updated_at: now } : r))
    )
  }

  const handleCreateTodayInvestReviewTask = async () => {
    const existingToday = tasks.find(
      (t) => !t.is_deleted && t.task_type === 'invest' && t.due_date === todayDateStr
    )
    if (existingToday) {
      setCurrentView('today')
      setTodayDomainFilter('invest')
      return
    }
    const now = new Date().toISOString()
    const newTask: Task = {
      id: `task_inv_${Date.now()}`,
      title: '收盘盈亏与交易纪律复盘',
      notes: '10 秒记录今日盈亏与情绪归因，守住单日风控红线',
      priority: 'p2',
      project_id: 'inbox',
      estimated_minutes: 10,
      actual_minutes: 0,
      due_date: todayDateStr,
      is_today: true,
      status: 'todo',
      created_at: now,
      updated_at: now,
      task_type: 'invest',
      invest_meta: {
        currency: investRiskConfig.default_currency,
      },
    }
    if (window.electronAPI?.addTask) {
      try {
        const created = await window.electronAPI.addTask(newTask)
        setTasks((prev) => [created, ...prev])
      } catch {
        setTasks((prev) => [newTask, ...prev])
      }
    } else {
      setTasks((prev) => [newTask, ...prev])
    }
    showUndoToast('已将「收盘盈亏复盘」加入今日待办')
  }

  // 标准可插拔模块上下文 (ModuleContext)
  const moduleContext: ModuleContext = useMemo(
    () => ({
      tasks,
      todayStr: todayDateStr,
      projects,
      books,
      readingPlans,
      runningPlans,
      weeklyGoalKm,
      investRecords,
      investRiskConfig,
      enabledModules,
      navigate: (view, projId) => {
        setCurrentView(view)
        setSelectedProjectId(projId)
        const targetAvailable = allowedLayoutsByView[view as keyof typeof allowedLayoutsByView] || []
        if (view === 'upcoming' && targetAvailable.length > 0) {
          setLayoutMode(targetAvailable[0])
        } else if (targetAvailable.length > 0 && !targetAvailable.includes(layoutMode)) {
          setLayoutMode(targetAvailable[0])
        }
      },
      toggleTimer: handleToggleTimer,
      activeTimerTaskId: activeTimerTask?.id,
      openTaskModal: (task) => {
        setEditingTask(task || null)
        setTargetDateForNewTask(undefined)
        setIsTaskModalOpen(true)
      },
      openReaderFromTask: handleOpenReaderFromTask,
      openReadingProgress: (task) => setActiveProgressTask(task),
      openRunningLog: (task) => {
        setActiveRunningTask(task || null)
        setIsRunningLogModalOpen(true)
      },
      openInvestLog: (task, dateStr) => {
        setActiveInvestTask(task || null)
        setEditingInvestRecord(
          task?.invest_meta?.record_id
            ? investRecords.find((r) => r.id === task.invest_meta?.record_id && !r.is_deleted) || null
            : null
        )
        setInvestInitialDate(dateStr || task?.due_date || todayDateStr)
        setIsInvestLogModalOpen(true)
      },
      openAIReport: () => setIsAIReportOpen(true),
      openModuleStore: () => setIsModuleStoreOpen(true),
    }),
    [
      tasks,
      todayDateStr,
      projects,
      books,
      readingPlans,
      runningPlans,
      weeklyGoalKm,
      investRecords,
      investRiskConfig,
      enabledModules,
      layoutMode,
      activeTimerTask,
    ]
  )

  // 本周累计跑量 (显示在侧边栏跑步空间徽章)
  const runningWeeklyKm = useMemo(() => {
    const now = new Date()
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay()
    const monday = new Date(now)
    monday.setDate(now.getDate() - (dayOfWeek - 1))
    const mondayStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`
    return Number(
      tasks
        .filter((t) => t.task_type === 'running' && t.status === 'completed')
        .reduce((acc, r) => {
          const dStr = (r.completed_at ? r.completed_at.slice(0, 10) : r.due_date) || ''
          if (dStr >= mondayStr) {
            return acc + Number(r.running_meta?.actual_distance_km || r.running_meta?.target_distance_km || 0)
          }
          return acc
        }, 0)
        .toFixed(1)
    )
  }, [tasks])

  const todayDomainTabs = useSlidingIndicator(todayDomainFilter, [
    currentView,
    todayCount,
    todayNormalCount,
    enabledModules.length,
  ])

  return (
    <div className="relative flex h-screen w-screen bg-[#F5F6F8] dark:bg-[#030303] text-[#191919] dark:text-white font-sans overflow-hidden transition-colors duration-200">
      {/* Top Ambient Multi-Color Mood Mesh Glow (Spans seamlessly behind Sidebar + Main) */}
      <div
        className={`ytm-ambient-glow absolute inset-x-0 top-0 h-[75vh] pointer-events-none z-0 ${
          currentView === 'running' || (currentView === 'today' && todayDomainFilter === 'running')
            ? 'mood-running'
            : currentView === 'invest' || (currentView === 'today' && todayDomainFilter === 'invest')
            ? 'mood-invest'
            : currentView === 'reading' || (currentView === 'today' && todayDomainFilter === 'reading')
            ? 'mood-reading'
            : currentView === 'today' && todayDomainFilter === 'normal'
            ? 'mood-work'
            : ''
        }`}
      />

      {/* Sidebar */}
      <Sidebar
        currentView={currentView}
        selectedProjectId={selectedProjectId}
        onSelectView={(view, projId) => {
          setCurrentView(view)
          setSelectedProjectId(projId)
          const targetAvailable = allowedLayoutsByView[view] || []
          if (view === 'upcoming' && targetAvailable.length > 0) {
            setLayoutMode(targetAvailable[0])
          } else if (targetAvailable.length > 0 && !targetAvailable.includes(layoutMode)) {
            setLayoutMode(targetAvailable[0])
          }
        }}
        projects={projects}
        tasks={tasks}
        onOpenNewInitiative={() => {
          setEditingInitiative(null)
          setIsInitiativeModalOpen(true)
        }}
        onOpenAIReport={() => setIsAIReportOpen(true)}
        todayCount={todayCount}
        inboxCount={inboxCount}
        completedCount={completedTasks.length}
        readingCount={readingPlans.filter((p) => p.status === 'active').length}
        runningWeeklyKm={runningWeeklyKm}
        enabledModules={enabledModules}
        moduleContext={moduleContext}
        onOpenModuleStore={() => setIsModuleStoreOpen(true)}
        onDropTaskToTarget={handleDropTaskToTarget}
        userProfile={userProfile}
        cloudUser={cloudUser}
        onOpenProfileModal={() => {
          setUserProfileTab('sync')
          setIsUserProfileModalOpen(true)
        }}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onManualSync={handleManualSync}
        syncMode={syncConfig.mode}
        localLastSyncedAt={syncConfig.lastSyncedAt}
        isSyncing={isSyncing}
        syncMessage={syncMessage}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
      />

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 h-full flex flex-col pt-9 min-w-0 min-h-0 overflow-hidden bg-transparent transition-colors duration-200">
        {/* Top Header Bar (Single-Row, Responsive & Unclipped at any width) */}
        <header className="px-5 py-2.5 flex items-center justify-between gap-3 select-none shrink-0 min-w-0">
          <div className="flex items-baseline space-x-2.5 min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
              {currentView === 'today' && '今天'}
              {currentView === 'inbox' && '待整理'}
              {currentView === 'upcoming' && '日程表'}
              {currentView === 'reading' && '阅读规划与书库'}
              {currentView === 'running' && '跑步与体能'}
              {currentView === 'invest' && '投资盈亏与风控复盘'}
              {currentView === 'completed' && '成果档案'}
              {currentView === 'analytics' && '成果与洞察'}
              {currentView === 'project' && (projects.find((p) => p.id === selectedProjectId)?.name || '项目清单')}
            </h2>

            {currentView === 'today' && todayAllActiveTasks.length > 0 && (
              <span
                className={`hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[11px] font-medium shrink-0 tabular-nums ${
                  todayEstimatedMinutes > 360
                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20'
                    : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 dark:text-zinc-400'
                }`}
                title="今日待办数与预计总投入时长"
              >
                <Clock className="w-3 h-3 shrink-0 opacity-80" />
                <span>
                  {todayCount} 项 · {todayEstimatedMinutes >= 60 ? `${(todayEstimatedMinutes / 60).toFixed(1)}h` : `${todayEstimatedMinutes}m`}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0 min-w-0">
            {/* View Layout Switcher */}
            {availableLayouts.length > 1 && (
              <div className="flex items-center p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.04] dark:border-white/[0.08] text-xs no-drag shrink-0 space-x-0.5 backdrop-blur-md">
                {availableLayouts.includes('list') && (
                  <button
                    onClick={() => setLayoutMode('list')}
                    className={`p-1.5 rounded-full transition-all apple-press-subtle cursor-pointer ${
                      layoutMode === 'list'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs font-semibold'
                        : 'text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="清单列表视图"
                  >
                    <LayoutList className="w-3.5 h-3.5" />
                  </button>
                )}
                {availableLayouts.includes('kanban') && (
                  <button
                    onClick={() => setLayoutMode('kanban')}
                    className={`p-1.5 rounded-full transition-all apple-press-subtle cursor-pointer ${
                      layoutMode === 'kanban'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs font-semibold'
                        : 'text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="看板流转视图"
                  >
                    <Kanban className="w-3.5 h-3.5" />
                  </button>
                )}
                {availableLayouts.includes('matrix') && (
                  <button
                    onClick={() => setLayoutMode('matrix')}
                    className={`p-1.5 rounded-full transition-all apple-press-subtle cursor-pointer ${
                      layoutMode === 'matrix'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs font-semibold'
                        : 'text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="四象限矩阵视图"
                  >
                    <Grid className="w-3.5 h-3.5" />
                  </button>
                )}
                {availableLayouts.includes('calendar') && (
                  <button
                    onClick={() => setLayoutMode('calendar')}
                    className={`p-1.5 rounded-full transition-all apple-press-subtle cursor-pointer ${
                      layoutMode === 'calendar'
                        ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs font-semibold'
                        : 'text-slate-500 dark:text-white/60 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="月历网格视图"
                  >
                    <CalendarIcon className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Search Input + Quick Palette Trigger (Fluid width so right CTAs never clip) */}
            <div className="relative no-drag flex items-center">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-white/50 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                placeholder="筛选... (/)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-28 sm:w-36 lg:w-44 focus:w-48 pl-7 pr-11 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] hover:bg-black/[0.06] dark:hover:bg-white/[0.12] focus:bg-white dark:focus:bg-[#1A1A1E] border border-black/[0.06] dark:border-white/[0.10] focus:border-emerald-500/40 text-xs text-slate-800 dark:text-white placeholder-slate-500 dark:placeholder-white/45 focus:outline-none transition-all duration-150 backdrop-blur-md"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:text-white/50 dark:hover:text-white cursor-pointer"
                  title="清空筛选"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsCommandPaletteOpen(true)}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.10] hover:bg-black/[0.10] dark:hover:bg-white/[0.20] text-[10px] font-mono font-semibold text-slate-500 dark:text-white/65 cursor-pointer transition-colors"
                  title="全局指令 (⌘K)"
                >
                  ⌘K
                </button>
              )}
            </div>

            {/* Quick Add Button */}
            {currentView === 'reading' ? (
              <button
                onClick={() => {
                  setEditingBookForPlan(null)
                  setIsReadingPlanModalOpen(true)
                }}
                className="h-8 px-3.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#030303] hover:opacity-90 text-xs font-bold shadow-md flex items-center space-x-1.5 apple-press no-drag shrink-0 whitespace-nowrap cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>新建规划</span>
              </button>
            ) : currentView === 'running' ? (
              <button
                onClick={() => {
                  setActiveRunningTask(null)
                  setIsRunningLogModalOpen(true)
                }}
                className="h-8 px-3.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold shadow-md shadow-orange-500/25 flex items-center space-x-1.5 apple-press no-drag shrink-0 whitespace-nowrap cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>记录跑步</span>
              </button>
            ) : currentView === 'invest' ? (
              <button
                onClick={() => {
                  setEditingInvestRecord(null)
                  setActiveInvestTask(null)
                  setInvestInitialDate(todayDateStr)
                  setIsInvestLogModalOpen(true)
                }}
                className="h-8 px-3.5 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 text-white text-xs font-bold shadow-md shadow-rose-500/25 flex items-center space-x-1.5 apple-press no-drag shrink-0 whitespace-nowrap cursor-pointer transition-all"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>记录亏损/盈亏</span>
              </button>
            ) : (
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  onClick={() => setIsSmartBreakdownOpen(true)}
                  className="h-8 px-2.5 sm:px-3 rounded-full ytm-pill-btn text-xs font-semibold flex items-center space-x-1.5 apple-press no-drag shrink-0 whitespace-nowrap cursor-pointer"
                  title="粘贴整段长文排期或计划，智能拆解入表"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">智能拆解</span>
                </button>
                <button
                  onClick={() => {
                    setEditingTask(null)
                    setTargetDateForNewTask(undefined)
                    setIsTaskModalOpen(true)
                  }}
                  className="h-8 px-3.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-[#030303] hover:opacity-90 text-xs font-bold shadow-md flex items-center space-x-1 apple-press no-drag shrink-0 whitespace-nowrap cursor-pointer transition-all"
                  title="新建任务 (⌘N)"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>新建</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Fullscreen Immersive Focus Sanctuary Overlay */}
        <FocusTimerBar
          activeTask={activeTimerTask}
          onTaskCompleted={(task) => {
            localStorage.removeItem('taskflow_focus_active_task_id')
            handleToggleComplete(task)
          }}
          onCancel={() => {
            localStorage.removeItem('taskflow_focus_active_task_id')
            setActiveTimerTask(null)
            if (window.electronAPI?.updateTrayTitle) {
              window.electronAPI.updateTrayTitle('lifeFlow')
            }
          }}
        />

        {/* Today 轻量单行控制条：领域筛选 + 列表密度切换 */}
        {currentView === 'today' && (
          <div className="px-5 pt-0.5 pb-2 flex items-center justify-between gap-2 no-drag select-none min-w-0">
            <div
              ref={todayDomainTabs.containerRef}
              className="relative flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-1 flex-1 min-w-0"
            >
              <span
                aria-hidden="true"
                style={todayDomainTabs.indicatorStyle}
                className="pointer-events-none absolute top-0 left-0 rounded-full bg-slate-900 dark:bg-white shadow-xs z-0"
              />
              <button
                ref={todayDomainTabs.registerItem('all')}
                onClick={() => setTodayDomainFilter('all')}
                className={`relative z-10 px-3 py-1 rounded-full text-xs shrink-0 cursor-pointer apple-press-subtle transition-colors duration-200 ${
                  todayDomainFilter === 'all'
                    ? 'text-white dark:text-zinc-950 font-bold'
                    : 'ytm-chip font-medium'
                }`}
              >
                全部 ({todayCount})
              </button>
              <button
                ref={todayDomainTabs.registerItem('normal')}
                onClick={() => setTodayDomainFilter('normal')}
                className={`relative z-10 px-3 py-1 rounded-full text-xs shrink-0 cursor-pointer apple-press-subtle transition-colors duration-200 ${
                  todayDomainFilter === 'normal'
                    ? 'text-white dark:text-zinc-950 font-bold'
                    : 'ytm-chip font-medium'
                }`}
              >
                核心任务 ({todayNormalCount})
              </button>
              {getEnabledModuleDefs(enabledModules)
                .filter((mod) => mod.navigation.todayFilterLabel)
                .map((mod) => {
                  const modTodayCount = todayAllActiveTasks.filter(
                    (t) => t.task_type === (mod.taskIntegration?.matchTaskType || mod.id)
                  ).length
                  if (modTodayCount === 0 && todayDomainFilter !== mod.id) return null
                  return (
                    <button
                      key={mod.id}
                      ref={todayDomainTabs.registerItem(mod.id)}
                      onClick={() => setTodayDomainFilter(mod.id as any)}
                      className={`relative z-10 px-3 py-1 rounded-full text-xs shrink-0 cursor-pointer apple-press-subtle transition-colors duration-200 ${
                        todayDomainFilter === mod.id
                          ? 'text-white dark:text-zinc-950 font-bold'
                          : 'ytm-chip font-medium'
                      }`}
                    >
                      {mod.navigation.todayFilterLabel} ({modTodayCount})
                    </button>
                  )
                })}
            </div>

            <div className="flex items-center space-x-1.5 shrink-0">
              {(todayAllActiveTasks.length > 0 || todayCompletedTasks.length > 0) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setTodayPlannerMode('planner')
                      setIsTodayPlannerOpen(true)
                    }}
                    className={`flex items-center space-x-1 px-2.5 py-1 rounded-full border transition-all cursor-pointer text-[11px] shrink-0 ${
                      todayEstimatedMinutes > 240
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-600 dark:text-amber-300 font-semibold'
                        : 'ytm-pill-btn'
                    }`}
                    title="AI 晨间精力排期与削峰顺延"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>{todayEstimatedMinutes > 240 ? 'AI 削峰排期' : 'AI 排期'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTodayPlannerMode('shutdown')
                      setIsTodayPlannerOpen(true)
                    }}
                    className="ytm-pill-btn flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] shrink-0 cursor-pointer"
                    title="AI 晚间收工复盘仪式"
                  >
                    <Moon className="w-3 h-3" />
                    <span className="hidden sm:inline">晚间复盘</span>
                  </button>
                </>
              )}

              {layoutMode === 'list' && (
                <button
                  type="button"
                  onClick={handleToggleCompact}
                  className={`flex items-center space-x-1 px-2.5 py-1 rounded-full border transition-all cursor-pointer text-[11px] shrink-0 ${
                    isCompactView
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-[#030303] border-transparent font-semibold'
                      : 'ytm-pill-btn'
                  }`}
                  title={isCompactView ? '切换为标准卡片视图' : '切换为紧凑单行视图'}
                >
                  {isCompactView ? <AlignJustify className="w-3 h-3" /> : <LayoutList className="w-3 h-3" />}
                  <span>{isCompactView ? '紧凑' : '标准'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Inbox 轻量控制条：AI 一键分诊清理 */}
        {currentView === 'inbox' && inboxCount > 0 && (
          <div className="px-5 pt-0.5 pb-2 flex items-center justify-between gap-2 no-drag select-none">
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              待整理共 <b className="font-mono text-slate-900 dark:text-white">{inboxCount}</b> 项未排期事项
            </span>
            <button
              type="button"
              onClick={() => setIsInboxTriageOpen(true)}
              className="ytm-pill-btn px-3 py-1 rounded-full text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>AI 智能分诊</span>
            </button>
          </div>
        )}

        {/* 单一通知槽（互斥显示：逾期提醒优先于待整理引导，避免多层横幅挤压首屏任务） */}
        {currentView === 'today' && overdueTasks.length > 0 ? (
          <div className="mx-6 mb-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2 no-drag">
            <div className="flex items-center space-x-2 text-xs text-amber-700 dark:text-amber-300 min-w-0">
              <Sun className="w-4 h-4 shrink-0" />
              <span className="truncate">
                有 <strong>{overdueTasks.length}</strong> 项过往排期仍未完成，是否顺延到今天处理？
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleDeferOverdueToToday(overdueTasks)}
              className="ytm-pill-btn px-3 py-1 text-xs font-semibold rounded-full shrink-0 cursor-pointer"
            >
              一键顺延到今天
            </button>
          </div>
        ) : currentView === 'today' && !isGreetingDismissed && todayCount < 3 && inboxCount > 0 ? (
          <div className="mx-6 mb-2 p-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.09] backdrop-blur-md flex items-center justify-between no-drag">
            <div className="flex items-center space-x-2 text-xs text-slate-700 dark:text-white/80 min-w-0 pr-2">
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">
                {new Date().getHours() < 12 ? '早晨好！' : new Date().getHours() < 18 ? '下午好！' : '晚上好！'}
                「待整理」中还有 <b>{inboxCount}</b> 项未定日期事项，挑选几项安排到今天？
              </span>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                onClick={() => setCurrentView('inbox')}
                className="ytm-pill-btn px-3 py-1 text-xs font-semibold rounded-full flex items-center space-x-1 cursor-pointer"
              >
                <span>前往挑选</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <button
                onClick={() => {
                  setIsGreetingDismissed(true)
                  sessionStorage.setItem('taskflow_greeting_dismissed', 'true')
                }}
                className="p-1 rounded-full text-slate-400 dark:text-white/50 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                title="关闭提示"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        {/* Dynamic Views Rendering */}
        {currentView === 'invest' ? (
          <div className="flex-1 overflow-y-auto px-5 pt-2">
            <InvestView
              records={investRecords}
              riskConfig={investRiskConfig}
              todayStr={todayDateStr}
              cryptoAccounts={cryptoAccounts}
              isSyncingCrypto={isSyncingAllCrypto}
              onUpdateRiskConfig={setInvestRiskConfig}
              onOpenLogModal={(record, dateStr) => {
                setEditingInvestRecord(record || null)
                setActiveInvestTask(null)
                setInvestInitialDate(dateStr || todayDateStr)
                setIsInvestLogModalOpen(true)
              }}
              onDeleteRecord={handleDeleteInvestRecord}
              onCreateTodayReviewTask={handleCreateTodayInvestReviewTask}
              onOpenCryptoModal={() => setIsCryptoModalOpen(true)}
              onSyncAllCrypto={() => handleSyncAllCrypto(false)}
            />
          </div>
        ) : currentView === 'running' ? (
          <RunningView
            tasks={tasks}
            runningPlans={runningPlans}
            weeklyGoalKm={weeklyGoalKm}
            onUpdateWeeklyGoalKm={setWeeklyGoalKm}
            onOpenLogModal={(runTask) => {
              setActiveRunningTask(runTask || null)
              setIsRunningLogModalOpen(true)
            }}
            onOpenAIPlanModal={() => setIsAIRunningPlanOpen(true)}
            onRescheduleRuns={handleRescheduleRunningTasks}
            onGeneratePlanTasks={handleGenerateRunningPlanTasks}
            onToggleToday={handleToggleToday}
            onStartTimer={handleToggleTimer}
            onDeleteTask={handleDeleteTask}
          />
        ) : currentView === 'reading' ? (
          <ReadingView
            books={books}
            plans={readingPlans}
            tasks={tasks}
            searchQuery={searchQuery}
            onClearSearchQuery={() => setSearchQuery('')}
            onOpenCreatePlan={(initialBook) => {
              setEditingBookForPlan(initialBook || null)
              setIsReadingPlanModalOpen(true)
            }}
            onSaveBookOnly={handleSaveBookOnly}
            onUpdateBook={handleSaveBookOnly}
            onDeletePlan={handleDeleteReadingPlan}
            onDeleteBook={handleDeleteBook}
            onOpenNotesModal={(book, plan) => {
              setActiveNotesBook({ book, plan })
            }}
            onUpdateScheduleDate={handleUpdateScheduleDate}
            onToggleTodayFromSchedule={handleToggleTodayFromSchedule}
            onUploadBookToCloud={handleUploadBookToCloud}
            onStartReading={(book, plan) => setActiveReadingSession({ book, plan: plan || null })}
          />
        ) : currentView === 'analytics' ? (
          <AnalyticsView
            tasks={tasks}
            projects={projects}
            books={books}
            readingPlans={readingPlans}
            enabledModules={enabledModules}
            moduleContext={moduleContext}
            onOpenAIReport={() => setIsAIReportOpen(true)}
            onDeleteTask={handleDeleteTask}
            onRestoreTask={handleRestoreTask}
          />
        ) : currentView === 'completed' ? (
          <CompletedArchiveView
            completedTasks={completedTasks}
            onDeleteTask={handleDeleteTask}
            onRestoreTask={handleRestoreTask}
            onOpenAIReport={() => setIsAIReportOpen(true)}
          />
        ) : layoutMode === 'calendar' ? (
          <CalendarView
            tasks={tasks}
            projects={projects}
            enabledModules={enabledModules}
            onSelectDateTask={(dateStr) => {
              setEditingTask(null)
              setTargetDateForNewTask(dateStr)
              setIsTaskModalOpen(true)
            }}
            onToggleComplete={handleToggleComplete}
            onEditTask={(task) => {
              setEditingTask(task)
              setIsTaskModalOpen(true)
            }}
            onOpenRunningLog={(task) => {
              setActiveRunningTask(task)
              setIsRunningLogModalOpen(true)
            }}
            onOpenReadingProgress={(task) => setActiveProgressTask(task)}
            onRescheduleTask={(task, newDate) => handleScheduleTaskDate(task, newDate)}
            onMonthChange={(year, month) => loadCalendarMonthTasksScoped(year, month)}
          />
        ) : layoutMode === 'kanban' ? (
          <KanbanView
            tasks={filteredTasks}
            isTodayView={currentView === 'today'}
            onToggleComplete={handleToggleComplete}
            onToggleToday={handleToggleToday}
            onDelete={handleDeleteTask}
            onEdit={(task) => {
              setEditingTask(task)
              setIsTaskModalOpen(true)
            }}
            onToggleTimer={handleToggleTimer}
            activeTimerTaskId={activeTimerTask?.id}
            onNewTask={() => {
              setEditingTask(null)
              setTargetDateForNewTask(undefined)
              setIsTaskModalOpen(true)
            }}
            onUpdateTaskStatus={handleUpdateTaskStatus}
            onToggleSubTask={handleToggleSubTask}
            onUpdateSubTask={handleUpdateSubTask}
            onDeleteSubTask={handleDeleteSubTask}
            onAddSubTask={handleAddSubTask}
          />
        ) : layoutMode === 'matrix' ? (
          <MatrixView
            tasks={filteredTasks}
            onToggleComplete={handleToggleComplete}
            onToggleToday={handleToggleToday}
            onDelete={handleDeleteTask}
            onEdit={(task) => {
              setEditingTask(task)
              setIsTaskModalOpen(true)
            }}
            onToggleTimer={handleToggleTimer}
            activeTimerTaskId={activeTimerTask?.id}
            onToggleSubTask={handleToggleSubTask}
            onUpdateSubTask={handleUpdateSubTask}
            onDeleteSubTask={handleDeleteSubTask}
            onAddSubTask={handleAddSubTask}
          />
        ) : currentView === 'project' && selectedProjectId && projects.some((p) => p.id === selectedProjectId) ? (
          <div
            key={`project-detail-${selectedProjectId}`}
            className="flex-1 px-5 py-3 overflow-y-auto overflow-x-hidden min-w-0"
          >
            <ProjectDetailView
              project={projects.find((p) => p.id === selectedProjectId)!}
              tasks={tasks}
              isCompact={false}
              enabledModules={enabledModules}
              moduleContext={moduleContext}
              activeTimerTaskId={activeTimerTask?.id}
              onQuickAddStep={handleQuickAddProjectStep}
              onOpenNewTaskModal={(projId, secName) => {
                setEditingTask(null)
                setSelectedProjectId(projId)
                setTargetDateForNewTask(undefined)
                setTaskModalDefaultSectionName(secName)
                setIsTaskModalOpen(true)
              }}
              onOpenAIBreakdown={() => setIsSmartBreakdownOpen(true)}
              onEditProject={(proj) => {
                setEditingInitiative(proj)
                setIsInitiativeModalOpen(true)
              }}
              onToggleCompleteProject={handleToggleCompleteInitiative}
              onDeleteProject={handleDeleteInitiative}
              onAddSection={handleAddProjectSection}
              onToggleComplete={handleToggleComplete}
              onDeleteTask={handleDeleteTask}
              onEditTask={(task) => {
                setEditingTask(task)
                setTaskModalDefaultSectionName(undefined)
                setIsTaskModalOpen(true)
              }}
              onToggleTimer={handleToggleTimer}
              onToggleToday={handleToggleToday}
              onDeferToTomorrow={handleDeferToTomorrow}
              onScheduleDate={handleScheduleTaskDate}
              onOpenReadingProgress={moduleContext.openReadingProgress}
              onOpenReader={handleOpenReaderFromTask}
              onOpenRunningLog={moduleContext.openRunningLog}
              onToggleSubTask={handleToggleSubTask}
              onUpdateSubTask={handleUpdateSubTask}
              onDeleteSubTask={handleDeleteSubTask}
              onAddSubTask={handleAddSubTask}
            />
          </div>
        ) : (
          /* Default List Layout */
          <div
            key={`${currentView}-${selectedProjectId || ''}-${todayDomainFilter}`}
            className="flex-1 px-5 py-2.5 overflow-y-auto overflow-x-hidden space-y-3 min-w-0 animate-apple-content-in"
          >
            {/* Inline Zero-Friction Quick Capture Bar */}
            {(currentView === 'today' || currentView === 'inbox' || currentView === 'project') && (
              <form
                onSubmit={handleQuickAddTask}
                className="flex items-center space-x-2.5 px-4 py-2 rounded-full ytm-surface focus-within:border-black/20 dark:focus-within:border-white/25 transition-all no-drag flex-wrap gap-y-1.5"
              >
                <Plus className="w-4 h-4 text-emerald-500 shrink-0" />
                <input
                  type="text"
                  value={quickAddTitle}
                  onChange={(e) => setQuickAddTitle(e.target.value)}
                  placeholder={
                    currentView === 'inbox'
                      ? '随手记入待整理（支持 30m · 明天 · !1），Enter 保存'
                      : currentView === 'today'
                      ? '快速添加今日任务（支持 45m · !1 · 明天），Enter 入列'
                      : '快速新增任务，Enter 立即保存'
                  }
                  className="flex-1 min-w-[160px] bg-transparent border-none text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/40 focus:outline-none"
                />
                {parsedQuickPreview && parsedQuickPreview.chips.length > 0 && (
                  <div className="flex items-center space-x-1.5 shrink-0">
                    {parsedQuickPreview.chips.map((c) => (
                      <span
                        key={c.key}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          c.tone === 'rose'
                            ? 'bg-rose-500/15 text-rose-500 dark:text-rose-300'
                            : c.tone === 'amber'
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                            : c.tone === 'sky'
                            ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        }`}
                      >
                        {c.label}
                      </span>
                    ))}
                  </div>
                )}
                {quickAddTitle.trim() && (
                  <button
                    type="submit"
                    className="ytm-cta-primary px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    回车添加
                  </button>
                )}
              </form>
            )}

            {filteredTasks.length === 0 ? (
              !searchQuery.trim() &&
              (currentView === 'today' || currentView === 'inbox') &&
              tasks.filter((t) => !t.is_deleted).length === 0 &&
              !isOnboardingDismissed ? (
                /* 首次无数据流程教育引导卡（零弹窗轰炸、一键体验闭环） */
                <div className="my-4 p-6 rounded-3xl ytm-surface space-y-5 max-w-2xl mx-auto">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-300 text-[11px] font-semibold">
                        轻盈心流上手引导
                      </span>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-2">
                        3 步把灵感变成今天完成的事
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOnboardingDismissed(true)
                        localStorage.setItem('taskflow_onboarding_dismissed', 'true')
                      }}
                      className="text-xs text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                    >
                      收起 ✕
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left">
                    <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.08] space-y-1.5">
                      <span className="inline-flex w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-500 dark:text-emerald-300 items-center justify-center text-xs font-bold">
                        1
                      </span>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">先记入「待整理」</div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                        随时按回车记下想法，不必急着想好哪天做。
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.08] space-y-1.5">
                      <span className="inline-flex w-6 h-6 rounded-lg bg-amber-500/20 text-amber-500 dark:text-amber-300 items-center justify-center text-xs font-bold">
                        2
                      </span>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">挑选进「今天」</div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                        点击「今天」或直接拖到左侧今天图标，看清今日总负荷。
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.08] space-y-1.5">
                      <span className="inline-flex w-6 h-6 rounded-lg bg-sky-500/20 text-sky-500 dark:text-sky-300 items-center justify-center text-xs font-bold">
                        3
                      </span>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">圆圈打勾或专注</div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
                        点击任务最左侧圆圈直接完成，或点「专注」进入全屏计时。
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.08]">
                    <span className="text-[11px] text-slate-400 dark:text-zinc-500">
                      小提示：在输入框末尾加 “30m” “明天” “!1” 可自动识别参数
                    </span>
                    <button
                      type="button"
                      onClick={handleSeedSampleTasks}
                      className="ytm-cta-primary px-4 py-2 rounded-full text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>导入 3 条示例任务体验</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-14 text-center space-y-3">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.10] flex items-center justify-center text-slate-600 dark:text-white/75">
                    {searchQuery.trim() ? (
                      <Search className="w-5 h-5 text-emerald-500" />
                    ) : currentView === 'inbox' ? (
                      <Inbox className="w-6 h-6 text-emerald-500" />
                    ) : (
                      <Sun className="w-6 h-6 text-amber-400" />
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-white/60 font-medium">
                    {searchQuery.trim()
                      ? `在当前视图未找到包含「${searchQuery.trim()}」的待办任务`
                      : currentView === 'today'
                      ? '今日待办已清空，可通过上方极速输入框添加或从「待整理」挑入'
                      : currentView === 'inbox'
                      ? '「待整理」已清空（Inbox Zero），未设日期的灵感随时记在这里'
                      : currentView === 'upcoming'
                      ? '未来暂无已设定日期的排期任务，点击日历网格即可安排'
                      : '当前视图暂无相关任务'}
                  </p>
                  {searchQuery.trim() ? (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="ytm-pill-btn px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>清除搜索关键词</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setEditingTask(null)
                        setTargetDateForNewTask(undefined)
                        setIsTaskModalOpen(true)
                      }}
                      className="ytm-pill-btn px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center space-x-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>新建完整详情任务</span>
                    </button>
                  )}
                </div>
              )
            ) : currentView === 'today' && todayDomainFilter === 'all' && !hasMultiWeekStructure ? (
              (() => {
                const daytimeTasks = displayedTasks.filter(
                  (t) => !t.task_type || t.task_type === 'normal'
                )
                const eveningTasks = displayedTasks.filter(
                  (t) => t.task_type === 'reading' || t.task_type === 'running'
                )
                if (eveningTasks.length === 0) {
                  return (
                    <WeekGroupedList
                      tasks={displayedTasks}
                      searchQuery={searchQuery}
                      viewContext={currentView}
                      enabledModules={enabledModules}
                      moduleContext={moduleContext}
                      onToggleComplete={handleToggleComplete}
                      onToggleToday={handleToggleToday}
                      onDeferToTomorrow={handleDeferToTomorrow}
                      onScheduleDate={handleScheduleTaskDate}
                      onDelete={handleDeleteTask}
                      onEdit={(task) => {
                        setEditingTask(task)
                        setIsTaskModalOpen(true)
                      }}
                      onToggleTimer={handleToggleTimer}
                      activeTimerTaskId={activeTimerTask?.id}
                      onOpenReadingProgress={(task) => setActiveProgressTask(task)}
                      onOpenReader={handleOpenReaderFromTask}
                      onOpenRunningLog={(task) => {
                        setActiveRunningTask(task)
                        setIsRunningLogModalOpen(true)
                      }}
                      onToggleSubTask={handleToggleSubTask}
                      onUpdateSubTask={handleUpdateSubTask}
                      onDeleteSubTask={handleDeleteSubTask}
                      onAddSubTask={handleAddSubTask}
                      isCompact={isCompactView}
                      onToggleCompact={handleToggleCompact}
                      hideToolbarDensity={currentView === 'today'}
                    />
                  )
                }
                return (
                  <div className="space-y-5">
                    {daytimeTasks.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs font-bold text-slate-700 dark:text-zinc-200 flex items-center space-x-1.5">
                            <span>⚡ 日间推进 · 核心工作</span>
                            <span className="font-mono text-[11px] opacity-60">({daytimeTasks.length})</span>
                          </span>
                        </div>
                        <WeekGroupedList
                          tasks={daytimeTasks}
                          searchQuery={searchQuery}
                          viewContext={currentView}
                          enabledModules={enabledModules}
                          moduleContext={moduleContext}
                          onToggleComplete={handleToggleComplete}
                          onToggleToday={handleToggleToday}
                          onDeferToTomorrow={handleDeferToTomorrow}
                          onScheduleDate={handleScheduleTaskDate}
                          onDelete={handleDeleteTask}
                          onEdit={(task) => {
                            setEditingTask(task)
                            setIsTaskModalOpen(true)
                          }}
                          onToggleTimer={handleToggleTimer}
                          activeTimerTaskId={activeTimerTask?.id}
                          onOpenReadingProgress={(task) => setActiveProgressTask(task)}
                          onOpenReader={handleOpenReaderFromTask}
                          onOpenRunningLog={(task) => {
                            setActiveRunningTask(task)
                            setIsRunningLogModalOpen(true)
                          }}
                          onToggleSubTask={handleToggleSubTask}
                          onUpdateSubTask={handleUpdateSubTask}
                          onDeleteSubTask={handleDeleteSubTask}
                          onAddSubTask={handleAddSubTask}
                          isCompact={isCompactView}
                          onToggleCompact={handleToggleCompact}
                          hideToolbarDensity
                        />
                      </div>
                    )}

                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-xs font-bold text-indigo-500 dark:text-indigo-300 flex items-center space-x-1.5">
                          <span>🌙 今晚节律 · 阅读与体能</span>
                          <span className="font-mono text-[11px] opacity-70">({eveningTasks.length})</span>
                        </span>
                      </div>
                      <WeekGroupedList
                        tasks={eveningTasks}
                        searchQuery={searchQuery}
                        viewContext={currentView}
                        enabledModules={enabledModules}
                        moduleContext={moduleContext}
                        onToggleComplete={handleToggleComplete}
                        onToggleToday={handleToggleToday}
                        onDeferToTomorrow={handleDeferToTomorrow}
                        onScheduleDate={handleScheduleTaskDate}
                        onDelete={handleDeleteTask}
                        onEdit={(task) => {
                          setEditingTask(task)
                          setIsTaskModalOpen(true)
                        }}
                        onToggleTimer={handleToggleTimer}
                        activeTimerTaskId={activeTimerTask?.id}
                        onOpenReadingProgress={(task) => setActiveProgressTask(task)}
                        onOpenReader={handleOpenReaderFromTask}
                        onOpenRunningLog={(task) => {
                          setActiveRunningTask(task)
                          setIsRunningLogModalOpen(true)
                        }}
                        onToggleSubTask={handleToggleSubTask}
                        onUpdateSubTask={handleUpdateSubTask}
                        onDeleteSubTask={handleDeleteSubTask}
                        onAddSubTask={handleAddSubTask}
                        isCompact={isCompactView}
                        onToggleCompact={handleToggleCompact}
                        hideToolbarDensity
                      />
                    </div>
                  </div>
                )
              })()
            ) : (
              <>
                <WeekGroupedList
                  tasks={hasMultiWeekStructure ? filteredTasks : displayedTasks}
                  searchQuery={searchQuery}
                  viewContext={currentView}
                  enabledModules={enabledModules}
                  moduleContext={moduleContext}
                  onToggleComplete={handleToggleComplete}
                  onToggleToday={handleToggleToday}
                  onDeferToTomorrow={handleDeferToTomorrow}
                  onScheduleDate={handleScheduleTaskDate}
                  onDelete={handleDeleteTask}
                  onEdit={(task) => {
                    setEditingTask(task)
                    setIsTaskModalOpen(true)
                  }}
                  onToggleTimer={handleToggleTimer}
                  activeTimerTaskId={activeTimerTask?.id}
                  onOpenReadingProgress={(task) => setActiveProgressTask(task)}
                  onOpenReader={handleOpenReaderFromTask}
                  onOpenRunningLog={(task) => {
                    setActiveRunningTask(task)
                    setIsRunningLogModalOpen(true)
                  }}
                  onToggleSubTask={handleToggleSubTask}
                  onUpdateSubTask={handleUpdateSubTask}
                  onDeleteSubTask={handleDeleteSubTask}
                  onAddSubTask={handleAddSubTask}
                  isCompact={isCompactView}
                  onToggleCompact={handleToggleCompact}
                  hideToolbarDensity={currentView === 'today'}
                />

                {/* Inbox 收集箱分页控制栏 */}
                {currentView === 'inbox' && !hasMultiWeekStructure && effectiveInboxTotal > inboxPageSize && (
                  <div className="flex items-center justify-between px-3 py-3 mt-4 border-t border-black/5 dark:border-white/10 text-xs text-slate-500 dark:text-white/55">
                    <div className="flex items-center space-x-1.5">
                      <span>共 <strong className="text-slate-700 dark:text-white font-semibold">{effectiveInboxTotal}</strong> 项收集箱待办</span>
                      <span>•</span>
                      <span>第 <strong className="text-emerald-500 font-semibold">{inboxPage}</strong> / {totalInboxPages} 页</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setInboxPage((p) => Math.max(1, p - 1))}
                        disabled={inboxPage <= 1}
                        className="px-2.5 py-1 rounded-full ytm-pill-btn disabled:opacity-40 disabled:cursor-not-allowed font-medium flex items-center space-x-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>上一页</span>
                      </button>
                      <button
                        onClick={() => setInboxPage((p) => Math.min(totalInboxPages, p + 1))}
                        disabled={inboxPage >= totalInboxPages}
                        className="px-2.5 py-1 rounded-full ytm-pill-btn disabled:opacity-40 disabled:cursor-not-allowed font-medium flex items-center space-x-1 cursor-pointer"
                      >
                        <span>下一页</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* 今日已完成折叠复盘条（保持「今天」纯净聚焦，提供完成正反馈与误勾撤销） */}
            {currentView === 'today' && todayCompletedTasks.length > 0 && (
              <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.07] space-y-2.5 select-none">
                <button
                  type="button"
                  onClick={() => setIsTodayDoneExpanded((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] hover:bg-black/[0.05] dark:hover:bg-white/[0.07] text-xs font-semibold text-slate-600 dark:text-white/70 cursor-pointer transition-colors"
                >
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>今日已完成 ({todayCompletedTasks.length})</span>
                  </div>
                  {isTodayDoneExpanded ? (
                    <ChevronDown className="w-4 h-4 opacity-70" />
                  ) : (
                    <ChevronRight className="w-4 h-4 opacity-70" />
                  )}
                </button>

                {isTodayDoneExpanded && (
                  <div className="space-y-1.5 pl-1">
                    {todayCompletedTasks.map((ct) => (
                      <div
                        key={ct.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl ytm-surface text-xs"
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span className="truncate line-through text-slate-500 dark:text-white/50">
                            {ct.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(ct)}
                          className="ytm-pill-btn px-2.5 py-0.5 rounded-full text-[11px] font-medium flex items-center space-x-1 shrink-0 cursor-pointer"
                          title="取消完成，退回今天待办"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>撤销</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals & Command Overlay */}
      <TaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false)
          setTaskModalDefaultSectionName(undefined)
        }}
        onSave={handleSaveTask}
        editingTask={editingTask}
        projects={projects}
        defaultIsToday={currentView === 'today'}
        defaultDueDate={targetDateForNewTask}
        defaultProjectId={selectedProjectId}
        defaultSectionName={taskModalDefaultSectionName}
        onOpenAISettings={() => {
          setUserProfileTab('ai')
          setIsUserProfileModalOpen(true)
        }}
        onOpenSmartBreakdown={() => setIsSmartBreakdownOpen(true)}
      />

      <InitiativeModal
        isOpen={isInitiativeModalOpen}
        editingProject={editingInitiative}
        onClose={() => {
          setIsInitiativeModalOpen(false)
          setEditingInitiative(null)
        }}
        onSave={handleSaveInitiative}
      />

      <SmartBreakdownModal
        isOpen={isSmartBreakdownOpen}
        onClose={() => setIsSmartBreakdownOpen(false)}
        projects={projects}
        defaultProjectId={currentView === 'project' ? selectedProjectId : undefined}
        onCreateInitiative={handleCreateInitiativeFromAI}
        onBatchAddTasks={handleBatchAddTasks}
      />

      <AIReportModal
        isOpen={isAIReportOpen}
        onClose={() => setIsAIReportOpen(false)}
        completedTasks={completedTasks}
        onOpenAISettings={() => {
          setIsAIReportOpen(false)
          setUserProfileTab('ai')
          setIsUserProfileModalOpen(true)
        }}
      />

      {isReadingPlanModalOpen && (
        <ReadingPlanModal
          key={editingBookForPlan ? `plan_${editingBookForPlan.id}` : `new_plan_${Date.now()}`}
          isOpen={isReadingPlanModalOpen}
          onClose={() => {
            setIsReadingPlanModalOpen(false)
            setEditingBookForPlan(null)
          }}
          initialBook={editingBookForPlan}
          onPlanCreated={handlePlanCreated}
          onSaveBookOnly={handleSaveBookOnly}
        />
      )}

      {activeProgressTask && (
        <ReadingProgressModal
          isOpen={!!activeProgressTask}
          onClose={() => setActiveProgressTask(null)}
          task={activeProgressTask}
          onSaveProgress={handleSaveReadingProgress}
        />
      )}

      {activeNotesBook && (
        <BookNotesModal
          isOpen={!!activeNotesBook}
          onClose={() => setActiveNotesBook(null)}
          book={activeNotesBook.book}
          plan={activeNotesBook.plan}
          tasks={tasks}
          onSaveNotes={handleSaveBookNotes}
        />
      )}

      {activeReadingSession && (
        <BookReaderModal
          isOpen={!!activeReadingSession}
          onClose={() => setActiveReadingSession(null)}
          book={activeReadingSession.book}
          associatedPlan={activeReadingSession.plan}
          onUpdateProgress={handleReaderProgressUpdate}
          onUpdateBook={handleSaveBookOnly}
        />
      )}

      {activeNotesBook && (
        <BookNotesModal
          isOpen={!!activeNotesBook}
          onClose={() => setActiveNotesBook(null)}
          book={activeNotesBook.book}
          plan={activeNotesBook.plan}
          tasks={tasks}
          onSaveNotes={handleSaveBookNotes}
        />
      )}

      {activeReadingSession && (
        <BookReaderModal
          isOpen={!!activeReadingSession}
          onClose={() => setActiveReadingSession(null)}
          book={activeReadingSession.book}
          associatedPlan={activeReadingSession.plan}
          onUpdateProgress={handleReaderProgressUpdate}
          onUpdateBook={handleSaveBookOnly}
        />
      )}

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        tasks={tasks}
        enabledModules={enabledModules}
        moduleContext={moduleContext}
        onSelectTask={(task) => {
          if (task.task_type === 'running') {
            setActiveRunningTask(task)
            setIsRunningLogModalOpen(true)
          } else {
            setEditingTask(task)
            setIsTaskModalOpen(true)
          }
        }}
        onSelectView={(view) => {
          setCurrentView(view)
          const targetAvailable = allowedLayoutsByView[view] || []
          if (view === 'upcoming' && targetAvailable.length > 0) {
            setLayoutMode(targetAvailable[0])
          } else if (targetAvailable.length > 0 && !targetAvailable.includes(layoutMode)) {
            setLayoutMode(targetAvailable[0])
          }
        }}
        onNewTask={() => {
          setEditingTask(null)
          setTargetDateForNewTask(undefined)
          setIsTaskModalOpen(true)
        }}
        onQuickCreateTask={async (rawInput) => {
          const parsed = parseQuickTaskInput(rawInput)
          const now = new Date().toISOString()
          const todayStr = getTodayDateStr()
          const defaultIsToday = currentView === 'today'
          const finalIsToday = parsed.isToday !== undefined ? parsed.isToday : defaultIsToday
          const finalDueDate =
            parsed.dueDate !== undefined ? parsed.dueDate : finalIsToday ? todayStr : ''
          const payload: Partial<Task> = {
            title: parsed.cleanTitle,
            priority: parsed.priority,
            project_id: selectedProjectId || projects[0]?.id || 'work',
            estimated_minutes: parsed.estimatedMinutes,
            actual_minutes: 0,
            due_date: finalDueDate,
            is_today: finalIsToday,
            status: 'todo',
            task_type: 'normal',
            updated_at: now,
          }
          if (window.electronAPI) {
            const created = await window.electronAPI.addTask(payload)
            if (created) {
              setTasks((prev) => [created, ...prev])
              cloudAddTask(created)
            }
          } else {
            const id =
              typeof crypto !== 'undefined' && crypto.randomUUID
                ? crypto.randomUUID()
                : `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
            const newTask: Task = {
              id,
              title: parsed.cleanTitle,
              priority: parsed.priority,
              project_id: payload.project_id || 'work',
              estimated_minutes: parsed.estimatedMinutes,
              actual_minutes: 0,
              due_date: finalDueDate,
              is_today: finalIsToday,
              status: 'todo',
              created_at: now,
              updated_at: now,
              task_type: 'normal',
            }
            setTasks((prev) => [newTask, ...prev])
            cloudAddTask(newTask)
          }
          showUndoToast(`已创建任务「${parsed.cleanTitle}」`)
        }}
        onOpenAIReport={() => setIsAIReportOpen(true)}
        onOpenSmartBreakdown={() => setIsSmartBreakdownOpen(true)}
        onOpenModuleStore={() => setIsModuleStoreOpen(true)}
        onOpenRunningLog={() => {
          setActiveRunningTask(null)
          setIsRunningLogModalOpen(true)
        }}
      />

      <UserProfileModal
        isOpen={isUserProfileModalOpen}
        onClose={() => setIsUserProfileModalOpen(false)}
        initialTab={userProfileTab}
        userProfile={userProfile}
        tasks={tasks}
        theme={theme}
        onThemeChange={(newTheme) => setTheme(newTheme)}
        onSaveProfile={handleSaveProfile}
        onAuthStateChange={(u) => setCloudUser(u)}
        onTriggerSync={handleManualSync}
        syncConfig={syncConfig}
        onUpdateSyncConfig={handleUpdateSyncConfig}
        onTriggerLocalFolderSync={handleTriggerLocalFolderSync}
        onMergeSnapshot={handleMergeSnapshot}
        buildCurrentSnapshotData={buildCurrentSnapshotData}
        onTasksSynced={(mergedTasks) => {
          setTasks(mergedTasks)
          if (window.electronAPI?.replaceTasks) {
            window.electronAPI.replaceTasks(mergedTasks)
          } else {
            mergedTasks.forEach((t) => {
              window.electronAPI?.updateTask(t.id, t)
            })
          }
        }}
      />

      <ModuleStoreModal
        isOpen={isModuleStoreOpen}
        onClose={() => setIsModuleStoreOpen(false)}
        enabledModules={enabledModules}
        moduleContext={moduleContext}
        onToggleModule={handleToggleModule}
        onApplyPreset={(modules) => setEnabledModules(modules)}
        onNavigateToView={(view) => setCurrentView(view)}
        tasks={tasks}
        books={books}
        readingPlans={readingPlans}
        runningPlans={runningPlans}
        onImportBackup={handleImportBackup}
        onOpenCloudConfig={() => {
          setUserProfileTab('sync')
          setIsUserProfileModalOpen(true)
        }}
      />

      <RunningLogModal
        isOpen={isRunningLogModalOpen}
        onClose={() => {
          setIsRunningLogModalOpen(false)
          setActiveRunningTask(null)
        }}
        task={activeRunningTask}
        onSaveRunningTask={handleSaveRunningTask}
      />

      <AIRunningPlanModal
        isOpen={isAIRunningPlanOpen}
        onClose={() => setIsAIRunningPlanOpen(false)}
        tasks={tasks}
        onConfirmPlan={handleConfirmAIRunningPlan}
      />

      <InvestLogModal
        isOpen={isInvestLogModalOpen}
        onClose={() => {
          setIsInvestLogModalOpen(false)
          setEditingInvestRecord(null)
          setActiveInvestTask(null)
        }}
        editingRecord={editingInvestRecord}
        linkedTask={activeInvestTask}
        initialDate={investInitialDate}
        defaultCurrency={investRiskConfig.default_currency}
        dailyLossLimit={investRiskConfig.daily_loss_limit}
        onSaveRecord={handleSaveInvestRecord}
      />

      <CryptoApiModal
        isOpen={isCryptoModalOpen}
        onClose={() => setIsCryptoModalOpen(false)}
        accounts={cryptoAccounts}
        isSyncingId={syncingCryptoId}
        onSaveAccount={async (params: {
          exchange: CryptoExchangeId
          label: string
          apiKey: string
          apiSecret: string
          passphrase?: string
        }) => {
          if (!window.electronAPI?.saveCryptoAccount) {
            return { success: false, error: '需在桌面端运行以保存并直连交易所 API' }
          }
          const res = await window.electronAPI.saveCryptoAccount(params)
          if (res.success && res.account) {
            setCryptoAccounts((prev) => [...prev.filter((a) => a.id !== res.account!.id), res.account!])
            if (typeof res.account.lastEquityUsd === 'number') {
              applyCryptoEquitySnapshot(res.account, res.account.lastEquityUsd)
            }
          }
          return res
        }}
        onDeleteAccount={async (id) => {
          await window.electronAPI?.deleteCryptoAccount?.(id)
          setCryptoAccounts((prev) => prev.filter((a) => a.id !== id))
        }}
        onSyncAccount={handleSyncSingleCrypto}
      />

      <TodayAIPlannerModal
        isOpen={isTodayPlannerOpen}
        initialMode={todayPlannerMode}
        onClose={() => setIsTodayPlannerOpen(false)}
        activeTodayTasks={todayAllActiveTasks}
        completedTodayTasks={todayCompletedTasks}
        todayStr={todayDateStr}
        onApplyTodayPlan={(deferUpdates) => {
          if (deferUpdates.length === 0) return
          const map = new Map(deferUpdates.map((d) => [d.taskId, d.newDate]))
          const previousStates = tasks
            .filter((t) => map.has(t.id))
            .map((t) => ({ id: t.id, due_date: t.due_date, is_today: t.is_today }))
          const now = new Date().toISOString()

          setTasks((prev) =>
            prev.map((t) => {
              const newDate = map.get(t.id)
              if (!newDate) return t
              const updated = { ...t, due_date: newDate, is_today: false, updated_at: now }
              window.electronAPI?.updateTask(t.id, { due_date: newDate, is_today: false, updated_at: now })
              cloudUpdateTask(t.id, { due_date: newDate, is_today: false, updated_at: now })
              return updated
            })
          )
          showUndoToast(`已智能顺延 ${deferUpdates.length} 项任务，释放今日专注空间`, () => {
            const prevMap = new Map(previousStates.map((p) => [p.id, p]))
            setTasks((prev) =>
              prev.map((t) => {
                const old = prevMap.get(t.id)
                if (!old) return t
                window.electronAPI?.updateTask(t.id, { due_date: old.due_date, is_today: old.is_today })
                cloudUpdateTask(t.id, { due_date: old.due_date, is_today: old.is_today })
                return { ...t, due_date: old.due_date, is_today: old.is_today }
              })
            )
          })
        }}
        onApplyShutdown={(updates) => {
          const map = new Map(updates.map((u) => [u.taskId, u]))
          const now = new Date().toISOString()
          setTasks((prev) =>
            prev.map((t) => {
              const u = map.get(t.id)
              if (!u || u.disposition === 'keep_today') return t
              const patch =
                u.disposition === 'defer_tomorrow'
                  ? { due_date: u.tomorrowDate, is_today: false, updated_at: now }
                  : { due_date: '', is_today: false, updated_at: now }
              window.electronAPI?.updateTask(t.id, patch)
              cloudUpdateTask(t.id, patch)
              return { ...t, ...patch }
            })
          )
          showUndoToast('已完成今日晚间收工整理，安心休息吧')
        }}
      />

      <InboxTriageModal
        isOpen={isInboxTriageOpen}
        onClose={() => setIsInboxTriageOpen(false)}
        inboxTasks={tasks.filter(
          (t) =>
            !t.is_deleted &&
            t.status !== 'completed' &&
            !t.is_today &&
            (!t.due_date || t.due_date === '') &&
            (!t.task_type || t.task_type === 'normal')
        )}
        projects={projects}
        todayStr={todayDateStr}
        onApplyTriage={(accepted: InboxTriageSuggestion[]) => {
          if (accepted.length === 0) return
          const map = new Map(accepted.map((s) => [s.taskId, s]))
          const now = new Date().toISOString()
          setTasks((prev) =>
            prev.map((t) => {
              const s = map.get(t.id)
              if (!s) return t
              const patch: Partial<Task> = {
                project_id: s.projectId,
                priority: s.priority,
                estimated_minutes: s.estimatedMinutes,
                due_date: s.suggestedDueDate || '',
                is_today: s.isToday,
                updated_at: now,
              }
              window.electronAPI?.updateTask(t.id, patch)
              cloudUpdateTask(t.id, patch)
              return { ...t, ...patch }
            })
          )
          showUndoToast(`已智能分诊并整理 ${accepted.length} 项收集箱任务`)
        }}
      />

      {/* Global Interactive Undo Toast (Agency & Reversibility §16) */}
      {toastState && (
        <div
          onMouseEnter={() => {
            if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
          }}
          onMouseLeave={() => {
            const activeId = toastState.id
            toastTimerRef.current = setTimeout(() => {
              setToastState((cur) => (cur?.id === activeId ? null : cur))
            }, 3500)
          }}
          className="fixed bottom-6 left-1/2 z-50 animate-toast-in ytm-modal px-4 py-2.5 rounded-full flex items-center space-x-3 shadow-2xl border border-black/10 dark:border-white/15 no-drag"
        >
          <span className="text-xs font-medium text-slate-800 dark:text-white whitespace-nowrap">
            {toastState.message}
          </span>
          {toastState.onUndo && (
            <button
              type="button"
              onClick={() => {
                const fn = toastState.onUndo
                setToastState(null)
                fn?.()
              }}
              className="px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-bold flex items-center space-x-1 cursor-pointer apple-press shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>撤销</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToastState(null)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="关闭提示"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  )
}

export default App
