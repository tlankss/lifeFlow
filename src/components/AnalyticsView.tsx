import React, { useMemo, useState } from 'react'
import {
  Flame,
  CheckCircle2,
  Clock,
  Zap,
  TrendingUp,
  Award,
  Sparkles,
  Layers,
  Archive,
} from 'lucide-react'
import { Task, Project, Book, ReadingPlan, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { DEFAULT_INVEST_RISK_CONFIG } from '../modules/invest/storage'
import { collectAnalyticsContributions } from '../modules/registry'
import { CompletedArchiveView } from './CompletedArchiveView'

interface AnalyticsViewProps {
  tasks: Task[]
  projects: Project[]
  books?: Book[]
  readingPlans?: ReadingPlan[]
  enabledModules?: ModuleId[]
  moduleContext?: ModuleContext
  onOpenAIReport?: () => void
  onDeleteTask?: (id: string) => void
  onRestoreTask?: (task: Task) => void
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  tasks,
  projects,
  books = [],
  readingPlans = [],
  enabledModules = ['reading', 'running', 'analytics'],
  moduleContext,
  onOpenAIReport,
  onDeleteTask,
  onRestoreTask,
}) => {
  const [activeTab, setActiveTab] = useState<'insights' | 'archive'>('insights')
  const activeTasks = useMemo(() => tasks.filter((t) => !t.is_deleted), [tasks])
  const completedTasks = useMemo(
    () => activeTasks.filter((t) => t.status === 'completed'),
    [activeTasks]
  )

  const totalTasksCount = activeTasks.length
  const completionRate =
    totalTasksCount > 0 ? Math.round((completedTasks.length / totalTasksCount) * 100) : 0

  const totalFocusMinutes = activeTasks.reduce(
    (acc, t) => acc + (t.actual_minutes || (t.status === 'completed' ? t.estimated_minutes || 25 : 0)),
    0
  )
  const totalFocusHours = (totalFocusMinutes / 60).toFixed(1)

  const effectiveCtx: ModuleContext = useMemo(
    () =>
      moduleContext || {
        tasks,
        todayStr: new Date().toISOString().split('T')[0],
        projects,
        books,
        readingPlans,
        runningPlans: [],
        weeklyGoalKm: 20,
        investRecords: [],
        investRiskConfig: DEFAULT_INVEST_RISK_CONFIG,
        enabledModules,
        navigate: () => {},
        toggleTimer: () => {},
        openTaskModal: () => {},
        openReaderFromTask: () => {},
        openReadingProgress: () => {},
        openRunningLog: () => {},
        openInvestLog: () => {},
        openAIReport: () => onOpenAIReport?.(),
        openModuleStore: () => {},
      },
    [moduleContext, tasks, projects, books, readingPlans, enabledModules, onOpenAIReport]
  )

  const pluginContributions = useMemo(
    () => collectAnalyticsContributions(enabledModules, effectiveCtx),
    [enabledModules, effectiveCtx]
  )

  // Core Tasks base domain metrics + dynamic plugin contributions
  const coreMetrics = useMemo(() => {
    const normalTasks = activeTasks.filter((t) => !t.task_type || t.task_type === 'normal')
    const normalCompleted = normalTasks.filter((t) => t.status === 'completed')
    const normalMins = normalTasks.reduce(
      (acc, t) => acc + (t.actual_minutes || (t.status === 'completed' ? t.estimated_minutes || 25 : 0)),
      0
    )
    const pluginTotalMins = pluginContributions.reduce((s, c) => s + c.minutesInvested, 0)
    const totalDomainMins = Math.max(1, normalMins + pluginTotalMins)
    const runningKmBonus = activeTasks
      .filter((t) => t.task_type === 'running' && t.status === 'completed')
      .reduce((acc, t) => acc + Number(t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0), 0)

    return {
      normalCount: normalTasks.length,
      normalCompletedCount: normalCompleted.length,
      normalMins,
      normalPct: normalMins > 0 ? Math.round((normalMins / totalDomainMins) * 100) : 0,
      totalDomainMins,
      runningKmBonus,
    }
  }, [activeTasks, pluginContributions])

  // Project distribution (for core tasks)
  const projectStats = projects.map((p) => {
    const projTasks = activeTasks.filter(
      (t) => t.project_id === p.id && (!t.task_type || t.task_type === 'normal')
    )
    const completedProjTasks = projTasks.filter((t) => t.status === 'completed')
    const focusMins = projTasks.reduce(
      (acc, t) => acc + (t.actual_minutes || (t.status === 'completed' ? t.estimated_minutes || 25 : 0)),
      0
    )
    return {
      ...p,
      taskCount: projTasks.length,
      completedCount: completedProjTasks.length,
      focusMins,
    }
  })

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* Top Unified Tab Switcher: 全维洞察 | 成果档案 */}
      <div className="px-6 pt-2 pb-1 flex items-center justify-between gap-3 shrink-0 no-drag select-none">
        <div className="inline-flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveTab('insights')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'insights'
                ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>全维洞察</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('archive')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
              activeTab === 'archive'
                ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>成果档案</span>
            {completedTasks.length > 0 && (
              <span className="text-[10px] font-mono opacity-75">({completedTasks.length})</span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'archive' ? (
        <CompletedArchiveView
          completedTasks={completedTasks}
          onDeleteTask={onDeleteTask || (() => {})}
          onRestoreTask={onRestoreTask}
          onOpenAIReport={onOpenAIReport || (() => {})}
        />
      ) : (
        <div className="p-6 space-y-6 overflow-y-auto flex-1 no-drag select-none">
      {/* Top Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-3xl ytm-surface">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">全维总投入时长</span>
            <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-emerald-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {totalFocusHours}
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">小时</span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-500 dark:text-emerald-400 font-medium flex items-center space-x-1">
            <TrendingUp className="w-3 h-3" />
            <span>涵盖核心任务与已装配扩展模块</span>
          </p>
        </div>

        <div className="p-4 rounded-3xl ytm-surface">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">综合完成交付率</span>
            <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {completionRate}%
            </span>
          </div>
          <p className="mt-1 text-[11px] text-emerald-500 dark:text-emerald-400 font-medium">
            已完成 {completedTasks.length} / {totalTasksCount} 项行动
          </p>
        </div>

        <div className="p-4 rounded-3xl ytm-surface">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">自律生命力积分</span>
            <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-amber-400">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline space-x-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {completedTasks.length * 15 + totalFocusMinutes + Math.round(coreMetrics.runningKmBonus * 20)}
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">pts</span>
          </div>
          <p className="mt-1 text-[11px] text-amber-500 dark:text-amber-400 font-medium">
            核心推进与扩展模块成果综合加权
          </p>
        </div>

        <div className="p-4 rounded-3xl ytm-surface flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-zinc-400">生命节律评估</span>
            <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-emerald-400">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-900 dark:text-white">
              {completionRate > 75 ? '卓越自律心流' : completionRate > 40 ? '稳健成长推进' : '蓄力规划阶段'}
            </span>
          </div>
          {onOpenAIReport ? (
            <button
              onClick={onOpenAIReport}
              className="mt-2 w-full py-1.5 px-3 ytm-cta-primary text-[11px] flex items-center justify-center space-x-1 apple-press cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>生成 AI 全维成长战报</span>
            </button>
          ) : (
            <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400 font-medium">基于近期完成节奏生成</p>
          )}
        </div>
      </div>

      {/* Dynamic Core + Plugin Domain Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Domain 1: Core Tasks (Always Active) */}
        <div className="p-5 rounded-3xl ytm-surface space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">核心任务底座</h4>
                <p className="text-[10px] text-slate-500 dark:text-zinc-400">工作与日常事务推进</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-400">
              {coreMetrics.normalPct}% 精力
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
              <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                {coreMetrics.normalCompletedCount}{' '}
                <span className="text-xs font-normal text-slate-400 dark:text-zinc-500">/ {coreMetrics.normalCount}</span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400">已攻克任务</div>
            </div>
            <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
              <div className="text-base font-bold text-emerald-500 dark:text-emerald-400 tabular-nums">
                {(coreMetrics.normalMins / 60).toFixed(1)} <span className="text-xs font-normal">h</span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-zinc-400">累计专注用时</div>
            </div>
          </div>
        </div>

        {/* Dynamic Cards from Registered & Enabled Modules */}
        {pluginContributions.map((contrib) => {
          const pct = Math.round((contrib.minutesInvested / coreMetrics.totalDomainMins) * 100)
          return (
            <div key={contrib.moduleId} className="p-5 rounded-3xl ytm-surface space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${contrib.colorHex}20`, color: contrib.colorHex }}
                  >
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{contrib.label}</h4>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400">{contrib.subtitle}</p>
                  </div>
                </div>
                <span className={`text-xs font-mono font-bold ${contrib.accentTextClass}`}>
                  {pct}% 精力
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {contrib.highlightMetrics.map((hm, idx) => (
                  <div key={idx} className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
                    <div
                      className={`text-base font-bold tabular-nums ${
                        idx === 1 ? contrib.accentTextClass : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {hm.value}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-zinc-400">{hm.label}</div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Cross-Module Energy Allocation Bar (Dynamically Driven) */}
      <div className="p-5 rounded-3xl ytm-surface space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>跨功能区精力分配光谱</span>
          </h3>
          <div className="flex items-center space-x-4 text-xs flex-wrap gap-y-1">
            <span className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <span className="text-slate-600 dark:text-zinc-300">核心任务 ({coreMetrics.normalMins}m)</span>
            </span>
            {pluginContributions.map((contrib) => (
              <span key={contrib.moduleId} className="flex items-center space-x-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: contrib.colorHex }} />
                <span className="text-slate-600 dark:text-zinc-300">
                  {contrib.label.replace(/与.*$|模块$/, '')} ({contrib.minutesInvested}m)
                </span>
              </span>
            ))}
          </div>
        </div>

        <div className="w-full h-3.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] overflow-hidden flex">
          {coreMetrics.normalPct > 0 && (
            <div
              className="h-full bg-emerald-400 transition-all duration-500"
              style={{ width: `${coreMetrics.normalPct}%` }}
            />
          )}
          {pluginContributions.map((contrib) => {
            const pct =
              contrib.minutesInvested > 0
                ? Math.round((contrib.minutesInvested / coreMetrics.totalDomainMins) * 100)
                : 0
            if (pct <= 0) return null
            return (
              <div
                key={contrib.moduleId}
                className="h-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: contrib.colorHex }}
              />
            )
          })}
        </div>
      </div>

      {/* Project Distribution Breakdown */}
      <div className="p-5 rounded-3xl ytm-surface space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
          <Zap className="w-4 h-4 text-emerald-400" />
          <span>核心任务分类消耗明细</span>
        </h3>

        <div className="space-y-3">
          {projectStats.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500 dark:text-zinc-400">
              当前暂无归属分类的核心任务，新建任务并分配所属分类后即可查看各领域投入占比
            </div>
          ) : (
            projectStats.map((p) => {
            const pct =
              coreMetrics.normalMins > 0 ? Math.round((p.focusMins / coreMetrics.normalMins) * 100) : 0
            return (
              <div key={p.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="font-semibold text-slate-800 dark:text-zinc-200">{p.name}</span>
                    <span className="text-slate-400 dark:text-zinc-500">
                      ({p.completedCount}/{p.taskCount} 项已完成)
                    </span>
                  </div>
                  <span className="font-mono text-slate-500 dark:text-zinc-400 tabular-nums">
                    {p.focusMins} 分钟 ({pct}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-black/[0.04] dark:bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full transition-all duration-500 rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: p.color }}
                  />
                </div>
              </div>
            )
          })
          )}
        </div>
      </div>
        </div>
      )}
    </div>
  )
}
