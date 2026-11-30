import React, { useEffect, useState } from 'react'
import { X, Sparkles, Loader2, Check, Folder, Clock, Calendar, Sun } from 'lucide-react'
import { Project, Task } from '../types'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { InboxTriageResult, InboxTriageSuggestion, triageInboxWithAI } from '../services/taskAI'

interface InboxTriageModalProps {
  isOpen: boolean
  onClose: () => void
  inboxTasks: Task[]
  projects: Project[]
  todayStr: string
  onApplyTriage: (accepted: InboxTriageSuggestion[]) => void
}

export const InboxTriageModal: React.FC<InboxTriageModalProps> = ({
  isOpen,
  onClose,
  inboxTasks,
  projects,
  todayStr,
  onApplyTriage,
}) => {
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<InboxTriageResult | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose })

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    async function run() {
      setIsLoading(true)
      try {
        const res = await triageInboxWithAI({ inboxTasks, projects, todayStr })
        if (cancelled) return
        setResult(res)
        setSelectedIds(new Set(res.suggestions.map((s) => s.taskId)))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [isOpen, inboxTasks.length, todayStr])

  if (!isOpen) return null

  const taskMap = new Map(inboxTasks.map((t) => [t.id, t]))
  const projectMap = new Map(projects.map((p) => [p.id, p]))

  const handleConfirm = () => {
    if (!result) return
    const accepted = result.suggestions.filter((s) => selectedIds.has(s.taskId))
    onApplyTriage(accepted)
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
        className={`w-full max-w-2xl ytm-modal rounded-3xl overflow-hidden flex flex-col max-h-[88vh] text-slate-900 dark:text-white ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        <div className="px-6 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-500/15 text-sky-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold">待整理 AI 智能分诊</h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                自动为 {inboxTasks.length} 项收集箱任务推荐项目归类、优先级、耗时与排期
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1 space-y-3">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin text-sky-400" />
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                正在分析任务语义与项目上下文...
              </p>
            </div>
          ) : result ? (
            <>
              <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/20 text-xs flex items-center justify-between">
                <span className="font-medium text-sky-600 dark:text-sky-300">{result.summary}</span>
                <span className="text-[10px] font-mono opacity-65">
                  {result.usedEngine === 'ai' ? 'LLM 语义分诊' : '本地规则引擎'}
                </span>
              </div>

              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {result.suggestions.map((s) => {
                  const t = taskMap.get(s.taskId)
                  if (!t) return null
                  const proj = projectMap.get(s.projectId)
                  const checked = selectedIds.has(s.taskId)

                  return (
                    <button
                      key={s.taskId}
                      type="button"
                      onClick={() => {
                        setSelectedIds((prev) => {
                          const next = new Set(prev)
                          if (next.has(s.taskId)) next.delete(s.taskId)
                          else next.add(s.taskId)
                          return next
                        })
                      }}
                      className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start justify-between gap-3 text-xs cursor-pointer ${
                        checked ? 'bg-emerald-500/[0.06] border-emerald-500/30' : 'ytm-surface opacity-60'
                      }`}
                    >
                      <div className="flex items-start space-x-2.5 min-w-0">
                        <span
                          className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            checked
                              ? 'bg-emerald-500 border-emerald-500 text-white'
                              : 'border-slate-400/50'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="font-semibold truncate">{t.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {s.reason}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 text-[10px] font-mono">
                        <span className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center space-x-1">
                          <Folder className="w-2.5 h-2.5 text-emerald-400" />
                          <span>{proj?.name || s.projectId}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 font-bold uppercase">
                          {s.priority}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] flex items-center space-x-0.5">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{s.estimatedMinutes}m</span>
                        </span>
                        {s.isToday ? (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center space-x-0.5">
                            <Sun className="w-2.5 h-2.5" />
                            <span>今天</span>
                          </span>
                        ) : s.suggestedDueDate ? (
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 flex items-center space-x-0.5">
                            <Calendar className="w-2.5 h-2.5" />
                            <span>{s.suggestedDueDate}</span>
                          </span>
                        ) : null}
                      </div>
                    </button>
                  )
                })}
              </div>
            </>
          ) : null}
        </div>

        <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0">
          <button type="button" onClick={onClose} className="ytm-pill-btn px-4 py-2 text-xs font-medium cursor-pointer">
            取消
          </button>
          <button
            type="button"
            disabled={isLoading || selectedIds.size === 0}
            onClick={handleConfirm}
            className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 disabled:opacity-45 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>应用分诊方案 ({selectedIds.size} 项)</span>
          </button>
        </div>
      </div>
    </div>
  )
}
