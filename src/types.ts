export * from '@lifeflow/core/types'

import type {
  Task,
  Project,
  UserProfile,
  UserStats,
  ParsedTaskItem,
  CryptoApiAccountPublic,
  CryptoExchangeId,
  RunningTaskMeta,
} from '@lifeflow/core/types'

declare global {
  interface Window {
    electronAPI: {
      getTasks: () => Promise<Task[]>
      addTask: (task: Partial<Task>) => Promise<Task>
      addTasks: (tasks: Partial<Task>[]) => Promise<Task[]>
      replaceTasks: (tasks: Task[]) => Promise<Task[]>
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
      syncFocusState?: (state: {
        active: boolean
        title?: string
        seconds?: number
        totalDuration?: number
        isRunning?: boolean
      }) => void
      sendFocusFloatAction?: (action: 'togglePause' | 'complete' | 'showMain') => void
      onFocusFloatUpdate?: (callback: (state: any) => void) => () => void
      onFocusFloatCommand?: (callback: (action: 'togglePause' | 'complete') => void) => () => void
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
