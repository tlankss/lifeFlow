import React from 'react'
import { Activity } from 'lucide-react'
import { TaskFlowModuleDefinition } from '../contract'

function getWeeklyKm(tasks: any[]): number {
  const now = new Date()
  const day = now.getDay()
  const monday = new Date(now)
  monday.setDate(now.getDate() - (day === 0 ? 6 : day - 1))
  monday.setHours(0, 0, 0, 0)
  const monStr = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(
    monday.getDate()
  ).padStart(2, '0')}`

  const sum = tasks
    .filter(
      (t) =>
        !t.is_deleted &&
        t.task_type === 'running' &&
        t.status === 'completed' &&
        (t.due_date >= monStr || (t.completed_at && t.completed_at >= monStr))
    )
    .reduce((acc, t) => acc + (t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0), 0)
  return Number(sum.toFixed(1))
}

export const runningModule: TaskFlowModuleDefinition = {
  id: 'running',
  version: '1.0.0',
  meta: {
    name: '跑步与体能训练空间',
    badge: '运动健康模块',
    tagline: '周/月跑量仪表盘 · AI 跑步训练课表 · 配速与心率体感打卡',
    description:
      '无论是备战 5km/10km/半马还是日常有氧减脂，一键生成科学训练课表并自动排入每日待办与日程表；完成后记录真实配速、里程与心率体感。',
    accentColor: 'orange',
    accentText: 'text-orange-600 dark:text-orange-400',
    accentBorder: 'border-orange-500/30',
    icon: <Activity className="w-5 h-5 text-orange-400" />,
    features: ['AI 训练课表排期', 'Today 跑步配速打卡', '周/月跑量目标环', '零改表私有云同步'],
    getStatsSummary: (ctx) => {
      const activeRunCount = ctx.tasks.filter((t) => !t.is_deleted && t.task_type === 'running').length
      return `${activeRunCount} 次训练记录 · ${ctx.runningPlans.length} 个训练计划`
    },
  },
  navigation: {
    label: '跑步与体能',
    icon: () => <Activity className="w-4 h-4 shrink-0" />,
    getSidebarBadge: (ctx) => `${getWeeklyKm(ctx.tasks)}km`,
    todayFilterLabel: '跑步体能',
    collageSubtitle: (ctx) => `本周 ${getWeeklyKm(ctx.tasks)} / ${ctx.weeklyGoalKm} km`,
  },
  taskIntegration: {
    matchTaskType: 'running',
    formatSubtitle: (task) => {
      const km = task.running_meta?.actual_distance_km || task.running_meta?.target_distance_km || 5
      const pace = task.running_meta?.actual_pace || task.running_meta?.target_pace || "6'00\""
      return [`${km} km`, `配速 ${pace}`]
    },
    renderRowActions: (task, ctx) => {
      const isCompleted = task.status === 'completed'
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            ctx.openRunningLog(task)
          }}
          className="ytm-pill-btn px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
        >
          {isCompleted ? '查看成绩' : '配速打卡'}
        </button>
      )
    },
    calendarStyle: {
      pillClass:
        'bg-orange-500/10 border-orange-500/25 text-orange-600 dark:text-orange-300 hover:border-orange-500/50',
      icon: <Activity className="w-3 h-3 text-orange-500 shrink-0 mt-0.5" />,
      getRightTag: (task) =>
        task.running_meta
          ? `${task.running_meta.actual_distance_km || task.running_meta.target_distance_km}k`
          : null,
    },
  },
  getAnalyticsContribution: (ctx) => {
    const activeTasks = ctx.tasks.filter((t) => !t.is_deleted && t.task_type === 'running')
    const completed = activeTasks.filter((t) => t.status === 'completed')
    const totalKm = Number(
      completed
        .reduce((acc, t) => acc + (t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0), 0)
        .toFixed(1)
    )
    const calories = completed.reduce(
      (acc, t) => acc + (t.running_meta?.calories || Math.round((t.running_meta?.actual_distance_km || 0) * 65)),
      0
    )
    const minutesInvested = activeTasks.reduce(
      (acc, t) =>
        acc +
        (t.running_meta?.actual_duration_minutes ||
          t.actual_minutes ||
          (t.status === 'completed' ? t.estimated_minutes || 35 : 0)),
      0
    )
    return {
      moduleId: 'running',
      label: '跑步与体能模块',
      subtitle: `已完成 ${completed.length} 场跑步训练`,
      colorHex: '#FB923C',
      accentTextClass: 'text-orange-400',
      barClass: 'bg-orange-400',
      minutesInvested,
      completedCount: completed.length,
      totalCount: activeTasks.length,
      highlightMetrics: [
        { value: `${totalKm} km`, label: '累计奔跑总里程' },
        { value: `${calories} kcal`, label: '累计燃脂热量' },
      ],
    }
  },
  getCommandItems: (ctx) => [
    {
      id: 'action_running_log',
      group: 'actions',
      label: '记录跑步配速打卡 / 安排训练...',
      icon: <Activity className="w-4 h-4 text-orange-500" />,
      action: () => ctx.openRunningLog(null),
    },
    {
      id: 'view_running',
      group: 'views',
      label: '进入 跑步与体能训练功能区',
      icon: <Activity className="w-4 h-4 text-orange-400" />,
      action: () => ctx.navigate('running'),
    },
  ],
  backup: {
    storageNamespace: 'taskflow_mod_running',
    exportData: () => {
      try {
        return {
          runningPlans: JSON.parse(localStorage.getItem('taskflow_running_plans') || '[]'),
          weeklyGoalKm: Number(localStorage.getItem('taskflow_weekly_goal_km') || '20') || 20,
        }
      } catch {
        return {}
      }
    },
    importData: (payload) => {
      if (Array.isArray(payload.runningPlans)) {
        localStorage.setItem('taskflow_running_plans', JSON.stringify(payload.runningPlans))
      }
      if (typeof payload.weeklyGoalKm === 'number') {
        localStorage.setItem('taskflow_weekly_goal_km', String(payload.weeklyGoalKm))
      }
    },
  },
}
