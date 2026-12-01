import React, { useState, useMemo } from 'react'
import { X, Sparkles, Loader2, Calendar, Check, Activity, ShieldAlert } from 'lucide-react'
import { Task, Project } from '../../types'
import { CustomSelect } from '../CustomSelect'
import { NumberStepper } from '../NumberStepper'
import { DatePicker } from '../DatePicker'
import {
  computeDailyWorkloadMap,
  generateAIRunningPlanService,
  GeneratedRunningPlanResult,
} from '../../services/runningAI'

interface AIRunningPlanModalProps {
  isOpen: boolean
  onClose: () => void
  tasks: Task[]
  onConfirmPlan: (params: {
    planTitle: string
    weeklyTargetKm: number
    workouts: GeneratedRunningPlanResult['workouts']
    createThingsProject: boolean
  }) => Promise<void>
}

const GOAL_OPTIONS = [
  { value: '5k', label: '5公里入门 / 破30' },
  { value: '10k', label: '10公里耐力突破' },
  { value: 'half_marathon', label: '半程马拉松备赛' },
  { value: 'fat_burn', label: '高效燃脂塑形' },
]

const LEVEL_OPTIONS = [
  { value: 'zero', label: '零基础 / 刚起步' },
  { value: 'beginner', label: '能连跑 3~5 km' },
  { value: 'intermediate', label: '稳定跑 5~10 km' },
  { value: 'advanced', label: '进阶跑者（10 km+）' },
]

const WEEK_OPTIONS = [
  { value: '2', label: '2 周短期特训' },
  { value: '4', label: '4 周标准周期' },
  { value: '6', label: '6 周进阶周期' },
  { value: '8', label: '8 周完整备赛' },
]

const WEEKDAY_CHIPS = [
  { day: 1, label: '一' },
  { day: 2, label: '二' },
  { day: 3, label: '三' },
  { day: 4, label: '四' },
  { day: 5, label: '五' },
  { day: 6, label: '六' },
  { day: 0, label: '日' },
]

const getTodayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const AIRunningPlanModal: React.FC<AIRunningPlanModalProps> = ({
  isOpen,
  onClose,
  tasks,
  onConfirmPlan,
}) => {
  const [goalType, setGoalType] = useState<'5k' | '10k' | 'half_marathon' | 'fat_burn'>('5k')
  const [currentLevel, setCurrentLevel] = useState<'zero' | 'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [targetWeeks, setTargetWeeks] = useState<string>('4')
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3)
  const [preferredWeekdays, setPreferredWeekdays] = useState<number[]>([2, 4, 0])
  const [currentPace, setCurrentPace] = useState("6'20\"")
  const [startDate, setStartDate] = useState(getTodayStr())
  const [avoidBusyDays, setAvoidBusyDays] = useState(true)
  const [createThingsProject, setCreateThingsProject] = useState(true)

  const [isGenerating, setIsGenerating] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [generated, setGenerated] = useState<GeneratedRunningPlanResult | null>(null)

  const busyMap = useMemo(() => computeDailyWorkloadMap(tasks), [tasks])
  const busyDaysCount = useMemo(
    () => Object.values(busyMap).filter((mins) => mins >= 240).length,
    [busyMap]
  )

  const toggleWeekday = (day: number) => {
    setPreferredWeekdays((prev) => {
      if (prev.includes(day)) {
        return prev.length > 1 ? prev.filter((d) => d !== day) : prev
      }
      return [...prev, day]
    })
  }

  const handleGenerate = async () => {
    setIsGenerating(true)
    try {
      const res = await generateAIRunningPlanService({
        goalType,
        targetWeeks: Number(targetWeeks) || 4,
        daysPerWeek,
        preferredWeekdays,
        currentLevel,
        currentPace: currentPace.trim() || "6'20\"",
        startDate,
        busyDates: avoidBusyDays ? busyMap : {},
      })
      setGenerated(res)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleConfirm = async () => {
    if (!generated) return
    setIsSaving(true)
    try {
      await onConfirmPlan({
        planTitle: generated.planTitle,
        weeklyTargetKm: generated.weeklyTargetKm,
        workouts: generated.workouts,
        createThingsProject,
      })
      setGenerated(null)
      onClose()
    } finally {
      setIsSaving(false)
    }
  }

  // 按周分组预览
  const groupedByWeek = useMemo(() => {
    if (!generated) return []
    const map = new Map<number, { sectionName: string; items: GeneratedRunningPlanResult['workouts'] }>()
    for (const w of generated.workouts) {
      const idx = w.week_index || 1
      if (!map.has(idx)) {
        map.set(idx, { sectionName: w.section_name || `第 ${idx} 周`, items: [] })
      }
      map.get(idx)!.items.push(w)
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0])
  }, [generated])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4 animate-apple-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col apple-glass rounded-3xl shadow-apple-modal overflow-hidden animate-apple-spring-in no-drag"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/15 text-orange-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                AI 私人跑步教练 · 定制周期计划
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-white/50">
                结合体能基础与工作日程负荷，自动生成分阶段课表与 Things 3 进度专项
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!generated ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    训练目标
                  </label>
                  <CustomSelect
                    value={goalType}
                    onChange={(v) => setGoalType(v as any)}
                    options={GOAL_OPTIONS}
                    className="w-full justify-between"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    当前体能底子
                  </label>
                  <CustomSelect
                    value={currentLevel}
                    onChange={(v) => setCurrentLevel(v as any)}
                    options={LEVEL_OPTIONS}
                    className="w-full justify-between"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    训练周期
                  </label>
                  <CustomSelect
                    value={targetWeeks}
                    onChange={setTargetWeeks}
                    options={WEEK_OPTIONS}
                    className="w-full justify-between"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    每周训练次数
                  </label>
                  <NumberStepper
                    value={daysPerWeek}
                    onChange={setDaysPerWeek}
                    min={2}
                    max={6}
                    step={1}
                    suffix="次/周"
                    className="w-full rounded-full"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    参考轻松跑配速
                  </label>
                  <div className="flex items-center justify-between h-[38px] px-3.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] focus-within:border-orange-500/50 transition-colors">
                    <input
                      type="text"
                      value={currentPace}
                      onChange={(e) => setCurrentPace(e.target.value)}
                      placeholder="6'20&quot;"
                      className="flex-1 min-w-0 bg-transparent text-xs font-mono font-semibold text-slate-900 dark:text-white focus:outline-none"
                    />
                    <span className="text-[11px] font-mono text-slate-400 dark:text-white/40 shrink-0 ml-2 select-none">
                      min/km
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                    计划开始日期
                  </label>
                  <DatePicker
                    value={startDate}
                    onChange={setStartDate}
                    className="w-full justify-between"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-2">
                  偏好训练日（将优先在这些天排课）
                </label>
                <div className="grid grid-cols-7 gap-2">
                  {WEEKDAY_CHIPS.map((c) => {
                    const active = preferredWeekdays.includes(c.day)
                    return (
                      <button
                        key={c.day}
                        type="button"
                        onClick={() => toggleWeekday(c.day)}
                        className={`h-9 rounded-full text-xs font-semibold transition-all cursor-pointer apple-press ${
                          active
                            ? 'bg-orange-500 text-white shadow-sm'
                            : 'bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12]'
                        }`}
                      >
                        周{c.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* lifeFlow 独有：工作负荷避让 + Things 3 专项 */}
              <div className="p-4 rounded-2xl bg-orange-500/[0.06] border border-orange-500/20 space-y-3">
                <button
                  type="button"
                  onClick={() => setAvoidBusyDays((v) => !v)}
                  className="w-full flex items-start space-x-3 text-left cursor-pointer group"
                >
                  <div
                    className={`mt-0.5 w-4 h-4 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                      avoidBusyDays
                        ? 'bg-orange-500 text-white'
                        : 'border border-slate-400/50 dark:border-white/25 bg-transparent'
                    }`}
                  >
                    {avoidBusyDays && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <div className="text-xs">
                    <div className="font-semibold text-slate-900 dark:text-white flex items-center space-x-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      <span>智能避让高压工作日（lifeFlow 日程联动）</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-white/55 mt-0.5">
                      {busyDaysCount > 0
                        ? `已检测到未来有 ${busyDaysCount} 天工作任务超 4 小时，将自动降载为恢复跑或错峰排期`
                        : '当某天工作任务超过 4 小时时，AI 自动将高强度训练降载为轻量恢复跑'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setCreateThingsProject((v) => !v)}
                  className="w-full flex items-center space-x-3 text-left cursor-pointer pt-1 border-t border-orange-500/10"
                >
                  <div
                    className={`w-4 h-4 rounded-md flex items-center justify-center transition-colors shrink-0 ${
                      createThingsProject
                        ? 'bg-orange-500 text-white'
                        : 'border border-slate-400/50 dark:border-white/25 bg-transparent'
                    }`}
                  >
                    {createThingsProject && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <span className="text-xs font-medium text-slate-800 dark:text-white/85">
                    在侧边栏创建「进行中的专项」（带实时圆环进度条 & 按周分阶段）
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {generated.planTitle}
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-0.5">
                    共生成 {generated.workouts.length} 节训练课 · 建议周跑量 {generated.weeklyTargetKm} km ·{' '}
                    {generated.source === 'ai' ? 'AI 教练定制' : '科学周期算法生成'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGenerated(null)}
                  className="text-xs font-semibold text-slate-600 dark:text-white/75 hover:underline cursor-pointer"
                >
                  调整参数
                </button>
              </div>

              <div className="space-y-3">
                {groupedByWeek.map(([weekIdx, group]) => (
                  <div
                    key={weekIdx}
                    className="p-3.5 rounded-2xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] space-y-2"
                  >
                    <div className="text-xs font-bold text-slate-800 dark:text-white flex items-center space-x-2">
                      <span className="w-1.5 h-3.5 rounded-full bg-orange-500" />
                      <span>{group.sectionName}</span>
                    </div>
                    <div className="space-y-1.5">
                      {group.items.map((w, i) => (
                        <div
                          key={i}
                          className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-white/70 dark:bg-white/[0.04]"
                        >
                          <div className="flex items-center space-x-2 min-w-0">
                            <Calendar className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                            <span className="font-mono text-[11px] text-slate-500 dark:text-white/50 shrink-0">
                              {w.due_date}
                            </span>
                            <span className="font-medium text-slate-800 dark:text-white truncate">
                              {w.title}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-orange-500 shrink-0 ml-2">
                            {w.target_pace}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end space-x-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            取消
          </button>

          {!generated ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="px-5 py-2 rounded-full text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600 flex items-center space-x-1.5 shadow-sm apple-press cursor-pointer disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>教练正在排课...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>生成专属周期课表</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSaving}
              className="px-5 py-2 rounded-full text-xs font-semibold text-white bg-emerald-500 hover:bg-emerald-600 flex items-center space-x-1.5 shadow-sm apple-press cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>写入日程中...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>确认导入 ({generated.workouts.length} 课)</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
