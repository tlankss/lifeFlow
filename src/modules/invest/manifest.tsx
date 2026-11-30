import React from 'react'
import { TrendingDown, ShieldAlert } from 'lucide-react'
import { TaskFlowModuleDefinition } from '../contract'
import {
  computeInvestStats,
  formatSignedPnl,
  getMarketDisplayLabel,
  INVEST_RECORDS_STORAGE_KEY,
  INVEST_RISK_CONFIG_STORAGE_KEY,
  loadInvestRecords,
  loadInvestRiskConfig,
} from './storage'

export const investModule: TaskFlowModuleDefinition = {
  id: 'invest',
  version: '1.0.0',
  meta: {
    name: '投资盈亏与风控复盘',
    badge: '资产风控模块',
    tagline: '每日亏损热力图 · 情绪与坏习惯归因 · 单日/连亏熔断红线',
    description:
      '覆盖币圈、A股、美港股、基金与期货等全市场账户，10秒极简记录每日净盈亏、情绪状态与亏损归因标签，用风控红线与纪律评分帮你止住情绪化出血。',
    accentColor: 'rose',
    accentText: 'text-rose-600 dark:text-rose-400',
    accentBorder: 'border-rose-500/30',
    icon: <TrendingDown className="w-5 h-5 text-rose-400" />,
    features: [
      '全市场日结盈亏（币圈/股市/基金/自定义）',
      '亏损归因标签与最大出血点排行',
      '单日红线与连亏熔断提醒',
      '月度盈亏日历与私有云备份',
    ],
    getStatsSummary: (ctx) => {
      const records = ctx.investRecords || []
      const active = records.filter((r) => !r.is_deleted)
      if (active.length === 0) return '尚未记录交易盈亏 · 点击开始每日风控复盘'
      const stats = computeInvestStats(active, ctx.investRiskConfig, ctx.todayStr)
      const cur = ctx.investRiskConfig.default_currency || 'CNY'
      return `本月净盈亏 ${formatSignedPnl(stats.monthPnl, cur)} · 纪律合规率 ${stats.complianceRate}%`
    },
  },
  navigation: {
    label: '投资风控',
    icon: () => <TrendingDown className="w-4 h-4 shrink-0" />,
    getSidebarBadge: (ctx) => {
      const active = (ctx.investRecords || []).filter((r) => !r.is_deleted)
      if (active.length === 0) return null
      const stats = computeInvestStats(active, ctx.investRiskConfig, ctx.todayStr)
      const cur = ctx.investRiskConfig.default_currency || 'CNY'
      if (stats.todayPnl !== 0) {
        return formatSignedPnl(stats.todayPnl, cur)
      }
      if (stats.consecutiveLossDays >= 2) {
        return `连亏${stats.consecutiveLossDays}天`
      }
      return formatSignedPnl(stats.monthPnl, cur)
    },
    todayFilterLabel: '投资复盘',
    collageSubtitle: (ctx) => {
      const stats = computeInvestStats(ctx.investRecords || [], ctx.investRiskConfig, ctx.todayStr)
      const cur = ctx.investRiskConfig.default_currency || 'CNY'
      return `本月 ${formatSignedPnl(stats.monthPnl, cur)} · 连亏 ${stats.consecutiveLossDays} 天`
    },
  },
  taskIntegration: {
    matchTaskType: 'invest',
    formatSubtitle: (task) => {
      const meta = task.invest_meta
      if (!meta) return ['收盘风控复盘']
      const marketLabel = meta.market ? getMarketDisplayLabel(meta.market, meta.custom_market) : '全市场'
      const pnlText =
        typeof meta.pnl === 'number'
          ? formatSignedPnl(meta.pnl, meta.currency || 'CNY')
          : '待记录盈亏'
      return [marketLabel, pnlText]
    },
    renderRowActions: (task, ctx) => {
      const isCompleted = task.status === 'completed'
      return (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            ctx.openInvestLog(task)
          }}
          className="ytm-pill-btn px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
        >
          {isCompleted ? '查看复盘' : '盈亏打卡'}
        </button>
      )
    },
    calendarStyle: {
      pillClass:
        'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-300 hover:border-rose-500/50',
      icon: <TrendingDown className="w-3 h-3 text-rose-500 shrink-0 mt-0.5" />,
      getRightTag: (task) =>
        typeof task.invest_meta?.pnl === 'number'
          ? formatSignedPnl(task.invest_meta.pnl, task.invest_meta.currency || 'CNY')
          : null,
    },
  },
  getAnalyticsContribution: (ctx) => {
    const active = (ctx.investRecords || []).filter((r) => !r.is_deleted)
    const stats = computeInvestStats(active, ctx.investRiskConfig, ctx.todayStr)
    const cur = ctx.investRiskConfig.default_currency || 'CNY'
    const investTasks = ctx.tasks.filter((t) => !t.is_deleted && t.task_type === 'invest')
    const minutesInvested = Math.max(active.length * 10, investTasks.reduce((acc, t) => acc + (t.actual_minutes || 0), 0))
    return {
      moduleId: 'invest',
      label: '投资与风控模块',
      subtitle: `本月已复盘 ${stats.totalActiveDays} 个交易日（亏损 ${stats.lossDaysCount} 天）`,
      colorHex: '#FB7185',
      accentTextClass: 'text-rose-400',
      barClass: 'bg-rose-400',
      minutesInvested,
      completedCount: active.length,
      totalCount: Math.max(active.length, investTasks.length),
      highlightMetrics: [
        { value: formatSignedPnl(stats.monthPnl, cur), label: '本月累计净盈亏' },
        { value: `${stats.complianceRate}%`, label: '交易纪律合规率' },
      ],
    }
  },
  getCommandItems: (ctx) => [
    {
      id: 'action_invest_log',
      group: 'actions',
      label: '记录今日投资亏损 / 盈亏复盘...',
      icon: <ShieldAlert className="w-4 h-4 text-rose-500" />,
      action: () => ctx.openInvestLog(null, ctx.todayStr),
    },
    {
      id: 'view_invest',
      group: 'views',
      label: '进入 投资盈亏与风控复盘空间',
      icon: <TrendingDown className="w-4 h-4 text-rose-400" />,
      action: () => ctx.navigate('invest'),
    },
  ],
  backup: {
    storageNamespace: 'taskflow_mod_invest',
    exportData: () => ({
      investRecords: loadInvestRecords(),
      investRiskConfig: loadInvestRiskConfig(),
    }),
    importData: (payload) => {
      if (Array.isArray(payload.investRecords)) {
        localStorage.setItem(INVEST_RECORDS_STORAGE_KEY, JSON.stringify(payload.investRecords))
      }
      if (payload.investRiskConfig && typeof payload.investRiskConfig === 'object') {
        localStorage.setItem(INVEST_RISK_CONFIG_STORAGE_KEY, JSON.stringify(payload.investRiskConfig))
      }
    },
  },
}
