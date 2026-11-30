export interface SupabaseConfig {
  url: string
  key: string
}

export type AuthErrorCategory =
  | 'email_unconfirmed'
  | 'invalid_credentials'
  | 'network'
  | 'unknown'

export interface ClassifiedAuthError {
  category: AuthErrorCategory
  message: string
  hint?: string
}

export function normalizeSupabaseConfig(url: string, key: string): SupabaseConfig {
  return {
    url: (url || '').trim().replace(/\/+$/, ''),
    key: (key || '').trim(),
  }
}

export function isSupabaseConfigValid(cfg: SupabaseConfig): boolean {
  return Boolean(cfg.url && cfg.key && !cfg.url.includes('your-project-ref'))
}

export function loadSupabaseConfig(envUrl = '', envKey = ''): SupabaseConfig {
  if (typeof localStorage === 'undefined') {
    return normalizeSupabaseConfig(envUrl, envKey)
  }
  return normalizeSupabaseConfig(
    localStorage.getItem('taskflow_supabase_url') || envUrl || '',
    localStorage.getItem('taskflow_supabase_key') || envKey || ''
  )
}

export function saveSupabaseConfig(url: string, key: string): SupabaseConfig {
  const cfg = normalizeSupabaseConfig(url, key)
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('taskflow_supabase_url', cfg.url)
    localStorage.setItem('taskflow_supabase_key', cfg.key)
  }
  return cfg
}

export function classifyAuthError(rawMessage: string): ClassifiedAuthError {
  const msg = rawMessage || '认证失败，请重试'
  const lower = msg.toLowerCase()

  if (lower.includes('confirm') || lower.includes('邮箱确认') || lower.includes('邮箱验证') || lower.includes('激活')) {
    return {
      category: 'email_unconfirmed',
      message: msg,
      hint: '可在 Supabase 控制台 Authentication → Providers → Email 中关闭「Confirm email」，或在 Users 列表手动激活该账号。',
    }
  }

  if (lower.includes('invalid login') || lower.includes('密码') || lower.includes('credentials')) {
    return {
      category: 'invalid_credentials',
      message: msg,
      hint: '请检查邮箱地址与密码是否正确，或切换到「立即注册」。',
    }
  }

  if (lower.includes('fetch') || lower.includes('network') || lower.includes('timeout') || lower.includes('网络')) {
    return {
      category: 'network',
      message: msg,
      hint: '请检查网络连接或确认 Supabase Project URL 配置无误。',
    }
  }

  return {
    category: 'unknown',
    message: msg,
  }
}
