import React, { useState, useEffect } from 'react'
import { Sparkles, Zap, Check, Key, ExternalLink, Eye, EyeOff, RefreshCw, Loader2, AlertCircle } from 'lucide-react'
import {
  AI_PRESETS,
  loadAIConfig,
  saveAIConfig,
  validateAIConfigForTest,
} from '../../services/aiConfig'

export const AISettingsTab: React.FC = () => {
  const initial = loadAIConfig()
  const [aiKey, setAiKey] = useState(initial.apiKey)
  const [aiBaseUrl, setAiBaseUrl] = useState(initial.baseUrl)
  const [aiModel, setAiModel] = useState(initial.model)
  const [showAiKeyVisible, setShowAiKeyVisible] = useState(false)
  const [isTestingAi, setIsTestingAi] = useState(false)
  const [aiTestResult, setAiTestResult] = useState<{ success: boolean; latency?: number; message: string } | null>(null)
  const [aiSavedSuccess, setAiSavedSuccess] = useState(false)

  // 测试连通性提示在展示一段时间后自动消失
  useEffect(() => {
    if (!aiTestResult) return
    const timer = setTimeout(() => {
      setAiTestResult(null)
    }, 4000)
    return () => clearTimeout(timer)
  }, [aiTestResult])

  // 根据当前选择的厂商/Base URL 动态匹配获取 Key 地址与文案
  const normalizedBaseUrl = aiBaseUrl.trim().replace(/\/+$/, '')
  const matchedPreset = AI_PRESETS.find((p) => p.baseUrl === normalizedBaseUrl)
  const keyDocMeta = (() => {
    if (!matchedPreset) return null
    if (matchedPreset.baseUrl.includes('localhost') || matchedPreset.baseUrl.includes('127.0.0.1')) {
      return { url: matchedPreset.docUrl, label: '查看 Ollama 文档' }
    }
    const shortName = matchedPreset.name.replace(/\s*\(.*?\)\s*/g, '').trim()
    return { url: matchedPreset.docUrl, label: `获取 ${shortName} Key` }
  })()

  const handleTestAiConnection = async () => {
    const cfg = { apiKey: aiKey.trim(), baseUrl: aiBaseUrl.trim().replace(/\/+$/, ''), model: aiModel.trim() }
    const err = validateAIConfigForTest(cfg)
    if (err) {
      setAiTestResult({ success: false, message: err })
      return
    }
    setIsTestingAi(true)
    setAiTestResult(null)
    try {
      if (window.electronAPI?.testAIConnection) {
        const res = await window.electronAPI.testAIConnection(cfg)
        if (res.success) {
          setAiTestResult({
            success: true,
            latency: res.latency,
            message: `连接成功！响应耗时: ${res.latency ?? 200}ms (大模型工作正常)`,
          })
        } else {
          setAiTestResult({
            success: false,
            message: `连接失败: ${res.error || '无法连通'}`,
          })
        }
      } else {
        const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify({
            model: cfg.model,
            messages: [{ role: 'user', content: 'hi' }],
            max_tokens: 5,
          }),
        })
        if (res.ok) {
          setAiTestResult({ success: true, message: '连接成功！大模型正常就绪' })
        } else {
          const errData = await res.text()
          setAiTestResult({ success: false, message: `HTTP ${res.status}: ${errData.slice(0, 100)}` })
        }
      }
    } catch (e: any) {
      setAiTestResult({ success: false, message: `连接异常: ${e.message || '网络连接超时'}` })
    } finally {
      setIsTestingAi(false)
    }
  }

  const handleSaveAiConfig = () => {
    const saved = saveAIConfig({ apiKey: aiKey, baseUrl: aiBaseUrl, model: aiModel })
    setAiKey(saved.apiKey)
    setAiBaseUrl(saved.baseUrl)
    setAiModel(saved.model)
    setAiSavedSuccess(true)
    setTimeout(() => setAiSavedSuccess(false), 2000)
  }

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl ytm-surface flex items-start space-x-3">
        <div className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] text-slate-900 dark:text-white shrink-0 mt-0.5">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="flex-1 text-xs">
          <h4 className="font-semibold text-slate-900 dark:text-white mb-0.5">
            大模型 API 接入（赋能任务拆解与周期战报）
          </h4>
          <p className="text-slate-600 dark:text-zinc-400 leading-relaxed">
            支持 DeepSeek、通义千问、Kimi、OpenAI 或本地 Ollama。密钥仅保存在本地设备，直连服务商不中转。
          </p>
        </div>
      </div>

      {/* 厂商预设 */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center space-x-1.5">
          <Zap className="w-3.5 h-3.5 text-amber-400" />
          <span>快捷配置预设厂商</span>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {AI_PRESETS.map((preset) => {
            const isSelected = aiBaseUrl === preset.baseUrl && aiModel === preset.model
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  setAiBaseUrl(preset.baseUrl)
                  setAiModel(preset.model)
                  setAiTestResult(null)
                }}
                className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'border-slate-900/40 dark:border-white/40 bg-black/[0.06] dark:bg-white/[0.12] text-slate-900 dark:text-white shadow-sm'
                    : 'border-black/[0.06] dark:border-white/[0.08] hover:border-black/[0.15] dark:hover:border-white/[0.18] text-slate-600 dark:text-zinc-400 bg-black/[0.02] dark:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{preset.name}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white shrink-0" />}
                </div>
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 line-clamp-1">{preset.desc}</p>
              </button>
            )
          })}
        </div>
      </div>

      {/* API Key */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center space-x-1.5">
            <Key className="w-3.5 h-3.5 text-slate-500 dark:text-zinc-400" />
            <span>API Key</span>
          </label>
          {keyDocMeta && (
            <a
              href={keyDocMeta.url}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white hover:underline flex items-center space-x-1 font-medium"
            >
              <span>{keyDocMeta.label}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <div className="relative">
          <input
            type={showAiKeyVisible ? 'text' : 'password'}
            placeholder="请输入你的 API Key（例如 sk-xxxxxxxxxxxxxxxx）"
            value={aiKey}
            onChange={(e) => {
              setAiKey(e.target.value)
              setAiTestResult(null)
            }}
            className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-colors"
          />
          <button
            type="button"
            onClick={() => setShowAiKeyVisible(!showAiKeyVisible)}
            aria-label={showAiKeyVisible ? '隐藏 API Key' : '显示 API Key'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-white p-1 cursor-pointer"
          >
            {showAiKeyVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Base URL & Model */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">API Base URL</label>
          <input
            type="text"
            placeholder="https://api.deepseek.com/v1"
            value={aiBaseUrl}
            onChange={(e) => {
              setAiBaseUrl(e.target.value)
              setAiTestResult(null)
            }}
            className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-colors"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">模型名称 (Model)</label>
          <input
            type="text"
            placeholder="deepseek-chat"
            value={aiModel}
            onChange={(e) => {
              setAiModel(e.target.value)
              setAiTestResult(null)
            }}
            className="w-full px-3 py-2 rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs font-mono text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-colors"
          />
        </div>
      </div>

      {aiTestResult && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center space-x-2.5 animate-in fade-in duration-150 ${
            aiTestResult.success
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
          }`}
        >
          {aiTestResult.success ? (
            <Check className="w-4 h-4 shrink-0 text-emerald-500" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
          )}
          <span className="flex-1 font-medium">{aiTestResult.message}</span>
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
        <button
          type="button"
          onClick={handleTestAiConnection}
          disabled={isTestingAi}
          className="ytm-pill-btn px-4 py-2 text-xs font-semibold flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer"
        >
          {isTestingAi ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              <span>测试连通性中...</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-3.5 h-3.5" />
              <span>一键测试连通性</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleSaveAiConfig}
          className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 cursor-pointer"
        >
          {aiSavedSuccess ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>已保存生效</span>
            </>
          ) : (
            <span>保存 AI 配置</span>
          )}
        </button>
      </div>
    </div>
  )
}
