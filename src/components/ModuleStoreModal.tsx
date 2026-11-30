import React, { useState, useRef } from 'react'
import {
  X,
  Blocks,
  BookOpen,
  Activity,
  BarChart3,
  CheckCircle2,
  ShieldCheck,
  Database,
  Download,
  Upload,
  Sparkles,
  ArrowRight,
  HardDrive,
  Cloud,
  Lock,
  Layers,
} from 'lucide-react'
import { ModuleId, Task, Book, ReadingPlan, RunningPlan, ViewMode } from '../types'
import { ModuleContext } from '../modules/contract'
import { DEFAULT_INVEST_RISK_CONFIG } from '../modules/invest/storage'
import {
  MODULE_REGISTRY,
  collectModuleBackupSlices,
  restoreModuleBackupSlices,
} from '../modules/registry'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { useSlidingIndicator } from '../hooks/useSlidingIndicator'

interface ModuleStoreModalProps {
  isOpen: boolean
  onClose: () => void
  enabledModules: ModuleId[]
  moduleContext?: ModuleContext
  onToggleModule: (moduleId: ModuleId) => void
  onApplyPreset: (modules: ModuleId[]) => void
  onNavigateToView: (view: ViewMode) => void
  tasks: Task[]
  books: Book[]
  readingPlans: ReadingPlan[]
  runningPlans: RunningPlan[]
  onImportBackup: (data: {
    tasks?: Task[]
    books?: Book[]
    readingPlans?: ReadingPlan[]
    runningPlans?: RunningPlan[]
    enabledModules?: ModuleId[]
  }) => void
  onOpenCloudConfig: () => void
}

