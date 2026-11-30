import React, { useState, useEffect } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Check,
  CheckSquare,
  X,
  Clock,
  ArrowRight,
} from 'lucide-react'
import { Task, Project, ModuleId } from '../types'
import { getEnabledModuleDefs, lookupEnabledModuleForTaskType } from '../modules/registry'
import { useSlidingIndicator } from '../hooks/useSlidingIndicator'

interface CalendarViewProps {
  tasks: Task[]
  projects: Project[]
  enabledModules?: ModuleId[]
  onSelectDateTask: (dateStr: string) => void
  onToggleComplete: (task: Task) => void
  onEditTask: (task: Task) => void
  onOpenRunningLog?: (task: Task) => void
  onOpenReadingProgress?: (task: Task) => void
  onRescheduleTask?: (task: Task, newDateStr: string) => void
  onMonthChange?: (year: number, month: number) => void
}

const formatYMD = (d: Date): string => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const addDaysYMD = (dateStr: string, offset: number): string => {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  dt.setDate(dt.getDate() + offset)
  return formatYMD(dt)
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  projects,
  enabledModules = ['reading', 'running', 'analytics'],
  onSelectDateTask,
  onToggleComplete,
  onEditTask,
  onOpenRunningLog,
  onOpenReadingProgress,
  onRescheduleTask,
  onMonthChange,
}) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [calendarMode, setCalendarMode] = useState<'week' | 'month'>('month')
  const [domainFilter, setDomainFilter] = useState<string>('all')
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)
  const [dragOverDateStr, setDragOverDateStr] = useState<string | null>(null)
  const [inspectedDateStr, setInspectedDateStr] = useState<string | null>(null)
  const [isClosingDrawer, setIsClosingDrawer] = useState(false)
  const modeTabs = useSlidingIndicator(calendarMode)
  const domainTabs = useSlidingIndicator(domainFilter, [enabledModules.length])

  const closeDrawer = () => {
    if (isClosingDrawer || !inspectedDateStr) return
    setIsClosingDrawer(true)
    setTimeout(() => {
      setInspectedDateStr(null)
      setIsClosingDrawer(false)
    }, 210)
  }

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()

  useEffect(() => {
    onMonthChange?.(year, month + 1)
  }, [year, month, onMonthChange])

  const handlePrev = () => {
    if (calendarMode === 'week') {
      const next = new Date(currentDate)
      next.setDate(next.getDate() - 7)
      setCurrentDate(next)
    } else {
      setCurrentDate(new Date(year, month - 1, 1))
    }
  }

  const handleNext = () => {
    if (calendarMode === 'week') {
      const next = new Date(currentDate)
      next.setDate(next.getDate() + 7)
      setCurrentDate(next)
    } else {
      setCurrentDate(new Date(year, month + 1, 1))
    }
  }

  const handleToday = () => {
    setCurrentDate(new Date())
  }

  // 键盘左右方向键快速切周/切月，Esc 关闭日期详情抽屉
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'Escape' && inspectedDateStr) {
        closeDrawer()
      } else if (e.key === 'ArrowLeft' && !inspectedDateStr) {
        handlePrev()
      } else if (e.key === 'ArrowRight' && !inspectedDateStr) {
        handleNext()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [calendarMode, year, month, currentDate, inspectedDateStr])

  const now = new Date()
  const todayStr = formatYMD(now)
  const monthNames = [
    '一月',
    '二月',
    '三月',
    '四月',
    '五月',
    '六月',
    '七月',
    '八月',
    '九月',
    '十月',
    '十一月',
    '十二月',
  ]

  let gridCells: ({ day: number; weekday?: string; label?: string; dateStr: string } | null)[] = []
  let totalWeeks = 1
  const weekdayShort = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']

  if (calendarMode === 'week') {
    const dayOfWeek = currentDate.getDay()
    const monday = new Date(currentDate)
    monday.setDate(currentDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1))
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      gridCells.push({
        day: d.getDate(),
        weekday: weekdayShort[i],
        label: `${d.getMonth() + 1}/${d.getDate()}`,
        dateStr: formatYMD(d),
      })
    }
  } else {
    const firstDayOfMonth = new Date(year, month, 1)
    const lastDayOfMonth = new Date(year, month + 1, 0)
    const daysInMonth = lastDayOfMonth.getDate()

    let startDayOffset = firstDayOfMonth.getDay() - 1
    if (startDayOffset === -1) startDayOffset = 6

    for (let i = 0; i < startDayOffset; i++) {
      gridCells.push(null)
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const formattedMonth = month + 1 < 10 ? `0${month + 1}` : `${month + 1}`
      const formattedDay = day < 10 ? `0${day}` : `${day}`
      const dateStr = `${year}-${formattedMonth}-${formattedDay}`
      gridCells.push({ day, dateStr })
    }

    totalWeeks = Math.ceil((startDayOffset + daysInMonth) / 7)
    const totalSlots = totalWeeks * 7
    while (gridCells.length < totalSlots) {
      gridCells.push(null)
    }
  }

  const filterModules = getEnabledModuleDefs(enabledModules).filter((m) =>
    Boolean(m.taskIntegration)
  )

  const getProjectColor = (projId: string) => {
    const proj = projects.find((p) => p.id === projId)
    return proj ? proj.color : '#3B82F6'
  }

  const getTasksForDate = (dateStr: string) =>
    tasks.filter((t) => {
      if (t.due_date !== dateStr || t.is_deleted) return false
      if (domainFilter !== 'all') {
        const tType = t.task_type || 'normal'
        if (tType !== domainFilter) return false
      }
      return true
    })

  const openTaskAction = (t: Task) => {
    const pluginMod = lookupEnabledModuleForTaskType(t.task_type, enabledModules)
    if (pluginMod?.id === 'running' && onOpenRunningLog) {
      onOpenRunningLog(t)
    } else if (pluginMod?.id === 'reading' && onOpenReadingProgress) {
      onOpenReadingProgress(t)
    } else {
      onEditTask(t)
    }
  }

  const inspectedTasks = inspectedDateStr ? getTasksForDate(inspectedDateStr) : []

  return (
    <div className="flex-1 min-h-0 p-4 sm:p-6 flex flex-col overflow-hidden no-drag select-none relative">
      {/* Row 1: Title + View Toggle + Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
        <div className="flex items-center space-x-2.5 min-w-0">
          <CalendarIcon className="w-5 h-5 text-emerald-400 shrink-0" />
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
            {year}年 {monthNames[month]} {calendarMode === 'week' ? '周日程' : '日程排期'}
          </h3>

          <div
            ref={modeTabs.containerRef}
            className="relative inline-flex items-center p-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] text-[11px] shrink-0"
          >
            <span
              aria-hidden="true"
              style={modeTabs.indicatorStyle}
              className="pointer-events-none absolute top-0 left-0 rounded-full bg-white dark:bg-white shadow-xs z-0"
            />
            <button
              ref={modeTabs.registerItem('week')}
              type="button"
              onClick={() => setCalendarMode('week')}
              className={`relative z-10 px-2.5 sm:px-3 py-1 rounded-full font-semibold transition-colors duration-200 cursor-pointer ${
                calendarMode === 'week'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              周视图
            </button>
            <button
              ref={modeTabs.registerItem('month')}
              type="button"
              onClick={() => setCalendarMode('month')}
              className={`relative z-10 px-2.5 sm:px-3 py-1 rounded-full font-semibold transition-colors duration-200 cursor-pointer ${
                calendarMode === 'month'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              月视图
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          <button
            type="button"
            onClick={handleToday}
            className="ytm-pill-btn px-3 py-1.5 text-xs font-semibold apple-press cursor-pointer"
          >
            {calendarMode === 'week' ? '本周' : '回到本月'}
          </button>
          <div className="flex items-center space-x-1 bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.10] rounded-full p-0.5">
            <button
              type="button"
              onClick={handlePrev}
              className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 apple-press cursor-pointer"
              title={calendarMode === 'week' ? '上一周 (←)' : '上个月 (←)'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 apple-press cursor-pointer"
              title={calendarMode === 'week' ? '下一周 (→)' : '下个月 (→)'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Scrollable Filter Chips + Interactive Hint */}
      <div className="flex items-center justify-between gap-3 py-2 shrink-0">
        <div
          ref={domainTabs.containerRef}
          className="relative flex items-center p-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] text-[11px] space-x-0.5 overflow-x-auto no-scrollbar max-w-full"
        >
          <span
            aria-hidden="true"
            style={domainTabs.indicatorStyle}
            className="pointer-events-none absolute top-0 left-0 rounded-full bg-white dark:bg-white shadow-xs z-0"
          />
          <button
            ref={domainTabs.registerItem('all')}
            type="button"
            onClick={() => setDomainFilter('all')}
            className={`relative z-10 px-3 py-1 rounded-full font-semibold shrink-0 apple-press-subtle transition-colors duration-200 cursor-pointer ${
              domainFilter === 'all'
                ? 'text-slate-900 dark:text-black'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            全部
          </button>
          <button
            ref={domainTabs.registerItem('normal')}
            type="button"
            onClick={() => setDomainFilter('normal')}
            className={`relative z-10 px-3 py-1 rounded-full font-medium flex items-center space-x-1 shrink-0 apple-press-subtle transition-colors duration-200 cursor-pointer ${
              domainFilter === 'normal'
                ? 'text-slate-900 dark:text-black font-semibold'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <CheckSquare className="w-3 h-3" />
            <span>任务</span>
          </button>
          {filterModules.map((mod) => {
            const key = mod.taskIntegration?.matchTaskType || mod.id
            return (
              <button
                key={mod.id}
                ref={domainTabs.registerItem(key)}
                type="button"
                onClick={() => setDomainFilter(key)}
                className={`relative z-10 px-3 py-1 rounded-full font-medium flex items-center space-x-1 shrink-0 apple-press-subtle transition-colors duration-200 cursor-pointer ${
                  domainFilter === key
                    ? 'text-slate-900 dark:text-black font-semibold'
                    : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{mod.navigation.todayFilterLabel || mod.navigation.label}</span>
              </button>
            )
          })}
        </div>

        <span className="hidden lg:inline text-[11px] text-slate-400 dark:text-zinc-500 shrink-0">
          拖拽任务跨天换期 · 点击日程查看详情或 + 新增
        </span>
      </div>

      {/* Weekday Labels Header (always shown in Month mode; shown on xl+ 7-col Week mode) */}
      <div
        className={`${
          calendarMode === 'week' ? 'hidden xl:grid' : 'grid'
        } grid-cols-7 gap-1.5 sm:gap-2 mb-1.5 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400 shrink-0`}
      >
        <div>周一</div>
        <div>周二</div>
        <div>周三</div>
        <div>周四</div>
        <div>周五</div>
        <div className="text-emerald-400">周六</div>
        <div className="text-emerald-400">周日</div>
      </div>

      {/* Responsive Scrollable Calendar Grid Container */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5">
        <div
          className={
            calendarMode === 'week'
              ? 'xl:h-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2 auto-rows-fr'
              : 'h-full grid grid-cols-7 gap-1.5 sm:gap-2'
          }
          style={
            calendarMode === 'week'
              ? undefined
              : { gridTemplateRows: `repeat(${totalWeeks}, minmax(88px, 1fr))` }
          }
        >
          {gridCells.map((cell, idx) => {
            if (!cell) {
              return (
                <div
                  key={`empty_${idx}`}
                  className="h-full min-h-0 rounded-2xl bg-black/[0.02] dark:bg-white/[0.015] border border-black/[0.04] dark:border-white/[0.04] opacity-40"
                />
              )
            }

            const dayTasks = getTasksForDate(cell.dateStr)
            const isTodayCell = cell.dateStr === todayStr
            const isInspected = inspectedDateStr === cell.dateStr
            const isDragOver = dragOverDateStr === cell.dateStr
            const dayActiveMins = dayTasks
              .filter((t) => t.status !== 'completed')
              .reduce((sum, t) => sum + (t.estimated_minutes || 30), 0)

            const visibleLimit = calendarMode === 'week' ? 20 : 2
            const visibleTasks = dayTasks.slice(0, visibleLimit)
            const hiddenCount = Math.max(0, dayTasks.length - visibleLimit)

            return (
              <div
                key={cell.dateStr}
                onClick={() => {
                  if (dayTasks.length === 0) {
                    onSelectDateTask(cell.dateStr)
                  } else {
                    setInspectedDateStr(cell.dateStr)
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  e.dataTransfer.dropEffect = 'move'
                  if (dragOverDateStr !== cell.dateStr) {
                    setDragOverDateStr(cell.dateStr)
                  }
                }}
                onDragLeave={(e) => {
                  if (
                    !e.currentTarget.contains(e.relatedTarget as Node) &&
                    dragOverDateStr === cell.dateStr
                  ) {
                    setDragOverDateStr(null)
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOverDateStr(null)
                  const droppedTaskId = e.dataTransfer.getData('text/plain') || draggingTaskId
                  setDraggingTaskId(null)
                  if (!droppedTaskId || !onRescheduleTask) return
                  const targetTask = tasks.find((item) => item.id === droppedTaskId)
                  if (targetTask && targetTask.due_date !== cell.dateStr) {
                    onRescheduleTask(targetTask, cell.dateStr)
                  }
                }}
                className={`group h-full min-h-0 flex flex-col p-1.5 sm:p-2 rounded-2xl border transition-all cursor-pointer overflow-hidden ${
                  isDragOver
                    ? 'ring-2 ring-emerald-400/70 bg-emerald-500/15 border-emerald-400/60'
                    : isInspected
                    ? 'ring-1 ring-sky-400/60 bg-sky-500/[0.06] border-sky-400/50'
                    : isTodayCell
                    ? 'bg-emerald-500/[0.08] border-emerald-400/50'
                    : 'ytm-surface hover:border-black/20 dark:hover:border-white/25'
                }`}
              >
                {/* Day Cell Header */}
                <div className="flex items-center justify-between mb-1 shrink-0 gap-1">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <span
                      className={`text-[11px] sm:text-xs font-bold font-mono px-1.5 sm:px-2 py-0.5 rounded-full ${
                        isTodayCell
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-black'
                          : 'text-slate-700 dark:text-zinc-300 group-hover:text-slate-900 dark:group-hover:text-white'
                      }`}
                    >
                      {cell.label || cell.day}
                    </span>
                    {calendarMode === 'week' && cell.weekday && (
                      <span className="xl:hidden text-[11px] font-medium text-slate-400 dark:text-zinc-400">
                        {cell.weekday}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-1">
                    {dayActiveMins > 0 && (
                      <span
                        className={`hidden sm:inline text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                          dayActiveMins >= 300
                            ? 'bg-amber-500/15 text-amber-500 dark:text-amber-300 font-semibold'
                            : 'text-slate-400 dark:text-zinc-500'
                        }`}
                        title={`当日未完成任务预计耗时 ${dayActiveMins} 分钟`}
                      >
                        {dayActiveMins >= 60 ? `${(dayActiveMins / 60).toFixed(1)}h` : `${dayActiveMins}m`}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onSelectDateTask(cell.dateStr)
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-opacity cursor-pointer"
                      title="在此日期新增排期任务"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Day Cell Task Pills */}
                <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-1">
                  {visibleTasks.map((t) => {
                    const isCompleted = t.status === 'completed'
                    const pluginMod = lookupEnabledModuleForTaskType(t.task_type, enabledModules)
                    const calStyle = pluginMod?.taskIntegration?.calendarStyle
                    const rightTag = calStyle?.getRightTag?.(t)

                    return (
                      <div
                        key={t.id}
                        draggable={!isCompleted}
                        onDragStart={(e) => {
                          e.stopPropagation()
                          e.dataTransfer.setData('text/plain', t.id)
                          e.dataTransfer.effectAllowed = 'move'
                          setDraggingTaskId(t.id)
                        }}
                        onDragEnd={() => {
                          setDraggingTaskId(null)
                          setDragOverDateStr(null)
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          openTaskAction(t)
                        }}
                        title={`${t.title}${isCompleted ? ' (已完成)' : ' · 拖拽可调整日期'}`}
                        className={`px-1.5 sm:px-2 py-1 rounded-lg border text-[11px] flex items-center justify-between space-x-1 transition-all apple-press-subtle ${
                          draggingTaskId === t.id ? 'opacity-40' : ''
                        } ${
                          isCompleted
                            ? 'bg-black/[0.02] dark:bg-white/[0.02] border-black/[0.04] dark:border-white/[0.04] text-slate-400 dark:text-zinc-500 line-through'
                            : calStyle
                            ? calStyle.pillClass
                            : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-zinc-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center space-x-1 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onToggleComplete(t)
                            }}
                            title={isCompleted ? '取消完成' : '直接标记为已完成'}
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                              isCompleted
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-400/60 dark:border-zinc-500 hover:border-emerald-400'
                            }`}
                          >
                            {isCompleted && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </button>

                          {calStyle ? (
                            calStyle.icon
                          ) : (
                            <span
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                              style={{ backgroundColor: getProjectColor(t.project_id) }}
                            />
                          )}
                          <span
                            className={
                              calendarMode === 'week'
                                ? 'line-clamp-2 leading-snug break-words'
                                : 'truncate leading-tight'
                            }
                          >
                            {calStyle
                              ? t.title.replace(/^[\s\uFEFF\xA0]*[📖🏃📚⚡🔥🎯☕️]\s*/u, '').trim() ||
                                t.title
                              : t.title}
                          </span>
                        </div>

                        {rightTag ? (
                          <span className="text-[9px] font-mono font-bold text-orange-600 dark:text-orange-400 shrink-0">
                            {rightTag}
                          </span>
                        ) : t.priority === 'p1' && !isCompleted ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                        ) : null}
                      </div>
                    )
                  })}

                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setInspectedDateStr(cell.dateStr)
                      }}
                      className="w-full py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-[10px] font-mono font-semibold text-slate-500 dark:text-zinc-300 text-center transition-colors cursor-pointer"
                    >
                      + 还有 {hiddenCount} 项
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* 当日日程详情侧边浮窗 (点击有任务的日期或 +还有X项 触发) */}
      {inspectedDateStr && (
        <div
          className={`fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[1px] ${
            isClosingDrawer ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
          }`}
          onClick={closeDrawer}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className={`w-80 sm:w-96 h-full ytm-modal border-l border-black/10 dark:border-white/10 p-5 flex flex-col space-y-4 ${
              isClosingDrawer ? 'animate-apple-drawer-out' : 'animate-in slide-in-from-right'
            }`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-black/[0.06] dark:border-white/[0.08]">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                  {inspectedDateStr}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                  共 {inspectedTasks.length} 项排期任务
                </p>
              </div>
              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedDateStr
                    setInspectedDateStr(null)
                    onSelectDateTask(target)
                  }}
                  className="ytm-cta-primary px-3 py-1.5 text-xs flex items-center space-x-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>新增</span>
                </button>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-800 dark:hover:text-white apple-press cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {inspectedTasks.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 dark:text-zinc-500">
                  当日暂无排期任务
                </div>
              ) : (
                inspectedTasks.map((t) => {
                  const isCompleted = t.status === 'completed'
                  return (
                    <div
                      key={t.id}
                      onClick={() => openTaskAction(t)}
                      className="p-3 rounded-2xl ytm-surface apple-press-subtle hover:-translate-y-[1px] hover:shadow-sm hover:border-black/20 dark:hover:border-white/25 cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start space-x-2 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onToggleComplete(t)
                            }}
                            className={`mt-0.5 w-4 h-4 rounded-full border flex items-center justify-center shrink-0 cursor-pointer ${
                              isCompleted
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-slate-400/60 dark:border-zinc-500 hover:border-emerald-400'
                            }`}
                          >
                            {isCompleted && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                          </button>
                          <span
                            className={`text-xs font-semibold leading-snug ${
                              isCompleted
                                ? 'line-through text-slate-400 dark:text-zinc-500'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {t.title}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500 shrink-0 flex items-center space-x-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{t.estimated_minutes || 30}m</span>
                        </span>
                      </div>

                      {!isCompleted && onRescheduleTask && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onRescheduleTask(t, addDaysYMD(inspectedDateStr, 1))
                            }}
                            className="px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-[10px] text-slate-500 dark:text-zinc-400 flex items-center space-x-1 cursor-pointer"
                          >
                            <span>推到次日</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
