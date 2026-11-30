import React, { useState } from 'react'
import { CheckCircle2, Sparkles, Calendar, Clock, Trash2, Copy, Check, RotateCcw } from 'lucide-react'
import { Task } from '../types'

interface CompletedArchiveViewProps {
  completedTasks: Task[]
  onDeleteTask: (id: string) => void
  onRestoreTask?: (task: Task) => void
  onOpenAIReport: () => void
}

export const CompletedArchiveView: React.FC<CompletedArchiveViewProps> = ({
  completedTasks,
  onDeleteTask,
  onRestoreTask,
  onOpenAIReport,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Group tasks by completion date (Today, Yesterday, Earlier)
  const todayStr = new Date().toISOString().split('T')[0]
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayStr = yesterday.toISOString().split('T')[0]

  const todayTasks = completedTasks.filter(
    (t) => t.completed_at && t.completed_at.startsWith(todayStr)
  )
  const yesterdayTasks = completedTasks.filter(
    (t) => t.completed_at && t.completed_at.startsWith(yesterdayStr)
  )
  const earlierTasks = completedTasks.filter(
    (t) => !t.completed_at || (!t.completed_at.startsWith(todayStr) && !t.completed_at.startsWith(yesterdayStr))
  )

  const totalFocusMins = completedTasks.reduce(
    (acc, t) => acc + (t.actual_minutes || t.estimated_minutes || 0),
    0
  )

  const handleCopyTask = (t: Task) => {
    const text = `- ${t.title}${t.notes ? ` (${t.notes})` : ''}`
    navigator.clipboard.writeText(text)
    setCopiedId(t.id)
    setTimeout(() => setCopiedId(null), 1500)
  }

  return (
    <div className="flex-1 p-6 overflow-y-auto space-y-6 no-drag">
      {/* Top Banner Card */}
      <div className="p-5 rounded-3xl ytm-surface flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/[0.06] dark:bg-white/[0.10] text-emerald-500 dark:text-emerald-400">
              已归档成果
            </span>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">累计交付 {completedTasks.length} 项工作成果</h3>
          </div>
          <p className="text-xs text-slate-600 dark:text-zinc-400">
            总专注投入 {(totalFocusMins / 60).toFixed(1)} 小时 · 一键生成标准化职场周报
          </p>
        </div>

        <button
          onClick={onOpenAIReport}
          disabled={completedTasks.length === 0}
          className={`px-4 py-2.5 text-xs flex items-center space-x-2 transition-all shrink-0 ${
            completedTasks.length === 0
              ? 'ytm-pill-btn opacity-45 cursor-not-allowed'
              : 'ytm-cta-primary cursor-pointer'
          }`}
          title={completedTasks.length === 0 ? '完成至少 1 项任务后即可生成 AI 周报' : '基于已完成任务生成 AI 周报'}
        >
          <Sparkles className="w-4 h-4" />
          <span>一键生成 AI 周报</span>
        </button>
      </div>

      {completedTasks.length === 0 ? (
        <div className="py-20 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-2xl ytm-surface flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <p className="text-xs text-slate-600 dark:text-zinc-300 font-medium">暂无已完成的归档任务</p>
          <p className="text-[11px] text-slate-400 dark:text-zinc-500">在「今天」或日程中勾选完成任务，即可在此形成成果档案与周期战报</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Section 1: Today Completed */}
          {todayTasks.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-emerald-500 dark:text-emerald-400 flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>今天完成 ({todayTasks.length})</span>
              </h4>
              <div className="space-y-2">
                {todayTasks.map((t) => (
                  <CompletedTaskCard
                    key={t.id}
                    task={t}
                    onCopy={handleCopyTask}
                    isCopied={copiedId === t.id}
                    onRestore={onRestoreTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Section 2: Yesterday Completed */}
          {yesterdayTasks.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-emerald-500 dark:text-emerald-400 flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span>昨天完成 ({yesterdayTasks.length})</span>
              </h4>
              <div className="space-y-2">
                {yesterdayTasks.map((t) => (
                  <CompletedTaskCard
                    key={t.id}
                    task={t}
                    onCopy={handleCopyTask}
                    isCopied={copiedId === t.id}
                    onRestore={onRestoreTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Section 3: Earlier Completed */}
          {earlierTasks.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-500 dark:text-zinc-400 flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-zinc-400" />
                <span>更早完成 ({earlierTasks.length})</span>
              </h4>
              <div className="space-y-2">
                {earlierTasks.map((t) => (
                  <CompletedTaskCard
                    key={t.id}
                    task={t}
                    onCopy={handleCopyTask}
                    isCopied={copiedId === t.id}
                    onRestore={onRestoreTask}
                    onDelete={onDeleteTask}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const CompletedTaskCard: React.FC<{
  task: Task
  onCopy: (task: Task) => void
  isCopied: boolean
  onRestore?: (task: Task) => void
  onDelete: (id: string) => void
}> = ({ task, onCopy, isCopied, onRestore, onDelete }) => {
  return (
    <div className="group p-3.5 rounded-2xl ytm-surface hover:border-black/20 dark:hover:border-white/20 flex items-start justify-between space-x-3 transition-all">
      <div className="flex items-start space-x-3 min-w-0">
        <div className="mt-0.5 w-5 h-5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5" />
        </div>
        <div className="min-w-0">
          <h5 className="text-xs font-medium text-slate-500 dark:text-zinc-400 line-through truncate">{task.title}</h5>
          {task.notes && <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5 truncate">{task.notes}</p>}
          <div className="flex items-center space-x-3 text-[10px] text-slate-400 dark:text-zinc-500 mt-1.5 font-mono">
            <span>投入: {task.actual_minutes || task.estimated_minutes || 30} 分钟</span>
            {task.completed_at && <span>完成时间: {new Date(task.completed_at).toLocaleString()}</span>}
          </div>
        </div>
      </div>

      <div className="opacity-75 group-hover:opacity-100 flex items-center space-x-1 transition-opacity shrink-0">
        {onRestore && (
          <button
            type="button"
            onClick={() => onRestore(task)}
            className="px-2 py-1 rounded-full ytm-pill-btn text-[11px] font-medium flex items-center space-x-1 cursor-pointer"
            title="取消完成并恢复至待办列表"
          >
            <RotateCcw className="w-3 h-3" />
            <span>恢复待办</span>
          </button>
        )}
        <button
          onClick={() => onCopy(task)}
          className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors text-xs flex items-center space-x-1 cursor-pointer"
          title="复制文本"
        >
          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => onDelete(task.id)}
          className="p-1.5 rounded-full hover:bg-rose-500/20 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
          title="删除记录"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}