export const ModuleStoreModal: React.FC<ModuleStoreModalProps> = ({
  isOpen,
  onClose,
  enabledModules,
  moduleContext,
  onToggleModule,
  onApplyPreset,
  onNavigateToView,
  tasks,
  books,
  readingPlans,
  runningPlans,
  onImportBackup,
  onOpenCloudConfig,
}) => {
  const [activeTab, setActiveTab] = useState<'modules' | 'vault'>('modules')
  const [importMessage, setImportMessage] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose })
  const storeTabs = useSlidingIndicator(activeTab, [isOpen, enabledModules.length])

  if (!isOpen) return null

  const supabaseUrl = localStorage.getItem('taskflow_supabase_url') || ''
  const isCloudConfigured = Boolean(supabaseUrl && !supabaseUrl.includes('your-project-ref'))

  const activeTasks = tasks.filter((t) => !t.is_deleted)
  const normalTasksCount = activeTasks.filter((t) => !t.task_type || t.task_type === 'normal').length

  const effectiveCtx: ModuleContext = moduleContext || {
    tasks,
    todayStr: new Date().toISOString().split('T')[0],
    projects: [],
    books,
    readingPlans,
    runningPlans,
    weeklyGoalKm: 20,
    investRecords: [],
    investRiskConfig: DEFAULT_INVEST_RISK_CONFIG,
    enabledModules,
    navigate: (v) => onNavigateToView(v),
    toggleTimer: () => {},
    openTaskModal: () => {},
    openReaderFromTask: () => {},
    openReadingProgress: () => {},
    openRunningLog: () => {},
    openInvestLog: () => {},
    openAIReport: () => {},
    openModuleStore: () => {},
  }

  const handleExportBackup = () => {
    const payload = {
      version: '2.1.0',
      exported_at: new Date().toISOString(),
      app: 'TaskFlow Personal Life OS',
      enabledModules,
      tasks,
      books,
      readingPlans,
      runningPlans,
      moduleSlices: collectModuleBackupSlices(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const dateStr = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `TaskFlow_Private_Vault_${dateStr}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'))
        restoreModuleBackupSlices(parsed.moduleSlices)
        onImportBackup({
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks : undefined,
          books: Array.isArray(parsed.books) ? parsed.books : undefined,
          readingPlans: Array.isArray(parsed.readingPlans) ? parsed.readingPlans : undefined,
          runningPlans: Array.isArray(parsed.runningPlans) ? parsed.runningPlans : undefined,
          enabledModules: Array.isArray(parsed.enabledModules) ? parsed.enabledModules : undefined,
        })
        setImportMessage('私有数据备份已成功恢复至本地工作台')
        setTimeout(() => setImportMessage(null), 4000)
      } catch {
        setImportMessage('备份文件格式解析失败，请确认是有效的 JSON 文件')
      }
    }
    reader.readAsText(file)
  }

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-3xl ytm-modal rounded-3xl overflow-hidden flex flex-col h-[min(640px,86vh)] text-slate-900 dark:text-white ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-black/[0.02] dark:bg-white/[0.02]">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-slate-900 dark:text-white">
              <Blocks className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white flex items-center space-x-2">
                <span>模块化工作台与私有数据主权中心</span>
                <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-zinc-300 border border-black/[0.08] dark:border-white/[0.10]">
                  Modular Life OS
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                像拼乐高一样按需启用生活功能区，不用的模块彻底隐藏；所有数据 100% 归你私有
              </p>
            </div>
          </div>

          <button
            onClick={requestDismiss}
            className="p-2 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] apple-press cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab Switcher */}
        <div className="px-6 pt-3 pb-2.5 border-b border-black/[0.05] dark:border-white/[0.06] flex items-center justify-between bg-black/[0.015] dark:bg-white/[0.015]">
          <div
            ref={storeTabs.containerRef}
            className="relative flex items-center p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] space-x-1"
          >
            <span
              aria-hidden="true"
              style={storeTabs.indicatorStyle}
              className="pointer-events-none absolute top-0 left-0 rounded-full bg-white dark:bg-white shadow-xs z-0"
            />
            <button
              ref={storeTabs.registerItem('modules')}
              onClick={() => setActiveTab('modules')}
              className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 apple-press-subtle transition-colors duration-200 cursor-pointer ${
                activeTab === 'modules'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>功能区模块装配 ({enabledModules.length + 1})</span>
            </button>
            <button
              ref={storeTabs.registerItem('vault')}
              onClick={() => setActiveTab('vault')}
              className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 apple-press-subtle transition-colors duration-200 cursor-pointer ${
                activeTab === 'vault'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>私有数据主权保险箱 (BYOD)</span>
            </button>
          </div>

          {activeTab === 'modules' && (
            <div className="flex items-center space-x-1.5 text-[11px]">
              <span className="text-slate-400 dark:text-zinc-500">一键预设：</span>
              <button
                onClick={() => onApplyPreset([])}
                className="ytm-chip px-2.5 py-1 font-medium apple-press-subtle"
              >
                极简纯任务
              </button>
              <button
                onClick={() => onApplyPreset(MODULE_REGISTRY.map((m) => m.id))}
                className="ytm-pill-btn px-2.5 py-1 font-semibold apple-press-subtle"
              >
                全能自律生活家
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeTab === 'modules' ? (
            <>
              {/* Core Kernel Card (Always Active) */}
              <div className="p-4 rounded-2xl ytm-surface flex items-center justify-between">
                <div className="flex items-center space-x-3.5">
                  <div className="w-10 h-10 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-emerald-400 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        核心日程中枢 (Core Flow Kernel)
                      </h4>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border border-emerald-500/25">
                        系统底座 · 常驻开启
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                      包含今天、待整理、日程表、分类项目与全屏专注空间。所有启用模块的每日行动都会自动汇流至此，卸载模块不丢失任何数据。
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono text-slate-500 dark:text-zinc-400 shrink-0 pl-3 tabular-nums">
                  {normalTasksCount} 项核心任务
                </span>
              </div>

              {/* Pluggable Feature Modules (Driven by MODULE_REGISTRY) */}
              <div className="space-y-3">
                {MODULE_REGISTRY.map((mod) => {
                  const isEnabled = enabledModules.includes(mod.id)
                  const statsText = mod.meta.getStatsSummary(effectiveCtx)
                  return (
                    <div
                      key={mod.id}
                      className={`p-4 rounded-2xl border transition-all duration-200 ${
                        isEnabled
                          ? `bg-black/[0.02] dark:bg-white/[0.05] ${mod.meta.accentBorder}`
                          : 'bg-black/[0.015] dark:bg-white/[0.02] border-black/[0.06] dark:border-white/[0.07] opacity-80 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start space-x-3.5 min-w-0">
                          <div className="w-11 h-11 rounded-2xl bg-white dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.10] flex items-center justify-center shrink-0 mt-0.5">
                            {mod.meta.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center flex-wrap gap-2">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{mod.meta.name}</h4>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] ${mod.meta.accentText}`}
                              >
                                {mod.meta.badge}
                              </span>
                              <span className="text-[10px] font-mono text-slate-400 dark:text-zinc-500">
                                v{mod.version}
                              </span>
                              <span className="text-[11px] text-slate-400 dark:text-zinc-500 font-medium">
                                · {statsText}
                              </span>
                            </div>
                            <p className={`text-xs font-medium mt-1 ${mod.meta.accentText}`}>{mod.meta.tagline}</p>
                            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 leading-relaxed">
                              {mod.meta.description}
                            </p>
                            <div className="flex flex-wrap gap-1.5 mt-2.5">
                              {mod.meta.features.map((feat) => (
                                <span
                                  key={feat}
                                  className="text-[10px] px-2.5 py-0.5 rounded-full bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08] text-slate-600 dark:text-zinc-300 font-medium"
                                >
                                  {feat}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Right Controls: Toggle Switch + Quick Enter */}
                        <div className="flex flex-col items-end space-y-2.5 shrink-0">
                          <button
                            onClick={() => onToggleModule(mod.id)}
                            className={`px-3.5 py-1.5 text-xs flex items-center space-x-1.5 apple-press transition-all cursor-pointer ${
                              isEnabled
                                ? 'ytm-pill-btn text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'ytm-cta-primary'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{isEnabled ? '已启用 · 点击停用' : '启用此模块'}</span>
                          </button>

                          {isEnabled && (
                            <button
                              onClick={() => {
                                onNavigateToView(mod.id)
                                onClose()
                              }}
                              className="text-[11px] font-semibold text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white flex items-center space-x-1 apple-press-subtle cursor-pointer"
                            >
                              <span>进入功能区</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            /* Private Data Vault & BYOD Tab */
            <div className="space-y-4">
              {/* Architecture Banner */}
              <div className="p-4 rounded-2xl ytm-surface">
                <div className="flex items-start space-x-3">
                  <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      100% 个人数据主权架构 (Local-First + BYOD 私有免费云)
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">
                      TaskFlow 没有任何第三方中心化商业服务器收集你的隐私。所有模块的数据均优先写入你 Mac 本地的私有存储，并通过你个人申请的免费 Supabase 数据库实现跨设备同步。
                    </p>
                  </div>
                </div>
              </div>

              {/* Dual Storage Status Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {/* Card 1: Local Storage */}
                <div className="p-4 rounded-2xl ytm-surface space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <HardDrive className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Mac 本地主权引擎</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                      实时就绪 · 离线可用
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                    任务、阅读书库、跑步课表及登录凭证均持久化在本地沙盒，软件升级或断网均不丢失。
                  </p>
                  <div className="pt-2 border-t border-black/[0.05] dark:border-white/[0.06] grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
                      <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">{normalTasksCount}</div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">核心任务</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
                      <div className="text-sm font-bold text-sky-400 tabular-nums">{books.length}</div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">私有书籍</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.04]">
                      <div className="text-sm font-bold text-orange-400 tabular-nums">
                        {activeTasks.filter((t) => t.task_type === 'running').length}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-zinc-400">跑步打卡</div>
                    </div>
                  </div>
                </div>

                {/* Card 2: Personal Supabase BYOD */}
                <div className="p-4 rounded-2xl ytm-surface space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Database className="w-4 h-4 text-sky-400" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">个人免费 Supabase 云库</span>
                      </div>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isCloudConfigured
                            ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {isCloudConfigured ? '已接入私有云' : '未配置私有云'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      采用 <b className="text-slate-700 dark:text-zinc-200">零改表 JSONB 通用模块载荷</b> 设计：开启“跑步”等新模块时，直接复用现有任务扩展字段自动同步，无需去数据库后台手动改表。
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      onClose()
                      onOpenCloudConfig()
                    }}
                    className="w-full py-2 px-3 ytm-pill-btn text-xs font-semibold flex items-center justify-center space-x-1.5 apple-press transition-all"
                  >
                    <Cloud className="w-3.5 h-3.5 text-sky-400" />
                    <span>{isCloudConfigured ? '查看 / 管理私有云数据库凭证' : '立即接入免费个人 Supabase 数据库'}</span>
                  </button>
                </div>
              </div>

              {/* Full Data Backup Export & Import */}
              <div className="p-4 rounded-2xl ytm-surface flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    全量私有数据离线保险箱 (JSON 快照导出与恢复)
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
                    随时将所有功能区的任务、阅读计划、跑步记录打包导出为单个 JSON 文件保存在你自己的硬盘中。
                  </p>
                  {importMessage && (
                    <p className="text-xs font-semibold text-emerald-400 mt-1.5">{importMessage}</p>
                  )}
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="ytm-pill-btn px-3.5 py-2 text-xs font-semibold flex items-center space-x-1.5 apple-press transition-all"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>导入恢复</span>
                  </button>
                  <button
                    onClick={handleExportBackup}
                    className="ytm-cta-primary px-4 py-2 text-xs flex items-center space-x-1.5 apple-press transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>一键导出私有数据备份</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
