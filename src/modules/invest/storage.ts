import { InvestCurrency, InvestRecord, InvestRiskConfig } from '../../types'
import { createDefaultInvestRiskConfig } from '@lifeflow/core/domain/invest'

export {
  CURRENCY_SYMBOLS,
  INVEST_MARKET_OPTIONS,
  INVEST_EMOTION_OPTIONS,
  INVEST_LOSS_TAGS,
  getMarketDisplayLabel,
  formatSignedPnl,
  computeInvestStats,
  createDefaultInvestRiskConfig,
} from '@lifeflow/core/domain/invest'
export type { InvestSummaryStats } from '@lifeflow/core/domain/invest'

export const INVEST_RECORDS_STORAGE_KEY = 'taskflow_invest_records'
export const INVEST_RISK_CONFIG_STORAGE_KEY = 'taskflow_invest_risk_config'
export const INVEST_EQUITY_SNAPSHOTS_KEY = 'taskflow_invest_equity_snapshots'
export const INVEST_RISK_NOTIFIED_DATE_KEY = 'taskflow_invest_risk_notified_date'

const readEnvNumber = (key: string, fallback: number): number => {
  const raw = (import.meta as any)?.env?.[key]
  const parsed = Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

const readEnvCurrency = (key: string, fallback: InvestCurrency): InvestCurrency => {
  const raw = (import.meta as any)?.env?.[key]
  return raw === 'CNY' || raw === 'USD' || raw === 'HKD' ? raw : fallback
}

export const CRYPTO_SYNC_INTERVAL_MS = readEnvNumber('VITE_CRYPTO_SYNC_INTERVAL_MS', 30 * 60 * 1000)

export const DEFAULT_INVEST_RISK_CONFIG: InvestRiskConfig = createDefaultInvestRiskConfig({
  investDailyLossLimit: readEnvNumber('VITE_INVEST_DAILY_LOSS_LIMIT', 1000),
  investConsecutiveLossLimit: readEnvNumber('VITE_INVEST_CONSECUTIVE_LOSS_LIMIT', 3),
  investMonthlyLossBudget: readEnvNumber('VITE_INVEST_MONTHLY_LOSS_BUDGET', 5000),
  investDefaultCurrency: readEnvCurrency('VITE_INVEST_DEFAULT_CURRENCY', 'CNY'),
})

export interface CryptoEquitySnapshot {
  accountId: string
  date: string
  equityUsd: number
  updatedAt: string
}

export function loadEquitySnapshots(): CryptoEquitySnapshot[] {
  try {
    const raw = localStorage.getItem(INVEST_EQUITY_SNAPSHOTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveEquitySnapshots(snapshots: CryptoEquitySnapshot[]): void {
  try {
    localStorage.setItem(INVEST_EQUITY_SNAPSHOTS_KEY, JSON.stringify(snapshots))
  } catch {
    // ignore
  }
}

export function loadInvestRecords(): InvestRecord[] {
  try {
    const raw = localStorage.getItem(INVEST_RECORDS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveInvestRecords(records: InvestRecord[]): void {
  try {
    localStorage.setItem(INVEST_RECORDS_STORAGE_KEY, JSON.stringify(records))
  } catch {
    // ignore
  }
}

export function loadInvestRiskConfig(): InvestRiskConfig {
  try {
    const raw = localStorage.getItem(INVEST_RISK_CONFIG_STORAGE_KEY)
    if (!raw) return DEFAULT_INVEST_RISK_CONFIG
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_INVEST_RISK_CONFIG, ...parsed }
  } catch {
    return DEFAULT_INVEST_RISK_CONFIG
  }
}

export function saveInvestRiskConfig(config: InvestRiskConfig): void {
  try {
    localStorage.setItem(INVEST_RISK_CONFIG_STORAGE_KEY, JSON.stringify(config))
  } catch {
    // ignore
  }
}
