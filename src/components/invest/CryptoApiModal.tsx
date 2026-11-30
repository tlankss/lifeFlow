import React, { useState } from 'react'
import {
  X,
  KeyRound,
  RefreshCw,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Plus,
} from 'lucide-react'
import { CryptoApiAccountPublic, CryptoExchangeId } from '../../types'
import { useModalDismiss } from '../../hooks/useModalDismiss'
import { CustomSelect } from '../CustomSelect'

interface CryptoApiModalProps {
  isOpen: boolean
  onClose: () => void
  accounts: CryptoApiAccountPublic[]
  isSyncingId: string | null
  onSaveAccount: (params: {
    exchange: CryptoExchangeId
    label: string
    apiKey: string
    apiSecret: string
    passphrase?: string
  }) => Promise<{ success: boolean; error?: string }>
  onDeleteAccount: (id: string) => Promise<void>
  onSyncAccount: (id: string) => Promise<void>
}

const EXCHANGE_OPTIONS: { value: CryptoExchangeId; label: string }[] = [
  { value: 'binance', label: 'Binance (币安)' },
  { value: 'okx', label: 'OKX (欧易)' },
  { value: 'bybit', label: 'Bybit' },
]

export const CryptoApiModal: React.FC<CryptoApiModalProps> = ({
  isOpen,
  onClose,
  accounts,
  isSyncingId,
  onSaveAccount,
  onDeleteAccount,
  onSyncAccount,
}) => {
  const [exchange, setExchange] = useState<CryptoExchangeId>('binance')
  const [label, setLabel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [apiSecret, setApiSecret] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose })

  if (!isOpen) return null

  const isElectronAvailable = Boolean(window.electronAPI?.saveCryptoAccount)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)
    if (!apiKey.trim() || !apiSecret.trim()) {
      setErrorMsg('请填写 API Key 和 API Secret')
      return
    }
    if (exchange === 'okx' && !passphrase.trim()) {
      setErrorMsg('OKX 接口需要填写创建 API 时设置的 Passphrase')
      return
    }
    setIsSaving(true)
    try {
      const res = await onSaveAccount({
        exchange,
        label: label.trim() || `${exchange.toUpperCase()} 主账户`,
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim(),
        passphrase: passphrase.trim() || undefined,
      })
      if (res.success) {
        setSuccessMsg('只读 API 验证并绑定成功，已同步当前账户净值！')
        setLabel('')
        setApiKey('')
        setApiSecret('')
        setPassphrase('')
      } else {
        setErrorMsg(res.error || '连接失败，请检查只读权限与网络')
      }
    } finally {
      setIsSaving(false)
    }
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
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white/95 dark:bg-[#141416]/95 backdrop-blur-md border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 flex items-center justify-center">
              <KeyRound className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#191919] dark:text-white">
                币圈交易所只读 API 自动同步
              </h2>
              <p className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">
                每日自动比对账户净值快照，生成当日盈亏并联动风控熔断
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

        <div className="p-6 space-y-6">
          <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-500" />
            <span>
              <strong>安全承诺：</strong>请仅开启交易所的「<strong>只读（Read-Only）</strong>」权限，切勿勾选交易或提币。密钥通过系统钥匙串加密存储于本地，绝不上传云端。
            </span>
          </div>

          {!isElectronAvailable && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-700 dark:text-amber-300">
              当前处于纯浏览器预览模式，交易所 API 直连需在 lifeFlow 桌面客户端中运行以绕开浏览器跨域限制。
            </div>
          )}

          {/* Connected Accounts */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#555] dark:text-zinc-300">
              已绑定只读账户（{accounts.length}）
            </h3>
            {accounts.length === 0 ? (
              <div className="py-5 text-center rounded-xl border border-dashed border-black/10 dark:border-white/10 text-xs text-[#7A7A7A] dark:text-zinc-500">
                暂未绑定交易所 API，请在下方添加
              </div>
            ) : (
              <div className="space-y-2">
                {accounts.map((acc) => (
                  <div
                    key={acc.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.04] border border-black/5 dark:border-white/10"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#191919] dark:text-white">
                          {acc.label}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-600 dark:text-amber-300 uppercase">
                          {acc.exchange}
                        </span>
                        <span className="text-[11px] font-mono text-[#7A7A7A] dark:text-zinc-400">
                          {acc.apiKeyMasked}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7A7A7A] dark:text-zinc-400">
                        {typeof acc.lastEquityUsd === 'number'
                          ? `最新净值: $${acc.lastEquityUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : '尚未同步'}
                        {acc.lastSyncedAt &&
                          ` · ${new Date(acc.lastSyncedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`}
                      </div>
                      {acc.lastError && (
                        <div className="text-[11px] text-rose-500 truncate">{acc.lastError}</div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isSyncingId === acc.id}
                        onClick={() => onSyncAccount(acc.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium text-[#191919] dark:text-white flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSyncingId === acc.id ? 'animate-spin' : ''}`} />
                        同步
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAccount(acc.id)}
                        className="p-1.5 rounded-lg text-[#7A7A7A] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="移除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add New Exchange Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-4 border-t border-black/5 dark:border-white/10">
            <h3 className="text-xs font-semibold text-[#555] dark:text-zinc-300 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              新增交易所只读连接
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                  交易所
                </label>
                <CustomSelect<CryptoExchangeId>
                  value={exchange}
                  onChange={setExchange}
                  options={EXCHANGE_OPTIONS}
                  className="w-full py-2 px-3 rounded-xl text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                  账户备注名称
                </label>
                <input
                  type="text"
                  placeholder="例如：币安合约主号"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs text-[#191919] dark:text-white focus:outline-none focus:border-amber-500/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                API Key（只读）
              </label>
              <input
                type="text"
                placeholder="输入只读 API Key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs font-mono text-[#191919] dark:text-white focus:outline-none focus:border-amber-500/50"
              />
            </div>

            <div>
              <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                API Secret
              </label>
              <input
                type="password"
                placeholder="输入 API Secret"
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs font-mono text-[#191919] dark:text-white focus:outline-none focus:border-amber-500/50"
              />
            </div>

            {exchange === 'okx' && (
              <div>
                <label className="block text-[11px] text-[#666] dark:text-zinc-400 mb-1">
                  Passphrase（OKX 必填）
                </label>
                <input
                  type="password"
                  placeholder="输入创建 OKX API 时的密码"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] border border-black/10 dark:border-white/10 text-xs font-mono text-[#191919] dark:text-white focus:outline-none focus:border-amber-500/50"
                />
              </div>
            )}

            {errorMsg && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/12 border border-rose-500/25 text-xs text-rose-500">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/12 border border-emerald-500/25 text-xs text-emerald-500">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={isSaving || !isElectronAvailable}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
              >
                {isSaving ? '正在验证并连接...' : '验证并绑定只读 API'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
