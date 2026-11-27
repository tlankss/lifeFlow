import React, { useState, useEffect, useMemo, useRef } from 'react'
import { Search, Sun, Inbox, Calendar, CheckCircle2, Sparkles, BarChart2, Plus, ArrowRight } from 'lucide-react'
import { Task, ViewMode } from '../types'

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
  tasks: Task[]
  onSelectTask: (task: Task) => void
  onSelectView: (view: ViewMode) => void
  onNewTask: () => void
  onOpenAIReport: () => void
  onOpenSmartBreakdown?: () => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  tasks,
  onSelectTask,
  onSelectView,
  onNewTask,
  onOpenAIReport,
  onOpenSmartBreakdown,
}) => {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const listContainerRef = useRef<HTMLDivElement>(null)

  // 每次打开面板时自动清空搜索输入，重置选中项
  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
    }
  }, [isOpen])

  // 当搜索词变化时，选中项重置为第 1 项
  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!isOpen) return null

  const filteredTasks = tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(query.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(query.toLowerCase()))
    )
    .slice(0, 8)

  // 构建扁平化的可选中指令/任务项列表
  const activeItems = useMemo(() => {
    if (!query) {
      const items: { id: string; action: () => void }[] = [
        {
          id: 'action_new_task',
          action: () => {
            onNewTask()
            onClose()
          },
        },
        {
          id: 'action_ai_report',
          action: () => {
            onOpenAIReport()
            onClose()
          },
        },
      ]
      if (onOpenSmartBreakdown) {
        items.push({
          id: 'action_smart_breakdown',
          action: () => {
            onOpenSmartBreakdown()
            onClose()
          },
        })
      }
      items.push(
        {
          id: 'view_today',
          action: () => {
            onSelectView('today')
            onClose()
          },
        },
        {
          id: 'view_inbox',
          action: () => {
            onSelectView('inbox')
            onClose()
          },
        },
        {
          id: 'view_analytics',
          action: () => {
            onSelectView('analytics')
            onClose()
          },
        }
      )
      return items
    } else {
      return filteredTasks.map((t) => ({
        id: `task_${t.id}`,
        action: () => {
          onSelectTask(t)
          onClose()
        },
      }))
    }
  }, [query, filteredTasks, onNewTask, onOpenAIReport, onOpenSmartBreakdown, onSelectView, onSelectTask, onClose])

  // 键盘监听：支持 Esc 退出、Cmd+K 关闭、上下键高亮切换、Enter 确认执行
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCmdK =
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        (e.key.toLowerCase() === 'k' || e.code === 'KeyK')

      if (isCmdK || e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }

      if (activeItems.length === 0) return

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev + 1) % activeItems.length)
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelectedIndex((prev) => (prev - 1 + activeItems.length) % activeItems.length)
      } else if (e.key === 'Enter') {
        e.preventDefault()
        const target = activeItems[selectedIndex]
        if (target) {
          target.action()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [activeItems, selectedIndex, onClose])

  // 保证当前高亮项在视图中可见
  useEffect(() => {
    if (!listContainerRef.current) return
    const activeEl = listContainerRef.current.querySelector<HTMLElement>('[data-selected="true"]')
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' })
    }
  }, [selectedIndex])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/40 backdrop-blur-xl no-drag animate-apple-fade-in">
      <div className="w-full max-w-xl apple-glass bg-white/85 dark:bg-[#1E1E1E]/85 border border-white/50 dark:border-white/10 rounded-2xl shadow-apple-modal overflow-hidden flex flex-col animate-apple-spring-in text-slate-900 dark:text-slate-100 transition-colors">
        {/* Search Input Bar */}
        <div className="px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center space-x-3 bg-transparent">
          <Search className="w-4 h-4 text-[#07C160] shrink-0" />
          <input
            type="text"
            placeholder="键入命令或搜索任务... (按 Esc 退出)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] text-[10px] text-slate-500 dark:text-slate-400 font-mono shadow-xs">
            ESC
          </kbd>
        </div>

        {/* Command Options & Search Results */}
        <div ref={listContainerRef} className="p-2 overflow-y-auto max-h-[60vh] space-y-3">
          {/* Actions */}
          {!query && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                快捷动作
              </div>
              <button
                data-selected={selectedIndex === 0}
                onMouseEnter={() => setSelectedIndex(0)}
                onClick={() => {
                  onNewTask()
                  onClose()
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                  selectedIndex === 0
                    ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Plus className="w-4 h-4 text-[#07C160]" />
                  <span className="font-medium">新建任务...</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <kbd className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] text-[10px] text-slate-500 dark:text-slate-400 font-mono">⌘N</kbd>
                  {selectedIndex === 0 && (
                    <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                  )}
                </div>
              </button>

              <button
                data-selected={selectedIndex === 1}
                onMouseEnter={() => setSelectedIndex(1)}
                onClick={() => {
                  onOpenAIReport()
                  onClose()
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                  selectedIndex === 1
                    ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Sparkles className="w-4 h-4 text-[#07C160]" />
                  <span className="font-medium">生成 AI 智能周报</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                  {selectedIndex === 1 && (
                    <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                  )}
                </div>
              </button>

              {onOpenSmartBreakdown && (
                <button
                  data-selected={selectedIndex === 2}
                  onMouseEnter={() => setSelectedIndex(2)}
                  onClick={() => {
                    onOpenSmartBreakdown()
                    onClose()
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                    selectedIndex === 2
                      ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <Sparkles className="w-4 h-4 text-emerald-500" />
                    <span className="font-medium">智能文本拆解与批量入表...</span>
                  </div>
                  <div className="flex items-center space-x-1.5">
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    {selectedIndex === 2 && (
                      <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                    )}
                  </div>
                </button>
              )}
            </div>
          )}

          {/* Navigation Shortcuts */}
          {!query && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                视图导航
              </div>
              <button
                data-selected={selectedIndex === (onOpenSmartBreakdown ? 3 : 2)}
                onMouseEnter={() => setSelectedIndex(onOpenSmartBreakdown ? 3 : 2)}
                onClick={() => {
                  onSelectView('today')
                  onClose()
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                  selectedIndex === (onOpenSmartBreakdown ? 3 : 2)
                    ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Sun className="w-4 h-4 text-amber-500" />
                  <span className="font-medium">跳转至 Today 聚焦清单</span>
                </div>
                {selectedIndex === (onOpenSmartBreakdown ? 3 : 2) && (
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                )}
              </button>

              <button
                data-selected={selectedIndex === (onOpenSmartBreakdown ? 4 : 3)}
                onMouseEnter={() => setSelectedIndex(onOpenSmartBreakdown ? 4 : 3)}
                onClick={() => {
                  onSelectView('inbox')
                  onClose()
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                  selectedIndex === (onOpenSmartBreakdown ? 4 : 3)
                    ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Inbox className="w-4 h-4 text-[#07C160]" />
                  <span className="font-medium">跳转至 Inbox 收集箱</span>
                </div>
                {selectedIndex === (onOpenSmartBreakdown ? 4 : 3) && (
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                )}
              </button>

              <button
                data-selected={selectedIndex === (onOpenSmartBreakdown ? 5 : 4)}
                onMouseEnter={() => setSelectedIndex(onOpenSmartBreakdown ? 5 : 4)}
                onClick={() => {
                  onSelectView('analytics')
                  onClose()
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle ${
                  selectedIndex === (onOpenSmartBreakdown ? 5 : 4)
                    ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <BarChart2 className="w-4 h-4 text-[#07C160]" />
                  <span className="font-medium">查看生产力数据看板</span>
                </div>
                {selectedIndex === (onOpenSmartBreakdown ? 5 : 4) && (
                  <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                )}
              </button>
            </div>
          )}

          {/* Search Results */}
          {query && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                匹配任务 ({filteredTasks.length})
              </div>
              {filteredTasks.length === 0 ? (
                <p className="px-3 py-4 text-xs text-slate-400 dark:text-slate-500 text-center">未找到与 "{query}" 相关的任务</p>
              ) : (
                filteredTasks.map((t, idx) => {
                  const isSelected = selectedIndex === idx
                  return (
                    <button
                      key={t.id}
                      data-selected={isSelected}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => {
                        onSelectTask(t)
                        onClose()
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all apple-press-subtle text-left ${
                        isSelected
                          ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{t.title}</p>
                        {t.notes && <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{t.notes}</p>}
                      </div>
                      <div className="flex items-center space-x-1.5 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-slate-600 dark:text-slate-400 font-medium border border-black/[0.04] dark:border-white/[0.06]">
                          {t.status === 'completed' ? '已完成' : '待办'}
                        </span>
                        {isSelected && (
                          <kbd className="px-1.5 py-0.5 rounded-md bg-[#07C160]/15 text-[10px] text-[#07C160] font-mono font-medium">↵</kbd>
                        )}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
