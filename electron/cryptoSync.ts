import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { app, safeStorage } from 'electron'

export type CryptoExchangeId = 'binance' | 'okx' | 'bybit'

interface StoredCryptoAccount {
  id: string
  exchange: CryptoExchangeId
  label: string
  apiKeyEnc: string
  apiSecretEnc: string
  passphraseEnc?: string
  enabled: boolean
  lastSyncedAt?: string
  lastEquityUsd?: number
  lastError?: string
}

export interface CryptoApiAccountPublic {
  id: string
  exchange: CryptoExchangeId
  label: string
  apiKeyMasked: string
  enabled: boolean
  lastSyncedAt?: string
  lastEquityUsd?: number
  lastError?: string
}

const getStoreFilePath = () => path.join(app.getPath('userData'), 'crypto_api_accounts.json')

const getCryptoRuntimeConfig = () => ({
  binanceSpotBaseUrl: (process.env.CRYPTO_BINANCE_SPOT_BASE_URL || 'https://api.binance.com').replace(/\/+$/, ''),
  binanceFuturesBaseUrl: (process.env.CRYPTO_BINANCE_FUTURES_BASE_URL || 'https://fapi.binance.com').replace(/\/+$/, ''),
  okxBaseUrl: (process.env.CRYPTO_OKX_BASE_URL || 'https://www.okx.com').replace(/\/+$/, ''),
  bybitBaseUrl: (process.env.CRYPTO_BYBIT_BASE_URL || 'https://api.bybit.com').replace(/\/+$/, ''),
  timeoutMs: Number(process.env.CRYPTO_API_TIMEOUT_MS) || 12000,
  bybitRecvWindow: process.env.CRYPTO_BYBIT_RECV_WINDOW || '5000',
})

function encryptText(plain: string): string {
  if (!plain) return ''
  try {
    if (safeStorage.isEncryptionAvailable()) {
      return `safe:${safeStorage.encryptString(plain).toString('base64')}`
    }
  } catch {
    // fallback below
  }
  return `b64:${Buffer.from(plain, 'utf-8').toString('base64')}`
}

function decryptText(cipher?: string): string {
  if (!cipher) return ''
  if (cipher.startsWith('safe:')) {
    try {
      const buf = Buffer.from(cipher.slice(5), 'base64')
      return safeStorage.decryptString(buf)
    } catch {
      return ''
    }
  }
  if (cipher.startsWith('b64:')) {
    return Buffer.from(cipher.slice(4), 'base64').toString('utf-8')
  }
  return cipher
}

function maskKey(key: string): string {
  if (!key) return ''
  if (key.length <= 8) return `${key.slice(0, 2)}****`
  return `${key.slice(0, 4)}****${key.slice(-4)}`
}

