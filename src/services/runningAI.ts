import { RunningTaskMeta, Task } from '../types'
import { loadAIConfig } from './aiConfig'
export { computeDailyWorkloadMap, buildRescheduleUpdates } from '@lifeflow/core/domain/running'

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
