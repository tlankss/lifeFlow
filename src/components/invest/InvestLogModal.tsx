import React, { useState, useEffect } from 'react'
import {
  X,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Tag,
  AlertTriangle,
} from 'lucide-react'
import {
  InvestCurrency,
  InvestEmotion,
  InvestMarketCategory,
  InvestRecord,
  Task,
} from '../../types'
import { useModalDismiss } from '../../hooks/useModalDismiss'
import { CustomSelect } from '../CustomSelect'
import { DatePicker } from '../DatePicker'
import {
  CURRENCY_SYMBOLS,
  INVEST_EMOTION_OPTIONS,
  INVEST_LOSS_TAGS,
  INVEST_MARKET_OPTIONS,
} from '../../modules/invest/storage'

interface InvestLogModalProps {
  isOpen: boolean
  onClose: () => void
  editingRecord: InvestRecord | null
  linkedTask?: Task | null
  initialDate?: string
  defaultCurrency?: InvestCurrency
  dailyLossLimit?: number
  onSaveRecord: (
    recordData: Omit<InvestRecord, 'id' | 'created_at' | 'updated_at'>,
    existingRecordId?: string,
    linkedTaskId?: string
  ) => void
}

const getTodayStr = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const InvestLogModal: React.FC<InvestLogModalProps> = ({
  isOpen,
  onClose,
  editingRecord,
  linkedTask,
  initialDate,
  defaultCurrency = 'CNY',
  dailyLossLimit = 1000,
  onSaveRecord,
}) => {
  const [direction, setDirection] = useState<'loss' | 'profit'>('loss')
  const [amountInput, setAmountInput] = useState<string>('')
  const [currency, setCurrency] = useState<InvestCurrency>(defaultCurrency)
  const [date, setDate] = useState<string>(getTodayStr())
  const [market, setMarket] = useState<InvestMarketCategory>('crypto')
  const [customMarket, setCustomMarket] = useState<string>('')
  const [accountName, setAccountName] = useState<string>('')
  const [capitalBase, setCapitalBase] = useState<string>('')
  const [emotion, setEmotion] = useState<InvestEmotion>('calm')
  const [followedPlan, setFollowedPlan] = useState<boolean>(true)
  const [disciplineScore, setDisciplineScore] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [customTagInput, setCustomTagInput] = useState<string>('')
  const [notes, setNotes] = useState<string>('')

  useEffect(() => {
    if (!isOpen) return
    if (editingRecord) {
      const isLoss = editingRecord.pnl <= 0
      setDirection(isLoss ? 'loss' : 'profit')
      setAmountInput(editingRecord.pnl === 0 ? '' : String(Math.abs(editingRecord.pnl)))
      setCurrency(editingRecord.currency || defaultCurrency)
      setDate(editingRecord.date || getTodayStr())
      setMarket(editingRecord.market || 'crypto')
      setCustomMarket(editingRecord.custom_market || '')
      setAccountName(editingRecord.account_name || '')
      setCapitalBase(editingRecord.capital_base ? String(editingRecord.capital_base) : '')
      setEmotion(editingRecord.emotion || 'calm')
      setFollowedPlan(editingRecord.followed_plan)
      setDisciplineScore(editingRecord.discipline_score || 4)
      setSelectedTags(editingRecord.tags || [])
      setNotes(editingRecord.notes || '')
    } else {
      const meta = linkedTask?.invest_meta
      const initialPnl = typeof meta?.pnl === 'number' ? meta.pnl : undefined
      setDirection(initialPnl && initialPnl > 0 ? 'profit' : 'loss')
      setAmountInput(initialPnl ? String(Math.abs(initialPnl)) : '')
      setCurrency(meta?.currency || defaultCurrency)
      setDate(initialDate || linkedTask?.due_date || getTodayStr())
      setMarket(meta?.market || 'crypto')
      setCustomMarket(meta?.custom_market || '')
      setAccountName('')
      setCapitalBase('')
      setEmotion(meta?.emotion || 'calm')
      setFollowedPlan(meta?.followed_plan ?? true)
      setDisciplineScore(4)
      setSelectedTags([])
      setNotes(linkedTask?.output_notes || '')
    }
    setCustomTagInput('')
  }, [isOpen, editingRecord, linkedTask, initialDate, defaultCurrency])

  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose })

  if (!isOpen) return null

  const numericAmount = Math.abs(parseFloat(amountInput) || 0)
  const signedPnl = direction === 'loss' ? -numericAmount : numericAmount
  const numericCapital = parseFloat(capitalBase) || 0
  const returnPct = numericCapital > 0 ? ((signedPnl / numericCapital) * 100).toFixed(2) : null
  const isExceedingLimit = direction === 'loss' && dailyLossLimit > 0 && numericAmount >= dailyLossLimit

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim()
    if (!trimmed) return
    if (!selectedTags.includes(trimmed)) {
      setSelectedTags((prev) => [...prev, trimmed])
    }
    setCustomTagInput('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSaveRecord(
      {
        date: date || getTodayStr(),
        pnl: Number(signedPnl.toFixed(2)),
        currency,
        market,
        custom_market: market === 'other' ? customMarket.trim() || '其他' : undefined,
        account_name: accountName.trim() || undefined,
        capital_base: numericCapital > 0 ? numericCapital : undefined,
        emotion,
        discipline_score: disciplineScore,
        followed_plan: followedPlan,
        tags: selectedTags,
        notes: notes.trim() || undefined,
      },
      editingRecord?.id,
      linkedTask?.id
    )
    onClose()
  }

  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#141416] border border-black/10 dark:border-white/10 shadow-2xl"
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 flex items-center justify-center">
              {direction === 'loss' ? (
                <TrendingDown className="w-4 h-4 text-rose-500" />
              ) : (
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#191919] dark:text-white">
                {editingRecord ? '编辑每日盈亏复盘' : '每日亏损 / 盈亏风控打卡'}
              </h2>
              <p className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">
                10 秒日结记录 · 区分合规亏损与情绪失控
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#7A7A7A] hover:text-[#191919] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* 盈亏方向 + 金额输入 */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05]">
              <button
                type="button"
                onClick={() => setDirection('loss')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  direction === 'loss'
                    ? 'bg-rose-500 text-white shadow-sm'
                    : 'text-[#666] dark:text-zinc-400 hover:text-[#191919] dark:hover:text-white'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                今日亏损 / 回撤
              </button>
              <button
                type="button"
                onClick={() => setDirection('profit')}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  direction === 'profit'
                    ? 'bg-emerald-500 text-white shadow-sm'
                    : 'text-[#666] dark:text-zinc-400 hover:text-[#191919] dark:hover:text-white'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                今日盈利 / 回血
              </button>
            </div>

            <div className="flex items-center gap-2">
              <CustomSelect<InvestCurrency>
                value={currency}
                onChange={(val) => setCurrency(val)}
                options={[
                  { value: 'CNY', label: '¥ CNY' },
                  { value: 'USD', label: '$ USD' },
                  { value: 'HKD', label: 'HK$ HKD' },
                ]}
                className="py-3 px-3.5 rounded-xl text-sm font-semibold"
              />

              <div className="relative flex-1">
                <span
                  className={`absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold ${
                    direction === 'loss' ? 'text-rose-500' : 'text-emerald-500'
                  }`}
                >
                  {direction === 'loss' ? `-${CURRENCY_SYMBOLS[currency]}` : `+${CURRENCY_SYMBOLS[currency]}`}
                </span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  autoFocus
                  placeholder="输入金额，例如 500"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-lg font-bold tabular-nums text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50"
                />
              </div>
            </div>

            {isExceedingLimit && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-600 dark:text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>
                  已触及单日亏损红线（{CURRENCY_SYMBOLS[currency]}
                  {dailyLossLimit}），建议记录后立即停止开新仓，进入冷静期。
                </span>
              </div>
            )}
          </div>

          {/* 日期 & 可选本金 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#555] dark:text-zinc-300 mb-1.5">
                <Calendar className="w-3.5 h-3.5" />
                交易日期
              </label>
              <DatePicker
                value={date}
                onChange={(nextDate) => setDate(nextDate || getTodayStr())}
                size="md"
                className="w-full justify-between rounded-xl py-2 px-3 bg-black/[0.03] dark:bg-white/[0.05]"
              />
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-medium text-[#555] dark:text-zinc-300 mb-1.5">
                <span>账户本金（选填）</span>
                {returnPct !== null && (
                  <span className={signedPnl < 0 ? 'text-rose-500 font-semibold' : 'text-emerald-500 font-semibold'}>
                    {Number(returnPct) > 0 ? `+${returnPct}%` : `${returnPct}%`}
                  </span>
                )}
              </label>
              <input
                type="number"
                step="any"
                min="0"
                placeholder="用于计算当日收益率%"
                value={capitalBase}
                onChange={(e) => setCapitalBase(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-sm text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50"
              />
            </div>
          </div>

          {/* 市场分类（币圈 / 股市 / 其他） */}
          <div>
            <label className="block text-xs font-medium text-[#555] dark:text-zinc-300 mb-2">
              所属市场 / 账户分类
            </label>
            <div className="flex flex-wrap gap-2">
              {INVEST_MARKET_OPTIONS.map((opt) => {
                const active = market === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMarket(opt.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                      active
                        ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-300'
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#666] dark:text-zinc-400 hover:border-black/20 dark:hover:border-white/25'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2.5">
              {market === 'other' && (
                <input
                  type="text"
                  placeholder="输入自定义市场（如：黄金/可转债/美债）"
                  value={customMarket}
                  onChange={(e) => setCustomMarket(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50"
                />
              )}
              <input
                type="text"
                placeholder="账户备注（选填，如：币安合约 / 东方财富）"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                className={`px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50 ${
                  market !== 'other' ? 'sm:col-span-2' : ''
                }`}
              />
            </div>
          </div>

          {/* 纪律执行 & 情绪状态 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-[#555] dark:text-zinc-300 mb-2">
                交易纪律遵守
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFollowedPlan(true)
                    if (disciplineScore < 4) setDisciplineScore(4)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                    followedPlan
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-300'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#666] dark:text-zinc-400'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  按计划执行
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFollowedPlan(false)
                    if (disciplineScore > 2) setDisciplineScore(2)
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                    !followedPlan
                      ? 'bg-rose-500/15 border-rose-500 text-rose-600 dark:text-rose-300'
                      : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#666] dark:text-zinc-400'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  违背纪律
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#555] dark:text-zinc-300 mb-2">
                纪律自评分（{disciplineScore}/5）
              </label>
              <div className="flex items-center gap-1.5">
                {([1, 2, 3, 4, 5] as const).map((score) => (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setDisciplineScore(score)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      disciplineScore === score
                        ? 'bg-amber-500/20 border-amber-500 text-amber-600 dark:text-amber-300'
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#7A7A7A] dark:text-zinc-400'
                    }`}
                  >
                    {score}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 当日情绪 */}
          <div>
            <label className="block text-xs font-medium text-[#555] dark:text-zinc-300 mb-2">
              交易时情绪状态
            </label>
            <div className="flex flex-wrap gap-2">
              {INVEST_EMOTION_OPTIONS.map((opt) => {
                const active = emotion === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setEmotion(opt.value)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all cursor-pointer ${
                      active
                        ? `${opt.badgeClass} ring-1 ring-current`
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#666] dark:text-zinc-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* 亏损 / 复盘归因标签 */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#555] dark:text-zinc-300 mb-2">
              <Tag className="w-3.5 h-3.5" />
              {direction === 'loss' ? '亏损归因标签（找出最大出血点）' : '复盘标签（选填）'}
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {INVEST_LOSS_TAGS.map((tag) => {
                const active = selectedTags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    className={`px-2.5 py-1 rounded-lg text-xs border transition-all cursor-pointer ${
                      active
                        ? 'bg-rose-500/15 border-rose-500/60 text-rose-600 dark:text-rose-300 font-medium'
                        : 'bg-black/[0.02] dark:bg-white/[0.03] border-black/10 dark:border-white/10 text-[#666] dark:text-zinc-400 hover:border-black/20'
                    }`}
                  >
                    #{tag}
                  </button>
                )
              })}
              {selectedTags
                .filter((t) => !INVEST_LOSS_TAGS.includes(t))
                .map((customTag) => (
                  <button
                    key={customTag}
                    type="button"
                    onClick={() => toggleTag(customTag)}
                    className="px-2.5 py-1 rounded-lg text-xs border bg-rose-500/15 border-rose-500/60 text-rose-600 dark:text-rose-300 font-medium cursor-pointer"
                  >
                    #{customTag} ×
                  </button>
                ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="自定义标签（回车添加）"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomTag()
                  }
                }}
                className="flex-1 px-3 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                className="px-3 py-1.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-medium text-[#555] dark:text-zinc-300 hover:bg-black/10 dark:hover:bg-white/15 cursor-pointer"
              >
                添加标签
              </button>
            </div>
          </div>

          {/* 复盘笔记 */}
          <div>
            <label className="block text-xs font-medium text-[#555] dark:text-zinc-300 mb-1.5">
              一句话复盘（明天如何避免同样亏损？）
            </label>
            <textarea
              rows={2}
              placeholder="例如：BTC 跌破关键支撑没第一时间止损，抱有侥幸心理..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-sm text-[#191919] dark:text-white focus:outline-none focus:border-rose-500/50 resize-none"
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-black/5 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium text-[#666] dark:text-zinc-400 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              {editingRecord ? '保存修改' : '确认记录并复盘'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
