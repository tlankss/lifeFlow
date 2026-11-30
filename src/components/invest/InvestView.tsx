import React, { useMemo, useState } from 'react'
import {
  TrendingDown,
  TrendingUp,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Flame,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Trash2,
  Edit3,
  AlertTriangle,
  Sparkles,
  KeyRound,
  RefreshCw,
} from 'lucide-react'
import {
  CryptoApiAccountPublic,
  InvestCurrency,
  InvestMarketCategory,
  InvestRecord,
  InvestRiskConfig,
} from '../../types'
import {
  computeInvestStats,
  CURRENCY_SYMBOLS,
  formatSignedPnl,
  getMarketDisplayLabel,
  INVEST_EMOTION_OPTIONS,
  INVEST_MARKET_OPTIONS,
} from '../../modules/invest/storage'
import { CustomSelect } from '../CustomSelect'
import { NumberStepper } from '../NumberStepper'

interface InvestViewProps {
  records: InvestRecord[]
  riskConfig: InvestRiskConfig
  todayStr: string
  cryptoAccounts?: CryptoApiAccountPublic[]
  isSyncingCrypto?: boolean
  onUpdateRiskConfig: (next: InvestRiskConfig) => void
  onOpenLogModal: (record?: InvestRecord | null, dateStr?: string) => void
  onDeleteRecord: (id: string) => void
  onCreateTodayReviewTask?: () => void
  onOpenCryptoModal?: () => void
  onSyncAllCrypto?: () => void
}

const WEEKDAY_HEADERS = ['一', '二', '三', '四', '五', '六', '日']

