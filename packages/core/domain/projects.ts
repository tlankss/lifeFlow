import { Project, Task } from '../types'

export interface ProjectProgressStats {
  completed: number
  total: number
  percent: number
  totalFocusMinutes: number
}

/**
 * 计算 Things 3 专项 / 领域项目的实时完成进度与累计专注耗时
 */
export function computeProjectProgress(project: Project, tasks: Task[]): ProjectProgressStats {
  const projectTasks = tasks.filter((t) => !t.is_deleted && t.project_id === project.id)
  const completed = projectTasks.filter((t) => t.status === 'completed').length
  const total = projectTasks.length
  const percent = project.status === 'completed' ? 100 : total > 0 ? Math.round((completed / total) * 100) : 0
  const totalFocusMinutes = projectTasks.reduce((sum, t) => sum + (t.actual_minutes || 0), 0)
  return {
    completed,
    total,
    percent,
    totalFocusMinutes,
  }
}
