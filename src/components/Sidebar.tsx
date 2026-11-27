import React from 'react'
import {
  Sun,
  Moon,
  Monitor,
  Command,
  Inbox,
  Calendar,
  CheckCircle2,
  Sparkles,
  Code2,
  RefreshCw,
  Cloud,
  BookOpen,
  Activity,
  BarChart3,
  Blocks,
  Plus,
  ShieldCheck,
  CloudOff,
} from 'lucide-react'
import { ViewMode, Project, UserProfile, ModuleId } from '../types'
import { UserAvatarButton } from './UserAvatarButton'

interface SidebarProps {
  currentView: ViewMode
  selectedProjectId?: string
  onSelectView: (view: ViewMode, projectId?: string) => void
  projects: Project[]
  onOpenAIReport: () => void
  todayCount: number
  inboxCount: number
  readingCount?: number
  runningWeeklyKm?: number
  enabledModules: ModuleId[]
  onOpenModuleStore: () => void
  userProfile: UserProfile | null
  cloudUser?: any | null
  onOpenProfileModal: () => void
  theme?: 'light' | 'dark' | 'system'
  onToggleTheme?: () => void
  onOpenCommandPalette?: () => void
  onManualSync?: () => void
  isSyncing?: boolean
  syncMessage?: string | null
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
  onOpenAIReport,
  todayCount,
  inboxCount,
  readingCount = 0,
  runningWeeklyKm = 0,
  enabledModules,
  onOpenModuleStore,
  userProfile,
  cloudUser,
  onOpenProfileModal,
  theme = 'system',
  onToggleTheme,
  onOpenCommandPalette,
  onManualSync,
  isSyncing = false,
  syncMessage,
}) => {
  const navItemClass = (active: boolean) =>
    `w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium apple-press no-drag transition-all ${
      active
        ? 'apple-nav-active font-semibold'
        : 'text-slate-600 dark:text-slate-300 hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white'
    }`

  return (
    <aside className="w-64 h-full apple-sidebar flex flex-col pt-9 pb-3.5 px-3 select-none transition-colors duration-200">
      {/* Top App Brand & Module Hub Entry */}
      <div className="px-2 py-1.5 flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center space-x-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#07C160] to-emerald-400 flex items-center justify-center shadow-md shadow-[#07C160]/25 shrink-0">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight apple-title-subhead truncate">
              TaskFlow
            </h1>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 apple-caption truncate">
              个人生活操作系统
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-1 no-drag shrink-0">
          <button
            onClick={onOpenModuleStore}
            title="打开模块装配中心与私有数据保险箱"
            className="px-2 py-1 rounded-lg bg-[#07C160]/15 hover:bg-[#07C160]/25 text-[#07C160] border border-[#07C160]/25 text-[10px] font-semibold flex items-center space-x-1 apple-press cursor-pointer whitespace-nowrap shrink-0"
          >
            <Blocks className="w-3 h-3 shrink-0" />
            <span>模块</span>
          </button>
          <button
            onClick={() => window.electronAPI?.openDevTools?.()}
            title="打开开发者调试面板 (DevTools)"
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#07C160] hover:bg-black/5 dark:hover:bg-white/5 apple-press shrink-0"
          >
            <Code2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Navigation Body */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
        {/* ZONE 1: 核心日程底座 (Core Flow Kernel) */}
        <div className="space-y-1">
          <div className="px-3 py-0.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              核心日程中枢 (CORE)
            </span>
          </div>

          <button onClick={() => onSelectView('today')} className={navItemClass(currentView === 'today')}>
            <div className="flex items-center space-x-2.5">
              <Sun className="w-4 h-4 text-amber-500" />
              <span>Today 今日聚焦</span>
            </div>
            {todayCount > 0 && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                  currentView === 'today'
                    ? 'bg-[#07C160]/15 text-[#07C160] dark:bg-[#07C160]/25'
                    : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >
                {todayCount}
              </span>
            )}
          </button>

          <button onClick={() => onSelectView('inbox')} className={navItemClass(currentView === 'inbox')}>
            <div className="flex items-center space-x-2.5">
              <Inbox className="w-4 h-4 text-[#07C160]" />
              <span>Inbox 收集箱</span>
            </div>
            {inboxCount > 0 && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-semibold tabular-nums ${
                  currentView === 'inbox'
                    ? 'bg-[#07C160]/15 text-[#07C160] dark:bg-[#07C160]/25'
                    : 'bg-black/5 dark:bg-white/10 text-slate-600 dark:text-slate-400'
                }`}
              >
                {inboxCount}
              </span>
            )}
          </button>

          <button onClick={() => onSelectView('upcoming')} className={navItemClass(currentView === 'upcoming')}>
            <div className="flex items-center space-x-2.5">
              <Calendar className="w-4 h-4 text-emerald-500" />
              <span>Upcoming 全局日历</span>
            </div>
          </button>

          <button onClick={() => onSelectView('completed')} className={navItemClass(currentView === 'completed')}>
            <div className="flex items-center space-x-2.5">
              <CheckCircle2 className="w-4 h-4 text-purple-500" />
              <span>已完成归档</span>
            </div>
          </button>
        </div>

        {/* ZONE 2: 可插拔功能区模块 (Pluggable Feature Spaces) */}
        <div className="space-y-1">
          <div className="px-3 py-0.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              独立功能区 ({enabledModules.length})
            </span>
            <button
              onClick={onOpenModuleStore}
              className="text-[10px] font-semibold text-[#07C160] hover:underline flex items-center space-x-0.5 no-drag cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>装配模块</span>
            </button>
          </div>

          {enabledModules.includes('reading') && (
            <button onClick={() => onSelectView('reading')} className={navItemClass(currentView === 'reading')}>
              <div className="flex items-center space-x-2.5">
                <div className="w-5 h-5 rounded-md bg-blue-500/15 flex items-center justify-center text-blue-500">
                  <BookOpen className="w-3.5 h-3.5" />
                </div>
                <span>阅读与私有书库</span>
              </div>
              {readingCount > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-blue-500/15 text-blue-600 dark:text-blue-400 tabular-nums">
                  {readingCount} 在读
                </span>
              )}
            </button>
          )}

          {enabledModules.includes('running') && (
            <button onClick={() => onSelectView('running')} className={navItemClass(currentView === 'running')}>
              <div className="flex items-center space-x-2.5">
                <div className="w-5 h-5 rounded-md bg-orange-500/15 flex items-center justify-center text-orange-500">
                  <Activity className="w-3.5 h-3.5" />
                </div>
                <span>跑步与体能空间</span>
              </div>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-semibold bg-orange-500/15 text-orange-600 dark:text-orange-400 tabular-nums">
                {runningWeeklyKm}km
              </span>
            </button>
          )}

          {enabledModules.includes('analytics') && (
            <button onClick={() => onSelectView('analytics')} className={navItemClass(currentView === 'analytics')}>
              <div className="flex items-center space-x-2.5">
                <div className="w-5 h-5 rounded-md bg-emerald-500/15 flex items-center justify-center text-emerald-500">
                  <BarChart3 className="w-3.5 h-3.5" />
                </div>
                <span>全维数据看板</span>
              </div>
            </button>
          )}

          {enabledModules.length === 0 && (
            <button
              onClick={onOpenModuleStore}
              className="w-full px-3 py-2.5 rounded-xl border border-dashed border-black/10 dark:border-white/10 text-[11px] text-slate-400 hover:text-[#07C160] hover:border-[#07C160]/40 flex items-center justify-center space-x-1.5 apple-press-subtle no-drag"
            >
              <Blocks className="w-3.5 h-3.5" />
              <span>点击按需引入阅读、跑步等模块</span>
            </button>
          )}
        </div>

        {/* ZONE 3: 分类项目清单 (Projects) + AI 周期战报 */}
        <div className="space-y-1">
          <div className="px-3 py-0.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              分类项目 (PROJECTS)
            </span>
          </div>

          {projects.map((proj) => (
            <button
              key={proj.id}
              onClick={() => onSelectView('project', proj.id)}
              className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium transition-all no-drag apple-press-subtle ${
                currentView === 'project' && selectedProjectId === proj.id
                  ? 'bg-white dark:bg-white/[0.11] text-slate-900 dark:text-white font-semibold shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <div className="flex items-center space-x-2.5 truncate">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: proj.color }} />
                <span className="truncate">{proj.name}</span>
              </div>
            </button>
          ))}

          <div className="pt-2">
            <button
              onClick={onOpenAIReport}
              className="w-full px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-[#07C160]/25 hover:border-[#07C160]/50 flex items-center justify-between text-xs font-semibold text-[#07C160] apple-press no-drag transition-all"
            >
              <div className="flex items-center space-x-2">
                <Sparkles className="w-3.5 h-3.5" />
                <span>生成 AI 全维周报总结</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#07C160]/15">AI</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Area: Private Data Ownership Status + Sync + Quick Tools + User Profile */}
      <div className="mt-auto pt-2.5 border-t border-black/[0.06] dark:border-white/10 space-y-1.5 no-drag">
        {/* 云端双向同步与数据主权按钮 */}
        <div className="flex items-center space-x-1.5">
          {cloudUser ? (
            <button
              onClick={onManualSync}
              disabled={isSyncing}
              className={`flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xl border transition-all text-xs shadow-xs group select-none apple-press-subtle cursor-pointer ${
                isSyncing
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-[#07C160]/50 text-[#07C160]'
                  : syncMessage === '同步完成'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400 font-medium'
                  : 'bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 border-black/5 dark:border-white/5 hover:border-[#07C160]/40 text-slate-700 dark:text-slate-200'
              }`}
              title="已连接云端，点击立即双向同步本地与私有 Supabase 数据库"
            >
              <div className="flex items-center space-x-1.5 min-w-0">
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#07C160] shrink-0 ${
                    isSyncing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'
                  }`}
                />
                <span className="text-[11px] font-semibold truncate">
                  {isSyncing ? '正在同步...' : syncMessage || '私有云同步'}
                </span>
              </div>
              <div className="flex items-center space-x-1 shrink-0 text-slate-400">
                {formatLastSynced(userProfile?.last_synced_at) && !isSyncing && !syncMessage && (
                  <span className="text-[9px] font-mono">{formatLastSynced(userProfile?.last_synced_at)}</span>
                )}
                <Cloud className="w-3 h-3 text-[#07C160]" />
              </div>
            </button>
          ) : (
            <button
              onClick={onOpenProfileModal}
              className="flex-1 flex items-center justify-between px-2.5 py-1.5 rounded-xl border border-dashed border-black/10 dark:border-white/10 hover:border-[#07C160]/50 bg-white/50 dark:bg-white/[0.03] hover:bg-[#07C160]/5 transition-all text-xs shadow-xs group select-none apple-press-subtle cursor-pointer"
              title="尚未登录云端账号，点击前往登录以开启多端数据双向同步"
            >
              <div className="flex items-center space-x-1.5 min-w-0">
                <CloudOff className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#07C160] transition-colors shrink-0" />
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 group-hover:text-[#07C160] truncate transition-colors">
                  登录开启云同步
                </span>
              </div>
              <span className="text-[9px] px-1 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium shrink-0">
                离线
              </span>
            </button>
          )}

          <button
            onClick={onOpenModuleStore}
            title="私有数据主权保险箱与备份"
            className="p-1.5 rounded-xl bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 border border-black/5 dark:border-white/5 text-emerald-600 dark:text-emerald-400 apple-press shadow-xs cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Tool Row: ⌘K Command Palette + Light/Dark Theme Switcher */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onOpenCommandPalette}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 border border-black/5 dark:border-white/5 hover:border-[#07C160]/40 transition-all text-xs text-slate-700 dark:text-slate-300 shadow-xs group apple-press-subtle"
            title="搜索与全局指令 (Cmd+K)"
          >
            <div className="flex items-center space-x-1.5 min-w-0">
              <Command className="w-3.5 h-3.5 text-[#07C160] shrink-0" />
              <span className="text-[11px] font-medium truncate">快捷指令</span>
            </div>
            <kbd className="font-mono text-[9px] px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 text-slate-400 font-semibold">
              ⌘K
            </kbd>
          </button>

          <button
            onClick={onToggleTheme}
            className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 border border-black/5 dark:border-white/5 hover:border-[#07C160]/40 transition-all text-xs text-slate-700 dark:text-slate-300 shadow-xs group apple-press-subtle"
            title="切换浅色/深色/系统外观"
          >
            <div className="flex items-center space-x-1.5 min-w-0">
              {theme === 'light' ? (
                <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              ) : theme === 'dark' ? (
                <Moon className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#07C160] shrink-0" />
              )}
              <span className="text-[11px] font-medium truncate">
                {theme === 'light' ? '浅色' : theme === 'dark' ? '深色' : '系统'}
              </span>
            </div>
            <span className="text-[10px] text-slate-400">模式</span>
          </button>
        </div>

        {/* User Avatar & Profile Card */}
        <UserAvatarButton
          userProfile={userProfile}
          cloudUser={cloudUser}
          onOpenProfileModal={onOpenProfileModal}
        />
      </div>
    </aside>
  )
}