function readStoredAccounts(): StoredCryptoAccount[] {
  const filePath = getStoreFilePath()
  if (!fs.existsSync(filePath)) return []
  try {
    const raw = fs.readFileSync(filePath, 'utf-8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeStoredAccounts(accounts: StoredCryptoAccount[]): void {
  const filePath = getStoreFilePath()
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, JSON.stringify(accounts, null, 2), 'utf-8')
}

function toPublicAccount(acc: StoredCryptoAccount): CryptoApiAccountPublic {
  const plainKey = decryptText(acc.apiKeyEnc)
  return {
    id: acc.id,
    exchange: acc.exchange,
    label: acc.label,
    apiKeyMasked: maskKey(plainKey),
    enabled: acc.enabled,
    lastSyncedAt: acc.lastSyncedAt,
    lastEquityUsd: acc.lastEquityUsd,
    lastError: acc.lastError,
  }
}

async function fetchBinanceEquityUsd(apiKey: string, apiSecret: string): Promise<number> {
  const cfg = getCryptoRuntimeConfig()
  const timestamp = Date.now()
  const signQuery = (qs: string) =>
    crypto.createHmac('sha256', apiSecret).update(qs).digest('hex')

  // 1. 尝试全账户钱包净值接口 (Spot + Margin + Funding 等，以 USDT 计价)
  const walletQs = `quoteAsset=USDT&timestamp=${timestamp}`
  const walletSig = signQuery(walletQs)
  const walletRes = await fetch(
    `${cfg.binanceSpotBaseUrl}/sapi/v1/asset/wallet/balance?${walletQs}&signature=${walletSig}`,
    {
      headers: { 'X-MBX-APIKEY': apiKey },
      signal: AbortSignal.timeout(cfg.timeoutMs),
    }
  )

  if (walletRes.ok) {
    const list = (await walletRes.json()) as Array<{ activate?: boolean; balance?: string }>
    if (Array.isArray(list)) {
      const total = list.reduce((acc, item) => acc + (parseFloat(item.balance || '0') || 0), 0)
      return Number(total.toFixed(2))
    }
  }

  // 2. 若仅开通了合约权限，回退到 U 本位合约账户接口
  const futQs = `timestamp=${timestamp}`
  const futSig = signQuery(futQs)
  const futRes = await fetch(
    `${cfg.binanceFuturesBaseUrl}/fapi/v2/account?${futQs}&signature=${futSig}`,
    {
      headers: { 'X-MBX-APIKEY': apiKey },
      signal: AbortSignal.timeout(cfg.timeoutMs),
    }
  )

  if (futRes.ok) {
    const data = (await futRes.json()) as { totalMarginBalance?: string; totalWalletBalance?: string }
    const val = parseFloat(data.totalMarginBalance || data.totalWalletBalance || '0') || 0
    return Number(val.toFixed(2))
  }

  const errBody = await walletRes.text().catch(() => '')
  throw new Error(`Binance API 错误 (${walletRes.status}): ${errBody.slice(0, 140)}`)
}

async function fetchOkxEquityUsd(
  apiKey: string,
  apiSecret: string,
  passphrase: string
): Promise<number> {
  const cfg = getCryptoRuntimeConfig()
  const timestamp = new Date().toISOString()
  const requestPath = '/api/v5/account/balance'
  const prehash = `${timestamp}GET${requestPath}`
  const sign = crypto.createHmac('sha256', apiSecret).update(prehash).digest('base64')

  const res = await fetch(`${cfg.okxBaseUrl}${requestPath}`, {
    headers: {
      'OK-ACCESS-KEY': apiKey,
      'OK-ACCESS-SIGN': sign,
      'OK-ACCESS-TIMESTAMP': timestamp,
      'OK-ACCESS-PASSPHRASE': passphrase,
    },
    signal: AbortSignal.timeout(cfg.timeoutMs),
  })

  const json = (await res.json()) as {
    code?: string
    msg?: string
    data?: Array<{ totalEq?: string }>
  }

  if (!res.ok || json.code !== '0') {
    throw new Error(`OKX API 错误 (${json.code || res.status}): ${json.msg || '认证或网络失败'}`)
  }

  const totalEq = parseFloat(json.data?.[0]?.totalEq || '0') || 0
  return Number(totalEq.toFixed(2))
}

async function fetchBybitEquityUsd(apiKey: string, apiSecret: string): Promise<number> {
  const cfg = getCryptoRuntimeConfig()
  const timestamp = String(Date.now())
  const recvWindow = cfg.bybitRecvWindow
  const query = 'accountType=UNIFIED'
  const prehash = `${timestamp}${apiKey}${recvWindow}${query}`
  const sign = crypto.createHmac('sha256', apiSecret).update(prehash).digest('hex')

  const res = await fetch(`${cfg.bybitBaseUrl}/v5/account/wallet-balance?${query}`, {
    headers: {
      'X-BAPI-API-KEY': apiKey,
      'X-BAPI-SIGN': sign,
      'X-BAPI-TIMESTAMP': timestamp,
      'X-BAPI-RECV-WINDOW': recvWindow,
    },
    signal: AbortSignal.timeout(cfg.timeoutMs),
  })

  const json = (await res.json()) as {
    retCode?: number
    retMsg?: string
    result?: { list?: Array<{ totalEquity?: string }> }
  }

  if (!res.ok || json.retCode !== 0) {
    throw new Error(`Bybit API 错误 (${json.retCode ?? res.status}): ${json.retMsg || '认证或网络失败'}`)
  }

  const totalEq = parseFloat(json.result?.list?.[0]?.totalEquity || '0') || 0
  return Number(totalEq.toFixed(2))
}

async function queryExchangeEquityUsd(
  exchange: CryptoExchangeId,
  apiKey: string,
  apiSecret: string,
  passphrase?: string
): Promise<number> {
  if (exchange === 'binance') return fetchBinanceEquityUsd(apiKey, apiSecret)
  if (exchange === 'okx') return fetchOkxEquityUsd(apiKey, apiSecret, passphrase || '')
  if (exchange === 'bybit') return fetchBybitEquityUsd(apiKey, apiSecret)
  throw new Error(`不支持的交易所: ${exchange}`)
}

export function getPublicCryptoAccounts(): CryptoApiAccountPublic[] {
  return readStoredAccounts().map(toPublicAccount)
}

export async function saveAndVerifyCryptoAccount(params: {
  id?: string
  exchange: CryptoExchangeId
  label: string
  apiKey: string
  apiSecret: string
  passphrase?: string
}): Promise<{ success: boolean; account?: CryptoApiAccountPublic; error?: string }> {
  try {
    const equityUsd = await queryExchangeEquityUsd(
      params.exchange,
      params.apiKey.trim(),
      params.apiSecret.trim(),
      params.passphrase?.trim()
    )
    const accounts = readStoredAccounts()
    const now = new Date().toISOString()
    const id = params.id || `crypto_${params.exchange}_${Date.now()}`
    const record: StoredCryptoAccount = {
      id,
      exchange: params.exchange,
      label: params.label.trim() || `${params.exchange.toUpperCase()} 只读账户`,
      apiKeyEnc: encryptText(params.apiKey.trim()),
      apiSecretEnc: encryptText(params.apiSecret.trim()),
      passphraseEnc: params.passphrase?.trim() ? encryptText(params.passphrase.trim()) : undefined,
      enabled: true,
      lastSyncedAt: now,
      lastEquityUsd: equityUsd,
      lastError: undefined,
    }
    const idx = accounts.findIndex((a) => a.id === id)
    if (idx >= 0) {
      accounts[idx] = record
    } else {
      accounts.push(record)
    }
    writeStoredAccounts(accounts)
    return { success: true, account: toPublicAccount(record) }
  } catch (err: any) {
    return { success: false, error: err?.message || '交易所连接失败，请检查只读 API Key 与网络' }
  }
}

export function deleteStoredCryptoAccount(id: string): boolean {
  const accounts = readStoredAccounts()
  const filtered = accounts.filter((a) => a.id !== id)
  writeStoredAccounts(filtered)
  return true
}

export async function syncStoredCryptoAccount(id: string): Promise<{
  success: boolean
  equityUsd?: number
  account?: CryptoApiAccountPublic
  error?: string
}> {
  const accounts = readStoredAccounts()
  const idx = accounts.findIndex((a) => a.id === id)
  if (idx < 0) return { success: false, error: '未找到该交易所配置' }

  const acc = accounts[idx]
  const apiKey = decryptText(acc.apiKeyEnc)
  const apiSecret = decryptText(acc.apiSecretEnc)
  const passphrase = decryptText(acc.passphraseEnc)

  try {
    const equityUsd = await queryExchangeEquityUsd(acc.exchange, apiKey, apiSecret, passphrase)
    acc.lastSyncedAt = new Date().toISOString()
    acc.lastEquityUsd = equityUsd
    acc.lastError = undefined
    accounts[idx] = acc
    writeStoredAccounts(accounts)
    return { success: true, equityUsd, account: toPublicAccount(acc) }
  } catch (err: any) {
    acc.lastError = err?.message || '同步失败'
    accounts[idx] = acc
    writeStoredAccounts(accounts)
    return { success: false, error: acc.lastError, account: toPublicAccount(acc) }
  }
}
