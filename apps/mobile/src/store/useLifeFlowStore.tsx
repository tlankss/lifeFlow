import React, { createContext, useContext, useEffect, useState } from 'react'
import { useWindowDimensions } from 'react-native'
import * as Haptics from 'expo-haptics'
import {
  createDefaultInvestRiskConfig,
  parseQuickTaskInput,
  type Book,
  type InvestRecord,
  type InvestRiskConfig,
  type Project,
  type RunningPlan,
  type Task,
} from '@lifeflow/core'
import { mobileStorage } from '../services/storage'
import {
  syncMobileInvestRecords,
  syncMobileProjects,
  syncMobileRunningPlans,
} from '../services/supabase'

const KEYS = {
  tasks: 'lifeflow_mobile_tasks',
  projects: 'lifeflow_mobile_projects',
  investRecords: 'lifeflow_mobile_invest_records',
  runningPlans: 'lifeflow_mobile_running_plans',
  books: 'lifeflow_mobile_books',
  lastSync: 'lifeflow_mobile_last_sync',
}

const DEFAULT_PROJECTS: Project[] = [
  { id: 'work', name: '工作项目', color: '#3B82F6', kind: 'area', status: 'active' },
  { id: 'meeting', name: '会议沟通', color: '#F59E0B', kind: 'area', status: 'active' },
  { id: 'personal', name: '个人成长', color: '#10B981', kind: 'area', status: 'active' },
]

interface LifeFlowMobileContextValue {
  isTablet: boolean
  tasks: Task[]
  projects: Project[]
  investRecords: InvestRecord[]
  investRiskConfig: InvestRiskConfig
  runningPlans: RunningPlan[]
  books: Book[]
  isSyncing: boolean
  quickAddTodayTask: (rawInput: string, projectId?: string) => Promise<void>
  toggleTaskComplete: (taskId: string) => Promise<void>
  syncAll: () => Promise<void>
}

const LifeFlowMobileContext = createContext<LifeFlowMobileContextValue | null>(null)

export const LifeFlowMobileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { width } = useWindowDimensions()
  const isTablet = width >= 768

  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>(DEFAULT_PROJECTS)
  const [investRecords, setInvestRecords] = useState<InvestRecord[]>([])
  const [investRiskConfig] = useState<InvestRiskConfig>(() => createDefaultInvestRiskConfig())
  const [runningPlans, setRunningPlans] = useState<RunningPlan[]>([])
  const [books, setBooks] = useState<Book[]>([])
  const [isSyncing, setIsSyncing] = useState(false)

  useEffect(() => {
    const hydrate = async () => {
      try {
        const [t, p, inv, rp, b] = await Promise.all([
          mobileStorage.getItem(KEYS.tasks),
          mobileStorage.getItem(KEYS.projects),
          mobileStorage.getItem(KEYS.investRecords),
          mobileStorage.getItem(KEYS.runningPlans),
          mobileStorage.getItem(KEYS.books),
        ])
        if (t) setTasks(JSON.parse(t))
        if (p) setProjects(JSON.parse(p))
        if (inv) setInvestRecords(JSON.parse(inv))
        if (rp) setRunningPlans(JSON.parse(rp))
        if (b) setBooks(JSON.parse(b))
      } catch {
        // ignore corrupted local cache
      }
    }
    void hydrate()
  }, [])

  const quickAddTodayTask = async (rawInput: string, projectId = 'work') => {
    const parsed = parseQuickTaskInput(rawInput)
    if (!parsed.cleanTitle) return
    const now = new Date().toISOString()
    const todayStr = now.slice(0, 10)
    const newTask: Task = {
      id: `mob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: parsed.cleanTitle,
      priority: parsed.priority,
      project_id: projectId,
      estimated_minutes: parsed.estimatedMinutes,
      actual_minutes: 0,
      due_date: parsed.dueDate || todayStr,
      is_today: parsed.isToday ?? true,
      status: 'todo',
      task_type: 'normal',
      created_at: now,
      updated_at: now,
    }
    const next = [newTask, ...tasks]
    setTasks(next)
    await mobileStorage.setItem(KEYS.tasks, JSON.stringify(next))
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
  }

  const toggleTaskComplete = async (taskId: string) => {
    const now = new Date().toISOString()
    const next = tasks.map((t) => {
      if (t.id !== taskId) return t
      const completing = t.status !== 'completed'
      return {
        ...t,
        status: completing ? ('completed' as const) : ('todo' as const),
        completed_at: completing ? now : undefined,
        updated_at: now,
      }
    })
    setTasks(next)
    await mobileStorage.setItem(KEYS.tasks, JSON.stringify(next))
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }

  const syncAll = async () => {
    setIsSyncing(true)
    try {
      const lastSync = await mobileStorage.getItem(KEYS.lastSync)
      const [projRes, invRes, rpRes] = await Promise.all([
        syncMobileProjects(projects, typeof lastSync === 'string' ? lastSync : null),
        syncMobileInvestRecords(investRecords, typeof lastSync === 'string' ? lastSync : null),
        syncMobileRunningPlans(runningPlans, typeof lastSync === 'string' ? lastSync : null),
      ])
      if (projRes) {
        setProjects(projRes.merged)
        await mobileStorage.setItem(KEYS.projects, JSON.stringify(projRes.merged))
      }
      if (invRes) {
        setInvestRecords(invRes.merged)
        await mobileStorage.setItem(KEYS.investRecords, JSON.stringify(invRes.merged))
      }
      if (rpRes) {
        setRunningPlans(rpRes.merged)
        await mobileStorage.setItem(KEYS.runningPlans, JSON.stringify(rpRes.merged))
      }
      await mobileStorage.setItem(KEYS.lastSync, new Date().toISOString())
    } finally {
      setIsSyncing(false)
    }
  }

  return (
    <LifeFlowMobileContext.Provider
      value={{
        isTablet,
        tasks,
        projects,
        investRecords,
        investRiskConfig,
        runningPlans,
        books,
        isSyncing,
        quickAddTodayTask,
        toggleTaskComplete,
        syncAll,
      }}
    >
      {children}
    </LifeFlowMobileContext.Provider>
  )
}

export function useLifeFlowMobile() {
  const ctx = useContext(LifeFlowMobileContext)
  if (!ctx) throw new Error('useLifeFlowMobile must be used inside LifeFlowMobileProvider')
  return ctx
}