export const InvestView: React.FC<InvestViewProps> = ({
  records,
  riskConfig,
  todayStr,
  cryptoAccounts = [],
  isSyncingCrypto = false,
  onUpdateRiskConfig,
  onOpenLogModal,
  onDeleteRecord,
  onCreateTodayReviewTask,
  onOpenCryptoModal,
  onSyncAllCrypto,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => todayStr.slice(0, 7))
  const [filterMode, setFilterMode] = useState<'all' | 'loss_only' | 'violated_only'>('all')
  const [marketFilter, setMarketFilter] = useState<InvestMarketCategory | 'all'>('all')
  const [showRiskSettings, setShowRiskSettings] = useState(false)

  const activeRecords = useMemo(
    () =>
      records
        .filter((r) => !r.is_deleted)
        .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)),
    [records]
  )

  const stats = useMemo(
    () => computeInvestStats(activeRecords, riskConfig, todayStr, selectedMonth),
    [activeRecords, riskConfig, todayStr, selectedMonth]
  )

  const cur = riskConfig.default_currency || 'CNY'
  const sym = CURRENCY_SYMBOLS[cur] || '¥'

  // 月度日历网格数据
  const calendarDays = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-')
    const year = Number(yearStr)
    const monthIndex = Number(monthStr) - 1
    const firstDay = new Date(year, monthIndex, 1)
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1 // 周一起始 0..6

    const dailyNet = new Map<string, { pnl: number; count: number; violated: boolean }>()
    for (const r of activeRecords) {
      if (!r.date.startsWith(selectedMonth)) continue
      const prev = dailyNet.get(r.date) || { pnl: 0, count: 0, violated: false }
      dailyNet.set(r.date, {
        pnl: prev.pnl + Number(r.pnl || 0),
        count: prev.count + 1,
        violated: prev.violated || !r.followed_plan,
      })
    }

    const cells: Array<{
      dateStr: string | null
      dayNum?: number
      pnl?: number
      count?: number
      violated?: boolean
    }> = []

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dateStr: null })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${selectedMonth}-${String(d).padStart(2, '0')}`
      const info = dailyNet.get(dateStr)
      cells.push({
        dateStr,
        dayNum: d,
        pnl: info ? Number(info.pnl.toFixed(2)) : undefined,
        count: info?.count || 0,
        violated: info?.violated || false,
      })
    }
    return cells
  }, [activeRecords, selectedMonth])

  const filteredRecords = useMemo(() => {
    return activeRecords.filter((r) => {
      if (filterMode === 'loss_only' && r.pnl >= 0) return false
      if (filterMode === 'violated_only' && r.followed_plan) return false
      if (marketFilter !== 'all' && r.market !== marketFilter) return false
      return true
    })
  }, [activeRecords, filterMode, marketFilter])

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split('-').map(Number)
    const d = new Date(y, m - 1 + delta, 1)
    setSelectedMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Action & Title Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">
              全市场风控空间
            </span>
            <span className="text-xs text-[#7A7A7A] dark:text-zinc-400">
              币圈 · A股 · 美港股 · 基金 · 其他
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#191919] dark:text-white mt-1">
            每日亏损与交易纪律复盘
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenCryptoModal && (
            <button
              type="button"
              onClick={onOpenCryptoModal}
              className="px-3.5 py-2 rounded-xl text-xs font-medium border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              币圈 API{cryptoAccounts.length > 0 ? ` (${cryptoAccounts.length})` : ''}
            </button>
          )}
          {onSyncAllCrypto && cryptoAccounts.length > 0 && (
            <button
              type="button"
              disabled={isSyncingCrypto}
              onClick={onSyncAllCrypto}
              className="px-3.5 py-2 rounded-xl text-xs font-medium border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] hover:bg-black/5 dark:hover:bg-white/[0.08] text-[#191919] dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCrypto ? 'animate-spin' : ''}`} />
              {isSyncingCrypto ? '同步中...' : '同步净值'}
            </button>
          )}
          {onCreateTodayReviewTask && (
            <button
              type="button"
              onClick={onCreateTodayReviewTask}
              className="px-3.5 py-2 rounded-xl text-xs font-medium border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] hover:bg-black/5 dark:hover:bg-white/[0.08] text-[#191919] dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-500" />
              加入今日待办
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRiskSettings((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-colors cursor-pointer ${
              showRiskSettings
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300'
                : 'border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] hover:bg-black/5 dark:hover:bg-white/[0.08] text-[#191919] dark:text-zinc-200'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            风控红线
          </button>
          <button
            type="button"
            onClick={() => onOpenLogModal(null, todayStr)}
            className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            记录今日盈亏
          </button>
        </div>
      </div>

      {/* Risk Circuit Breaker Banner */}
      {(stats.todayBreachedLimit || stats.streakBreachedLimit) && (
        <div className="rounded-2xl p-4 bg-rose-500/12 border border-rose-500/35 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="text-sm font-bold text-rose-600 dark:text-rose-300">
              风控熔断提醒：{stats.todayBreachedLimit ? '今日亏损已触发单日红线' : ''}{' '}
              {stats.todayBreachedLimit && stats.streakBreachedLimit ? '· ' : ''}
              {stats.streakBreachedLimit ? `已连续亏损 ${stats.consecutiveLossDays} 天` : ''}
            </div>
            <p className="text-xs text-rose-700/80 dark:text-rose-200/80">
              请立即停止情绪化加仓或报复性交易，强制进入冷静期。先去复盘亏损标签，或者切换到跑步/阅读模块转移注意力。
            </p>
          </div>
        </div>
      )}

      {/* Collapsible Risk Config Panel */}
      {showRiskSettings && (
        <div className="ytm-card rounded-2xl p-5 border border-rose-500/25 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#191919] dark:text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              自定义风控熔断参数
            </h3>
            <span className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">修改后即时生效并自动保存</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                单日最大亏损红线（{sym}）
              </label>
              <NumberStepper
                value={riskConfig.daily_loss_limit}
                min={0}
                step={100}
                prefix={sym}
                onChange={(val) =>
                  onUpdateRiskConfig({
                    ...riskConfig,
                    daily_loss_limit: val,
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                连亏警戒天数（天）
              </label>
              <NumberStepper
                value={riskConfig.consecutive_loss_limit}
                min={1}
                step={1}
                suffix="天"
                onChange={(val) =>
                  onUpdateRiskConfig({
                    ...riskConfig,
                    consecutive_loss_limit: Math.max(1, val),
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                月度最大回撤预算（{sym}）
              </label>
              <NumberStepper
                value={riskConfig.monthly_loss_budget}
                min={0}
                step={500}
                prefix={sym}
                onChange={(val) =>
                  onUpdateRiskConfig({
                    ...riskConfig,
                    monthly_loss_budget: val,
                  })
                }
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                默认主币种
              </label>
              <CustomSelect<InvestCurrency>
                value={riskConfig.default_currency}
                onChange={(val) =>
                  onUpdateRiskConfig({
                    ...riskConfig,
                    default_currency: val,
                  })
                }
                options={[
                  { value: 'CNY', label: '¥ 人民币 (CNY)' },
                  { value: 'USD', label: '$ 美元/USDT (USD)' },
                  { value: 'HKD', label: 'HK$ 港币 (HKD)' },
                ]}
                className="w-full py-2 px-3 rounded-xl text-sm font-semibold"
              />
            </div>
          </div>

          {/* 自动化风控联动开关 */}
          <div className="pt-3 border-t border-black/5 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 cursor-pointer">
              <span className="text-xs font-medium text-[#191919] dark:text-zinc-200">
                触及红线发送系统桌面通知
              </span>
              <input
                type="checkbox"
                checked={riskConfig.desktop_notify ?? true}
                onChange={(e) =>
                  onUpdateRiskConfig({ ...riskConfig, desktop_notify: e.target.checked })
                }
                className="accent-rose-500 w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 cursor-pointer">
              <span className="text-xs font-medium text-[#191919] dark:text-zinc-200">
                熔断时自动生成今日冷静期任务
              </span>
              <input
                type="checkbox"
                checked={riskConfig.auto_cooldown_task ?? true}
                onChange={(e) =>
                  onUpdateRiskConfig({ ...riskConfig, auto_cooldown_task: e.target.checked })
                }
                className="accent-rose-500 w-4 h-4 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/10 cursor-pointer">
              <span className="text-xs font-medium text-[#191919] dark:text-zinc-200">
                启动与每30分钟自动同步币圈
              </span>
              <input
                type="checkbox"
                checked={riskConfig.auto_sync_crypto ?? true}
                onChange={(e) =>
                  onUpdateRiskConfig({ ...riskConfig, auto_sync_crypto: e.target.checked })
                }
                className="accent-amber-500 w-4 h-4 cursor-pointer"
              />
            </label>
          </div>
        </div>
      )}

      {/* 4 Core KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="ytm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#7A7A7A] dark:text-zinc-400">
            <span>{selectedMonth} 累计净盈亏</span>
            {stats.monthPnl < 0 ? (
              <TrendingDown className="w-4 h-4 text-rose-500" />
            ) : (
              <TrendingUp className="w-4 h-4 text-emerald-500" />
            )}
          </div>
          <div
            className={`text-2xl font-bold tabular-nums mt-2 ${
              stats.monthPnl < 0
                ? 'text-rose-500'
                : stats.monthPnl > 0
                ? 'text-emerald-500'
                : 'text-[#191919] dark:text-white'
            }`}
          >
            {formatSignedPnl(stats.monthPnl, cur)}
          </div>
          <div className="text-[11px] text-[#7A7A7A] dark:text-zinc-400 mt-1.5">
            亏损 {stats.lossDaysCount} 天 · 盈利 {stats.profitDaysCount} 天 · 累计亏损 {sym}
            {stats.monthLossTotal.toLocaleString('zh-CN')}
          </div>
        </div>

        <div className="ytm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#7A7A7A] dark:text-zinc-400">
            <span>本月最大单日亏损</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-rose-500 mt-2">
            {stats.maxSingleDayLoss > 0 ? `-${sym}${stats.maxSingleDayLoss.toLocaleString('zh-CN')}` : `${sym}0`}
          </div>
          <div className="text-[11px] text-[#7A7A7A] dark:text-zinc-400 mt-1.5">
            {stats.maxSingleDayLossDate
              ? `发生于 ${stats.maxSingleDayLossDate} · 红线 ${sym}${riskConfig.daily_loss_limit}`
              : `单日红线设定为 -${sym}${riskConfig.daily_loss_limit}`}
          </div>
        </div>

        <div className="ytm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#7A7A7A] dark:text-zinc-400">
            <span>当前连续亏损天数</span>
            <Flame className={`w-4 h-4 ${stats.consecutiveLossDays > 0 ? 'text-amber-500' : 'text-zinc-400'}`} />
          </div>
          <div
            className={`text-2xl font-bold tabular-nums mt-2 ${
              stats.streakBreachedLimit
                ? 'text-rose-500'
                : stats.consecutiveLossDays > 0
                ? 'text-amber-500'
                : 'text-emerald-500'
            }`}
          >
            {stats.consecutiveLossDays} 天
          </div>
          <div className="text-[11px] text-[#7A7A7A] dark:text-zinc-400 mt-1.5">
            连亏警戒线 {riskConfig.consecutive_loss_limit} 天 · 月回撤预算已用 {stats.monthBudgetUsedPct}%
          </div>
        </div>

        <div className="ytm-card rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-[#7A7A7A] dark:text-zinc-400">
            <span>交易纪律合规率</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold tabular-nums text-[#191919] dark:text-white mt-2">
            {stats.complianceRate}%
          </div>
          <div className="w-full h-1.5 rounded-full bg-black/5 dark:bg-white/10 mt-2.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${stats.complianceRate}%` }}
            />
          </div>
        </div>
      </div>

      {/* Calendar Heatmap + Loss Attribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly PnL Calendar */}
        <div className="lg:col-span-7 ytm-card rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-rose-500" />
              <h3 className="text-sm font-bold text-[#191919] dark:text-white">
                每日盈亏日历热力图
              </h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#666] dark:text-zinc-400 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums px-2 text-[#191919] dark:text-white">
                {selectedMonth}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-[#666] dark:text-zinc-400 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 mb-1.5">
            {WEEKDAY_HEADERS.map((w) => (
              <div key={w} className="text-center text-[11px] font-medium text-[#7A7A7A] dark:text-zinc-500 py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.dateStr) {
                return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-transparent" />
              }
              const hasData = typeof cell.pnl === 'number' && (cell.count || 0) > 0
              const isLoss = hasData && (cell.pnl || 0) < 0
              const isProfit = hasData && (cell.pnl || 0) > 0
              const isToday = cell.dateStr === todayStr

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => onOpenLogModal(null, cell.dateStr!)}
                  title={`${cell.dateStr} 点击补录或新增记录`}
                  className={`h-14 rounded-xl p-1.5 flex flex-col justify-between text-left border transition-all cursor-pointer ${
                    isLoss
                      ? 'bg-rose-500/12 border-rose-500/25 hover:border-rose-500/60'
                      : isProfit
                      ? 'bg-emerald-500/12 border-emerald-500/25 hover:border-emerald-500/60'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/5 dark:border-white/[0.06] hover:border-black/20 dark:hover:border-white/20'
                  } ${isToday ? 'ring-1 ring-rose-500/70' : ''}`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="text-[10px] font-medium text-[#666] dark:text-zinc-400">
                      {cell.dayNum}
                    </span>
                    {cell.violated && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="当日存在违背纪律操作" />
                    )}
                  </div>
                  {hasData ? (
                    <span
                      className={`text-[10px] font-bold tabular-nums truncate w-full ${
                        isLoss ? 'text-rose-600 dark:text-rose-400' : isProfit ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'
                      }`}
                    >
                      {cell.pnl! < 0 ? `-${Math.abs(cell.pnl!)}` : `+${cell.pnl!}`}
                    </span>
                  ) : (
                    <span className="text-[10px] text-zinc-400/40">—</span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Loss Leak Analysis & Market Breakdown */}
        <div className="lg:col-span-5 space-y-5">
          <div className="ytm-card rounded-2xl p-5">
            <h3 className="text-sm font-bold text-[#191919] dark:text-white mb-1">
              亏损归因排行（最大出血点）
            </h3>
            <p className="text-[11px] text-[#7A7A7A] dark:text-zinc-400 mb-4">
              统计所有亏损日勾选的坏习惯/原因，识别最需要戒除的操作
            </p>

            {stats.tagLossRanking.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#7A7A7A] dark:text-zinc-500">
                暂无亏损归因数据，记录亏损时勾选标签即可自动生成
              </div>
            ) : (
              <div className="space-y-3">
                {stats.tagLossRanking.slice(0, 5).map((item) => (
                  <div key={item.tag} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#191919] dark:text-zinc-200">
                        #{item.tag}{' '}
                        <span className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">
                          ({item.count}次)
                        </span>
                      </span>
                      <span className="font-bold tabular-nums text-rose-500">
                        -{sym}
                        {item.totalLoss.toLocaleString('zh-CN')} ({item.pct}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-rose-500"
                        style={{ width: `${Math.max(6, item.pct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ytm-card rounded-2xl p-5">
            <h3 className="text-sm font-bold text-[#191919] dark:text-white mb-3">
              分市场盈亏表现
            </h3>
            {stats.marketBreakdown.length === 0 ? (
              <div className="py-4 text-center text-xs text-[#7A7A7A] dark:text-zinc-500">
                暂无市场分类数据
              </div>
            ) : (
              <div className="space-y-2.5">
                {stats.marketBreakdown.map((m) => (
                  <div
                    key={m.market}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#191919] dark:text-white">
                        {m.label}
                      </div>
                      <div className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">
                        共 {m.count} 笔 · 亏损 {m.lossDays} 天
                      </div>
                    </div>
                    <div
                      className={`text-sm font-bold tabular-nums ${
                        m.netPnl < 0 ? 'text-rose-500' : m.netPnl > 0 ? 'text-emerald-500' : 'text-zinc-400'
                      }`}
                    >
                      {formatSignedPnl(m.netPnl, cur)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* History Records List */}
      <div className="ytm-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-bold text-[#191919] dark:text-white">
            每日盈亏复盘流水（{filteredRecords.length}）
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
              {[
                { id: 'all', label: '全部' },
                { id: 'loss_only', label: '仅看亏损日' },
                { id: 'violated_only', label: '违背纪律' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id as typeof filterMode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                    filterMode === tab.id
                      ? 'bg-white dark:bg-white/15 text-[#191919] dark:text-white shadow-sm'
                      : 'text-[#666] dark:text-zinc-400'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <CustomSelect<InvestMarketCategory | 'all'>
              value={marketFilter}
              onChange={(val) => setMarketFilter(val)}
              options={[
                { value: 'all', label: '全部市场' },
                ...INVEST_MARKET_OPTIONS.map((m) => ({
                  value: m.value,
                  label: m.shortLabel,
                })),
              ]}
              size="md"
            />
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm text-[#7A7A7A] dark:text-zinc-400">
              还没有匹配的投资盈亏记录
            </p>
            <button
              type="button"
              onClick={() => onOpenLogModal(null, todayStr)}
              className="px-4 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer"
            >
              立即记录第一笔每日盈亏
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRecords.map((rec) => {
              const marketOpt = INVEST_MARKET_OPTIONS.find((m) => m.value === rec.market)
              const emotionOpt = INVEST_EMOTION_OPTIONS.find((e) => e.value === rec.emotion)
              const isLoss = rec.pnl < 0
              return (
                <div
                  key={rec.id}
                  className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.03] border border-black/5 dark:border-white/[0.06] hover:border-black/15 dark:hover:border-white/15 transition-all"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold tabular-nums text-[#191919] dark:text-white">
                        {rec.date}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          marketOpt?.badgeClass || ''
                        }`}
                      >
                        {getMarketDisplayLabel(rec.market, rec.custom_market)}
                        {rec.account_name ? ` · ${rec.account_name}` : ''}
                      </span>
                      {emotionOpt && (
                        <span className={`px-2 py-0.5 rounded-md text-[11px] border ${emotionOpt.badgeClass}`}>
                          {emotionOpt.label}
                        </span>
                      )}
                      {!rec.followed_plan && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/25">
                          违背纪律
                        </span>
                      )}
                      {rec.source === 'auto' && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/25">
                          API 自动同步
                        </span>
                      )}
                      {rec.needs_review && rec.pnl < 0 && (!rec.tags || rec.tags.length === 0) && (
                        <button
                          type="button"
                          onClick={() => onOpenLogModal(rec)}
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-500/20 text-rose-500 hover:bg-rose-500/30 border border-rose-500/30 cursor-pointer transition-colors"
                        >
                          待补充亏损归因 →
                        </button>
                      )}
                    </div>

                    {(rec.tags?.length > 0 || rec.notes) && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#666] dark:text-zinc-400">
                        {rec.tags?.map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded bg-black/5 dark:bg-white/10 text-[11px]"
                          >
                            #{tag}
                          </span>
                        ))}
                        {rec.notes && <span className="truncate max-w-xl">{rec.notes}</span>}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-right">
                      <div
                        className={`text-base font-bold tabular-nums ${
                          isLoss ? 'text-rose-500' : rec.pnl > 0 ? 'text-emerald-500' : 'text-zinc-400'
                        }`}
                      >
                        {formatSignedPnl(rec.pnl, rec.currency)}
                      </div>
                      {rec.capital_base && rec.capital_base > 0 && (
                        <div className="text-[11px] tabular-nums text-[#7A7A7A] dark:text-zinc-400">
                          {((rec.pnl / rec.capital_base) * 100).toFixed(2)}%
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenLogModal(rec)}
                        className="p-1.5 rounded-lg text-[#7A7A7A] hover:text-[#191919] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        title="编辑"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRecord(rec.id)}
                        className="p-1.5 rounded-lg text-[#7A7A7A] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
