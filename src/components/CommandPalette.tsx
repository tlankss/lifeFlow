import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  Search,
  Sun,
  Inbox,
  Calendar,
  Sparkles,
  Plus,
  ArrowRight,
  Blocks,
} from 'lucide-react'
import { Task, ViewMode, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { collectModuleCommandItems } from '../modules/registry'
import { useModalDismiss } from '../hooks/useModalDismiss'

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
  tasks: Task[]
  enabledModules?: ModuleId[]
  moduleContext?: ModuleContext
  onSelectTask: (task: Task) => void
  onSelectView: (view: ViewMode) => void
  onNewTask: () => void
  onQuickCreateTask?: (rawInput: string) => void
  onOpenAIReport: () => void
  onOpenSmartBreakdown?: () => void
  onOpenModuleStore?: () => void
  onOpenRunningLog?: () => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  tasks,
  enabledModules = ['reading', 'running', 'analytics'],
  moduleContext,
  onSelectTask,
  onSelectView,
  onNewTask,
  onQuickCreateTask,
  onOpenAIReport,
  onOpenSmartBreakdown,
  onOpenModuleStore,
}) => {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const listContainerRef = useRef<HTMLDivElement>(null)
  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose, enableEscape: false })

  useEffect(() => {
    if (isOpen) {
      setQuery('')
      setSelectedIndex(0)
    }
  }, [isOpen])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  const filteredTasks = tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(query.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(query.toLowerCase()))
    )
    .slice(0, 8)

  const commandGroups = useMemo(() => {
    const actions: {
      id: string
      label: string
      icon: React.ReactNode
      shortcut?: string
      action: () => void
    }[] = [
      {
        id: 'action_new_task',
        label: '新建核心任务...',
        icon: <Plus className="w-4 h-4 text-[#10B981]" />,
        shortcut: '⌘N',
        action: () => {
          onNewTask()
          onClose()
        },
      },
    ]

    const pluginCommands = moduleContext ? collectModuleCommandItems(enabledModules, moduleContext) : []

    for (const cmd of pluginCommands) {
      if (cmd.group === 'actions') {
        actions.push({
          id: cmd.id,
          label: cmd.label,
          icon: cmd.icon,
          action: () => {
            cmd.action()
            onClose()
          },
        })
      }
    }

    if (onOpenModuleStore) {
      actions.push({
        id: 'action_module_store',
        label: '打开模块装配中心 & 私有数据主权保险箱...',
        icon: <Blocks className="w-4 h-4 text-[#10B981]" />,
        action: () => {
          onOpenModuleStore()
          onClose()
        },
      })
    }

    actions.push({
      id: 'action_ai_report',
      label: '生成 AI 全维成长战报 / 职场周报',
      icon: <Sparkles className="w-4 h-4 text-[#10B981]" />,
      action: () => {
        onOpenAIReport()
        onClose()
      },
    })

    if (onOpenSmartBreakdown) {
      actions.push({
        id: 'action_smart_breakdown',
        label: '智能长文排期拆解与批量入表...',
        icon: <Sparkles className="w-4 h-4 text-emerald-500" />,
        action: () => {
          onOpenSmartBreakdown()
          onClose()
        },
      })
    }

    const views: {
      id: string
      label: string
      icon: React.ReactNode
      shortcut?: string
      action: () => void
    }[] = [
      {
        id: 'view_today',
        label: '跳转至 今天（当日聚焦清单）',
        icon: <Sun className="w-4 h-4 text-amber-500" />,
        shortcut: '⌘1',
        action: () => {
          onSelectView('today')
          onClose()
        },
      },
      {
        id: 'view_inbox',
        label: '跳转至 待整理（灵感暂存箱）',
        icon: <Inbox className="w-4 h-4 text-[#10B981]" />,
        shortcut: '⌘2',
        action: () => {
          onSelectView('inbox')
          onClose()
        },
      },
      {
        id: 'view_upcoming',
        label: '跳转至 日程表（未来排期日历）',
        icon: <Calendar className="w-4 h-4 text-sky-400" />,
        shortcut: '⌘3',
        action: () => {
          onSelectView('upcoming')
          onClose()
        },
      },
    ]

    for (const cmd of pluginCommands) {
      if (cmd.group === 'views') {
        views.push({
          id: cmd.id,
          label: cmd.label,
          icon: cmd.icon,
          action: () => {
            cmd.action()
            onClose()
          },
        })
      }
    }

    return { actions, views }
  }, [
    enabledModules,
    moduleContext,
    onNewTask,
    onOpenModuleStore,
    onOpenAIReport,
    onOpenSmartBreakdown,
    onSelectView,
    onClose,
  ])

  const trimmedQuery = query.trim().toLowerCase()

  const matchedActions = useMemo(() => {
    if (!trimmedQuery) return commandGroups.actions
    return commandGroups.actions.filter((item) => item.label.toLowerCase().includes(trimmedQuery))
  }, [commandGroups.actions, trimmedQuery])

  const matchedViews = useMemo(() => {
    if (!trimmedQuery) return commandGroups.views
    return commandGroups.views.filter((item) => item.label.toLowerCase().includes(trimmedQuery))
  }, [commandGroups.views, trimmedQuery])

  const activeItems = useMemo(() => {
    const items: { id: string; action: () => void }[] = [
      ...matchedActions.map((a) => ({ id: a.id, action: a.action })),
      ...matchedViews.map((v) => ({ id: v.id, action: v.action })),
    ]
    if (trimmedQuery) {
      items.push(
        ...filteredTasks.map((t) => ({
          id: `task_${t.id}`,
          action: () => {
            onSelectTask(t)
            onClose()
          },
        }))
      )
      if (onQuickCreateTask) {
        items.push({
          id: 'quick_create_from_query',
          action: () => {
            onQuickCreateTask(query.trim())
            onClose()
          },
        })
      }
    }
    return items
  }, [trimmedQuery, query, matchedActions, matchedViews, filteredTasks, onSelectTask, onQuickCreateTask, onClose])

  useEffect(() => {
    if (!isOpen) return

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
  }, [isOpen, activeItems, selectedIndex, onClose])

  useEffect(() => {
    if (!isOpen || !listContainerRef.current) return
    const activeEl = listContainerRef.current.querySelector<HTMLElement>('[data-selected="true"]')
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' })
    }
  }, [isOpen, selectedIndex])

  if (!isOpen) return null

  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/60 backdrop-blur-md no-drag animate-apple-fade-in"
    >
      <div className="w-full max-w-xl ytm-modal rounded-2xl overflow-hidden flex flex-col animate-apple-spring-in text-slate-900 dark:text-white transition-colors">
        {/* Search Input Bar */}
        <div className="px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center space-x-3 bg-transparent">
          <Search className="w-4 h-4 text-[#10B981] shrink-0" />
          <input
            type="text"
            placeholder="键入命令、切换功能区或搜索任务... (按 Esc 退出)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none"
          />
          <kbd className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] border border-black/[0.06] dark:border-white/[0.08] text-[10px] text-slate-500 dark:text-slate-400 font-mono shadow-xs">
            ESC
          </kbd>
        </div>

        {/* Command Options & Hybrid Search Results */}
        <div ref={listContainerRef} className="p-2 overflow-y-auto max-h-[62vh] space-y-3">
          {/* Quick Actions (always searchable!) */}
          {matchedActions.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                快捷动作
              </div>
              {matchedActions.map((item, idx) => {
                const isSelected = selectedIndex === idx
                return (
                  <button
                    key={item.id}
                    data-selected={isSelected}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={item.action}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle cursor-pointer ${
                      isSelected
                        ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      {item.icon}
                      <span className="font-medium">{item.label}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      {item.shortcut ? (
                        <kbd className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {item.shortcut}
                        </kbd>
                      ) : (
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      )}
                      {isSelected && (
                        <kbd className="px-1.5 py-0.5 rounded-md bg-[#10B981]/15 text-[10px] text-[#10B981] font-mono font-medium">
                          ↵
                        </kbd>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Space & View Navigation (always searchable!) */}
          {matchedViews.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                空间与功能区导航
              </div>
              {matchedViews.map((item, vIdx) => {
                const globalIdx = matchedActions.length + vIdx
                const isSelected = selectedIndex === globalIdx
                return (
                  <button
                    key={item.id}
                    data-selected={isSelected}
                    onMouseEnter={() => setSelectedIndex(globalIdx)}
                    onClick={item.action}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition-all apple-press-subtle cursor-pointer ${
                      isSelected
                        ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5">
                      {item.icon}
                      <span className="font-medium">{item.label}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      {item.shortcut && (
                        <kbd className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.1] text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                          {item.shortcut}
                        </kbd>
                      )}
                      {isSelected && (
                        <kbd className="px-1.5 py-0.5 rounded-md bg-[#10B981]/15 text-[10px] text-[#10B981] font-mono font-medium">
                          ↵
                        </kbd>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Matched Tasks */}
          {trimmedQuery && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-[10px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                匹配任务 ({filteredTasks.length})
              </div>
              {filteredTasks.map((t, idx) => {
                const globalIdx = matchedActions.length + matchedViews.length + idx
                const isSelected = selectedIndex === globalIdx
                return (
                  <button
                    key={t.id}
                    data-selected={isSelected}
                    onMouseEnter={() => setSelectedIndex(globalIdx)}
                    onClick={() => {
                      onSelectTask(t)
                      onClose()
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all apple-press-subtle text-left cursor-pointer ${
                      isSelected
                        ? 'bg-black/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-xs font-semibold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-black/[0.04] dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{t.title}</p>
                      {t.notes && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {t.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center space-x-1.5 shrink-0">
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.08] text-slate-600 dark:text-slate-400 font-medium border border-black/[0.04] dark:border-white/[0.06]">
                        {t.status === 'completed' ? '已完成' : '待办'}
                      </span>
                      {isSelected && (
                        <kbd className="px-1.5 py-0.5 rounded-md bg-[#10B981]/15 text-[10px] text-[#10B981] font-mono font-medium">
                          ↵
                        </kbd>
                      )}
                    </div>
                  </button>
                )
              })}

              {onQuickCreateTask && (() => {
                const createIdx = matchedActions.length + matchedViews.length + filteredTasks.length
                const isSelected = selectedIndex === createIdx
                return (
                  <button
                    data-selected={isSelected}
                    onMouseEnter={() => setSelectedIndex(createIdx)}
                    onClick={() => {
                      onQuickCreateTask(query.trim())
                      onClose()
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs transition-all apple-press-subtle text-left cursor-pointer border border-dashed border-emerald-500/30 ${
                      isSelected
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold'
                        : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                    }`}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <Plus className="w-4 h-4 shrink-0" />
                      <span className="truncate">直接创建新任务：「{query.trim()}」</span>
                    </div>
                    {isSelected && (
                      <kbd className="px-1.5 py-0.5 rounded-md bg-[#10B981]/20 text-[10px] text-[#10B981] font-mono font-medium shrink-0">
                        ↵
                      </kbd>
                    )}
                  </button>
                )
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
