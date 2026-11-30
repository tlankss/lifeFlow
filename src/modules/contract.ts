import React from 'react'
import { Project, Task, Book, ReadingPlan, RunningPlan, InvestRecord, InvestRiskConfig, ModuleId } from '../types'

export type ModuleAccentColor = 'emerald' | 'sky' | 'orange' | 'purple' | 'rose'

export interface ModuleContext {
  tasks: Task[]
  todayStr: string
  projects: Project[]
  books: Book[]
  readingPlans: ReadingPlan[]
  runningPlans: RunningPlan[]
  weeklyGoalKm: number
  investRecords: InvestRecord[]
  investRiskConfig: InvestRiskConfig
  enabledModules: ModuleId[]
  navigate: (view: string, projectId?: string) => void
  toggleTimer: (task: Task) => void
  activeTimerTaskId?: string
  openTaskModal: (task?: Task | null) => void
  openReaderFromTask: (task: Task) => void
  openReadingProgress: (task: Task) => void
  openRunningLog: (task?: Task | null) => void
  openInvestLog: (task?: Task | null, dateStr?: string) => void
  openAIReport: () => void
  openModuleStore: () => void
}

export interface ModuleAnalyticsContribution {
  moduleId: string
  label: string
  subtitle: string
  colorHex: string
  accentTextClass: string
  barClass: string
  minutesInvested: number
  completedCount: number
  totalCount: number
  highlightMetrics: Array<{
    value: string
    label: string
  }>
}

export interface ModuleCommandItem {
  id: string
  group: 'actions' | 'views'
  label: string
  icon: React.ReactNode
  action: () => void
}

/**
 * TaskFlow Module Contract v1.0
 * 任何独立领域模块仅需实现本契约并向 registry 注册一行，即可实现热插拔与拆卸降级。
 */
export interface TaskFlowModuleDefinition {
  id: ModuleId
  version: string
  meta: {
    name: string
    badge: string
    tagline: string
    description: string
    accentColor: ModuleAccentColor
    accentText: string
    accentBorder: string
    icon: React.ReactNode
    features: string[]
    getStatsSummary: (ctx: ModuleContext) => string
  }
  navigation: {
    label: string
    icon: (isActive: boolean) => React.ReactNode
    getSidebarBadge?: (ctx: ModuleContext) => string | number | null
    todayFilterLabel?: string
    collageSubtitle?: (ctx: ModuleContext) => string
  }
  taskIntegration?: {
    matchTaskType: string
    formatSubtitle?: (task: Task, displayEstimatedMinutes: number) => string[]
    renderRowActions?: (task: Task, ctx: ModuleContext) => React.ReactNode
    calendarStyle?: {
      pillClass: string
      icon: React.ReactNode
      getRightTag?: (task: Task) => string | null
    }
  }
  getAnalyticsContribution?: (ctx: ModuleContext) => ModuleAnalyticsContribution
  getCommandItems?: (ctx: ModuleContext) => ModuleCommandItem[]
  backup?: {
    storageNamespace: string
    exportData: () => Record<string, unknown>
    importData: (payload: Record<string, unknown>) => void
  }
  onEnable?: () => void
  onDisable?: () => void
}
