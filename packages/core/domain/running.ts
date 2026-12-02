import { RunningTaskMeta, Task } from '../types'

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
