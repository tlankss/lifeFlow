import {
  InvestCurrency,
  InvestEmotion,
  InvestMarketCategory,
  InvestRecord,
  InvestRiskConfig,
} from '../types'
import type { CoreEnvConfig } from '../adapters'

export const CURRENCY_SYMBOLS: Record<InvestCurrency, string> = {
  CNY: '¥',
  USD: '$',
  HKD: 'HK$',
}

export function createDefaultInvestRiskConfig(env?: CoreEnvConfig): InvestRiskConfig {
  return {
    daily_loss_limit: env?.investDailyLossLimit && env.investDailyLossLimit > 0 ? env.investDailyLossLimit : 1000,
    consecutive_loss_limit:
      env?.investConsecutiveLossLimit && env.investConsecutiveLossLimit > 0 ? env.investConsecutiveLossLimit : 3,
    monthly_loss_budget:
      env?.investMonthlyLossBudget && env.investMonthlyLossBudget > 0 ? env.investMonthlyLossBudget : 5000,
    default_currency: env?.investDefaultCurrency || 'CNY',
    desktop_notify: true,
    auto_cooldown_task: true,
    auto_sync_crypto: true,
  }
}

export const INVEST_MARKET_OPTIONS: {
  value: InvestMarketCategory
  label: string
  shortLabel: string
  badgeClass: string
}[] = [
  {
    value: 'crypto',
    label: '币圈 / 加密资产',
    shortLabel: '币圈',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
  },
  {
    value: 'a_share',
    label: 'A 股 / 场内 ETF',
    shortLabel: 'A股',
    badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25',
  },
  {
    value: 'us_hk_stock',
    label: '美股 / 港股',
    shortLabel: '美/港股',
    badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/25',
  },
  {
    value: 'fund',
    label: '公募基金 / 理财',
    shortLabel: '基金',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
  },
  {
    value: 'futures_fx',
    label: '期货 / 外汇 / 期权',
    shortLabel: '期货外汇',
    badgeClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/25',
  },
  {
    value: 'other',
    label: '其他市场 / 自定义',
    shortLabel: '其他',
    badgeClass: 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-300 border-zinc-500/25',
  },
]

