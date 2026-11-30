export interface AIConfig {
  apiKey: string
  baseUrl: string
  model: string
}

export interface AIPreset {
  name: string
  baseUrl: string
  model: string
  desc: string
  docUrl: string
}

const readEnvStr = (key: string, fallback: string): string => {
  const raw = (import.meta as any)?.env?.[key]
  return typeof raw === 'string' && raw.trim() ? raw.trim() : fallback
}

export const DEFAULT_AI_BASE_URL = readEnvStr('VITE_AI_BASE_URL', 'https://api.deepseek.com/v1').replace(/\/+$/, '')
export const DEFAULT_AI_MODEL = readEnvStr('VITE_AI_MODEL', 'deepseek-chat')
export const DEFAULT_AI_API_KEY = readEnvStr('VITE_AI_API_KEY', '')

export const AI_PRESETS: AIPreset[] = [
  {
    name: 'DeepSeek (推荐)',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    desc: '顶尖推理与代码，极高性价比',
    docUrl: 'https://platform.deepseek.com/api_keys',
  },
  {
    name: '通义千问 (阿里)',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    desc: 'DashScope 兼容接口',
    docUrl: 'https://bailian.console.aliyun.com/',
  },
  {
    name: '月之暗面 (Kimi)',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-8k',
    desc: '擅长超长上下文与细致阅读',
    docUrl: 'https://platform.moonshot.cn/console/api-keys',
  },
  {
    name: 'OpenAI (官方/代理)',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    desc: '支持 OpenAI 官方或反向代理',
    docUrl: 'https://platform.openai.com/api-keys',
  },
  {
    name: '本地 Ollama',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    desc: '本地私有部署，免 API Key',
    docUrl: 'https://ollama.com/',
  },
]

export function normalizeAIConfig(input: Partial<AIConfig>): AIConfig {
  const cleanKey = (input.apiKey || '').trim()
  const cleanUrl = (input.baseUrl || '').trim().replace(/\/+$/, '') || DEFAULT_AI_BASE_URL
  const cleanModel = (input.model || '').trim() || DEFAULT_AI_MODEL
  return {
    apiKey: cleanKey,
    baseUrl: cleanUrl,
    model: cleanModel,
  }
}

export function loadAIConfig(): AIConfig {
  if (typeof localStorage === 'undefined') {
    return { apiKey: DEFAULT_AI_API_KEY, baseUrl: DEFAULT_AI_BASE_URL, model: DEFAULT_AI_MODEL }
  }
  return normalizeAIConfig({
    apiKey: localStorage.getItem('taskflow_ai_key') || DEFAULT_AI_API_KEY,
    baseUrl: localStorage.getItem('taskflow_ai_base_url') || DEFAULT_AI_BASE_URL,
    model: localStorage.getItem('taskflow_ai_model') || DEFAULT_AI_MODEL,
  })
}

export function saveAIConfig(input: Partial<AIConfig>): AIConfig {
  const cfg = normalizeAIConfig(input)
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('taskflow_ai_key', cfg.apiKey)
    localStorage.setItem('taskflow_ai_base_url', cfg.baseUrl)
    localStorage.setItem('taskflow_ai_model', cfg.model)
  }
  return cfg
}

export function validateAIConfigForTest(config: AIConfig): string | null {
  const isLocal = config.baseUrl.includes('localhost') || config.baseUrl.includes('127.0.0.1')
  if (!config.apiKey.trim() && !isLocal) {
    return '请先填写 API Key 密钥'
  }
  if (!config.baseUrl.trim()) {
    return '请先填写 API Base URL 接口地址'
  }
  return null
}
