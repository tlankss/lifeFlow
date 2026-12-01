import { RunningTaskMeta, Task } from '../types'
import { loadAIConfig } from './aiConfig'

export interface GeneratedWorkout {
  title: string
  run_type: RunningTaskMeta['run_type']
  target_distance_km: number
  target_pace: string
  due_date: string
  week_index: number
  section_name: string
  notes?: string
}

export interface GeneratedRunningPlanResult {
  planTitle: string
  weeklyTargetKm: number
  workouts: GeneratedWorkout[]
  source: 'ai' | 'local'
}

/**
 * 统计未来每日的工作任务负荷（分钟），用于让 AI 跑步计划主动避让高压工作日。
 */
export function computeDailyWorkloadMap(tasks: Task[]): Record<string, number> {
  const map: Record<string, number> = {}
  for (const t of tasks) {
    if (t.is_deleted || t.status === 'completed' || t.task_type === 'running') continue
    if (!t.due_date) continue
    map[t.due_date] = (map[t.due_date] || 0) + (t.estimated_minutes || 30)
  }
  return map
}

export async function generateAIRunningPlanService(params: {
  goalType: '5k' | '10k' | 'half_marathon' | 'fat_burn'
  targetWeeks: number
  daysPerWeek: number
  preferredWeekdays: number[]
  currentLevel: 'zero' | 'beginner' | 'intermediate' | 'advanced'
  currentPace?: string
  startDate: string
  busyDates?: Record<string, number>
}): Promise<GeneratedRunningPlanResult> {
  const aiCfg = loadAIConfig()
  if (window.electronAPI?.generateAIRunningPlan) {
    return window.electronAPI.generateAIRunningPlan({
      ...params,
      apiKey: aiCfg.apiKey,
      baseUrl: aiCfg.baseUrl,
      model: aiCfg.model,
    })
  }
  // Web 预览降级：返回本地科学计划
  const start = new Date(`${params.startDate}T00:00:00`)
  const workouts: GeneratedWorkout[] = []
  for (let w = 1; w <= params.targetWeeks; w++) {
    for (let i = 0; i < params.daysPerWeek; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + (w - 1) * 7 + i * 2)
      const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      workouts.push({
        title: `轻松有氧跑 ${4 + w * 0.5} km`,
        run_type: 'easy',
        target_distance_km: 4 + w * 0.5,
        target_pace: params.currentPace || "6'15\"",
        due_date: dateStr,
        week_index: w,
        section_name: `第 ${w} 周`,
      })
    }
  }
  return {
    planTitle: `${params.targetWeeks}周跑步专项`,
    weeklyTargetKm: 15,
    workouts,
    source: 'local',
  }
}

export async function getRunningCoachFeedbackService(params: {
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
}): Promise<{ feedback: string; source: 'ai' | 'local' }> {
  const aiCfg = loadAIConfig()
  if (window.electronAPI?.getRunningCoachFeedback) {
    return window.electronAPI.getRunningCoachFeedback({
      ...params,
      apiKey: aiCfg.apiKey,
      baseUrl: aiCfg.baseUrl,
      model: aiCfg.model,
    })
  }
  return {
    feedback: `已完成 ${params.runData.actual_distance_km}km（配速 ${params.runData.actual_pace}），本周跑量累计 ${params.weeklyKmAfter.toFixed(1)}km，继续保持节奏！`,
    source: 'local',
  }
}

/**
 * 动态重排：将逾期未跑的训练顺延到未来空闲日；若最近一次打卡体感疲惫，则自动将下一节高强度课降级为恢复跑。
 */
export function buildRescheduleUpdates(
  pendingRuns: Task[],
  allTasks: Task[],
  todayStr: string,
  lastFeeling?: RunningTaskMeta['feeling']
): Array<{ id: string; updates: Partial<Task>; reason: string }> {
  const busyMap = computeDailyWorkloadMap(allTasks)
  const occupiedRunDates = new Set(
    pendingRuns.filter((r) => (r.due_date || '') >= todayStr).map((r) => r.due_date)
  )

  const overdue = pendingRuns
    .filter((r) => r.due_date && r.due_date < todayStr)
    .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))

  const updates: Array<{ id: string; updates: Partial<Task>; reason: string }> = []
  let cursorOffset = 0

  const findNextFreeDate = (): string => {
    const base = new Date(`${todayStr}T00:00:00`)
    for (let i = cursorOffset; i < 30; i++) {
      const d = new Date(base)
      d.setDate(base.getDate() + i)
      const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      if (!occupiedRunDates.has(ds) && (busyMap[ds] || 0) < 300) {
        occupiedRunDates.add(ds)
        cursorOffset = i + 1
        return ds
      }
    }
    return todayStr
  }

  for (const run of overdue) {
    const nextDate = findNextFreeDate()
    updates.push({
      id: run.id,
      updates: {
        due_date: nextDate,
        is_today: nextDate === todayStr,
      },
      reason: `逾期顺延至 ${nextDate}`,
    })
  }

  // 若最近一次体感疲惫，将最近一节高强度课降级为恢复跑
  if (lastFeeling === 'tired') {
    const nextHard = pendingRuns
      .filter((r) => r.running_meta?.run_type === 'interval' || r.running_meta?.run_type === 'tempo')
      .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))[0]

    if (nextHard && nextHard.running_meta) {
      const existing = updates.find((u) => u.id === nextHard.id)
      const downKm = Number(Math.max(3, (nextHard.running_meta.target_distance_km || 5) * 0.7).toFixed(1))
      const patch: Partial<Task> = {
        ...(existing?.updates || {}),
        title: `排酸恢复慢跑 ${downKm} km（疲劳降载）`,
        running_meta: {
          ...nextHard.running_meta,
          run_type: 'recovery',
          target_distance_km: downKm,
          target_pace: "6'45\"",
        },
      }
      if (existing) {
        existing.updates = patch
        existing.reason += ' + 疲劳降载'
      } else {
        updates.push({
          id: nextHard.id,
          updates: patch,
          reason: '检测到上次训练疲惫，已自动降载为恢复跑',
        })
      }
    }
  }

  return updates
}
