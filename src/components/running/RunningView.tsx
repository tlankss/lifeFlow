import React, { useState, useMemo } from 'react'
import {
  Activity,
  Flame,
  Timer,
  Heart,
  Plus,
  Sparkles,
  CheckCircle2,
  Calendar,
  Play,
  Trophy,
  Trash2,
  Sun,
  TrendingUp,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from 'lucide-react'
import { Task, RunningTaskMeta, RunningPlan } from '../../types'

interface RunningViewProps {
  tasks: Task[]
  runningPlans: RunningPlan[]
  weeklyGoalKm: number
  onUpdateWeeklyGoalKm: (km: number) => void
  onOpenLogModal: (task?: Task | null) => void
  onOpenAIPlanModal?: () => void
  onRescheduleRuns?: () => Promise<number>
  onGeneratePlanTasks: (planTitle: string, workouts: Partial<Task>[]) => void
  onToggleToday: (task: Task) => void
  onStartTimer: (task: Task) => void
  onDeleteTask: (id: string) => void
}

const RUN_TYPE_BADGES: Record<
  RunningTaskMeta['run_type'],
  { label: string; className: string }
> = {
  easy: { label: '轻松有氧跑', className: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border-emerald-500/25' },
  tempo: { label: '乳酸阈节奏跑', className: 'bg-orange-500/15 text-orange-500 dark:text-orange-400 border-orange-500/25' },
  interval: { label: '变速间歇跑', className: 'bg-rose-500/15 text-rose-500 dark:text-rose-400 border-rose-500/25' },
  long: { label: 'LSD 长距离耐力', className: 'bg-sky-500/15 text-sky-500 dark:text-sky-400 border-sky-500/25' },
  recovery: { label: '排酸恢复慢跑', className: 'bg-teal-500/15 text-teal-500 dark:text-teal-400 border-teal-500/25' },
}

const FEELING_MAP: Record<string, string> = {
  great: '状态极佳',
  good: '轻松舒适',
  normal: '正常输出',
  tired: '略感疲惫',
}

const formatLocalDate = (d: Date): string => {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const RunningView: React.FC<RunningViewProps> = ({
  tasks,
  weeklyGoalKm,
  onUpdateWeeklyGoalKm,
  onOpenLogModal,
  onOpenAIPlanModal,
  onRescheduleRuns,
  onGeneratePlanTasks,
  onToggleToday,
  onStartTimer,
  onDeleteTask,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [planSuccessBanner, setPlanSuccessBanner] = useState<string | null>(null)
  const [rescheduleBanner, setRescheduleBanner] = useState<string | null>(null)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})
  const [showAllPending, setShowAllPending] = useState(false)
  const [showPresets, setShowPresets] = useState(false)

  const runningTasks = useMemo(
    () => tasks.filter((t) => t.task_type === 'running' && !t.is_deleted),
    [tasks]
  )

  const completedRuns = useMemo(
    () =>
      runningTasks
        .filter((t) => t.status === 'completed')
        .sort((a, b) => (b.completed_at || b.due_date || '').localeCompare(a.completed_at || a.due_date || '')),
    [runningTasks]
  )

  const pendingRuns = useMemo(
    () =>
      runningTasks
        .filter((t) => t.status !== 'completed')
        .sort((a, b) => (a.due_date || '').localeCompare(b.due_date || '')),
    [runningTasks]
  )

  // 计算本周（周一至周日）与本月跑量数据
  const stats = useMemo(() => {
    const now = new Date()
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay() // 1..7
    const monday = new Date(now)
    monday.setDate(now.getDate() - (dayOfWeek - 1))
    monday.setHours(0, 0, 0, 0)
    const mondayStr = formatLocalDate(monday)
    const monthPrefix = formatLocalDate(now).slice(0, 7)

    let weekKm = 0
    let monthKm = 0
    let totalKm = 0
    let totalMins = 0
    let totalCalories = 0
    let longestKm = 0

    // 本周 7 天柱状图数据
    const weekDays = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + idx)
      const dateStr = formatLocalDate(d)
      const label = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'][idx]
      return { dateStr, label, km: 0, isToday: dateStr === formatLocalDate(now) }
    })

    completedRuns.forEach((r) => {
      const km = Number(r.running_meta?.actual_distance_km || r.running_meta?.target_distance_km || 0)
      const mins = Number(r.running_meta?.actual_duration_minutes || r.actual_minutes || r.estimated_minutes || 0)
      const cal = Number(r.running_meta?.calories || Math.round(km * 65))
      const runDate = (r.completed_at ? r.completed_at.slice(0, 10) : r.due_date) || ''

      totalKm += km
      totalMins += mins
      totalCalories += cal
      if (km > longestKm) longestKm = km

      if (runDate >= mondayStr) {
        weekKm += km
        const daySlot = weekDays.find((wd) => wd.dateStr === runDate)
        if (daySlot) daySlot.km += km
      }
      if (runDate.startsWith(monthPrefix)) {
        monthKm += km
      }
    })

    const avgPace = (() => {
      if (totalKm <= 0 || totalMins <= 0) return "--'--\""
      const paceDec = totalMins / totalKm
      const m = Math.floor(paceDec)
      const s = Math.round((paceDec - m) * 60)
      return `${m}'${s < 10 ? '0' : ''}${s === 60 ? '00' : s}"`
    })()

    return {
      weekKm: Number(weekKm.toFixed(1)),
      monthKm: Number(monthKm.toFixed(1)),
      totalKm: Number(totalKm.toFixed(1)),
      totalCalories,
      longestKm: Number(longestKm.toFixed(1)),
      avgPace,
      weekDays,
    }
  }, [completedRuns])

  const weekProgressPct = Math.min(100, Math.round((stats.weekKm / Math.max(1, weeklyGoalKm)) * 100))

  // AI 科学跑步训练课表模板
  const trainingPresets = [
    {
      id: '5k_sub30',
      title: '5公里轻松破30特训周课表',
      subtitle: '每周 3 练 · 累计 16 km · 建立有氧心肺底座',
      tag: '最受欢迎',
      workouts: [
        { offsetDays: 0, title: '轻松有氧跑 5.0 km (建立心率基准)', run_type: 'easy' as const, km: 5, pace: "6'00\"" },
        { offsetDays: 2, title: '变速间歇跑 4.0 km (提升最大摄氧量)', run_type: 'interval' as const, km: 4, pace: "5'15\"" },
        { offsetDays: 5, title: '周末耐力长慢跑 7.0 km (巩固有氧耐力)', run_type: 'long' as const, km: 7, pace: "6'10\"" },
      ],
    },
    {
      id: 'fat_burn',
      title: '高效燃脂有氧周课表',
      subtitle: '每周 4 练 · 累计 18 km · 锁定黄金燃脂心率区',
      tag: '减脂塑形',
      workouts: [
        { offsetDays: 0, title: '燃脂慢跑 4.5 km (保持心率 140-150)', run_type: 'easy' as const, km: 4.5, pace: "6'20\"" },
        { offsetDays: 1, title: '排酸恢复慢跑 3.5 km (激活代谢)', run_type: 'recovery' as const, km: 3.5, pace: "6'40\"" },
        { offsetDays: 3, title: '燃脂节奏跑 4.0 km (后燃效应强化)', run_type: 'tempo' as const, km: 4, pace: "5'40\"" },
        { offsetDays: 5, title: '周末有氧长距离 6.0 km (深度脂肪动员)', run_type: 'long' as const, km: 6, pace: "6'20\"" },
      ],
    },
    {
      id: '10k_pro',
      title: '10公里耐力突破周课表',
      subtitle: '每周 3 练 · 累计 24 km · 乳酸阈与 LSD 结合',
      tag: '进阶突破',
      workouts: [
        { offsetDays: 0, title: '有氧稳态跑 6.0 km (保持步频 175+)', run_type: 'easy' as const, km: 6, pace: "5'45\"" },
        { offsetDays: 2, title: '乳酸阈节奏跑 6.0 km (巡航配速训练)', run_type: 'tempo' as const, km: 6, pace: "5'10\"" },
        { offsetDays: 5, title: '周末 LSD 长距离耐力跑 12.0 km', run_type: 'long' as const, km: 12, pace: "5'55\"" },
      ],
    },
  ]

  const handleApplyPreset = (preset: (typeof trainingPresets)[number]) => {
    const now = new Date()
    const todayStr = formatLocalDate(now)

    const generated: Partial<Task>[] = preset.workouts.map((w, idx) => {
      const targetDate = new Date(now)
      targetDate.setDate(now.getDate() + w.offsetDays)
      const dateStr = formatLocalDate(targetDate)
      return {
        title: w.title,
        notes: `来自「${preset.title}」· 目标距离 ${w.km}km · 建议配速 ${w.pace}`,
        priority: idx === 0 ? 'p1' : 'p2',
        project_id: 'life',
        estimated_minutes: Math.round(w.km * 6),
        actual_minutes: 0,
        due_date: dateStr,
        is_today: dateStr === todayStr,
        status: 'todo',
        task_type: 'running',
        running_meta: {
          run_type: w.run_type,
          target_distance_km: w.km,
          target_pace: w.pace,
          plan_title: preset.title,
        },
      }
    })

    onGeneratePlanTasks(preset.title, generated)
    setSelectedPreset(preset.id)
    setPlanSuccessBanner(`已为你生成「${preset.title}」共 ${generated.length} 次训练，今日首练已自动汇入 Today 聚焦清单`)
    setTimeout(() => setPlanSuccessBanner(null), 5000)
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 pb-10 space-y-6 select-none">
      {/* Top Hero Dashboard: Weekly Mileage Ring + Core Metrics + 7-Day Bar Chart */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Card 1: Weekly Mileage Ring & Goal */}
        <div className="p-5 rounded-3xl ytm-surface flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2 shrink-0">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse shrink-0" />
              <span className="text-xs font-bold text-orange-500 dark:text-orange-400 uppercase tracking-wider whitespace-nowrap">
                本周跑量目标环
              </span>
            </div>
            <div className="flex items-center space-x-1 shrink-0">
              {[10, 15, 20, 30].map((goal) => (
                <button
                  key={goal}
                  onClick={() => onUpdateWeeklyGoalKm(goal)}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold apple-press-subtle transition-all ${
                    weeklyGoalKm === goal
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-black'
                      : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {goal}k
                </button>
              ))}
            </div>
          </div>

          <div className="my-4 flex items-baseline justify-between">
            <div>
              <div className="flex items-baseline space-x-1.5">
                <span className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums">
                  {stats.weekKm}
                </span>
                <span className="text-xs font-semibold text-slate-400 dark:text-zinc-500">
                  / {weeklyGoalKm} km
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">
                {stats.weekKm >= weeklyGoalKm
                  ? '已达成预设周跑量目标，体能状态极佳'
                  : `距离本周目标还差 ${(weeklyGoalKm - stats.weekKm).toFixed(1)} km，继续保持节奏`}
              </p>
            </div>
            <div className="text-right">
              <span className="text-xl font-mono font-bold text-orange-400 tabular-nums">
                {weekProgressPct}%
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-emerald-400 transition-all duration-500"
              style={{ width: `${weekProgressPct}%` }}
            />
          </div>
        </div>

        {/* Card 2: 4 Core Running Stats */}
        <div className="p-5 rounded-3xl ytm-surface grid grid-cols-2 gap-3">
          <div className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
              <TrendingUp className="w-3.5 h-3.5 text-orange-400 shrink-0" />
              <span>本月累计跑量</span>
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums whitespace-nowrap">
              {stats.monthKm} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">km</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
              <Timer className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>历史平均配速</span>
            </div>
            <div className="text-xl font-mono font-bold text-emerald-500 dark:text-emerald-400 mt-1.5 tabular-nums whitespace-nowrap">
              {stats.avgPace}
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>累计消耗热量</span>
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums whitespace-nowrap">
              {stats.totalCalories} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">kcal</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] flex flex-col justify-between min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">
              <Trophy className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>单次最长距离</span>
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-white mt-1.5 tabular-nums whitespace-nowrap">
              {stats.longestKm} <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">km</span>
            </div>
          </div>
        </div>

        {/* Card 3: This Week 7-Day Activity Bar Chart */}
        <div className="p-5 rounded-3xl ytm-surface flex flex-col justify-between md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">本周每日跑量分布</span>
            <button
              onClick={() => onOpenLogModal(null)}
              className="ytm-pill-btn px-3 py-1.5 text-xs font-semibold flex items-center space-x-1 apple-press cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>记一笔</span>
            </button>
          </div>

          <div className="flex items-end justify-between min-h-[132px] pt-4 px-1 gap-2">
            {stats.weekDays.map((wd) => {
              const maxDayKm = Math.max(5, ...stats.weekDays.map((d) => d.km))
              const heightPct = wd.km > 0 ? Math.max(18, Math.round((wd.km / maxDayKm) * 100)) : 10
              return (
                <div key={wd.dateStr} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
                  <span className="h-4 shrink-0 flex items-center text-[10px] font-mono font-semibold text-slate-500 dark:text-zinc-400 tabular-nums whitespace-nowrap">
                    {wd.km > 0 ? `${wd.km}k` : '\u00A0'}
                  </span>
                  <div className="w-full h-16 flex items-end justify-center shrink-0">
                    <div
                      className={`w-full max-w-[24px] rounded-t-lg transition-all duration-500 ${
                        wd.km > 0
                          ? 'bg-gradient-to-t from-orange-500 to-amber-400 shadow-xs'
                          : wd.isToday
                          ? 'bg-orange-500/20 border border-dashed border-orange-400/50'
                          : 'bg-black/[0.05] dark:bg-white/[0.07]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`h-4 shrink-0 flex items-center text-[10px] font-medium whitespace-nowrap ${
                      wd.isToday ? 'text-orange-500 dark:text-orange-400 font-bold' : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  >
                    {wd.isToday ? '今日' : wd.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Two Columns: Pending Workouts & Completed Running Log (High-Frequency First Viewport) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Pending Scheduled Runs */}
        <div className="p-5 rounded-3xl ytm-surface space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center space-x-2">
              <Calendar className="w-4 h-4 text-orange-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                待执行训练课表 ({pendingRuns.length})
              </h3>
            </div>
            <div className="flex items-center space-x-3">
              {onOpenAIPlanModal && (
                <button
                  type="button"
                  onClick={onOpenAIPlanModal}
                  className="px-2.5 py-1 rounded-full bg-orange-500/15 text-orange-500 dark:text-orange-400 hover:bg-orange-500/25 text-[11px] font-semibold flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>AI 定制计划</span>
                </button>
              )}
              {onRescheduleRuns && pendingRuns.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const count = await onRescheduleRuns()
                    setRescheduleBanner(
                      count > 0
                        ? `已智能重排 ${count} 节训练课（自动避开高压工作日 / 顺延逾期训练）`
                        : '当前课表排期合理，无需重排'
                    )
                    setTimeout(() => setRescheduleBanner(null), 4000)
                  }}
                  className="text-xs font-semibold text-emerald-500 dark:text-emerald-400 hover:underline flex items-center space-x-1 cursor-pointer"
                  title="逾期训练自动顺延至空闲日，疲劳自动降载"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>动态重排</span>
                </button>
              )}
              <button
                onClick={() => onOpenLogModal(null)}
                className="text-xs font-semibold text-orange-500 dark:text-orange-400 hover:underline cursor-pointer"
              >
                + 新增单次训练
              </button>
            </div>
          </div>

          {rescheduleBanner && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              {rescheduleBanner}
            </div>
          )}

          {pendingRuns.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Activity className="w-8 h-8 text-slate-300 dark:text-zinc-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                暂无待跑课表，可在上方一键导入科学训练计划或点击右上角新建
              </p>
            </div>
          ) : (
            (() => {
              // 按周 / 阶段分组，默认只展开最近 1 组，避免 24+ 条课表把页面拉得很长
              const groupsMap = new Map<string, { label: string; items: Task[]; totalKm: number }>()
              for (const t of pendingRuns) {
                const key =
                  t.section_name ||
                  (t.running_meta?.week_index ? `第 ${t.running_meta.week_index} 周` : '近期训练')
                if (!groupsMap.has(key)) {
                  groupsMap.set(key, { label: key, items: [], totalKm: 0 })
                }
                const g = groupsMap.get(key)!
                g.items.push(t)
                g.totalKm += t.running_meta?.target_distance_km || 0
              }
              const groups = Array.from(groupsMap.entries())

              const renderRunCard = (task: Task) => {
                const meta = task.running_meta
                const badge = RUN_TYPE_BADGES[meta?.run_type || 'easy'] || RUN_TYPE_BADGES.easy
                return (
                  <div
                    key={task.id}
                    className="p-3 rounded-2xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] hover:border-orange-500/30 transition-all flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.className}`}>
                          {badge.label}
                        </span>
                        {task.is_today && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 dark:text-amber-400 flex items-center space-x-1">
                            <Sun className="w-2.5 h-2.5" />
                            <span>今日训练</span>
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500">{task.due_date}</span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {task.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                        目标距离: <b className="text-orange-500 dark:text-orange-400">{meta?.target_distance_km || 5} km</b> · 建议配速: <b className="font-mono">{meta?.target_pace || "6'00\""}</b>
                      </p>
                    </div>

                    <div className="flex items-center space-x-1.5 shrink-0">
                      <button
                        onClick={() => onToggleToday(task)}
                        title={task.is_today ? '从 Today 移除' : '加入 Today 今日清单'}
                        className={`p-1.5 rounded-full border text-xs apple-press transition-all ${
                          task.is_today
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-500'
                            : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/5 dark:border-white/10 text-slate-400 hover:text-amber-400'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onStartTimer(task)}
                        title="启动沉浸专注跑步计时"
                        className="p-1.5 rounded-full bg-black/[0.03] dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-slate-600 dark:text-zinc-300 hover:text-emerald-400 apple-press"
                      >
                        <Play className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onOpenLogModal(task)}
                        className="ytm-cta-primary px-2.5 py-1 text-[11px] apple-press cursor-pointer"
                      >
                        打卡配速
                      </button>
                      <button
                        onClick={() => onDeleteTask(task.id)}
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 apple-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              }

              return (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {groups.length > 1 && (
                    <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-white/45 px-1">
                      <span>共 {groups.length} 个训练阶段（默认展开当前阶段）</span>
                      <button
                        type="button"
                        onClick={() => setShowAllPending((v) => !v)}
                        className="text-orange-500 dark:text-orange-400 hover:underline font-medium cursor-pointer"
                      >
                        {showAllPending ? '仅展开当前周' : '全部展开'}
                      </button>
                    </div>
                  )}

                  {groups.map(([key, group], idx) => {
                    const isExpanded =
                      showAllPending ||
                      (key in expandedGroups ? expandedGroups[key] : idx === 0)

                    return (
                      <div key={key} className="space-y-2">
                        {groups.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedGroups((prev) => ({ ...prev, [key]: !isExpanded }))
                            }
                            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] hover:bg-black/[0.06] dark:hover:bg-white/[0.07] transition-colors cursor-pointer"
                          >
                            <div className="flex items-center space-x-2 min-w-0">
                              {isExpanded ? (
                                <ChevronDown className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span className="text-xs font-bold text-slate-800 dark:text-white truncate">
                                {group.label}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-500 dark:text-white/50 shrink-0">
                              {group.items.length} 课 · {group.totalKm.toFixed(1)} km
                            </span>
                          </button>
                        )}

                        {isExpanded && (
                          <div className="space-y-2">
                            {group.items.map(renderRunCard)}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )
            })()
          )}
        </div>

        {/* Completed Running Logs */}
        <div className="p-5 rounded-3xl ytm-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                历史跑步打卡档案 ({completedRuns.length})
              </h3>
            </div>
            <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-mono">
              累计 {stats.totalKm} km
            </span>
          </div>

          {completedRuns.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Trophy className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                还没有已完成的跑步打卡记录，点击“记录跑步”开启你的第一公里吧！
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {completedRuns.map((run) => {
                const meta = run.running_meta
                const km = meta?.actual_distance_km || meta?.target_distance_km || 5
                const pace = meta?.actual_pace || meta?.target_pace || "6'00\""
                const mins = meta?.actual_duration_minutes || run.actual_minutes || 30
                const cal = meta?.calories || Math.round(km * 65)
                const badge = RUN_TYPE_BADGES[meta?.run_type || 'easy'] || RUN_TYPE_BADGES.easy

                return (
                  <div
                    key={run.id}
                    className="p-3.5 rounded-2xl bg-emerald-500/[0.03] dark:bg-emerald-500/[0.04] border border-emerald-500/20 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center flex-wrap gap-1.5">
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badge.className}`}>
                          {badge.label}
                        </span>
                        {meta?.feeling && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-slate-600 dark:text-slate-300">
                            {FEELING_MAP[meta.feeling] || meta.feeling}
                          </span>
                        )}
                        <span className="text-[11px] font-mono text-slate-400">
                          {(run.completed_at ? run.completed_at.slice(0, 10) : run.due_date) || ''}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1 truncate">
                        {run.title}
                      </h4>
                      <div className="flex items-center flex-wrap gap-3 mt-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span>
                          里程: <b className="text-orange-600 dark:text-orange-400 font-mono">{km} km</b>
                        </span>
                        <span>
                          配速: <b className="text-emerald-600 dark:text-emerald-400 font-mono">{pace}/km</b>
                        </span>
                        <span>
                          用时: <b className="font-mono">{mins}m</b>
                        </span>
                        <span>
                          热量: <b className="font-mono text-amber-600 dark:text-amber-400">{cal} kcal</b>
                        </span>
                        {meta?.heart_rate_avg && (
                          <span className="flex items-center space-x-0.5 text-rose-500">
                            <Heart className="w-3 h-3" />
                            <b className="font-mono">{meta.heart_rate_avg} bpm</b>
                          </span>
                        )}
                      </div>
                      {run.output_notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 italic truncate">
                          “{run.output_notes}”
                        </p>
                      )}
                      {meta?.ai_feedback && (
                        <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-orange-500/[0.07] border border-orange-500/15 text-[11px] text-slate-700 dark:text-white/80 flex items-start space-x-1.5">
                          <Sparkles className="w-3 h-3 text-orange-500 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{meta.ai_feedback}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-1 shrink-0">
                      <button
                        onClick={() => onOpenLogModal(run)}
                        className="px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-orange-500 apple-press-subtle"
                      >
                        修改成绩
                      </button>
                      <button
                        onClick={() => onDeleteTask(run.id)}
                        className="p-1.5 rounded-full text-slate-400 hover:text-rose-500 apple-press"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Low-Frequency Training Schedule Presets: Collapsed Bar by default when user already has runs */}
      {(() => {
        const isEmptyOnboarding = pendingRuns.length === 0 && completedRuns.length === 0
        const isPresetsExpanded = isEmptyOnboarding || showPresets
        return (
          <div className="p-4 rounded-3xl ytm-surface space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowPresets((v) => !v)}
                className="flex items-center space-x-2 text-left cursor-pointer group"
              >
                {isPresetsExpanded ? (
                  <ChevronDown className="w-4 h-4 text-orange-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-orange-400 shrink-0" />
                )}
                <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  科学跑步训练课表模板（低频导入）
                </h3>
                <span className="text-[11px] text-slate-400 dark:text-zinc-500 hidden sm:inline">
                  · 3 套经典周课表，点击{isPresetsExpanded ? '收起' : '展开选用'}
                </span>
              </button>

              <div className="flex items-center space-x-2">
                {!isEmptyOnboarding && (
                  <button
                    type="button"
                    onClick={() => setShowPresets((v) => !v)}
                    className="px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-[11px] font-medium text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    {isPresetsExpanded ? '收起模板' : '展开模板 (3)'}
                  </button>
                )}
                {onOpenAIPlanModal && (
                  <button
                    type="button"
                    onClick={onOpenAIPlanModal}
                    className="px-3 py-1 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-semibold flex items-center space-x-1 shadow-sm apple-press cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>AI 定制周期计划</span>
                  </button>
                )}
              </div>
            </div>

            {planSuccessBanner && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                {planSuccessBanner}
              </div>
            )}

            {isPresetsExpanded && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 pt-1">
                {trainingPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                      selectedPreset === preset.id
                        ? 'bg-orange-500/[0.06] border-orange-500/40'
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/[0.06] dark:border-white/[0.08] hover:border-orange-500/30'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{preset.title}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-500 dark:text-orange-400 shrink-0 whitespace-nowrap">
                          {preset.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1">{preset.subtitle}</p>
                      <div className="mt-3 space-y-1.5">
                        {preset.workouts.map((w, i) => (
                          <div
                            key={i}
                            className="text-[11px] text-slate-600 dark:text-zinc-300 flex items-center justify-between py-1 px-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]"
                          >
                            <span className="truncate pr-2">{w.title}</span>
                            <span className="font-mono text-[10px] text-orange-500 dark:text-orange-400 shrink-0">
                              {w.pace}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => handleApplyPreset(preset)}
                      className="mt-3.5 w-full py-2 px-3 ytm-pill-btn text-xs font-semibold apple-press transition-all cursor-pointer"
                    >
                      + 一键排入未来 7 天日程
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })()}
    </div>
  )
}
