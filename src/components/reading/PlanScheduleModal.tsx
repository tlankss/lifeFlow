import React, { useState } from 'react'
import {
  X,
  Calendar,
  Clock,
  CheckCircle2,
  Star,
  FileText,
  Filter,
  Check,
  BookOpen,
  ArrowRight,
  TrendingUp,
} from 'lucide-react'
import { Book, ReadingPlan, Task, ReadingDailySchedule } from '../../types'
import { DatePicker } from '../DatePicker'
import { useModalDismiss } from '../../hooks/useModalDismiss'

interface PlanScheduleModalProps {
  isOpen: boolean
  onClose: () => void
  plan: ReadingPlan
  book?: Book
  tasks: Task[]
  onUpdateScheduleDate?: (planId: string, scheduleIndex: number, newDate: string) => void
  onToggleTodayFromSchedule?: (planId: string, item: ReadingDailySchedule) => void
  onOpenNotesModal?: (book: Book, plan?: ReadingPlan) => void
  onStartReading?: (book: Book, plan: ReadingPlan) => void
}

export const PlanScheduleModal: React.FC<PlanScheduleModalProps> = ({
  isOpen,
  onClose,
  plan,
  book,
  tasks,
  onUpdateScheduleDate,
  onToggleTodayFromSchedule,
  onOpenNotesModal,
  onStartReading,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'today' | 'completed'>('all')
  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose })

  if (!isOpen) return null

  const planTasks = tasks.filter((t) => t.reading_meta?.plan_id === plan.id)
  const completedCount = planTasks.filter((t) => t.status === 'completed').length
  const totalTasksCount = planTasks.length
  const percentage =
    totalTasksCount > 0 ? Math.round((completedCount / totalTasksCount) * 100) : 0

  const scheduleList = plan.schedule || []

  // 过滤显示
  const filteredSchedule = scheduleList.map((item, idx) => {
    const linkedTask = planTasks.find(
      (t) =>
        t.due_date === item.date ||
        t.reading_meta?.chapter_title === item.chapter_title ||
        t.title.includes(item.chapter_title)
    )
    const isCompleted = linkedTask?.status === 'completed'
    const isToday = Boolean(linkedTask?.is_today || item.is_today)
    return { item, idx, linkedTask, isCompleted, isToday }
  }).filter(({ isCompleted, isToday }) => {
    if (filterMode === 'pending') return !isCompleted
    if (filterMode === 'completed') return isCompleted
    if (filterMode === 'today') return isToday
    return true
  })

  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag animate-apple-fade-in"
    >
      <div className="w-full max-w-3xl ytm-modal rounded-3xl overflow-hidden flex flex-col max-h-[90vh] text-slate-900 dark:text-white transition-colors animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-emerald-400 shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate" title={plan.book_title}>
                《{plan.book_title}》完整排期清单
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                共 {scheduleList.length} 个阅读阶段 · 目标完读: {plan.target_end_date} · 每日专注 {plan.daily_minutes}m
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {book && onStartReading && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onStartReading(book, plan)
                }}
                className="ytm-cta-primary px-3.5 py-1.5 text-xs flex items-center space-x-1.5 transition-all"
                title="打开电子书直接开始沉浸阅读"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>继续阅读</span>
              </button>
            )}

            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Progress & Filters Bar */}
        <div className="px-6 py-3 bg-black/[0.015] dark:bg-white/[0.02] border-b border-black/[0.05] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Progress bar */}
          <div className="flex items-center space-x-3 min-w-[200px] flex-1 max-w-xs">
            <div className="w-full bg-black/10 dark:bg-white/10 h-2 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <span className="text-xs font-mono font-bold text-emerald-400 shrink-0">
              {percentage}%
            </span>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center space-x-1 p-1 bg-black/[0.04] dark:bg-white/[0.06] rounded-full text-xs font-medium">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`px-3 py-1 rounded-full transition-all ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              全部 ({scheduleList.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pending')}
              className={`px-3 py-1 rounded-full transition-all ${
                filterMode === 'pending'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              待读 ({scheduleList.length - completedCount})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('today')}
              className={`px-3 py-1 rounded-full transition-all ${
                filterMode === 'today'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Today 聚焦
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('completed')}
              className={`px-3 py-1 rounded-full transition-all ${
                filterMode === 'completed'
                  ? 'bg-white dark:bg-white text-slate-900 dark:text-black shadow-xs font-semibold'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              已打卡 ({completedCount})
            </button>
          </div>
        </div>

        {/* Schedule List Body */}
        <div className="flex-1 p-6 overflow-y-auto space-y-2 select-text">
          {filteredSchedule.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 dark:text-zinc-500">
              当前筛选条件下暂无章节排期
            </div>
          ) : (
            filteredSchedule.map(({ item, idx, isCompleted, isToday }) => {
              return (
                <div
                  key={idx}
                  className={`p-3 rounded-2xl border flex items-center justify-between text-xs transition-all ${
                    isCompleted
                      ? 'bg-black/[0.02] dark:bg-white/[0.02] text-slate-400 dark:text-zinc-500 border-transparent'
                      : item.is_buffer_day
                      ? 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-300'
                      : 'ytm-surface text-slate-800 dark:text-zinc-200 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1 mr-3">
                    <span className="font-mono text-xs text-slate-400 dark:text-zinc-500 w-10 shrink-0 font-semibold">
                      Day {item.day_index}
                    </span>

                    <DatePicker
                      value={item.date}
                      onChange={(newDate) => {
                        if (newDate && onUpdateScheduleDate) {
                          onUpdateScheduleDate(plan.id, idx, newDate)
                        }
                      }}
                      size="sm"
                      title="点击调整此节点的计划执行日期"
                      className="shrink-0"
                    />

                    <span
                      className={`font-medium truncate flex-1 min-w-0 cursor-default ${
                        isCompleted ? 'line-through text-slate-400 dark:text-zinc-500' : ''
                      }`}
                      title={item.chapter_title}
                    >
                      {item.chapter_title}
                    </span>
                  </div>

                  <div className="flex items-center space-x-3 shrink-0">
                    <div className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                      {!item.is_buffer_day && (
                        <span className="bg-black/[0.04] dark:bg-white/[0.06] px-2 py-0.5 rounded font-mono">
                          P{item.start_page} ~ P{item.end_page} ({item.page_count}页)
                        </span>
                      )}
                    </div>

                    {isCompleted ? (
                      <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 text-xs font-semibold">
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                        <span>已打卡</span>
                      </span>
                    ) : (
                      onToggleTodayFromSchedule && (
                        <button
                          type="button"
                          onClick={() => onToggleTodayFromSchedule(plan.id, item)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center space-x-1.5 transition-all ${
                            isToday
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'ytm-pill-btn'
                          }`}
                          title={isToday ? '当前已加入 Today 今日聚焦，点击移出' : '一键将此阶段加入 Today 待办'}
                        >
                          <Star className={`w-3.5 h-3.5 ${isToday ? 'fill-white text-white' : ''}`} />
                          <span>{isToday ? '已在 Today' : '+ 加入 Today'}</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-black/[0.02] dark:bg-white/[0.02] border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500 dark:text-zinc-400">
            提示：随时点击日期调整各阶段安排；点击「+ 加入 Today」可将当天或急需阅读的章节带入今日聚焦。
          </span>

          {book && onOpenNotesModal && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenNotesModal(book, plan)
              }}
              className="ytm-pill-btn px-3.5 py-1.5 text-xs font-semibold flex items-center space-x-1.5 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-sky-400" />
              <span>读后感与笔记</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
