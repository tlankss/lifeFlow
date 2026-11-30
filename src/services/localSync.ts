import type { Task, Book, ReadingPlan, RunningPlan, ModuleId } from '../types'

export type SyncMode = 'local' | 'cloud'

export interface LocalSyncSnapshot {
  version: string
  exported_at: string
  app?: string
  tasks: Task[]
  books: Book[]
  readingPlans: ReadingPlan[]
  runningPlans: RunningPlan[]
  enabledModules: ModuleId[]
  moduleSlices?: Record<string, any>
}

export interface LocalSyncConfig {
  mode: SyncMode
  folderPath: string
  lastSyncedAt: string | null
  autoSyncOnChange: boolean
}

const STORAGE_KEYS = {
  mode: 'taskflow_sync_mode',
  folderPath: 'taskflow_local_sync_folder',
  lastSyncedAt: 'taskflow_local_last_synced_at',
  autoSync: 'taskflow_local_auto_sync',
}

export function loadLocalSyncConfig(): LocalSyncConfig {
  if (typeof localStorage === 'undefined') {
    return { mode: 'local', folderPath: '', lastSyncedAt: null, autoSyncOnChange: false }
  }
  const rawMode = localStorage.getItem(STORAGE_KEYS.mode)
  return {
    mode: rawMode === 'cloud' ? 'cloud' : 'local',
    folderPath: localStorage.getItem(STORAGE_KEYS.folderPath) || '',
    lastSyncedAt: localStorage.getItem(STORAGE_KEYS.lastSyncedAt) || null,
    autoSyncOnChange: localStorage.getItem(STORAGE_KEYS.autoSync) === 'true',
  }
}

export function saveLocalSyncConfig(partial: Partial<LocalSyncConfig>): LocalSyncConfig {
  const current = loadLocalSyncConfig()
  const next: LocalSyncConfig = { ...current, ...partial }
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEYS.mode, next.mode)
    localStorage.setItem(STORAGE_KEYS.folderPath, next.folderPath)
    if (next.lastSyncedAt) {
      localStorage.setItem(STORAGE_KEYS.lastSyncedAt, next.lastSyncedAt)
    } else {
      localStorage.removeItem(STORAGE_KEYS.lastSyncedAt)
    }
    localStorage.setItem(STORAGE_KEYS.autoSync, String(next.autoSyncOnChange))
  }
  return next
}

function getTimestamp(item: { updated_at?: string; created_at?: string } | undefined): number {
  if (!item) return 0
  const raw = item.updated_at || item.created_at
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? 0 : ms
}

export function mergeTasksLWW(localTasks: Task[], remoteTasks: Task[]) {
  const map = new Map<string, Task>()
  for (const t of localTasks) {
    if (t?.id) map.set(t.id, t)
  }

  let addedFromRemote = 0
  let updatedFromRemote = 0

  for (const remote of remoteTasks) {
    if (!remote?.id) continue
    const existing = map.get(remote.id)
    if (!existing) {
      map.set(remote.id, remote)
      addedFromRemote++
    } else if (getTimestamp(remote) > getTimestamp(existing)) {
      map.set(remote.id, remote)
      updatedFromRemote++
    }
  }

  return {
    merged: Array.from(map.values()),
    addedFromRemote,
    updatedFromRemote,
  }
}

function mergeByIdLWW<T extends { id: string; updated_at?: string; created_at?: string }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>()
  for (const item of localItems) {
    if (item?.id) map.set(item.id, item)
  }
  for (const remote of remoteItems) {
    if (!remote?.id) continue
    const existing = map.get(remote.id)
    if (!existing || getTimestamp(remote) > getTimestamp(existing)) {
      map.set(remote.id, remote)
    }
  }
  return Array.from(map.values())
}

export function mergeLocalSnapshots(local: LocalSyncSnapshot, remote: LocalSyncSnapshot) {
  const taskMerge = mergeTasksLWW(local.tasks || [], remote.tasks || [])
  const mergedBooks = mergeByIdLWW(local.books || [], remote.books || [])
  const mergedReadingPlans = mergeByIdLWW(local.readingPlans || [], remote.readingPlans || [])
  const mergedRunningPlans = mergeByIdLWW(local.runningPlans || [], remote.runningPlans || [])
  const moduleSet = new Set<ModuleId>([...(local.enabledModules || []), ...(remote.enabledModules || [])])

  const syncedAt = new Date().toISOString()
  const snapshot: LocalSyncSnapshot = {
    version: '2.2.0',
    exported_at: syncedAt,
    app: 'TaskFlow Personal Life OS',
    tasks: taskMerge.merged,
    books: mergedBooks,
    readingPlans: mergedReadingPlans,
    runningPlans: mergedRunningPlans,
    enabledModules: Array.from(moduleSet),
    moduleSlices: {
      ...(remote.moduleSlices || {}),
      ...(local.moduleSlices || {}),
    },
  }

  return {
    snapshot,
    syncedAt,
    stats: {
      totalTasks: taskMerge.merged.length,
      addedTasks: taskMerge.addedFromRemote,
      updatedTasks: taskMerge.updatedFromRemote,
    },
  }
}

export function serializeLocalSnapshot(
  data: Omit<LocalSyncSnapshot, 'version' | 'exported_at' | 'app'>
): string {
  const payload: LocalSyncSnapshot = {
    version: '2.2.0',
    exported_at: new Date().toISOString(),
    app: 'TaskFlow Personal Life OS',
    tasks: data.tasks || [],
    books: data.books || [],
    readingPlans: data.readingPlans || [],
    runningPlans: data.runningPlans || [],
    enabledModules: data.enabledModules || [],
    moduleSlices: data.moduleSlices,
  }
  return JSON.stringify(payload, null, 2)
}

export function parseLocalSnapshot(rawText: string): LocalSyncSnapshot {
  let parsed: any
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('同步文件 JSON 格式无效，请确认选择了正确的 TaskFlow 快照文件')
  }

  if (!parsed || !Array.isArray(parsed.tasks)) {
    throw new Error('快照文件缺少有效的任务数据 (tasks 数组)')
  }

  return {
    version: typeof parsed.version === 'string' ? parsed.version : '2.0.0',
    exported_at: typeof parsed.exported_at === 'string' ? parsed.exported_at : new Date().toISOString(),
    app: parsed.app,
    tasks: parsed.tasks,
    books: Array.isArray(parsed.books) ? parsed.books : [],
    readingPlans: Array.isArray(parsed.readingPlans) ? parsed.readingPlans : [],
    runningPlans: Array.isArray(parsed.runningPlans) ? parsed.runningPlans : [],
    enabledModules: Array.isArray(parsed.enabledModules) ? parsed.enabledModules : [],
    moduleSlices: parsed.moduleSlices && typeof parsed.moduleSlices === 'object' ? parsed.moduleSlices : undefined,
  }
}
