import React, { useState, useRef, useEffect } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  Play,
  Pause,
  Trash2,
  Edit3,
  Sun,
  Inbox,
  GripVertical,
  ListTodo,
  ChevronDown,
  Plus,
  X,
  MoreVertical,
  MessageSquare,
  BookOpen,
  Activity,
  Layers,
  Calendar,
  ArrowRight,
} from 'lucide-react'
import { Task, SubTask, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { lookupEnabledModuleForTaskType } from '../modules/registry'
import { DurationPicker, formatDuration } from './DurationPicker'
import { DatePicker } from './DatePicker'

interface TaskItemProps {
  task: Task
  isCompact?: boolean
  viewContext?: string
  enabledModules?: ModuleId[]
  moduleContext?: ModuleContext
  onToggleComplete: (task: Task) => void
  onDelete: (id: string) => void
  onEdit: (task: Task) => void
  onToggleTimer?: (task: Task) => void
  onToggleToday?: (task: Task) => void
  onDeferToTomorrow?: (task: Task) => void
  onScheduleDate?: (task: Task, dateStr: string) => void
  onOpenReadingProgress?: (task: Task) => void
  onOpenReader?: (task: Task) => void
  onOpenRunningLog?: (task: Task) => void
  isTimerRunning?: boolean
  footerAction?: React.ReactNode
  showGrip?: boolean
  onToggleSubTask?: (taskId: string, subtaskId: string) => void
  onUpdateSubTask?: (taskId: string, subtaskId: string, updates: Partial<SubTask>) => void
  onDeleteSubTask?: (taskId: string, subtaskId: string) => void
  onAddSubTask?: (taskId: string, subtask: Omit<SubTask, 'id'>) => void
}

export const TaskItem: React.FC<TaskItemProps> = ({
  task,
  isCompact = false,
  viewContext,
  enabledModules = ['reading', 'running', 'analytics'],
  moduleContext,
  onToggleComplete,
  onDelete,
  onEdit,
  onToggleTimer,
  onToggleToday,
  onDeferToTomorrow,
  onScheduleDate,
  onOpenReadingProgress,
  onOpenReader,
  onOpenRunningLog,
  isTimerRunning = false,
  footerAction,
  showGrip = false,
  onToggleSubTask,
  onUpdateSubTask,
  onDeleteSubTask,
  onAddSubTask,
}) => {
  const [isSubtasksExpanded, setIsSubtasksExpanded] = useState(false)
  const [editingSubtaskId, setEditingSubtaskId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editMinutes, setEditMinutes] = useState(15)
  const [editNotes, setEditNotes] = useState('')

  const [isAddingSubtask, setIsAddingSubtask] = useState(false)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [newSubtaskMinutes, setNewSubtaskMinutes] = useState(15)

  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [menuCoords, setMenuCoords] = useState<{ top: number; right: number; openUp: boolean }>({
    top: 0,
    right: 0,
    openUp: false,
  })
  const [isCompleting, setIsCompleting] = useState(false)
  const completeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const menuContainerRef = useRef<HTMLDivElement | null>(null)
  const menuDropdownRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    return () => {
      if (completeTimerRef.current) clearTimeout(completeTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return
    const updatePosition = () => {
      const el = menuContainerRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const openUp = spaceBelow < 240 && rect.top > spaceBelow
      setMenuCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
        openUp,
      })
    }
    updatePosition()

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(target) &&
        (!menuDropdownRef.current || !menuDropdownRef.current.contains(target))
      ) {
        setIsMenuOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false)
      }
    }
    const handleScrollOrResize = () => {
      setIsMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleEsc)
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleEsc)
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [isMenuOpen])

  const isCompleted = task.status === 'completed'
  const isInProgress = task.status === 'in_progress' || isTimerRunning

  const subtasks = task.subtasks || []
  const completedSubtasksCount = subtasks.filter((s) => s.completed).length
  const subtasksTotal = subtasks.length
  const subtaskPercentage =
    subtasksTotal > 0 ? Math.round((completedSubtasksCount / subtasksTotal) * 100) : 0
  const subtasksTotalMinutes = subtasks.reduce((acc, st) => acc + (st.estimated_minutes || 15), 0)
  const displayEstimatedMinutes =
    subtasksTotal > 0 ? subtasksTotalMinutes : task.estimated_minutes || 30

  const startEditingSubtask = (st: SubTask) => {
    setEditingSubtaskId(st.id)
    setEditTitle(st.title)
    setEditMinutes(st.estimated_minutes || 15)
    setEditNotes(st.notes || '')
  }

  const saveEditingSubtask = (stId: string) => {
    if (editTitle.trim()) {
      onUpdateSubTask?.(task.id, stId, {
        title: editTitle.trim(),
        estimated_minutes: editMinutes,
        notes: editNotes.trim() || undefined,
      })
    }
    setEditingSubtaskId(null)
  }

  const handleAddNewSubtask = () => {
    if (newSubtaskTitle.trim()) {
      onAddSubTask?.(task.id, {
        title: newSubtaskTitle.trim(),
        completed: false,
        estimated_minutes: newSubtaskMinutes,
      })
      setNewSubtaskTitle('')
      setIsAddingSubtask(false)
    }
  }

  const handleInterruptibleToggleComplete = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (isCompleted) {
      onToggleComplete(task)
      return
    }
    if (isCompleting) {
      // 可中断/可反悔：在收拢动画落地前再次点击，立即取消完成提交 (§3)
      if (completeTimerRef.current) clearTimeout(completeTimerRef.current)
      completeTimerRef.current = null
      setIsCompleting(false)
      return
    }
    setIsCompleting(true)
    completeTimerRef.current = setTimeout(() => {
      setIsCompleting(false)
      completeTimerRef.current = null
      onToggleComplete(task)
    }, 340)
  }

  // 显性优先级圆圈勾选框（0.1秒直观可点，支持即时按压反馈与领域微徽章配合）
  const renderCheckboxCircle = () => {
    const checkedVisual = isCompleted || isCompleting
    const ringColor =
      task.priority === 'p1'
        ? 'border-rose-400 hover:bg-rose-400/20'
        : task.priority === 'p2'
        ? 'border-amber-400 hover:bg-amber-400/20'
        : task.priority === 'p3'
        ? 'border-sky-400 hover:bg-sky-400/20'
        : 'border-slate-400/60 dark:border-zinc-500 hover:border-emerald-400'

    return (
      <button
        type="button"
        onClick={handleInterruptibleToggleComplete}
        title={checkedVisual ? '取消完成标记' : '直接勾选完成（支持微秒内再次点击反悔）'}
        aria-label={checkedVisual ? '取消完成标记' : '勾选完成'}
        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 apple-press cursor-pointer transition-all duration-150 ${
          checkedVisual
            ? 'bg-emerald-500 border-emerald-500 text-white scale-105 shadow-xs shadow-emerald-500/30 animate-apple-pop'
            : ringColor
        }`}
      >
        {checkedVisual && <Check className="w-3 h-3 stroke-[3]" />}
      </button>
    )
  }

  const renderDomainBadge = () => {
    if (isTimerRunning) {
      return (
        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-500 dark:text-emerald-300 text-[10px] font-mono font-bold shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>FOCUS</span>
        </span>
      )
    }
    if (task.task_type === 'running') {
      const km = task.running_meta?.actual_distance_km || task.running_meta?.target_distance_km || 5
      return (
        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md bg-orange-500/15 border border-orange-400/30 text-orange-500 dark:text-orange-300 text-[10px] font-mono font-bold shrink-0">
          <Activity className="w-2.5 h-2.5" />
          <span>{km}K</span>
        </span>
      )
    }
    if (task.task_type === 'reading') {
      return (
        <span className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md bg-sky-500/15 border border-sky-400/30 text-sky-600 dark:text-sky-300 text-[10px] font-mono font-bold shrink-0">
          <BookOpen className="w-2.5 h-2.5" />
          <span>{task.reading_meta ? `P.${task.reading_meta.start_page}` : 'READ'}</span>
        </span>
      )
    }
    return null
  }

  // 解析是否归属已启用的热插拔扩展模块（若模块已拆卸则自动降级为标准 Core 任务行）
  const activePluginMod = lookupEnabledModuleForTaskType(task.task_type, enabledModules)

  // 生成简洁副标题（去重：子步骤进度已由交互胶囊独立承载，且剔除与分组头重复的【第X阶段...】前缀）
  const subtitleParts: string[] = []
  if (activePluginMod?.taskIntegration?.formatSubtitle) {
    subtitleParts.push(...activePluginMod.taskIntegration.formatSubtitle(task, displayEstimatedMinutes))
  } else {
    subtitleParts.push(formatDuration(displayEstimatedMinutes))
  }
  if (task.due_date && !task.is_today) {
    subtitleParts.push(task.due_date)
  }
  if (task.notes) {
    const cleanNotes = task.notes
      .replace(/^【[^】]{1,24}】\s*/g, '')
      .trim()
    const isRedundantRunningNotes =
      task.task_type === 'running' &&
      /^(?:目标距离|目标配速)/.test(cleanNotes) &&
      cleanNotes.length < 40
    const isAlreadyIncluded = subtitleParts.some((p) => cleanNotes === p)
    if (cleanNotes && !isRedundantRunningNotes && !isAlreadyIncluded && subtitleParts.length < 3) {
      subtitleParts.push(cleanNotes)
    }
  }

  const isEffectivelyCompleted = isCompleted || isCompleting

  const initiativeProject = moduleContext?.projects?.find(
    (p) => p.id === task.project_id && p.kind === 'initiative'
  )
  const showInitiativePill = Boolean(
    initiativeProject && viewContext !== `project-${initiativeProject.id}`
  )

  const domainBadge = renderDomainBadge()
  const displayTitle = domainBadge
    ? task.title.replace(/^[\s\uFEFF\xA0]*[📖🏃📚⚡🔥🎯☕️]\s*/u, '').trim() || task.title
    : task.title

  return (
    <div
      draggable={!isEffectivelyCompleted}
      onDragStart={(e) => {
        if (isEffectivelyCompleted) return
        e.dataTransfer.setData('text/taskflow-id', task.id)
        e.dataTransfer.setData('text/plain', task.id)
        e.dataTransfer.effectAllowed = 'move'
        window.dispatchEvent(new CustomEvent('taskflow:drag-state', { detail: true }))
      }}
      onDragEnd={() => {
        window.dispatchEvent(new CustomEvent('taskflow:drag-state', { detail: false }))
      }}
      className={`group relative rounded-xl transition-all duration-200 no-drag apple-press-subtle ${
        isMenuOpen ? 'z-40' : ''
      } ${
        isCompact ? 'px-3 py-1.5' : 'px-3.5 py-2.5'
      } ${
        isCompleting
          ? 'opacity-45 translate-x-1 bg-emerald-500/[0.06]'
          : isCompleted
          ? 'opacity-50 hover:opacity-80 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
          : isTimerRunning
          ? 'bg-emerald-500/[0.08] dark:bg-emerald-500/[0.12] border border-emerald-500/30'
          : isInProgress
          ? 'bg-emerald-500/[0.04] dark:bg-white/[0.04]'
          : 'hover:bg-black/[0.045] dark:hover:bg-white/[0.065] hover:-translate-y-[1px] hover:shadow-sm'
      }`}
    >
      {/* Main Clean Task Row */}
      <div className="flex items-center justify-between gap-3">
        {/* Left: Explicit Priority Circle + Domain Badge + 2-Line Typography */}
        <div className="flex items-center space-x-3 min-w-0 flex-1">
          {showGrip && (
            <div
              title="按住可拖动至其他状态列或侧栏视图"
              className="p-0.5 text-slate-300 dark:text-white/25 cursor-grab active:cursor-grabbing hover:text-slate-600 dark:hover:text-white/70 transition-colors shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>
          )}

          {renderCheckboxCircle()}

          <div
            onClick={() => onEdit(task)}
            className="min-w-0 flex-1 cursor-pointer"
          >
            <div className="flex items-center space-x-2 min-w-0">
              {domainBadge}
              <h3
                className={`text-[13.5px] font-semibold leading-snug truncate transition-all ${
                  isEffectivelyCompleted
                    ? 'line-through text-slate-400 dark:text-white/40'
                    : isTimerRunning
                    ? 'text-emerald-600 dark:text-emerald-300'
                    : 'text-slate-900 dark:text-white'
                }`}
              >
                {displayTitle}
              </h3>
              {task.priority === 'p1' && !isEffectivelyCompleted && (
                <span className="px-1 py-0.2 rounded-[4px] bg-rose-500/15 text-rose-500 dark:text-rose-300 text-[9px] font-extrabold leading-tight shrink-0">
                  P1
                </span>
              )}
              {isCompact && subtasksTotal > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsSubtasksExpanded((prev) => !prev)
                  }}
                  className="inline-flex items-center space-x-1 px-1.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.07] hover:bg-emerald-500/15 text-[10px] font-mono text-slate-500 dark:text-white/65 hover:text-emerald-500 dark:hover:text-emerald-300 shrink-0 cursor-pointer transition-colors"
                  title="点击展开/收起子步骤"
                >
                  <ListTodo className="w-2.5 h-2.5 text-emerald-500" />
                  <span>{completedSubtasksCount}/{subtasksTotal}</span>
                </button>
              )}
            </div>

            {!isCompact && (
              <div className="flex items-center space-x-2 mt-1 min-w-0">
                {showInitiativePill && initiativeProject && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      moduleContext?.navigate('project', initiativeProject.id)
                    }}
                    className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] text-[10px] font-medium text-slate-600 dark:text-white/75 shrink-0 cursor-pointer transition-colors"
                    title={`点击查看「${initiativeProject.name}」整体进度`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: initiativeProject.color }}
                    />
                    <span className="truncate max-w-[110px]">
                      {initiativeProject.name}
                      {task.section_name ? ` · ${task.section_name}` : ''}
                    </span>
                  </button>
                )}
                {subtasksTotal > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsSubtasksExpanded((prev) => !prev)
                    }}
                    className={`inline-flex items-center space-x-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 cursor-pointer transition-colors ${
                      isSubtasksExpanded
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'bg-black/[0.04] dark:bg-white/[0.07] text-slate-600 dark:text-white/65 hover:bg-black/[0.08] dark:hover:bg-white/[0.12]'
                    }`}
                    title="点击展开/收起子步骤清单"
                  >
                    <ListTodo className="w-2.5 h-2.5 text-emerald-500 shrink-0" />
                    <span className="font-mono tabular-nums">
                      {completedSubtasksCount}/{subtasksTotal}
                    </span>
                    <ChevronDown
                      className={`w-2.5 h-2.5 opacity-60 transition-transform duration-150 ${
                        isSubtasksExpanded ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                )}
                <p className="text-[11.5px] text-slate-500 dark:text-white/50 truncate">
                  {subtitleParts.join(' · ')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Calm Action Cluster (reveals secondary pills smoothly on hover/focus) */}
        <div className="flex items-center space-x-1 shrink-0">
          {footerAction && <div className="shrink-0">{footerAction}</div>}

          {/* Plugin Row Action Slot (模块已拆卸时自动隐藏，零耦合) */}
          {activePluginMod?.taskIntegration?.renderRowActions &&
            moduleContext &&
            activePluginMod.taskIntegration.renderRowActions(task, moduleContext)}

          {/* 兜底直传回调兼容（若未注入 moduleContext） */}
          {!moduleContext && activePluginMod?.id === 'reading' && task.reading_meta && (
            <>
              {onOpenReader && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenReader(task)
                  }}
                  className="ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                >
                  读原书
                </button>
              )}
              {onOpenReadingProgress && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onOpenReadingProgress(task)
                  }}
                  className="ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                >
                  记页码
                </button>
              )}
            </>
          )}

          {!moduleContext && activePluginMod?.id === 'running' && onOpenRunningLog && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onOpenRunningLog(task)
              }}
              className="ytm-pill-btn px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
            >
              {isCompleted ? '查看成绩' : '配速打卡'}
            </button>
          )}

          {/* 待整理 quick triage actions */}
          {!isCompleted && viewContext === 'inbox' && (
            <div
              className="flex items-center space-x-1"
              onClick={(e) => e.stopPropagation()}
            >
              {onDeferToTomorrow && (
                <button
                  type="button"
                  onClick={() => onDeferToTomorrow(task)}
                  className="opacity-0 translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 focus:opacity-100 focus:translate-x-0 focus:scale-100 ytm-pill-btn px-2 py-1 rounded-full text-[11px] font-medium cursor-pointer flex items-center space-x-1 transition-[opacity,transform,background-color,border-color] duration-200 ease-apple-spring"
                  title="排期到明天并移入日程表"
                >
                  <ArrowRight className="w-3 h-3 text-sky-400" />
                  <span>明天</span>
                </button>
              )}
              {onScheduleDate && (
                <div className="opacity-0 translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 focus-within:opacity-100 focus-within:translate-x-0 focus-within:scale-100 transition-[opacity,transform] duration-200 ease-apple-spring">
                  <DatePicker
                    value={task.due_date || undefined}
                    onChange={(dateStr) => {
                      if (dateStr) onScheduleDate(task, dateStr)
                    }}
                    placeholder="选日期"
                    size="xs"
                    align="right"
                    title="为待整理任务指定排期日期"
                  />
                </div>
              )}
              {onToggleToday && (
                <button
                  type="button"
                  onClick={() => onToggleToday(task)}
                  className="ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer flex items-center space-x-1 apple-press"
                  title="直接安排到今天执行"
                >
                  <Sun className="w-3 h-3 text-amber-400" />
                  <span>今天</span>
                </button>
              )}
            </div>
          )}

          {/* Fallback quick promote if outside inbox view with unscheduled task */}
          {!isCompleted && viewContext !== 'inbox' && !task.is_today && !task.due_date && onToggleToday && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleToday(task)
              }}
              className="opacity-0 translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 focus:opacity-100 focus:translate-x-0 focus:scale-100 ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-[opacity,transform,background-color,border-color] duration-200 ease-apple-spring"
              title="直接安排到今天执行"
            >
              移入今天
            </button>
          )}

          {/* 今天视图：做不完时 1 秒顺延到明天（悬浮/焦点显现，消除每行重复按钮墙） */}
          {!isCompleted && viewContext === 'today' && onDeferToTomorrow && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onDeferToTomorrow(task)
              }}
              className="opacity-0 translate-x-2 scale-95 group-hover:opacity-100 group-hover:translate-x-0 group-hover:scale-100 focus:opacity-100 focus:translate-x-0 focus:scale-100 px-2.5 py-1 rounded-full ytm-pill-btn text-[11px] font-medium flex items-center space-x-1 cursor-pointer transition-[opacity,transform,background-color,border-color] duration-200 ease-apple-spring"
              title="今日做不完，顺延到明天日程"
            >
              <ArrowRight className="w-3 h-3 text-sky-400" />
              <span>明天</span>
            </button>
          )}

          {/* Focus Launch Pill (静止时仅保留轻图标，悬浮/焦点平滑展开文字，保持界面呼吸感) */}
          {!isCompleted &&
            viewContext !== 'inbox' &&
            onToggleTimer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onToggleTimer(task)
                }}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center apple-press cursor-pointer border ${
                  isTimerRunning
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-500 dark:text-emerald-300'
                    : 'border-transparent text-slate-500 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] group-hover:border-black/15 dark:group-hover:border-white/20 group-hover:bg-black/[0.03] dark:group-hover:bg-white/[0.05]'
                }`}
                title="开启全屏沉浸专注"
              >
                {isTimerRunning ? <Pause className="w-3 h-3 shrink-0" /> : <Play className="w-3 h-3 fill-current shrink-0" />}
                <span
                  className={`overflow-hidden whitespace-nowrap transition-[max-width,opacity,margin] duration-200 ease-apple-spring ${
                    isTimerRunning
                      ? 'max-w-[48px] opacity-100 ml-1'
                      : 'max-w-0 opacity-0 ml-0 group-hover:max-w-[36px] group-hover:opacity-100 group-hover:ml-1 group-focus-visible:max-w-[36px] group-focus-visible:opacity-100 group-focus-visible:ml-1'
                  }`}
                >
                  {isTimerRunning ? '专注中' : '专注'}
                </span>
              </button>
            )}

          {/* Vertical 3-Dots Dropdown Menu (⋮) — click-only to prevent hover misfires */}
          <div
            ref={menuContainerRef}
            className="relative"
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                if (!isMenuOpen && menuContainerRef.current) {
                  const rect = menuContainerRef.current.getBoundingClientRect()
                  const spaceBelow = window.innerHeight - rect.bottom
                  const openUp = spaceBelow < 240 && rect.top > spaceBelow
                  setMenuCoords({
                    top: openUp ? rect.top - 6 : rect.bottom + 6,
                    right: Math.max(8, window.innerWidth - rect.right),
                    openUp,
                  })
                }
                setIsMenuOpen((prev) => !prev)
              }}
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-label="更多选项"
              title="更多选项"
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                isMenuOpen
                  ? 'text-slate-900 dark:text-white bg-black/8 dark:bg-white/15'
                  : 'text-slate-400 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isMenuOpen &&
              createPortal(
                <div
                  ref={menuDropdownRef}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    top: menuCoords.openUp ? undefined : menuCoords.top,
                    bottom: menuCoords.openUp ? window.innerHeight - menuCoords.top : undefined,
                    right: menuCoords.right,
                  }}
                  className="fixed w-48 apple-glass rounded-2xl shadow-apple-modal p-1.5 z-[9999] animate-apple-spring-in space-y-0.5 no-drag"
                >
                {activePluginMod?.id === 'reading' && onOpenReadingProgress && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onOpenReadingProgress(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 apple-press text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>记录阅读进度与心得</span>
                  </button>
                )}

                {activePluginMod?.id === 'running' && onOpenRunningLog && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onOpenRunningLog(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 apple-press text-left"
                  >
                    <Activity className="w-3.5 h-3.5 shrink-0" />
                    <span>记录跑步配速与心率打卡</span>
                  </button>
                )}

                {!isCompleted && onToggleToday && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onToggleToday(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-500/10 hover:text-amber-500 apple-press text-left"
                  >
                    {task.is_today ? (
                      <>
                        <Inbox className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>移出今日，存入待整理</span>
                      </>
                    ) : (
                      <>
                        <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>移入今天执行</span>
                      </>
                    )}
                  </button>
                )}

                {!isCompleted && onDeferToTomorrow && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onDeferToTomorrow(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-500/10 hover:text-sky-500 apple-press text-left"
                  >
                    <Calendar className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span>推迟 / 排期到明天</span>
                  </button>
                )}

                {!isCompleted && onToggleTimer && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onToggleTimer(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-500/10 hover:text-emerald-500 apple-press text-left"
                  >
                    {isTimerRunning ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>退出专注计时</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>开启全屏专注</span>
                      </>
                    )}
                  </button>
                )}

                {task.reading_meta && onOpenReader && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onOpenReader(task)
                    }}
                    className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 apple-press text-left"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0" />
                    <span>打开电子书开始阅读</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false)
                    onEdit(task)
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-black/5 dark:hover:bg-white/10 apple-press text-left"
                >
                  <Edit3 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>编辑任务详情</span>
                </button>

                <div className="my-1 border-t border-black/5 dark:border-white/10" />

                <button
                  type="button"
                  onClick={() => {
                    setIsMenuOpen(false)
                    onDelete(task.id)
                  }}
                  className="w-full flex items-center space-x-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 apple-press text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>删除任务</span>
                </button>
              </div>,
                document.body
              )}
          </div>
        </div>
      </div>

      {/* Expandable Subtasks Checklist (Only occupies vertical space when expanded!) */}
      {(isSubtasksExpanded || isAddingSubtask) && (
        <div className="mt-2 pl-9 pr-2 pt-2 border-t border-black/[0.05] dark:border-white/[0.06] space-y-1.5">
          {isSubtasksExpanded && (
            <div className="space-y-1 pt-1 max-h-56 overflow-y-auto">
              {subtasks.map((st) => (
                <div key={st.id}>
                  {editingSubtaskId === st.id ? (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="p-1.5 bg-black/[0.04] dark:bg-white/[0.06] rounded-lg text-xs space-y-1.5"
                    >
                      <div className="flex items-center space-x-1.5">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEditingSubtask(st.id)
                            if (e.key === 'Escape') setEditingSubtaskId(null)
                          }}
                          autoFocus
                          className="flex-1 min-w-0 px-2 py-0.5 rounded bg-white dark:bg-black/40 border border-slate-300 dark:border-white/15 text-xs focus:outline-none focus:border-emerald-500"
                        />
                        <DurationPicker value={editMinutes} onChange={setEditMinutes} size="sm" />
                        <button
                          type="button"
                          onClick={() => saveEditingSubtask(st.id)}
                          className="p-1 rounded-full bg-emerald-500 text-white"
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubtaskId(null)}
                          className="p-1 rounded-full text-slate-400"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="flex items-center space-x-1.5 pt-1 border-t border-black/5 dark:border-white/5">
                        <MessageSquare className="w-3 h-3 text-emerald-500 shrink-0" />
                        <input
                          type="text"
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') saveEditingSubtask(st.id)
                          }}
                          placeholder="记录步骤心得..."
                          className="flex-1 min-w-0 px-1.5 py-0.5 rounded bg-white dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[11px]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="py-1 px-1.5 rounded-lg hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors group/item text-xs space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onToggleSubTask?.(task.id, st.id)
                          }}
                          className={`w-3.5 h-3.5 rounded flex items-center justify-center border transition-all shrink-0 ${
                            st.completed
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-slate-300 dark:border-white/30 hover:border-emerald-500'
                          }`}
                        >
                          {st.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </button>
                        <span
                          onClick={(e) => {
                            e.stopPropagation()
                            onToggleSubTask?.(task.id, st.id)
                          }}
                          className={`break-words min-w-0 flex-1 leading-snug cursor-pointer ${
                            st.completed ? 'line-through text-slate-400 dark:text-white/35' : 'text-slate-700 dark:text-white/85'
                          }`}
                        >
                          {st.title}
                        </span>
                        <span className="text-[10px] text-slate-400 dark:text-white/40 font-mono shrink-0">
                          {formatDuration(st.estimated_minutes || 15)}
                        </span>
                        <div className="opacity-0 group-hover/item:opacity-100 flex items-center space-x-0.5 transition-opacity shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              startEditingSubtask(st)
                            }}
                            className="p-1 rounded-full text-slate-400 hover:text-white"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onDeleteSubTask?.(task.id, st.id)
                            }}
                            className="p-1 rounded-full text-slate-400 hover:text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      {st.notes && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation()
                            startEditingSubtask(st)
                          }}
                          className="text-[10px] text-slate-500 dark:text-white/45 pl-5.5 truncate cursor-pointer"
                        >
                          {st.notes}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}

              {isAddingSubtask ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center space-x-1.5 pt-1"
                >
                  <input
                    type="text"
                    placeholder="输入子步骤..."
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAddNewSubtask()
                      if (e.key === 'Escape') setIsAddingSubtask(false)
                    }}
                    autoFocus
                    className="flex-1 min-w-0 px-2 py-0.5 rounded bg-white dark:bg-black/40 border border-slate-300 dark:border-white/15 text-xs focus:outline-none"
                  />
                  <DurationPicker value={newSubtaskMinutes} onChange={setNewSubtaskMinutes} size="sm" />
                  <button
                    type="button"
                    onClick={handleAddNewSubtask}
                    disabled={!newSubtaskTitle.trim()}
                    className="p-1 rounded-full bg-emerald-500 text-white disabled:opacity-40"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAddingSubtask(false)}
                    className="p-1 rounded-full text-slate-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsAddingSubtask(true)
                  }}
                  className="w-full py-1 text-center text-[11px] text-emerald-500 hover:bg-emerald-500/10 rounded-full transition-colors flex items-center justify-center space-x-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>添加子步骤</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
