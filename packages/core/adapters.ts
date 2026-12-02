/**
 * 跨端依赖注入适配器接口（零 DOM / Electron / RN 假设）
 * 桌面端由 Electron/localStorage 实现，移动端由 MMKV/SecureStore 实现。
 */

export interface StorageAdapter {
  getItem: (key: string) => string | null | Promise<string | null>
  setItem: (key: string, value: string) => void | Promise<void>
  removeItem: (key: string) => void | Promise<void>
}

export interface SecureStorageAdapter {
  getSecret: (key: string) => Promise<string | null>
  setSecret: (key: string, value: string) => Promise<void>
  deleteSecret: (key: string) => Promise<void>
}

export interface CoreEnvConfig {
  supabaseUrl?: string
  supabaseAnonKey?: string
  investDailyLossLimit?: number
  investConsecutiveLossLimit?: number
  investMonthlyLossBudget?: number
  investDefaultCurrency?: 'CNY' | 'USD' | 'HKD'
  cryptoSyncIntervalMs?: number
}
