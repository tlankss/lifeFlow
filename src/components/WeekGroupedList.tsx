import React, { useState, useMemo, useEffect } from 'react'
import {
  Calendar,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ChevronsDown,
  ChevronsUp,
  LayoutList,
  AlignJustify,
  Layers,
  Sparkles,
  Inbox,
} from 'lucide-react'
import { Task, SubTask, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { TaskItem } from './TaskItem'
import { formatDuration } from './DurationPicker'

interface WeekGroup {
  key: string
  label: string
  weekNum: number
  phaseName?: string
  dateRangeStr?: string
  tasks: Task[]
  totalMinutes: number
  completedCount: number
}

interface WeekGroupedListProps {
  tasks: Task[]
  searchQuery?: string
  viewContext?: string
  enabledModules?: ModuleId[]
  moduleContext?: ModuleContext
  onToggleComplete: (task: Task) => void
  onToggleToday?: (task: Task) => void
  onDeferToTomorrow?: (task: Task) => void
  onScheduleDate?: (task: Task, dateStr: string) => void
  onDelete: (id: string) => void
  onEdit: (task: Task) => void
  onToggleTimer: (task: Task) => void
  activeTimerTaskId?: string
  onOpenReadingProgress?: (task: Task) => void
  onOpenReader?: (task: Task) => void
  onOpenRunningLog?: (task: Task) => void
  onToggleSubTask?: (taskId: string, subtaskId: string) => void
  onUpdateSubTask?: (taskId: string, subtaskId: string, updates: Partial<SubTask>) => void
  onDeleteSubTask?: (taskId: string, subtaskId: string) => void
  onAddSubTask?: (taskId: string, subtask: Omit<SubTask, 'id'>) => void
  isCompact: boolean
  onToggleCompact: () => void
  hideToolbarDensity?: boolean
}

// 解析任务所归属的周次与阶段信息
function parseTaskWeek(t: Task): { key: string; label: string; weekNum: number; phaseName?: string } {
  const text = `${t.title} ${t.notes || ''}`
  const weekMatch = text.match(/第\s*(\d+|[一二三四五六七八九十百]+)\s*周/i)
  const phaseMatch = text.match(/【?(第\s*(\d+|[一二三四五六七八九十百]+)\s*阶段[^】\n]*)】?/i)

  const cnMap: Record<string, number> = {
    '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
    '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
    '十一': 11, '十二': 12, '十三': 13, '十四': 14, '十五': 15,
    '十六': 16, '十七': 17, '十八': 18, '十九': 19, '二十': 20,
    '二十一': 21, '二十二': 22, '二十三': 23, '二十四': 24,
  }

  if (weekMatch) {
    const raw = weekMatch[1]
    const num = isNaN(Number(raw)) ? cnMap[raw] || 99 : Number(raw)
    return {
      key: `week_${num}`,
      label: `第 ${num} 周`,
      weekNum: num,
      phaseName: phaseMatch ? phaseMatch[1].replace(/[【】]/g, '').trim() : undefined,
    }
  }

  // 若无显式第X周，根据 due_date 日期对齐到周一所在周
  if (t.due_date && /^\d{4}-\d{2}-\d{2}$/.test(t.due_date)) {
    const d = new Date(t.due_date)
    const day = d.getDay() || 7 // 1 ~ 7
    const monday = new Date(d)
    monday.setDate(d.getDate() - (day - 1))
    const mStr = monday.toISOString().slice(0, 10)
    return {
      key: `date_${mStr}`,
      label: `${mStr} 当周`,
      weekNum: monday.getTime(),
      phaseName: undefined,
    }
  }

  // 最近待办/即时记录（未标记特定周次计划的任务）：
  // 赋予 weekNum: -1，确保牢牢置顶展示在所有多周计划的最前面！
  return {
    key: 'recent_inbox',
    label: '最近待办',
    weekNum: -1,
    phaseName: '即时待整理',
  }
}

export const WeekGroupedList: React.FC<WeekGroupedListProps> = ({
  tasks,
  searchQuery,
  viewContext,
  enabledModules,
  moduleContext,
  onToggleComplete,
  onToggleToday,
  onDeferToTomorrow,
  onScheduleDate,
  onDelete,
  onEdit,
  onToggleTimer,
  activeTimerTaskId,
  onOpenReadingProgress,
  onOpenReader,
  onOpenRunningLog,
  onToggleSubTask,
  onUpdateSubTask,
  onDeleteSubTask,
  onAddSubTask,
  isCompact,
  onToggleCompact,
  hideToolbarDensity = false,
}) => {
  const [selectedWeekTab, setSelectedWeekTab] = useState<string>('all')
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({})

  // 计算多周分组
  const groups: WeekGroup[] = useMemo(() => {
    const map = new Map<string, WeekGroup>()

    tasks.forEach((t) => {
      const { key, label, weekNum, phaseName } = parseTaskWeek(t)
      if (!map.has(key)) {
        map.set(key, {
          key,
          label,
          weekNum,
          phaseName,
          tasks: [],
          totalMinutes: 0,
          completedCount: 0,
        })
      }
      const grp = map.get(key)!
      grp.tasks.push(t)
      grp.totalMinutes += t.estimated_minutes || 30
      if (t.status === 'completed') {
        grp.completedCount++
      }
      if (phaseName && !grp.phaseName) {
        grp.phaseName = phaseName
      }
    })

    const sorted = Array.from(map.values()).sort((a, b) => a.weekNum - b.weekNum)

    // 组内排序：保证最近的任务排在最前面
    sorted.forEach((g) => {
      g.tasks.sort((a, b) => {
        // 如果是最近任务组：按创建时间倒序（最新加入的排在最前面）
        if (g.key === 'recent_inbox') {
          const tA = new Date(a.created_at || 0).getTime()
          const tB = new Date(b.created_at || 0).getTime()
          return tB - tA
        }
        // 如果是周计划组：按 due_date 正序排列（周一 -> 周二 -> 周三 ... 周日，最近的排在前面）
        if (a.due_date && b.due_date) {
          return a.due_date.localeCompare(b.due_date)
        }
        if (a.due_date) return -1
        if (b.due_date) return 1
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
      })
    })

    // 计算每组起止日期
    sorted.forEach((g) => {
      const dates = g.tasks
        .map((t) => t.due_date)
        .filter(Boolean)
        .sort()
      if (dates.length > 0) {
        g.dateRangeStr =
          dates[0] === dates[dates.length - 1]
            ? dates[0]
            : `${dates[0]} ~ ${dates[dates.length - 1]}`
      }
    })

    return sorted
  }, [tasks])

  // 是否属于包含周次层级的长计划结构
  const hasMultipleWeeks = useMemo(() => {
    if (groups.length <= 1) return false
    return groups.some((g) => g.key.startsWith('week_') || g.key.startsWith('date_'))
  }, [groups])

  // 默认展开最近任务以及第 1 周，其余未来周默认折叠收起
  useEffect(() => {
    if (groups.length > 0) {
      setExpandedWeeks((prev) => {
        if (Object.keys(prev).length > 0) return prev
        const initial: Record<string, boolean> = {}
        groups.forEach((g) => {
          // 最近待办或第 1 周默认展开
          if (g.key === 'recent_inbox' || g.weekNum <= 1) {
            initial[g.key] = true
          } else {
            initial[g.key] = false
          }
        })
        return initial
      })
    }
  }, [groups])

  // 当搜索栏输入搜索词时：自动展开所有含有搜索匹配任务的分组，搜索清空后不强行覆盖用户状态
  useEffect(() => {
    if (searchQuery && searchQuery.trim().length > 0 && groups.length > 0) {
      const expanded: Record<string, boolean> = {}
      groups.forEach((g) => {
        expanded[g.key] = true
      })
      setExpandedWeeks(expanded)
    }
  }, [searchQuery, groups])

  // 切换折叠单个周
  const toggleWeekExpand = (weekKey: string) => {
    setExpandedWeeks((prev) => ({
      ...prev,
      [weekKey]: !prev[weekKey],
    }))
  }

  // 全部展开
  const handleExpandAll = () => {
    const next: Record<string, boolean> = {}
    groups.forEach((g) => {
      next[g.key] = true
    })
    setExpandedWeeks(next)
  }

  // 全部折叠
  const handleCollapseAll = () => {
    const next: Record<string, boolean> = {}
    groups.forEach((g) => {
      next[g.key] = false
    })
    setExpandedWeeks(next)
  }

  // 当前激活过滤下的分组列表
  const displayedGroups = useMemo(() => {
    if (selectedWeekTab === 'all') return groups
    return groups.filter((g) => g.key === selectedWeekTab)
  }, [groups, selectedWeekTab])

  // 普通列表模式（无多周结构时直接线性展示，带紧凑切换）
  // 最近的任务展示在最前面（排期临近 > 最新创建优先）
  const sortedLinearTasks = useMemo(() => {
    return [...tasks].sort((a, b) => {
      // 1. 如果都有 due_date，按 due_date 升序（临近的排在前面）
      if (a.due_date && b.due_date) {
        if (a.due_date !== b.due_date) return a.due_date.localeCompare(b.due_date)
      } else if (a.due_date) {
        return -1
      } else if (b.due_date) {
        return 1
      }
      // 2. 无 due_date 或 due_date 相同，按创建时间倒序（最新创建的在最前面）
      const tA = new Date(a.created_at || 0).getTime()
      const tB = new Date(b.created_at || 0).getTime()
      return tB - tA
    })
  }, [tasks])

  if (!hasMultipleWeeks) {
    return (
      <div className="space-y-1">
        {!hideToolbarDensity && (
          <div className="flex items-center justify-between pb-1 px-1 text-xs text-slate-500 dark:text-white/50">
            <span>共 {tasks.length} 项任务</span>
            <button
              type="button"
              onClick={onToggleCompact}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-full border transition-all cursor-pointer apple-press-subtle ${
                isCompact
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-[#030303] border-transparent font-semibold'
                  : 'ytm-pill-btn'
              }`}
              title={isCompact ? '切换为详细视图' : '切换为紧凑单行视图'}
            >
              {isCompact ? <AlignJustify className="w-3 h-3" /> : <LayoutList className="w-3 h-3" />}
              <span className="text-[11px]">{isCompact ? '紧凑' : '标准'}</span>
            </button>
          </div>
        )}

        {sortedLinearTasks.map((t) => (
          <TaskItem
            key={t.id}
            task={t}
            isCompact={isCompact}
            viewContext={viewContext}
            enabledModules={enabledModules}
            moduleContext={moduleContext}
            onToggleComplete={onToggleComplete}
            onToggleToday={onToggleToday}
            onDeferToTomorrow={onDeferToTomorrow}
            onScheduleDate={onScheduleDate}
            onDelete={onDelete}
            onEdit={onEdit}
            onToggleTimer={onToggleTimer}
            isTimerRunning={activeTimerTaskId === t.id}
            onOpenReadingProgress={onOpenReadingProgress}
            onOpenReader={onOpenReader}
            onOpenRunningLog={onOpenRunningLog}
            onToggleSubTask={onToggleSubTask}
            onUpdateSubTask={onUpdateSubTask}
            onDeleteSubTask={onDeleteSubTask}
            onAddSubTask={onAddSubTask}
          />
        ))}
      </div>
    )
  }

  const areAllExpanded = groups.every((g) => expandedWeeks[g.key] !== false)

  return (
    <div className="space-y-3 min-w-0">
      {/* 顶部周次 Tab 跑道（轻量、无滚动条杂讯、永不裁切） */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar py-1 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedWeekTab('all')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs transition-all cursor-pointer ${
              selectedWeekTab === 'all' ? 'ytm-chip ytm-chip-active' : 'ytm-chip font-medium'
            }`}
          >
            全部 ({tasks.length})
          </button>

          {groups.map((g) => {
            const isSelected = selectedWeekTab === g.key
            return (
              <button
                key={g.key}
                type="button"
                onClick={() => {
                  setSelectedWeekTab(g.key)
                  setExpandedWeeks((prev) => ({ ...prev, [g.key]: true }))
                }}
                className={`shrink-0 px-3 py-1 rounded-full text-xs transition-all cursor-pointer flex items-center space-x-1.5 ${
                  isSelected ? 'ytm-chip ytm-chip-active' : 'ytm-chip font-medium'
                }`}
              >
                {g.key === 'recent_inbox' && <Inbox className="w-3 h-3 text-amber-400" />}
                <span>{g.label}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums ${
                    isSelected ? 'opacity-80' : 'opacity-55'
                  }`}
                >
                  {g.tasks.length}
                </span>
              </button>
            )
          })}
        </div>

        {/* 右侧单按钮切换全部展开/收起 + 紧凑视图 */}
        <div className="flex items-center space-x-1.5 shrink-0 text-xs">
          {selectedWeekTab === 'all' && (
            <button
              type="button"
              onClick={areAllExpanded ? handleCollapseAll : handleExpandAll}
              className="ytm-pill-btn px-2.5 py-1 rounded-full flex items-center space-x-1 text-[11px] cursor-pointer"
              title={areAllExpanded ? '收起全部周分组' : '展开全部周分组'}
            >
              {areAllExpanded ? <ChevronsUp className="w-3 h-3" /> : <ChevronsDown className="w-3 h-3" />}
              <span className="hidden sm:inline">{areAllExpanded ? '全收起' : '全展开'}</span>
            </button>
          )}

          {!hideToolbarDensity && (
            <button
              type="button"
              onClick={onToggleCompact}
              className={`flex items-center space-x-1 px-2.5 py-1 rounded-full border transition-all cursor-pointer text-[11px] ${
                isCompact
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-[#030303] border-transparent font-semibold'
                  : 'ytm-pill-btn'
              }`}
              title={isCompact ? '切换为详细卡片视图' : '开启紧凑列表模式'}
            >
              {isCompact ? <AlignJustify className="w-3 h-3" /> : <LayoutList className="w-3 h-3" />}
              <span>{isCompact ? '紧凑' : '标准'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 周次折叠分组 Accordion */}
      <div className="space-y-2.5">
        {displayedGroups.map((g) => {
          const isExpanded = selectedWeekTab !== 'all' || expandedWeeks[g.key] !== false
          const completionRate =
            g.tasks.length > 0 ? Math.round((g.completedCount / g.tasks.length) * 100) : 0

          return (
            <div
              key={g.key}
              className="rounded-2xl border border-black/[0.06] dark:border-white/[0.07] bg-black/[0.015] dark:bg-white/[0.02] overflow-hidden transition-all duration-200"
            >
              {/* 周次折叠标题条 */}
              <div
                onClick={() => toggleWeekExpand(g.key)}
                className="px-4 py-2.5 bg-white/55 dark:bg-white/[0.03] hover:bg-white/85 dark:hover:bg-white/[0.06] cursor-pointer flex items-center justify-between gap-3 select-none transition-colors"
              >
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div
                    className={`w-6 h-6 rounded-lg ${
                      g.key === 'recent_inbox'
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400'
                    } flex items-center justify-center shrink-0`}
                  >
                    {g.key === 'recent_inbox' ? <Inbox className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
                  </div>

                  <div className="flex items-center space-x-2 min-w-0 truncate">
                    <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white tracking-tight shrink-0">
                      {g.label}
                    </h3>

                    {g.phaseName && (
                      <span className="text-[11px] text-slate-500 dark:text-white/55 truncate hidden sm:inline">
                        · {g.phaseName}
                      </span>
                    )}

                    {g.dateRangeStr && (
                      <span className="text-[11px] text-slate-400 dark:text-white/35 font-mono shrink-0 hidden md:inline">
                        {g.dateRangeStr}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-2.5 shrink-0 text-xs">
                  <span className="text-[11px] text-slate-500 dark:text-white/50 tabular-nums">
                    {g.tasks.length} 项 · {formatDuration(g.totalMinutes, true)}
                  </span>

                  <div className="hidden sm:flex items-center space-x-1.5">
                    <div className="w-10 h-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#10B981] transition-all duration-300 rounded-full"
                        style={{ width: `${completionRate}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {g.completedCount}/{g.tasks.length}
                    </span>
                  </div>

                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform duration-150 ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </div>

              {/* 展开的任务卡片列表 */}
              {isExpanded && (
                <div className="p-2 space-y-0.5 border-t border-black/[0.04] dark:border-white/[0.05]">
                  {g.tasks.map((t) => (
                    <TaskItem
                      key={t.id}
                      task={t}
                      isCompact={isCompact}
                      viewContext={viewContext}
                      enabledModules={enabledModules}
                      moduleContext={moduleContext}
                      onToggleComplete={onToggleComplete}
                      onToggleToday={onToggleToday}
                      onDeferToTomorrow={onDeferToTomorrow}
                      onScheduleDate={onScheduleDate}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      onToggleTimer={onToggleTimer}
                      isTimerRunning={activeTimerTaskId === t.id}
                      onOpenReadingProgress={onOpenReadingProgress}
                      onOpenReader={onOpenReader}
                      onOpenRunningLog={onOpenRunningLog}
                      onToggleSubTask={onToggleSubTask}
                      onUpdateSubTask={onUpdateSubTask}
                      onDeleteSubTask={onDeleteSubTask}
                      onAddSubTask={onAddSubTask}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
