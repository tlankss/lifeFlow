import React, { useEffect, useState } from 'react'
import {
  X,
  Sparkles,
  Sun,
  Moon,
  Clock,
  CheckCircle2,
  Calendar,
  ArrowRight,
  Loader2,
  Check,
  Inbox,
  Zap,
} from 'lucide-react'
import { Task } from '../types'
import { useModalDismiss } from '../hooks/useModalDismiss'
import {
  DailyShutdownResult,
  ShutdownDisposition,
  TodayPlanResult,
  generateDailyShutdownWithAI,
  planTodayWithAI,
} from '../services/taskAI'

interface TodayAIPlannerModalProps {
  isOpen: boolean
  initialMode?: 'planner' | 'shutdown'
  onClose: () => void
  activeTodayTasks: Task[]
  completedTodayTasks: Task[]
  todayStr: string
  onApplyTodayPlan: (deferUpdates: { taskId: string; newDate: string }[]) => void
  onApplyShutdown: (
    updates: { taskId: string; disposition: ShutdownDisposition; tomorrowDate: string }[]
  ) => void
}

export const TodayAIPlannerModal: React.FC<TodayAIPlannerModalProps> = ({
  isOpen,
  initialMode = 'planner',
  onClose,
  activeTodayTasks,
  completedTodayTasks,
  todayStr,
  onApplyTodayPlan,
  onApplyShutdown,
}) => {
  const [mode, setMode] = useState<'planner' | 'shutdown'>(initialMode)
  const [budgetMinutes, setBudgetMinutes] = useState<number>(240)
  const [isAnalyzing, setIsAnalyzing] = useState(false)

  // Planner state
  const [planResult, setPlanResult] = useState<TodayPlanResult | null>(null)
  const [selectedDeferIds, setSelectedDeferIds] = useState<Set<string>>(new Set())

  // Shutdown state
  const [shutdownResult, setShutdownResult] = useState<DailyShutdownResult | null>(null)
  const [dispositions, setDispositions] = useState<Record<string, ShutdownDisposition>>({})

  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose })

  useEffect(() => {
    if (!isOpen) return
    setMode(initialMode)
    setPlanResult(null)
    setShutdownResult(null)
  }, [isOpen, initialMode])

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false

    async function run() {
      setIsAnalyzing(true)
      try {
        if (mode === 'planner') {
          const res = await planTodayWithAI({
            tasks: activeTodayTasks,
            budgetMinutes,
            todayStr,
          })
          if (cancelled) return
          setPlanResult(res)
          setSelectedDeferIds(new Set(res.deferSuggestions.map((d) => d.taskId)))
        } else {
          const res = await generateDailyShutdownWithAI({
            completedToday: completedTodayTasks,
            unfinishedToday: activeTodayTasks,
            todayStr,
          })
          if (cancelled) return
          setShutdownResult(res)
          const map: Record<string, ShutdownDisposition> = {}
          res.items.forEach((it) => {
            map[it.taskId] = it.disposition
          })
          setDispositions(map)
        }
      } finally {
        if (!cancelled) setIsAnalyzing(false)
      }
    }

    run()
    return () => {
      cancelled = true
    }
  }, [isOpen, mode, budgetMinutes, todayStr, activeTodayTasks.length, completedTodayTasks.length])

  if (!isOpen) return null

  const taskMap = new Map(activeTodayTasks.map((t) => [t.id, t]))
  const totalTodayMinutes = activeTodayTasks.reduce(
    (sum, t) => sum + (t.estimated_minutes || 30),
    0
  )

  const getTomorrowStr = () => {
    const [y, m, d] = todayStr.split('-').map(Number)
    const dt = new Date(y, (m || 1) - 1, d || 1)
    dt.setDate(dt.getDate() + 1)
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`
  }

  const handleConfirmPlanner = () => {
    if (!planResult) return
    const updates = planResult.deferSuggestions
      .filter((d) => selectedDeferIds.has(d.taskId))
      .map((d) => ({ taskId: d.taskId, newDate: d.suggestedDate }))
    onApplyTodayPlan(updates)
    onClose()
  }

  const handleConfirmShutdown = () => {
    if (!shutdownResult) return
    const tomorrow = getTomorrowStr()
    const updates = activeTodayTasks.map((t) => ({
      taskId: t.id,
      disposition: dispositions[t.id] || 'defer_tomorrow',
      tomorrowDate: tomorrow,
    }))
    onApplyShutdown(updates)
    onClose()
  }

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-2xl ytm-modal rounded-3xl overflow-hidden flex flex-col h-[min(620px,86vh)] text-slate-900 dark:text-white ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              {mode === 'planner' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-sm font-bold">
                {mode === 'planner' ? 'AI 晨间智能排期与削峰' : 'AI 晚间收工仪式 (Daily Shutdown)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                {mode === 'planner'
                  ? `当前今日待办 ${activeTodayTasks.length} 项 · 预计 ${Math.round((totalTodayMinutes / 60) * 10) / 10}h`
                  : `今日已交付 ${completedTodayTasks.length} 项 · 待收尾 ${activeTodayTasks.length} 项`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <div className="flex p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode('planner')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  mode === 'planner'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                晨间削峰
              </button>
              <button
                type="button"
                onClick={() => setMode('shutdown')}
                className={`px-3 py-1 rounded-full transition-all cursor-pointer ${
                  mode === 'shutdown'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                晚间复盘
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {mode === 'planner' && (
            <>
              {/* 精力预算选择器 */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl ytm-surface text-xs">
                <span className="font-semibold flex items-center space-x-1.5">
                  <Clock className="w-4 h-4 text-emerald-500" />
                  <span>今日专注精力预算</span>
                </span>
                <div className="flex items-center space-x-1.5">
                  {[
                    { label: '轻量 3h', val: 180 },
                    { label: '标准 4h', val: 240 },
                    { label: '冲刺 6h', val: 360 },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setBudgetMinutes(opt.val)}
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                        budgetMinutes === opt.val
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-600 dark:text-zinc-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {isAnalyzing ? (
                <div className="py-16 flex flex-col items-center justify-center space-y-3">
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    AI 正在评估优先级、耗时与截止日期，生成最佳削峰排期...
                  </p>
                </div>
              ) : planResult ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-start space-x-2.5 text-xs">
                    <Sparkles className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-medium text-emerald-700 dark:text-emerald-300 leading-relaxed">
                        {planResult.coachingSummary}
                      </p>
                      <span className="inline-block text-[10px] opacity-65 font-mono">
                        引擎: {planResult.usedEngine === 'ai' ? 'LLM 深度语义规划' : '本地容量启发式引擎'}
                      </span>
                    </div>
                  </div>

                  {/* 今日核心保留 */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-600 dark:text-zinc-300 flex items-center justify-between">
                      <span>建议今日保留 ({planResult.keepIds.length} 项)</span>
                      <span className="text-[11px] text-emerald-500">Top {planResult.topFocusIds.length} 优先聚焦</span>
                    </div>
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {planResult.keepIds.map((id) => {
                        const t = taskMap.get(id)
                        if (!t) return null
                        const isTop = planResult.topFocusIds.includes(id)
                        return (
                          <div
                            key={id}
                            className="px-3 py-2 rounded-2xl ytm-surface flex items-center justify-between text-xs"
                          >
                            <div className="flex items-center space-x-2 min-w-0">
                              {isTop && (
                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-500 text-[10px] font-bold shrink-0 flex items-center space-x-0.5">
                                  <Zap className="w-2.5 h-2.5" />
                                  <span>TOP</span>
                                </span>
                              )}
                              <span className="truncate font-medium">{t.title}</span>
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 dark:text-zinc-500 shrink-0 ml-2">
                              {t.estimated_minutes || 30}m
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* 建议平滑顺延 */}
                  {planResult.deferSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                        建议平滑顺延 ({selectedDeferIds.size}/{planResult.deferSuggestions.length} 项已勾选)
                      </div>
                      <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                        {planResult.deferSuggestions.map((d) => {
                          const t = taskMap.get(d.taskId)
                          if (!t) return null
                          const checked = selectedDeferIds.has(d.taskId)
                          return (
                            <button
                              key={d.taskId}
                              type="button"
                              onClick={() => {
                                setSelectedDeferIds((prev) => {
                                  const next = new Set(prev)
                                  if (next.has(d.taskId)) next.delete(d.taskId)
                                  else next.add(d.taskId)
                                  return next
                                })
                              }}
                              className={`w-full text-left px-3 py-2 rounded-2xl border transition-all flex items-center justify-between text-xs cursor-pointer ${
                                checked
                                  ? 'bg-sky-500/10 border-sky-500/30'
                                  : 'ytm-surface opacity-60'
                              }`}
                            >
                              <div className="flex items-center space-x-2.5 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                                    checked
                                      ? 'bg-sky-500 border-sky-500 text-white'
                                      : 'border-slate-400/50'
                                  }`}
                                >
                                  {checked && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                <div className="min-w-0">
                                  <div className="truncate font-medium">{t.title}</div>
                                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 truncate">
                                    {d.reason}
                                  </div>
                                </div>
                              </div>
                              <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] font-mono text-[10px] shrink-0 ml-2">
                                <Calendar className="w-2.5 h-2.5 text-sky-400" />
                                <span>{d.suggestedDate}</span>
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </>
          )}

          {mode === 'shutdown' && (
            <>
              {isAnalyzing ? (
                <div className="py-16 flex flex-col items-center justify-center space-y-3">
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-500" />
                  <p className="text-xs text-slate-500 dark:text-zinc-400">
                    正在盘点今日成果并生成晚间收工建议...
                  </p>
                </div>
              ) : shutdownResult ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-sky-500/5 to-transparent border border-emerald-500/20 space-y-2">
                    <div className="flex items-center space-x-2 text-xs font-bold text-emerald-500">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>今日交付盘点</span>
                    </div>
                    <p className="text-xs leading-relaxed text-slate-700 dark:text-zinc-200">
                      {shutdownResult.winSummary}
                    </p>
                    <p className="text-[11px] text-sky-500 font-medium flex items-center space-x-1">
                      <ArrowRight className="w-3 h-3" />
                      <span>{shutdownResult.tomorrowFocusHint}</span>
                    </p>
                  </div>

                  {activeTodayTasks.length === 0 ? (
                    <div className="py-10 text-center space-y-2 rounded-2xl ytm-surface">
                      <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
                      <p className="text-xs font-semibold">今日待办已全部清空，安心休息吧！</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                        未完成事项处置 ({activeTodayTasks.length} 项)
                      </div>
                      <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                        {activeTodayTasks.map((t) => {
                          const disp = dispositions[t.id] || 'defer_tomorrow'
                          return (
                            <div
                              key={t.id}
                              className="p-3 rounded-2xl ytm-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-medium truncate">{t.title}</span>
                              <div className="flex items-center space-x-1 shrink-0">
                                {[
                                  { id: 'defer_tomorrow' as const, label: '顺延明天' },
                                  { id: 'move_to_inbox' as const, label: '回收集箱' },
                                  { id: 'keep_today' as const, label: '今晚做完' },
                                ].map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() =>
                                      setDispositions((prev) => ({ ...prev, [t.id]: opt.id }))
                                    }
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all cursor-pointer ${
                                      disp === opt.id
                                        ? 'bg-emerald-500 text-slate-950 font-bold'
                                        : 'bg-black/[0.04] dark:bg-white/[0.06] text-slate-500 dark:text-zinc-400'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <button type="button" onClick={onClose} className="ytm-pill-btn px-4 py-2 text-xs font-medium cursor-pointer">
            取消
          </button>

          {mode === 'planner' ? (
            <button
              type="button"
              disabled={isAnalyzing || !planResult || selectedDeferIds.size === 0}
              onClick={handleConfirmPlanner}
              className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 disabled:opacity-45 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {selectedDeferIds.size > 0
                  ? `一键削峰顺延 (${selectedDeferIds.size} 项)`
                  : '无需顺延'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleConfirmShutdown}
              className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 disabled:opacity-45 cursor-pointer"
            >
              <Inbox className="w-3.5 h-3.5" />
              <span>完成晚间收工</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
