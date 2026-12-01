import React, { useState, useEffect } from 'react'
import {
  Sun,
  Moon,
  Monitor,
  Command,
  Calendar,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Cloud,
  HardDrive,
  Blocks,
  Plus,
  ShieldCheck,
  Inbox,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { ViewMode, Project, Task, UserProfile, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { LifeFlowLogo } from './LifeFlowLogo'
import { getEnabledModuleDefs } from '../modules/registry'
import { UserAvatarButton } from './UserAvatarButton'
import { ProjectProgressRing } from './ProjectProgressRing'

interface SidebarProps {
  currentView: ViewMode
  selectedProjectId?: string
  onSelectView: (view: ViewMode, projectId?: string) => void
  projects: Project[]
  tasks?: Task[]
  onOpenNewInitiative?: () => void
  onOpenAIReport: () => void
  todayCount: number
  inboxCount: number
  completedCount?: number
  readingCount?: number
  runningWeeklyKm?: number
  enabledModules: ModuleId[]
  moduleContext?: ModuleContext
  onOpenModuleStore: () => void
  onDropTaskToTarget?: (taskId: string, target: 'today' | 'inbox' | 'tomorrow') => void
  userProfile: UserProfile | null
  cloudUser?: any | null
  onOpenProfileModal: () => void
  theme?: 'light' | 'dark' | 'system'
  onToggleTheme?: () => void
  onOpenCommandPalette?: () => void
  onManualSync?: () => void
  syncMode?: 'local' | 'cloud'
  localLastSyncedAt?: string | null
  isSyncing?: boolean
  syncMessage?: string | null
  collapsed?: boolean
  onToggleCollapse?: () => void
}

const formatLastSynced = (isoStr?: string | null) => {
  if (!isoStr) return null
  try {
    const date = new Date(isoStr)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    if (diffMs < 60000) return '刚刚'
    const hours = date.getHours().toString().padStart(2, '0')
    const mins = date.getMinutes().toString().padStart(2, '0')
    return `${hours}:${mins}`
  } catch {
    return null
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  selectedProjectId,
  onSelectView,
  projects,
  tasks = [],
  onOpenNewInitiative,
  onOpenAIReport,
  todayCount,
  inboxCount,
  completedCount = 0,
  enabledModules,
  moduleContext,
  onOpenModuleStore,
  onDropTaskToTarget,
  userProfile,
  cloudUser,
  onOpenProfileModal,
  theme = 'system',
  onToggleTheme,
  onOpenCommandPalette,
  onManualSync,
  syncMode = 'local',
  localLastSyncedAt,
  isSyncing = false,
  syncMessage,
  collapsed = false,
  onToggleCollapse,
}) => {
  const [dragOverTarget, setDragOverTarget] = useState<'today' | 'inbox' | 'tomorrow' | null>(null)
  const [isDraggingTask, setIsDraggingTask] = useState(false)

  useEffect(() => {
    const handleDragState = (e: Event) => {
      const active = Boolean((e as CustomEvent).detail)
      setIsDraggingTask(active)
      if (!active) setDragOverTarget(null)
    }
    const handleGlobalDragEnd = () => {
      setIsDraggingTask(false)
      setDragOverTarget(null)
    }
    window.addEventListener('taskflow:drag-state', handleDragState)
    window.addEventListener('dragend', handleGlobalDragEnd)
    return () => {
      window.removeEventListener('taskflow:drag-state', handleDragState)
      window.removeEventListener('dragend', handleGlobalDragEnd)
    }
  }, [])

  const handleDropZone = (e: React.DragEvent, target: 'today' | 'inbox' | 'tomorrow') => {
    e.preventDefault()
    setDragOverTarget(null)
    setIsDraggingTask(false)
    const droppedId = e.dataTransfer.getData('text/taskflow-id') || e.dataTransfer.getData('text/plain')
    if (droppedId && onDropTaskToTarget) {
      onDropTaskToTarget(droppedId, target)
    }
  }

  const navItemClass = (active: boolean, dropTarget?: 'today' | 'inbox' | 'tomorrow') =>
    `group w-full flex items-center ${collapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2'} rounded-xl text-xs font-medium apple-press no-drag cursor-pointer relative ${
      dropTarget && dragOverTarget === dropTarget
        ? 'ring-2 ring-emerald-400/80 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 scale-[1.02]'
        : dropTarget && isDraggingTask
        ? 'border border-dashed border-emerald-400/60 bg-emerald-500/[0.06] text-emerald-700 dark:text-emerald-300'
        : active
        ? 'bg-black/[0.08] dark:bg-white/[0.13] text-slate-900 dark:text-white font-semibold shadow-xs border border-black/[0.05] dark:border-white/[0.10]'
        : 'text-slate-600 dark:text-white/65 hover:bg-black/[0.05] dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white hover:translate-x-[3px]'
    }`

  return (
    <aside
      className={`${
        collapsed ? 'w-[68px] px-2' : 'w-56 px-3'
      } h-full apple-sidebar flex flex-col pt-9 pb-3.5 select-none transition-[width,padding] duration-300 ease-apple-spring relative z-10 shrink-0`}
    >
      {/* Top Brand + Collapse Toggle */}
      <div className={`py-1.5 flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1.5'} gap-2 mb-3`}>
        {!collapsed ? (
          <LifeFlowLogo size={24} showWordmark={true} className="min-w-0" />
        ) : (
          <LifeFlowLogo size={24} showWordmark={false} />
        )}

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? '展开侧边栏 (⌘B)' : '收起侧边栏 (⌘B)'}
            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
            className="p-1.5 rounded-full text-slate-500 dark:text-white/55 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors no-drag cursor-pointer shrink-0"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar space-y-4">
        {/* ZONE 1: 核心待办三态流 */}
        <div className="space-y-0.5">
          {!collapsed && (
            <div className="px-3 py-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-white/40">
                核心待办
              </span>
            </div>
          )}

          <button
            onClick={() => onSelectView('today')}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragOverTarget !== 'today') setDragOverTarget('today')
            }}
            onDragLeave={() => {
              if (dragOverTarget === 'today') setDragOverTarget(null)
            }}
            onDrop={(e) => handleDropZone(e, 'today')}
            className={navItemClass(currentView === 'today', 'today')}
            title={`今天 (${todayCount}) · 支持直接拖拽任务加入今天`}
          >
            <div className="flex items-center space-x-2.5">
              <Sun className={`w-4 h-4 shrink-0 ${currentView === 'today' ? 'text-amber-500 dark:text-amber-400' : ''}`} />
              {!collapsed && <span>今天</span>}
            </div>
            {!collapsed && (
              isDraggingTask ? (
                <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-300">拖入今天</span>
              ) : (
                todayCount > 0 && (
                  <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-white/70 tabular-nums">
                    {todayCount}
                  </span>
                )
              )
            )}
          </button>

          <button
            onClick={() => onSelectView('inbox')}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragOverTarget !== 'inbox') setDragOverTarget('inbox')
            }}
            onDragLeave={() => {
              if (dragOverTarget === 'inbox') setDragOverTarget(null)
            }}
            onDrop={(e) => handleDropZone(e, 'inbox')}
            className={navItemClass(currentView === 'inbox', 'inbox')}
            title={`待整理 (${inboxCount}) · 支持拖入清除排期`}
          >
            <div className="flex items-center space-x-2.5">
              <Inbox className="w-4 h-4 shrink-0" />
              {!collapsed && <span>待整理</span>}
            </div>
            {!collapsed && (
              isDraggingTask ? (
                <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-300">拖入待整理</span>
              ) : (
                inboxCount > 0 && (
                  <span className="text-[10px] font-mono text-slate-400 dark:text-white/45 tabular-nums">
                    {inboxCount}
                  </span>
                )
              )
            )}
          </button>

          <button
            onClick={() => onSelectView('upcoming')}
            onDragOver={(e) => {
              e.preventDefault()
              if (dragOverTarget !== 'tomorrow') setDragOverTarget('tomorrow')
            }}
            onDragLeave={() => {
              if (dragOverTarget === 'tomorrow') setDragOverTarget(null)
            }}
            onDrop={(e) => handleDropZone(e, 'tomorrow')}
            className={navItemClass(currentView === 'upcoming', 'tomorrow')}
            title="日程表 · 拖拽任务到此快速顺延到明天"
          >
            <div className="flex items-center space-x-2.5">
              <Calendar className="w-4 h-4 shrink-0" />
              {!collapsed && <span>日程表</span>}
            </div>
            {!collapsed && isDraggingTask && (
              <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-300">顺延明天</span>
            )}
          </button>
        </div>

        {/* ZONE 2: 热插拔扩展功能区 */}
        <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] space-y-0.5">
          {!collapsed && (
            <div className="px-3 py-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-white/40">
                功能区 ({enabledModules.length})
              </span>
              <button
                onClick={onOpenModuleStore}
                className="text-[10px] font-semibold text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white flex items-center space-x-0.5 no-drag cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>装配</span>
              </button>
            </div>
          )}

          {getEnabledModuleDefs(enabledModules).map((mod) => {
            const isActive = currentView === mod.id
            const badge = moduleContext ? mod.navigation.getSidebarBadge?.(moduleContext) : null
            return (
              <button
                key={mod.id}
                onClick={() => onSelectView(mod.id)}
                className={navItemClass(isActive)}
                title={mod.navigation.label}
              >
                <div className="flex items-center space-x-2.5">
                  {mod.navigation.icon(isActive)}
                  {!collapsed && <span>{mod.navigation.label}</span>}
                </div>
                {!collapsed && badge !== null && badge !== undefined && badge !== '' && (
                  <span className="text-[10px] font-mono text-slate-500 dark:text-white/55 tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            )
          })}

          {!enabledModules.includes('analytics') && (
            <button
              onClick={() => onSelectView('completed')}
              className={navItemClass(currentView === 'completed')}
              title="成果档案"
            >
              <div className="flex items-center space-x-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {!collapsed && <span>成果档案</span>}
              </div>
              {!collapsed && completedCount > 0 && (
                <span className="text-[10px] font-mono text-slate-400 dark:text-white/45 tabular-nums">
                  {completedCount}
                </span>
              )}
            </button>
          )}

          {enabledModules.length === 0 && !collapsed && (
            <button
              onClick={onOpenModuleStore}
              className="w-full px-3 py-2 rounded-xl border border-dashed border-black/10 dark:border-white/15 text-[11px] text-slate-400 dark:text-white/50 hover:text-slate-900 dark:hover:text-white flex items-center justify-center space-x-1.5 apple-press-subtle no-drag cursor-pointer"
            >
              <Blocks className="w-3.5 h-3.5" />
              <span>按需引入模块</span>
            </button>
          )}
        </div>

        {/* ZONE 3: Things 3 进行中的专项 + 领域分类 + AI 周期战报 */}
        <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.07] space-y-1">
          {/* 进行中的专项 (Things 3 Active Projects) */}
          {!collapsed && (
            <div className="px-3 py-1 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-white/40">
                进行中的事 ({projects.filter((p) => p.kind === 'initiative' && p.status !== 'completed').length})
              </span>
              {onOpenNewInitiative && (
                <button
                  onClick={onOpenNewInitiative}
                  className="text-[10px] font-semibold text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white flex items-center space-x-0.5 no-drag cursor-pointer"
                  title="新建一件专项，拆解步骤并追踪整体进度"
                >
                  <Plus className="w-3 h-3" />
                  <span>新建</span>
                </button>
              )}
            </div>
          )}

          {projects
            .filter((p) => p.kind === 'initiative' && p.status !== 'completed')
            .map((proj) => {
              const projTasks = tasks.filter((t) => !t.is_deleted && t.project_id === proj.id)
              const completed = projTasks.filter((t) => t.status === 'completed').length
              const total = projTasks.length
              return (
                <button
                  key={proj.id}
                  onClick={() => onSelectView('project', proj.id)}
                  className={navItemClass(currentView === 'project' && selectedProjectId === proj.id)}
                  title={`${proj.name} (${completed}/${total})`}
                >
                  <div className="flex items-center space-x-2.5 min-w-0">
                    <ProjectProgressRing
                      completed={completed}
                      total={total}
                      color={proj.color}
                      size={14}
                    />
                    {!collapsed && <span className="truncate">{proj.name}</span>}
                  </div>
                  {!collapsed && total > 0 && (
                    <span className="text-[10px] font-mono text-slate-400 dark:text-white/45 tabular-nums shrink-0">
                      {completed}/{total}
                    </span>
                  )}
                </button>
              )
            })}

          {!collapsed &&
            projects.filter((p) => p.kind === 'initiative' && p.status !== 'completed').length === 0 &&
            onOpenNewInitiative && (
              <button
                onClick={onOpenNewInitiative}
                className="w-full px-3 py-1.5 rounded-xl border border-dashed border-black/10 dark:border-white/12 text-[11px] text-slate-400 dark:text-white/45 hover:text-slate-800 dark:hover:text-white flex items-center justify-center space-x-1 apple-press-subtle no-drag cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>新建专项追踪进度</span>
              </button>
            )}

          {/* 长期领域分类 (Areas) */}
          {!collapsed && (
            <div className="px-3 pt-2 pb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-white/40">
                领域分类
              </span>
            </div>
          )}

          {projects
            .filter((p) => p.kind !== 'initiative')
            .map((proj) => (
              <button
                key={proj.id}
                onClick={() => onSelectView('project', proj.id)}
                className={navItemClass(currentView === 'project' && selectedProjectId === proj.id)}
                title={proj.name}
              >
                <div className="flex items-center space-x-2.5 truncate">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: proj.color }} />
                  {!collapsed && <span className="truncate">{proj.name}</span>}
                </div>
              </button>
            ))}

          <div className="pt-1.5">
            <button
              onClick={onOpenAIReport}
              title="生成 AI 周期战报"
              className={`w-full ${
                collapsed ? 'p-2 justify-center' : 'px-3 py-2 justify-between'
              } rounded-xl bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.08] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.10] flex items-center text-xs font-semibold text-slate-800 dark:text-white/90 apple-press no-drag transition-all cursor-pointer`}
            >
              <div className="flex items-center space-x-2">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                {!collapsed && <span>AI 周期战报</span>}
              </div>
              {!collapsed && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/[0.06] dark:bg-white/[0.12]">
                  AI
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Area */}
      <div className="mt-auto pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] space-y-1.5 no-drag">
        {collapsed ? (
          <div className="flex flex-col items-center space-y-1.5">
            {onManualSync && (
              <button
                onClick={onManualSync}
                disabled={isSyncing}
                title={syncMode === 'local' ? '本地同步' : '私有云同步'}
                className="w-full p-2 rounded-xl flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-slate-700 dark:text-white/80 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin text-emerald-400' : ''}`} />
              </button>
            )}
            <button
              onClick={onToggleTheme}
              title="切换浅色/深色/系统外观"
              className="w-full p-2 rounded-xl flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-slate-700 dark:text-white/80 cursor-pointer"
            >
              {theme === 'light' ? (
                <Sun className="w-4 h-4 text-amber-500" />
              ) : theme === 'dark' ? (
                <Moon className="w-4 h-4 text-sky-400" />
              ) : (
                <Monitor className="w-4 h-4" />
              )}
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center space-x-1.5">
              {onManualSync && (
                <button
                  onClick={onManualSync}
                  disabled={isSyncing}
                  className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all text-xs group select-none apple-press-subtle cursor-pointer min-w-0 ${
                    isSyncing
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500 dark:text-emerald-400'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.06] dark:hover:bg-white/[0.11] border-black/[0.05] dark:border-white/[0.08] text-slate-700 dark:text-white/80'
                  }`}
                  title={syncMode === 'local' ? '点击立即执行本地双向同步' : '点击立即同步私有 Supabase 云端'}
                >
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSyncing ? 'animate-spin text-emerald-400' : 'group-hover:rotate-180 transition-transform duration-500'
                      }`}
                    />
                    <span className="text-[11px] font-semibold truncate">
                      {isSyncing ? '同步中...' : syncMessage || (syncMode === 'local' ? '本地同步' : '私有云同步')}
                    </span>
                  </div>
                  <div className="flex items-center space-x-1 shrink-0 opacity-60">
                    {formatLastSynced(syncMode === 'local' ? localLastSyncedAt : userProfile?.last_synced_at) &&
                      !isSyncing &&
                      !syncMessage && (
                        <span className="text-[9px] font-mono">
                          {formatLastSynced(syncMode === 'local' ? localLastSyncedAt : userProfile?.last_synced_at)}
                        </span>
                      )}
                    {syncMode === 'local' ? <HardDrive className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
                  </div>
                </button>
              )}

              <button
                onClick={onOpenModuleStore}
                title="模块装配与数据保险箱"
                className="p-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.05] dark:border-white/[0.08] text-emerald-600 dark:text-emerald-400 apple-press cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={onOpenCommandPalette}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] border border-black/[0.05] dark:border-white/[0.08] transition-all text-xs text-slate-700 dark:text-white/80 apple-press-subtle cursor-pointer"
                title="全局指令 (⌘K)"
              >
                <div className="flex items-center space-x-1.5 min-w-0">
                  <Command className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[11px] font-medium truncate">指令</span>
                </div>
                <kbd className="font-mono text-[9px] px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 text-slate-500 dark:text-white/60 font-semibold">
                  ⌘K
                </kbd>
              </button>

              <button
                onClick={onToggleTheme}
                className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] border border-black/[0.05] dark:border-white/[0.08] transition-all text-xs text-slate-700 dark:text-white/80 apple-press-subtle cursor-pointer"
                title="切换浅色/深色/系统外观"
              >
                <div className="flex items-center space-x-1.5 min-w-0">
                  {theme === 'light' ? (
                    <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  ) : theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="text-[11px] font-medium truncate">
                    {theme === 'light' ? '浅色' : theme === 'dark' ? '深色' : '系统'}
                  </span>
                </div>
                <span className="text-[10px] opacity-55">外观</span>
              </button>
            </div>
          </>
        )}

        <UserAvatarButton
          userProfile={userProfile}
          cloudUser={cloudUser}
          syncMode={syncMode}
          collapsed={collapsed}
          onOpenProfileModal={onOpenProfileModal}
        />
      </div>
    </aside>
  )
}
