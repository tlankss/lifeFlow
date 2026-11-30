import React, { useState, useRef } from 'react'
import {
  HardDrive,
  Cloud,
  FolderOpen,
  RefreshCw,
  Download,
  Upload,
  Check,
  AlertCircle,
  Settings,
  Key,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react'
import type { Task, UserProfile } from '../../types'
import {
  type SyncMode,
  type LocalSyncConfig,
  type LocalSyncSnapshot,
  parseLocalSnapshot,
  serializeLocalSnapshot,
} from '../../services/localSync'
import {
  loadSupabaseConfig,
  saveSupabaseConfig,
  isSupabaseConfigValid,
  classifyAuthError,
} from '../../services/cloudConfig'
import {
  signUpWithEmail,
  signInWithEmail,
  signOut,
  getCurrentUser,
  syncTasksWithCloud,
  formatAuthError,
} from '../../lib/supabase'

interface SyncAccountTabProps {
  syncConfig: LocalSyncConfig
  onUpdateSyncConfig: (partial: Partial<LocalSyncConfig>) => void
  onTriggerLocalFolderSync: (overrideFolderPath?: string) => Promise<{
    totalTasks: number
    addedTasks: number
    updatedTasks: number
  }>
  onMergeSnapshot: (remoteSnapshot: LocalSyncSnapshot) => Promise<{
    totalTasks: number
    addedTasks: number
    updatedTasks: number
  }>
  buildCurrentSnapshotData: () => Omit<LocalSyncSnapshot, 'version' | 'exported_at' | 'app'>
  userProfile: UserProfile | null
  tasks: Task[]
  currentCloudUser: any | null
  onCloudUserChange: (user: any | null) => void
  onSaveProfile: (profile: Partial<UserProfile>) => void
  onTasksSynced: (mergedTasks: Task[]) => void
  onTriggerCloudSync?: () => Promise<void>
}

export const SyncAccountTab: React.FC<SyncAccountTabProps> = ({
  syncConfig,
  onUpdateSyncConfig,
  onTriggerLocalFolderSync,
  onMergeSnapshot,
  buildCurrentSnapshotData,
  userProfile,
  tasks,
  currentCloudUser,
  onCloudUserChange,
  onSaveProfile,
  onTasksSynced,
  onTriggerCloudSync,
}) => {
  const mode: SyncMode = syncConfig.mode
  const [localBusy, setLocalBusy] = useState(false)
  const [localFeedback, setLocalFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Cloud state
  const initialSupa = loadSupabaseConfig(
    import.meta.env.VITE_SUPABASE_URL || '',
    import.meta.env.VITE_SUPABASE_ANON_KEY || ''
  )
  const [supabaseUrl, setSupabaseUrl] = useState(initialSupa.url)
  const [supabaseKey, setSupabaseKey] = useState(initialSupa.key)
  const [showConfig, setShowConfig] = useState(false)
  const [showKeyVisible, setShowKeyVisible] = useState(false)

  const [email, setEmail] = useState(currentCloudUser?.email || userProfile?.email || '')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const [showPassword, setShowPassword] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [syncStatus, setSyncStatus] = useState<string | null>(null)
  const [isCloudSyncing, setIsCloudSyncing] = useState(false)

  const isCloudConfigured = isSupabaseConfigValid({ url: supabaseUrl, key: supabaseKey })
  const hasDesktopFolderPicker = Boolean(window.electronAPI?.selectSyncFolder)

  const handleSelectFolder = async () => {
    if (!window.electronAPI?.selectSyncFolder) return
    const selected = await window.electronAPI.selectSyncFolder()
    if (!selected) return
    onUpdateSyncConfig({ folderPath: selected })
    setLocalBusy(true)
    setLocalFeedback(null)
    try {
      const stats = await onTriggerLocalFolderSync(selected)
      setLocalFeedback({
        ok: true,
        text: `已绑定目录并完成双向合并：共 ${stats.totalTasks} 项任务（新增 ${stats.addedTasks}，更新 ${stats.updatedTasks}）`,
      })
    } catch (err: any) {
      setLocalFeedback({ ok: false, text: err?.message || '同步目录写入失败' })
    } finally {
      setLocalBusy(false)
    }
  }

  const handleRunLocalFolderSync = async () => {
    if (!syncConfig.folderPath) {
      await handleSelectFolder()
      return
    }
    setLocalBusy(true)
    setLocalFeedback(null)
    try {
      const stats = await onTriggerLocalFolderSync()
      setLocalFeedback({
        ok: true,
        text:
          stats.addedTasks + stats.updatedTasks > 0
            ? `本地同步完成：新增 ${stats.addedTasks} 项，更新 ${stats.updatedTasks} 项（共 ${stats.totalTasks} 项）`
            : `本地同步完成，当前共 ${stats.totalTasks} 项任务（已是最新）`,
      })
    } catch (err: any) {
      setLocalFeedback({ ok: false, text: err?.message || '本地同步失败' })
    } finally {
      setLocalBusy(false)
    }
  }

  const handleExportSnapshot = () => {
    const json = serializeLocalSnapshot(buildCurrentSnapshotData())
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `TaskFlow_Sync_${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    setLocalFeedback({ ok: true, text: '已导出最新同步快照 (.json)' })
  }

  const handleSnapshotFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (ev) => {
      try {
        const snapshot = parseLocalSnapshot(String(ev.target?.result || ''))
        const stats = await onMergeSnapshot(snapshot)
        setLocalFeedback({
          ok: true,
          text: `快照合并完成：新增 ${stats.addedTasks} 项，更新 ${stats.updatedTasks} 项（共 ${stats.totalTasks} 项）`,
        })
      } catch (err: any) {
        setLocalFeedback({ ok: false, text: err?.message || '快照文件解析失败' })
      }
    }
    reader.readAsText(file)
  }

  // Cloud handlers
  const handleSaveCloudConfig = async () => {
    const saved = saveSupabaseConfig(supabaseUrl, supabaseKey)
    setSupabaseUrl(saved.url)
    setSupabaseKey(saved.key)
    if (window.electronAPI?.saveAuthData) {
      await window.electronAPI.saveAuthData({ supabaseUrl: saved.url, supabaseKey: saved.key })
    }
    setShowConfig(false)
    setAuthError(null)
    try {
      const u = await getCurrentUser()
      onCloudUserChange(u)
    } catch {
      onCloudUserChange(null)
    }
  }

  const handleManualCloudSync = async () => {
    setIsCloudSyncing(true)
    setSyncStatus('正在与 Supabase 云端同步...')
    try {
      if (onTriggerCloudSync) {
        await onTriggerCloudSync()
        setSyncStatus('云端增量同步完成')
      } else {
        const result = await syncTasksWithCloud(tasks)
        onTasksSynced(result.mergedTasks)
        onSaveProfile({ last_synced_at: new Date().toISOString() })
        setSyncStatus(`同步完成，已双向更新 ${result.mergedTasks.length} 项任务`)
      }
    } catch (err: any) {
      setSyncStatus(`同步失败: ${formatAuthError(err)}`)
    } finally {
      setIsCloudSyncing(false)
    }
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setAuthLoading(true)
    const cleanEmail = email.trim().toLowerCase()
    const cleanPassword = password.trim()

    try {
      if (authMode === 'signup') {
        const res = await signUpWithEmail(cleanEmail, cleanPassword, userProfile?.name || 'Alex 职场极客')
        if (res.user && !res.session) {
          setAuthError('注册已提交，当前 Supabase 开启了邮箱激活确认，请查收邮件或在控制台关闭 Confirm email。')
        } else if (res.user && res.user.identities && res.user.identities.length === 0) {
          setAuthError('该邮箱已注册，请直接切换到登录。')
        } else if (res.user) {
          onCloudUserChange(res.user)
          onSaveProfile({ email: res.user.email })
          setSyncStatus('注册成功，已关联云端账号')
        }
      } else {
        const res = await signInWithEmail(cleanEmail, cleanPassword)
        if (res.user) {
          onCloudUserChange(res.user)
          onSaveProfile({ email: res.user.email })
          await handleManualCloudSync()
        }
      }
    } catch (err: any) {
      setAuthError(formatAuthError(err))
    } finally {
      setAuthLoading(false)
    }
  }

  const handleLogout = async () => {
    await signOut()
    onCloudUserChange(null)
    setSyncStatus('已退出云端账号，本地数据完整保留')
  }

  const classifiedAuthErr = authError ? classifyAuthError(authError) : null

  return (
    <div className="space-y-4">
      {/* Sync Mode Switcher */}
      <div className="p-1.5 rounded-2xl bg-black/[0.04] dark:bg-white/[0.05] border border-black/[0.06] dark:border-white/[0.08] grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => onUpdateSyncConfig({ mode: 'local' })}
          className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
            mode === 'local'
              ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>本地同步（默认）</span>
        </button>
        <button
          type="button"
          onClick={() => onUpdateSyncConfig({ mode: 'cloud' })}
          className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all cursor-pointer ${
            mode === 'cloud'
              ? 'bg-white dark:bg-white text-slate-900 dark:text-[#030303] shadow-xs'
              : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Cloud className="w-3.5 h-3.5" />
          <span>私有云同步 (Supabase)</span>
        </button>
      </div>

      {/* MODE 1: LOCAL SYNC */}
      {mode === 'local' && (
        <div className="space-y-3.5">
          {hasDesktopFolderPicker && (
            <div className="p-4 rounded-2xl ytm-surface space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center space-x-1.5">
                    <FolderOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>本地目录双向同步（支持 iCloud / 网盘同步文件夹）</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-1 truncate font-mono">
                    {syncConfig.folderPath ? syncConfig.folderPath : '尚未绑定同步目录，点击右侧选择文件夹'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSelectFolder}
                  disabled={localBusy}
                  className="ytm-pill-btn px-3 py-1.5 text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  {syncConfig.folderPath ? '更换目录' : '选择目录'}
                </button>
              </div>

              <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                <label className="flex items-center space-x-2 text-[11px] text-slate-600 dark:text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncConfig.autoSyncOnChange}
                    onChange={(e) => onUpdateSyncConfig({ autoSyncOnChange: e.target.checked })}
                    className="rounded border-slate-300 dark:border-white/25 text-emerald-500 focus:ring-emerald-500/30"
                  />
                  <span>任务变动时自动同步到目录</span>
                </label>

                <button
                  type="button"
                  onClick={handleRunLocalFolderSync}
                  disabled={localBusy}
                  className="ytm-cta-primary px-4 py-1.5 text-xs flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${localBusy ? 'animate-spin' : ''}`} />
                  <span>{localBusy ? '同步合并中...' : '立即本地同步'}</span>
                </button>
              </div>

              {syncConfig.lastSyncedAt && (
                <p className="text-[10px] text-slate-400 dark:text-zinc-500">
                  上次本地同步：{new Date(syncConfig.lastSyncedAt).toLocaleString()}（按最新修改时间自动双向合并）
                </p>
              )}
            </div>
          )}

          {/* Snapshot File Sync (Web + Desktop fallback) */}
          <div className="p-4 rounded-2xl ytm-surface space-y-3">
            <div>
              <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                快照文件同步（跨设备导入合并 / 离线备份）
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                导入快照时采用按更新时间（LWW）智能双向合并，不会覆盖你本地更新的任务进度。
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleExportSnapshot}
                className="ytm-pill-btn px-3.5 py-2 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>导出同步快照</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="ytm-pill-btn px-3.5 py-2 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>选择快照合并同步</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleSnapshotFileSelected}
                className="hidden"
              />
            </div>
          </div>

          {localFeedback && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center space-x-2 ${
                localFeedback.ok
                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
              }`}
            >
              {localFeedback.ok ? (
                <Check className="w-4 h-4 shrink-0 text-emerald-500" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              )}
              <span>{localFeedback.text}</span>
            </div>
          )}
        </div>
      )}

      {/* MODE 2: CLOUD SYNC (3-State Machine) */}
      {mode === 'cloud' && (
        <div className="space-y-3.5">
          {/* State 1: Unconfigured */}
          {!isCloudConfigured && !showConfig && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-start space-x-2.5 text-amber-700 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <p className="font-semibold">尚未接入私有 Supabase 实例</p>
                  <p className="mt-0.5 text-[11px] opacity-85">填入 Project URL 与 Anon Key 即可启用多端云同步。</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowConfig(true)}
                className="ytm-cta-primary px-3.5 py-1.5 text-xs shrink-0 cursor-pointer"
              >
                立即配置
              </button>
            </div>
          )}

          {/* Collapsible Supabase Config Panel */}
          {showConfig && (
            <div className="p-4 rounded-2xl ytm-surface space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center space-x-1.5">
                  <Key className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>Supabase 接入参数</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowConfig(false)}
                  className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  收起
                </button>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">Project URL</label>
                <input
                  type="text"
                  placeholder="https://xxxxxxxx.supabase.co"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white font-mono focus:outline-none"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] text-slate-500 dark:text-zinc-400">Publishable / Anon Key</label>
                  <button
                    type="button"
                    onClick={() => setShowKeyVisible(!showKeyVisible)}
                    className="text-[10px] text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center space-x-1 cursor-pointer"
                  >
                    {showKeyVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showKeyVisible ? '隐藏' : '查看'}</span>
                  </button>
                </div>
                <input
                  type={showKeyVisible ? 'text' : 'password'}
                  placeholder="eyJhbGciOi..."
                  value={supabaseKey}
                  onChange={(e) => setSupabaseKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white font-mono focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleSaveCloudConfig}
                className="ytm-cta-primary px-4 py-1.5 text-xs cursor-pointer"
              >
                保存参数
              </button>
            </div>
          )}

          {/* State 3: Signed In */}
          {currentCloudUser ? (
            <div className="p-4 rounded-2xl ytm-surface space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">当前已登录云端账号</span>
                  <p className="text-xs text-emerald-500 dark:text-emerald-400 font-mono mt-0.5">{currentCloudUser.email}</p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="px-3 py-1.5 rounded-full bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 text-xs font-medium flex items-center space-x-1 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>退出登录</span>
                </button>
              </div>

              <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                <span>
                  上次云同步：{userProfile?.last_synced_at ? new Date(userProfile.last_synced_at).toLocaleString() : '尚未同步'}
                </span>
                <button
                  type="button"
                  onClick={handleManualCloudSync}
                  disabled={isCloudSyncing}
                  className="ytm-cta-primary px-3.5 py-1.5 text-xs flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCloudSyncing ? 'animate-spin' : ''}`} />
                  <span>{isCloudSyncing ? '同步中...' : '立即云端同步'}</span>
                </button>
              </div>
              {syncStatus && <p className="text-[11px] text-emerald-500 dark:text-emerald-400 font-medium">{syncStatus}</p>}
            </div>
          ) : (
            /* State 2: Signed Out */
            isCloudConfigured && (
              <div className="p-4 rounded-2xl ytm-surface space-y-3">
                <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] pb-2.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {authMode === 'signin' ? '登录 TaskFlow 云端账号' : '注册新账号'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode(authMode === 'signin' ? 'signup' : 'signin')
                      setAuthError(null)
                    }}
                    className="text-xs text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:underline cursor-pointer"
                  >
                    {authMode === 'signin' ? '没有账号？立即注册' : '已有账号？去登录'}
                  </button>
                </div>

                <form onSubmit={handleAuth} className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">邮箱地址</label>
                    <input
                      type="email"
                      required
                      placeholder="your@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-zinc-400 mb-1">密码</label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        placeholder="至少 6 位字符"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full px-3 py-2 pr-8 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5 cursor-pointer"
                        title={showPassword ? '隐藏密码' : '查看密码'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {classifiedAuthErr && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-600 dark:text-red-400 space-y-1">
                      <div className="flex items-start space-x-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                        <p className="font-semibold">{classifiedAuthErr.message}</p>
                      </div>
                      {classifiedAuthErr.hint && (
                        <p className="text-[11px] text-slate-600 dark:text-zinc-400 pl-6">{classifiedAuthErr.hint}</p>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setShowConfig(!showConfig)}
                      className="text-[11px] text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>修改 Supabase 参数</span>
                    </button>
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="ytm-cta-primary px-4 py-1.5 text-xs flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{authLoading ? '处理中...' : authMode === 'signin' ? '登录并同步' : '注册账号'}</span>
                    </button>
                  </div>
                </form>
              </div>
            )
          )}
        </div>
      )}

      {/* Compact 1-line Local-First Footer */}
      <div className="px-3.5 py-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] flex items-center space-x-2 text-[11px] text-slate-500 dark:text-zinc-400">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>Local-First 保障：所有待办与笔记默认保存在本地，断网不影响任何操作。</span>
      </div>
    </div>
  )
}