export const INVEST_EMOTION_OPTIONS: {
  value: InvestEmotion
  label: string
  badgeClass: string
}[] = [
  { value: 'calm', label: '冷静克制', badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25' },
  { value: 'anxious', label: '焦虑犹豫', badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25' },
  { value: 'greedy', label: '贪婪加仓', badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/25' },
  { value: 'fomo', label: 'FOMO 追高', badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25' },
  { value: 'tilt', label: '上头/报复', badgeClass: 'bg-red-600/20 text-red-600 dark:text-red-400 border-red-500/35' },
]

export const INVEST_LOSS_TAGS: string[] = [
  '未设止损',
  'FOMO追高',
  '报复性交易',
  '重仓梭哈',
  '抗单死拿',
  '频繁交易',
  '消息面冲动',
  '系统性回撤',
]

export function getMarketDisplayLabel(market: InvestMarketCategory, customMarket?: string): string {
  if (market === 'other' && customMarket?.trim()) {
    return customMarket.trim()
  }
  return INVEST_MARKET_OPTIONS.find((m) => m.value === market)?.shortLabel || '其他'
}

export function formatSignedPnl(pnl: number, currency: InvestCurrency = 'CNY'): string {
  const sym = CURRENCY_SYMBOLS[currency] || '¥'
  const absVal = Math.abs(pnl)
  const formatted = Number.isInteger(absVal)
    ? absVal.toLocaleString('zh-CN')
    : absVal.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (pnl < 0) return `-${sym}${formatted}`
  if (pnl > 0) return `+${sym}${formatted}`
  return `${sym}0`
}

export interface InvestSummaryStats {
  todayPnl: number
  monthPnl: number
  monthLossTotal: number
  maxSingleDayLoss: number
  maxSingleDayLossDate: string | null
  consecutiveLossDays: number
  lossDaysCount: number
  profitDaysCount: number
  totalActiveDays: number
  complianceRate: number
  todayBreachedLimit: boolean
  streakBreachedLimit: boolean
  monthBudgetUsedPct: number
  tagLossRanking: Array<{ tag: string; totalLoss: number; count: number; pct: number }>
  marketBreakdown: Array<{
    market: InvestMarketCategory
    label: string
    netPnl: number
    lossTotal: number
    count: number
    lossDays: number
  }>
}

/**
 * 聚合投资盈亏与风控指标（纯函数，桌面与移动端通用）
 */
export function computeInvestStats(
  records: InvestRecord[],
  riskConfig: InvestRiskConfig,
  todayStr: string,
  targetMonthPrefix?: string
): InvestSummaryStats {
  const active = records.filter((r) => !r.is_deleted)
  const monthPrefix = targetMonthPrefix || todayStr.slice(0, 7)

  const dailyNetMap = new Map<string, number>()
  for (const r of active) {
    dailyNetMap.set(r.date, (dailyNetMap.get(r.date) || 0) + Number(r.pnl || 0))
  }

  const todayPnl = dailyNetMap.get(todayStr) || 0

  const sortedDatesDesc = Array.from(dailyNetMap.keys()).sort((a, b) => b.localeCompare(a))
  let consecutiveLossDays = 0
  for (const d of sortedDatesDesc) {
    const net = dailyNetMap.get(d) || 0
    if (net < 0) {
      consecutiveLossDays++
    } else if (net > 0) {
      break
    }
  }

  const monthRecords = active.filter((r) => r.date.startsWith(monthPrefix))
  const monthDailyMap = new Map<string, number>()
  let monthPnl = 0
  let monthLossTotal = 0
  let compliantCount = 0

  for (const r of monthRecords) {
    const pnl = Number(r.pnl || 0)
    monthPnl += pnl
    if (pnl < 0) monthLossTotal += Math.abs(pnl)
    if (r.followed_plan) compliantCount++
    monthDailyMap.set(r.date, (monthDailyMap.get(r.date) || 0) + pnl)
  }

  let maxSingleDayLoss = 0
  let maxSingleDayLossDate: string | null = null
  let lossDaysCount = 0
  let profitDaysCount = 0

  for (const [d, net] of monthDailyMap.entries()) {
    if (net < 0) {
      lossDaysCount++
      const absLoss = Math.abs(net)
      if (absLoss > maxSingleDayLoss) {
        maxSingleDayLoss = absLoss
        maxSingleDayLossDate = d
      }
    } else if (net > 0) {
      profitDaysCount++
    }
  }

  const tagMap = new Map<string, { totalLoss: number; count: number }>()
  let totalAttributedLoss = 0
  for (const r of active) {
    const pnl = Number(r.pnl || 0)
    if (pnl >= 0) continue
    const absLoss = Math.abs(pnl)
    const tags = r.tags && r.tags.length > 0 ? r.tags : ['未归因亏损']
    for (const tag of tags) {
      const prev = tagMap.get(tag) || { totalLoss: 0, count: 0 }
      tagMap.set(tag, { totalLoss: prev.totalLoss + absLoss, count: prev.count + 1 })
      totalAttributedLoss += absLoss
    }
  }

  const tagLossRanking = Array.from(tagMap.entries())
    .map(([tag, info]) => ({
      tag,
      totalLoss: Number(info.totalLoss.toFixed(2)),
      count: info.count,
      pct: totalAttributedLoss > 0 ? Math.round((info.totalLoss / totalAttributedLoss) * 100) : 0,
    }))
    .sort((a, b) => b.totalLoss - a.totalLoss)

  const marketMap = new Map<
    InvestMarketCategory,
    { netPnl: number; lossTotal: number; count: number; lossDays: number }
  >()
  for (const r of active) {
    const pnl = Number(r.pnl || 0)
    const prev = marketMap.get(r.market) || { netPnl: 0, lossTotal: 0, count: 0, lossDays: 0 }
    marketMap.set(r.market, {
      netPnl: prev.netPnl + pnl,
      lossTotal: prev.lossTotal + (pnl < 0 ? Math.abs(pnl) : 0),
      count: prev.count + 1,
      lossDays: prev.lossDays + (pnl < 0 ? 1 : 0),
    })
  }

  const marketBreakdown = Array.from(marketMap.entries())
    .map(([market, info]) => ({
      market,
      label: getMarketDisplayLabel(market),
      netPnl: Number(info.netPnl.toFixed(2)),
      lossTotal: Number(info.lossTotal.toFixed(2)),
      count: info.count,
      lossDays: info.lossDays,
    }))
    .sort((a, b) => a.netPnl - b.netPnl)

  const monthNetLoss = monthPnl < 0 ? Math.abs(monthPnl) : 0
  const monthBudgetUsedPct =
    riskConfig.monthly_loss_budget > 0
      ? Math.min(100, Math.round((monthNetLoss / riskConfig.monthly_loss_budget) * 100))
      : 0

  return {
    todayPnl: Number(todayPnl.toFixed(2)),
    monthPnl: Number(monthPnl.toFixed(2)),
    monthLossTotal: Number(monthLossTotal.toFixed(2)),
    maxSingleDayLoss: Number(maxSingleDayLoss.toFixed(2)),
    maxSingleDayLossDate,
    consecutiveLossDays,
    lossDaysCount,
    profitDaysCount,
    totalActiveDays: monthDailyMap.size,
    complianceRate: monthRecords.length > 0 ? Math.round((compliantCount / monthRecords.length) * 100) : 100,
    todayBreachedLimit: todayPnl <= -Math.abs(riskConfig.daily_loss_limit || 0) && riskConfig.daily_loss_limit > 0,
    streakBreachedLimit:
      consecutiveLossDays >= (riskConfig.consecutive_loss_limit || 3) && riskConfig.consecutive_loss_limit > 0,
    monthBudgetUsedPct,
    tagLossRanking,
    marketBreakdown,
  }
}
