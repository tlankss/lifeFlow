import React, { useState, useEffect } from 'react'
import { X, User, Cloud, HardDrive, Sparkles, Wrench } from 'lucide-react'
import { UserProfile, Task } from '../types'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { useSlidingIndicator } from '../hooks/useSlidingIndicator'
import { getCurrentUser } from '../lib/supabase'
import type { LocalSyncConfig, LocalSyncSnapshot } from '../services/localSync'
import { SyncAccountTab } from './settings/SyncAccountTab'
import { AISettingsTab } from './settings/AISettingsTab'
import { ProfileThemeTab } from './settings/ProfileThemeTab'
import { AdvancedDiagnosticsTab } from './settings/AdvancedDiagnosticsTab'

export type SettingsTabId = 'sync' | 'ai' | 'profile' | 'advanced'

interface UserProfileModalProps {
  isOpen: boolean
  onClose: () => void
  userProfile: UserProfile | null
  tasks: Task[]
  theme?: 'light' | 'dark' | 'system'
  onThemeChange?: (theme: 'light' | 'dark' | 'system') => void
  onSaveProfile: (profile: Partial<UserProfile>) => void
  onTasksSynced: (mergedTasks: Task[]) => void
  onTriggerSync?: () => Promise<void>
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
  initialTab?: SettingsTabId
  onAuthStateChange?: (user: any | null) => void
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  tasks,
  theme = 'system',
  onThemeChange,
  onSaveProfile,
  onTasksSynced,
  onTriggerSync,
  syncConfig,
  onUpdateSyncConfig,
  onTriggerLocalFolderSync,
  onMergeSnapshot,
  buildCurrentSnapshotData,
  initialTab,
  onAuthStateChange,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab || 'sync')
  const [currentCloudUser, setCurrentCloudUser] = useState<any>(null)
  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose })
  const tabIndicator = useSlidingIndicator(activeTab, [isOpen])

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab)
    }
  }, [initialTab, isOpen])

  useEffect(() => {
    if (!isOpen) return
    getCurrentUser()
      .then((u) => {
        setCurrentCloudUser(u)
        onAuthStateChange?.(u)
      })
      .catch(() => {
        setCurrentCloudUser(null)
        onAuthStateChange?.(null)
      })
  }, [isOpen])

  if (!isOpen) return null

  const displayName = userProfile?.name || 'Alex 职场极客'
  const displayRole = userProfile?.role_title || '高级产品专家 / 技术架构师'
  const isCloudConnected = syncConfig.mode === 'cloud' && Boolean(currentCloudUser)
  const isLocalFolderBound = syncConfig.mode === 'local' && Boolean(syncConfig.folderPath)

  const statusBadge = isCloudConnected
    ? { dot: 'bg-emerald-400', label: '云端已联机' }
    : isLocalFolderBound
    ? { dot: 'bg-emerald-400', label: '本地目录同步' }
    : { dot: 'bg-zinc-400', label: '仅本地存储' }

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-xl ytm-modal rounded-3xl overflow-hidden flex flex-col h-[min(620px,86vh)] text-slate-900 dark:text-white transition-colors ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-black/[0.02] dark:bg-white/[0.02] shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#0D9488] to-[#10B981] flex items-center justify-center text-white font-bold text-sm shadow-md shadow-emerald-500/20 ring-1 ring-white/15">
              {displayName.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <span>{displayName}</span>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold tracking-wider bg-black/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.12] flex items-center space-x-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
                  <span>{statusBadge.label}</span>
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">{displayRole}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestDismiss}
            aria-label="关闭设置弹窗"
            className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] apple-press cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Clean 4-Tab Navigation (Removed 职场勋章 & 成就) */}
        <div
          ref={tabIndicator.containerRef}
          className="relative flex items-center space-x-2 px-6 pt-3 border-b border-black/[0.06] dark:border-white/[0.08] text-xs font-semibold shrink-0 overflow-x-auto"
        >
          <span
            aria-hidden="true"
            style={{
              width: tabIndicator.indicatorStyle.width,
              transform: `translate3d(${
                tabIndicator.indicatorStyle.transform?.match(/translate3d\(([^,]+)/)?.[1] || '0px'
              }, 0, 0)`,
              opacity: tabIndicator.indicatorStyle.opacity,
              transition: tabIndicator.indicatorStyle.transition,
            }}
            className="pointer-events-none absolute bottom-0 left-0 h-[2px] rounded-full bg-slate-900 dark:bg-white"
          />
          <button
            ref={tabIndicator.registerItem('sync')}
            type="button"
            onClick={() => setActiveTab('sync')}
            className={`pb-2.5 px-2.5 flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'sync'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            {syncConfig.mode === 'local' ? <HardDrive className="w-3.5 h-3.5" /> : <Cloud className="w-3.5 h-3.5" />}
            <span>数据同步</span>
          </button>

          <button
            ref={tabIndicator.registerItem('ai')}
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`pb-2.5 px-2.5 flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'ai'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI 大模型</span>
          </button>

          <button
            ref={tabIndicator.registerItem('profile')}
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-2.5 px-2.5 flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'profile'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>个人与外观</span>
          </button>

          <button
            ref={tabIndicator.registerItem('advanced')}
            type="button"
            onClick={() => setActiveTab('advanced')}
            className={`pb-2.5 px-2.5 flex items-center space-x-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'advanced'
                ? 'text-slate-900 dark:text-white'
                : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-zinc-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            <span>高级诊断</span>
          </button>
        </div>

        {/* Body */}
        <div key={activeTab} className="p-6 overflow-y-auto flex-1 animate-apple-content-in">
          {activeTab === 'sync' && (
            <SyncAccountTab
              syncConfig={syncConfig}
              onUpdateSyncConfig={onUpdateSyncConfig}
              onTriggerLocalFolderSync={onTriggerLocalFolderSync}
              onMergeSnapshot={onMergeSnapshot}
              buildCurrentSnapshotData={buildCurrentSnapshotData}
              userProfile={userProfile}
              tasks={tasks}
              currentCloudUser={currentCloudUser}
              onCloudUserChange={(u) => {
                setCurrentCloudUser(u)
                onAuthStateChange?.(u)
              }}
              onSaveProfile={onSaveProfile}
              onTasksSynced={onTasksSynced}
              onTriggerCloudSync={onTriggerSync}
            />
          )}

          {activeTab === 'ai' && <AISettingsTab />}

          {activeTab === 'profile' && (
            <ProfileThemeTab
              userProfile={userProfile}
              theme={theme}
              onThemeChange={onThemeChange}
              onSaveProfile={onSaveProfile}
              onSaved={onClose}
            />
          )}

          {activeTab === 'advanced' && (
            <AdvancedDiagnosticsTab isCloudConnected={Boolean(currentCloudUser)} />
          )}
        </div>
      </div>
    </div>
  )
}
