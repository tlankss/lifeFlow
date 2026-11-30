import React, { useState, useEffect } from 'react'
import { X, Activity, Flame, Heart, Timer, CheckCircle2, Calendar, Smile, Minus, BatteryLow } from 'lucide-react'
import confetti from 'canvas-confetti'
import { Task, RunningTaskMeta } from '../../types'
import { useModalDismiss } from '../../hooks/useModalDismiss'
import { DatePicker } from '../DatePicker'

interface RunningLogModalProps {
  isOpen: boolean
  onClose: () => void
  task: Task | null // null 表示新建跑步任务或即时打卡；非 null 表示对已有跑步任务进行完成打卡
  onSaveRunningTask: (taskData: Partial<Task>, existingTaskId?: string) => void
}

const RUN_TYPE_OPTIONS: {
  value: RunningTaskMeta['run_type']
  label: string
  badgeColor: string
  defaultKm: number
  defaultPace: string
}[] = [
  { value: 'easy', label: '轻松有氧跑 (Easy Run)', badgeColor: 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400', defaultKm: 5, defaultPace: "6'00\"" },
  { value: 'tempo', label: '乳酸阈节奏跑 (Tempo)', badgeColor: 'bg-orange-500/15 text-orange-500 dark:text-orange-400', defaultKm: 6, defaultPace: "5'20\"" },
  { value: 'interval', label: '变速间歇跑 (Interval)', badgeColor: 'bg-rose-500/15 text-rose-500 dark:text-rose-400', defaultKm: 5, defaultPace: "4'50\"" },
  { value: 'long', label: 'LSD 长距离耐力跑', badgeColor: 'bg-sky-500/15 text-sky-500 dark:text-sky-400', defaultKm: 10, defaultPace: "6'15\"" },
  { value: 'recovery', label: '排酸恢复慢跑 (Recovery)', badgeColor: 'bg-teal-500/15 text-teal-500 dark:text-teal-400', defaultKm: 3, defaultPace: "6'40\"" },
]

const FEELING_OPTIONS: { value: NonNullable<RunningTaskMeta['feeling']>; label: string }[] = [
  { value: 'great', label: '状态极佳' },
  { value: 'good', label: '轻松舒适' },
  { value: 'normal', label: '正常输出' },
  { value: 'tired', label: '略感疲惫' },
]

const getTodayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const RunningLogModal: React.FC<RunningLogModalProps> = ({
  isOpen,
  onClose,
  task,
  onSaveRunningTask,
}) => {
  const isCheckInMode = Boolean(task)

  const [mode, setMode] = useState<'schedule' | 'checkin'>('checkin')
  const [runType, setRunType] = useState<RunningTaskMeta['run_type']>('easy')
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState(getTodayStr())
  const [targetKm, setTargetKm] = useState<number>(5)
  const [actualKm, setActualKm] = useState<number>(5)
  const [targetPace, setTargetPace] = useState<string>("6'00\"")
  const [durationMins, setDurationMins] = useState<number>(30)
  const [heartRate, setHeartRate] = useState<string>('148')
  const [feeling, setFeeling] = useState<NonNullable<RunningTaskMeta['feeling']>>('good')
  const [notes, setNotes] = useState<string>('')

  useEffect(() => {
    if (!isOpen) return
    if (task) {
      setMode('checkin')
      const meta = task.running_meta
      setRunType(meta?.run_type || 'easy')
      setTitle(task.title)
      setDueDate(task.due_date || getTodayStr())
      const tKm = meta?.target_distance_km || 5
      setTargetKm(tKm)
      setActualKm(meta?.actual_distance_km || tKm)
      setTargetPace(meta?.target_pace || "6'00\"")
      setDurationMins(meta?.actual_duration_minutes || task.actual_minutes || task.estimated_minutes || Math.round(tKm * 6))
      setHeartRate(meta?.heart_rate_avg ? String(meta.heart_rate_avg) : '148')
      setFeeling(meta?.feeling || 'good')
      setNotes(task.output_notes || task.notes || '')
    } else {
      setMode('checkin')
      setRunType('easy')
      setTitle('轻松有氧跑 5.0 km')
      setDueDate(getTodayStr())
      setTargetKm(5)
      setActualKm(5)
      setTargetPace("6'00\"")
      setDurationMins(30)
      setHeartRate('148')
      setFeeling('good')
      setNotes('')
    }
  }, [isOpen, task])

  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose })

  if (!isOpen) return null

  // 自动根据实际距离与用时计算配速 (min'sec"/km) 与卡路里
  const calculatedPace = (() => {
    if (!actualKm || actualKm <= 0 || !durationMins || durationMins <= 0) return targetPace
    const paceDecimal = durationMins / actualKm
    const mins = Math.floor(paceDecimal)
    const secs = Math.round((paceDecimal - mins) * 60)
    return `${mins}'${secs < 10 ? '0' : ''}${secs === 60 ? '00' : secs}"`
  })()

  const calculatedCalories = Math.round((actualKm || targetKm) * 65)

  const handleSelectRunType = (opt: (typeof RUN_TYPE_OPTIONS)[number]) => {
    setRunType(opt.value)
    if (!task) {
      setTargetKm(opt.defaultKm)
      setActualKm(opt.defaultKm)
      setTargetPace(opt.defaultPace)
      setDurationMins(Math.round(opt.defaultKm * 6))
      const cleanName = opt.label.split(' (')[0]
      setTitle(`${cleanName} ${opt.defaultKm}.0 km`)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const now = new Date().toISOString()
    const todayStr = getTodayStr()
    const isCompleting = mode === 'checkin'

    const runningMeta: RunningTaskMeta = {
      ...(task?.running_meta || {}),
      run_type: runType,
      target_distance_km: Number(targetKm) || 5,
      target_pace: targetPace,
      ...(isCompleting
        ? {
            actual_distance_km: Number(actualKm) || Number(targetKm) || 5,
            actual_duration_minutes: Number(durationMins) || 30,
            actual_pace: calculatedPace,
            heart_rate_avg: heartRate ? Number(heartRate) : undefined,
            calories: calculatedCalories,
            feeling,
          }
        : {}),
    }

    const finalTitle =
      title.trim() ||
      `跑步训练 ${(isCompleting ? actualKm : targetKm).toFixed(1)} km`

    const payload: Partial<Task> = {
      title: finalTitle,
      notes: notes || `目标距离 ${targetKm}km · 目标配速 ${targetPace}`,
      output_notes: isCompleting ? notes : undefined,
      priority: task?.priority || 'p2',
      project_id: task?.project_id || 'life',
      estimated_minutes: Math.round((Number(targetKm) || 5) * 6),
      actual_minutes: isCompleting ? Number(durationMins) || 30 : 0,
      due_date: dueDate,
      is_today: dueDate === todayStr || Boolean(task?.is_today),
      status: isCompleting ? 'completed' : 'todo',
      completed_at: isCompleting ? now : undefined,
      updated_at: now,
      task_type: 'running',
      running_meta: runningMeta,
    }

    if (isCompleting) {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.75 } })
    }

    onSaveRunningTask(payload, task?.id)
    onClose()
  }

  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag animate-apple-fade-in"
    >
      <div className="w-full max-w-lg ytm-modal rounded-3xl overflow-hidden animate-apple-spring-in text-slate-900 dark:text-white flex flex-col max-h-[86vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-black/[0.02] dark:bg-white/[0.02] shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-orange-400">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isCheckInMode ? '跑步训练完成打卡' : '记录跑步 / 安排训练计划'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                自动换算平均配速与卡路里消耗，同步至 Today 与个人数据库
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] apple-press"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {/* Mode Switcher if creating new */}
          {!isCheckInMode && (
            <div className="flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => setMode('checkin')}
                className={`flex-1 py-1.5 rounded-full text-xs font-semibold flex items-center justify-center space-x-1.5 apple-press-subtle transition-all ${
                  mode === 'checkin'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>直接完成跑步打卡</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('schedule')}
                className={`flex-1 py-1.5 rounded-full text-xs font-semibold flex items-center justify-center space-x-1.5 apple-press-subtle transition-all ${
                  mode === 'schedule'
                    ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs'
                    : 'text-slate-500 dark:text-zinc-400'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>排入待跑计划 (Today/日历)</span>
              </button>
            </div>
          )}

          {/* Run Type Pills */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1.5">
              训练类型
            </label>
            <div className="flex flex-wrap gap-1.5">
              {RUN_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectRunType(opt)}
                  className={`ytm-chip px-3 py-1.5 text-xs font-medium apple-press-subtle transition-all ${
                    runType === opt.value ? 'ytm-chip-active' : ''
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                训练标题
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：傍晚轻松有氧跑 5.0 km"
                className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                日期
              </label>
              <DatePicker
                value={dueDate}
                onChange={(nextDate) => setDueDate(nextDate || getTodayStr())}
                size="sm"
                className="w-full justify-between rounded-xl py-2 px-2.5 bg-black/[0.03] dark:bg-white/[0.06]"
              />
            </div>
          </div>

          {mode === 'checkin' ? (
            <>
              {/* Metrics Grid: Distance, Duration, Heart Rate */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                    实际距离 (km)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="100"
                    value={actualKm}
                    onChange={(e) => setActualKm( parseFloat(e.target.value) || 0 )}
                    className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-sm font-bold text-orange-400 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                    实际用时 (分钟)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    max="600"
                    value={durationMins}
                    onChange={(e) => setDurationMins( parseInt(e.target.value, 10) || 0 )}
                    className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                    平均心率 (bpm)
                  </label>
                  <input
                    type="number"
                    min="60"
                    max="220"
                    value={heartRate}
                    onChange={(e) => setHeartRate(e.target.value)}
                    placeholder="148"
                    className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-sm font-bold text-rose-400 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 tabular-nums"
                  />
                </div>
              </div>

              {/* Live Computed Pace & Calories Display Card */}
              <div className="p-3.5 rounded-2xl ytm-surface flex items-center justify-around text-center">
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center justify-center space-x-1">
                    <Timer className="w-3 h-3 text-orange-400" />
                    <span>实时换算平均配速</span>
                  </div>
                  <div className="text-base font-mono font-bold text-orange-400 mt-0.5 tabular-nums">
                    {calculatedPace} /km
                  </div>
                </div>
                <div className="h-7 w-px bg-black/10 dark:bg-white/10" />
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center justify-center space-x-1">
                    <Flame className="w-3 h-3 text-amber-400" />
                    <span>预估消耗热量</span>
                  </div>
                  <div className="text-base font-mono font-bold text-amber-400 mt-0.5 tabular-nums">
                    {calculatedCalories} kcal
                  </div>
                </div>
                <div className="h-7 w-px bg-black/10 dark:bg-white/10" />
                <div>
                  <div className="text-[10px] text-slate-500 dark:text-zinc-400 flex items-center justify-center space-x-1">
                    <Heart className="w-3 h-3 text-rose-400" />
                    <span>心率区间</span>
                  </div>
                  <div className="text-xs font-bold text-rose-400 mt-1">
                    {Number(heartRate) > 165 ? '无氧耐力区' : Number(heartRate) > 140 ? '黄金有氧燃脂' : '轻松热身区'}
                  </div>
                </div>
              </div>

              {/* Feeling Selector */}
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1.5">
                  运动体感反馈
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {FEELING_OPTIONS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => setFeeling(f.value)}
                      className={`py-2 px-2 rounded-xl border text-xs font-medium flex flex-col items-center space-y-1 apple-press-subtle transition-all ${
                        feeling === f.value
                          ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold shadow-xs'
                          : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {f.value === 'great' ? (
                        <Flame className="w-4 h-4" />
                      ) : f.value === 'good' ? (
                        <Smile className="w-4 h-4" />
                      ) : f.value === 'normal' ? (
                        <Minus className="w-4 h-4" />
                      ) : (
                        <BatteryLow className="w-4 h-4" />
                      )}
                      <span>{f.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* Schedule Future Run Mode */
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                  目标距离 (km)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="100"
                  value={targetKm}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value) || 5
                    setTargetKm(val)
                    setActualKm(val)
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-sm font-bold text-orange-400 focus:outline-none focus:border-slate-900 dark:focus:border-white/40"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
                  目标配速 (例如 5'45")
                </label>
                <input
                  type="text"
                  value={targetPace}
                  onChange={(e) => setTargetPace(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40"
                />
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-zinc-400 mb-1">
              路线 / 身体状态备注 (可选)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：滨江绿道夜跑，后半程呼吸均匀，步频 176..."
              className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 resize-none"
            />
          </div>
          </div>

          {/* Sticky Footer */}
          <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end space-x-2.5 shrink-0 bg-black/[0.02] dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={onClose}
              className="ytm-pill-btn px-4 py-2 text-xs font-semibold apple-press"
            >
              取消
            </button>
            <button
              type="submit"
              className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 apple-press cursor-pointer"
            >
              {mode === 'checkin' ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>确认打卡并同步成绩</span>
                </>
              ) : (
                <>
                  <Calendar className="w-4 h-4" />
                  <span>加入训练日程</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
