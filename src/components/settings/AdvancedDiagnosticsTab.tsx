import React, { useState } from 'react'
import { Database, RefreshCw, Code, Copy, CheckCheck, Terminal, Wrench } from 'lucide-react'
import {
  detectRemoteSchema,
  getSchemaStatus,
  resetSupabaseSchemaCache,
  READING_FEATURE_MIGRATION_SQL,
} from '../../lib/supabase'

interface AdvancedDiagnosticsTabProps {
  isCloudConnected: boolean
}

export const AdvancedDiagnosticsTab: React.FC<AdvancedDiagnosticsTabProps> = ({
  isCloudConnected,
}) => {
  const [remoteSchema, setRemoteSchema] = useState(getSchemaStatus())
  const [hasCheckedRemote, setHasCheckedRemote] = useState(false)
  const [isCheckingSchema, setIsCheckingSchema] = useState(false)
  const [copiedSql, setCopiedSql] = useState(false)
  const [showSqlDetail, setShowSqlDetail] = useState(false)

  const handleCheckSchema = async () => {
    if (!isCloudConnected) return
    setIsCheckingSchema(true)
    try {
      resetSupabaseSchemaCache()
      const res = await detectRemoteSchema()
      setRemoteSchema(res)
      setHasCheckedRemote(true)
    } finally {
      setIsCheckingSchema(false)
    }
  }

  const handleCopySql = () => {
    navigator.clipboard.writeText(READING_FEATURE_MIGRATION_SQL)
    setCopiedSql(true)
    setTimeout(() => setCopiedSql(false), 2000)
  }

  const renderStatusBadge = (supported: boolean | null, okLabel: string, pendingLabel: string) => {
    if (!isCloudConnected) {
      return (
        <span className="font-semibold mt-1 flex items-center space-x-1.5 text-slate-400 dark:text-zinc-500">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-zinc-600" />
          <span>未连接云端</span>
        </span>
      )
    }
    if (!hasCheckedRemote || supported === null) {
      return (
        <span className="font-semibold mt-1 flex items-center space-x-1.5 text-slate-500 dark:text-zinc-400">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          <span>待检测</span>
        </span>
      )
    }
    return (
      <span
        className={`font-semibold mt-1 flex items-center space-x-1.5 ${
          supported ? 'text-emerald-500 dark:text-emerald-400' : 'text-amber-500 dark:text-amber-400'
        }`}
      >
        <span className={`w-1.5 h-1.5 rounded-full ${supported ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        <span>{supported ? okLabel : pendingLabel}</span>
      </span>
    )
  }

  return (
    <div className="space-y-4">
      {/* Supabase 阅读模块表结构迁移 */}
      <div className="p-4 rounded-2xl ytm-surface space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-slate-700 dark:text-zinc-300" />
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Supabase 云端表结构检测 & SQL 迁移
            </span>
          </div>
          <button
            type="button"
            onClick={handleCheckSchema}
            disabled={!isCloudConnected || isCheckingSchema}
            title={isCloudConnected ? '检测远端数据表是否已初始化' : '请先在「数据同步」中登录私有云账号'}
            className="ytm-pill-btn px-3 py-1 text-[11px] font-medium flex items-center space-x-1.5 disabled:opacity-45 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isCheckingSchema ? 'animate-spin' : ''}`} />
            <span>{isCheckingSchema ? '检测中...' : '检测表结构'}</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-relaxed">
          仅在使用私有 Supabase 云端同步「阅读规划 / 电子书库」时需要。使用本地同步模式时无需配置任何 SQL。
        </p>

        <div className="grid grid-cols-3 gap-2 text-[10px]">
          <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.06] flex flex-col justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">tasks.reading_meta</span>
            {renderStatusBadge(remoteSchema.hasReadingMeta, '已支持', '待执行迁移')}
          </div>
          <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.06] flex flex-col justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">books 表</span>
            {renderStatusBadge(remoteSchema.hasBooksTable, '已创建', '待执行建表')}
          </div>
          <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.06] flex flex-col justify-between">
            <span className="text-slate-500 dark:text-zinc-400 font-mono">reading_plans 表</span>
            {renderStatusBadge(remoteSchema.hasReadingPlansTable, '已创建', '待执行建表')}
          </div>
        </div>

        <div className="pt-2 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowSqlDetail(!showSqlDetail)}
            className="text-[11px] text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white flex items-center space-x-1 transition-colors cursor-pointer"
          >
            <Code className="w-3 h-3" />
            <span>{showSqlDetail ? '折叠 SQL 语句' : '查看完整 SQL 语句'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySql}
            className="ytm-cta-primary px-3.5 py-1.5 text-xs flex items-center space-x-1.5 cursor-pointer"
          >
            {copiedSql ? (
              <>
                <CheckCheck className="w-3.5 h-3.5" />
                <span>SQL 已复制</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>一键复制迁移 SQL</span>
              </>
            )}
          </button>
        </div>

        {showSqlDetail && (
          <pre className="p-3 rounded-xl bg-zinc-950 border border-white/[0.08] text-zinc-300 text-[10px] font-mono overflow-x-auto max-h-48 scrollbar-thin select-all">
            {READING_FEATURE_MIGRATION_SQL}
          </pre>
        )}
      </div>

      {/* 开发者调试工具（仅 Electron 桌面端展示） */}
      {Boolean(window.electronAPI?.openDevTools) && (
        <div className="p-3.5 rounded-2xl ytm-surface space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1.5 text-slate-900 dark:text-white font-medium">
              <Terminal className="w-4 h-4 text-slate-500 dark:text-zinc-400" />
              <span>开发者调试工具 (DevTools)</span>
            </div>
            <button
              type="button"
              onClick={() => window.electronAPI?.openDevTools?.()}
              className="ytm-pill-btn px-3 py-1 text-[11px] font-semibold flex items-center space-x-1.5 cursor-pointer"
            >
              <Wrench className="w-3 h-3" />
              <span>调出开发者工具</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
            快捷键 <kbd className="px-1.5 py-0.5 bg-black/[0.05] dark:bg-white/[0.08] rounded font-mono text-[10px]">Cmd + Option + I</kbd> 或 <kbd className="px-1.5 py-0.5 bg-black/[0.05] dark:bg-white/[0.08] rounded font-mono text-[10px]">F12</kbd>，可用于排查网络请求与控制台日志。
          </p>
        </div>
      )}
    </div>
  )
}
