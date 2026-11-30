import React, { useState, useMemo } from 'react'
import {
  X,
  Sparkles,
  Copy,
  Check,
  Settings,
  Loader2,
  Briefcase,
  BookOpen,
  Activity,
  Award,
} from 'lucide-react'
import { Task } from '../types'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { useSlidingIndicator } from '../hooks/useSlidingIndicator'
import { loadAIConfig } from '../services/aiConfig'

interface AIReportModalProps {
  isOpen: boolean
  onClose: () => void
  completedTasks: Task[]
  onOpenAISettings?: () => void
}

export const AIReportModal: React.FC<AIReportModalProps> = ({
  isOpen,
  onClose,
  completedTasks,
  onOpenAISettings,
}) => {
  const [reportMode, setReportMode] = useState<'life_all' | 'work_only'>('life_all')
  const [report, setReport] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)
  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose })
  const modeTabs = useSlidingIndicator(reportMode, [isOpen])

  const breakdown = useMemo(() => {
    const workTasks = completedTasks.filter((t) => !t.task_type || t.task_type === 'normal')
    const readingTasks = completedTasks.filter((t) => t.task_type === 'reading')
    const runningTasks = completedTasks.filter((t) => t.task_type === 'running')

    const totalPages = readingTasks.reduce((acc, t) => {
      if (t.reading_meta) {
        return acc + Math.max(0, (t.reading_meta.end_page || 0) - (t.reading_meta.start_page || 0) + 1)
      }
      return acc
    }, 0)

    const totalKm = Number(
      runningTasks
        .reduce(
          (acc, t) =>
            acc + Number(t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0),
          0
        )
        .toFixed(1)
    )

    const totalCalories = runningTasks.reduce(
      (acc, t) =>
        acc +
        Number(
          t.running_meta?.calories ||
            Math.round(
              Number(t.running_meta?.actual_distance_km || t.running_meta?.target_distance_km || 0) * 65
            )
        ),
      0
    )

    return {
      workTasks,
      readingTasks,
      runningTasks,
      totalPages,
      totalKm,
      totalCalories,
    }
  }, [completedTasks])

  if (!isOpen) return null

  const buildLifeAppendix = () => {
    const lines: string[] = []
    if (breakdown.readingTasks.length > 0 || breakdown.runningTasks.length > 0) {
      lines.push('\n---\n')
      lines.push('## 🌟 个人认知与体能自律战报 (Life OS Modules)')
    }
    if (breakdown.readingTasks.length > 0) {
      lines.push(`\n### 📖 阅读与认知输入（累计完成 ${breakdown.readingTasks.length} 节 · 共 ${breakdown.totalPages} 页）`)
      breakdown.readingTasks.slice(0, 8).forEach((rt) => {
        const meta = rt.reading_meta
        const pageInfo = meta ? ` (P.${meta.start_page}~P.${meta.end_page})` : ''
        lines.push(`- **${rt.title}**${pageInfo}${rt.output_notes ? ` —— 心得：${rt.output_notes}` : ''}`)
      })
    }
    if (breakdown.runningTasks.length > 0) {
      lines.push(
        `\n### 🏃 跑步与体能突破（累计完成 ${breakdown.runningTasks.length} 次训练 · 共 ${breakdown.totalKm} km · 燃脂 ${breakdown.totalCalories} kcal）`
      )
      breakdown.runningTasks.slice(0, 8).forEach((run) => {
        const meta = run.running_meta
        const km = meta?.actual_distance_km || meta?.target_distance_km || 5
        const pace = meta?.actual_pace || meta?.target_pace || "6'00\""
        const hr = meta?.heart_rate_avg ? ` | 平均心率 ${meta.heart_rate_avg} bpm` : ''
        lines.push(`- **${run.title}**：实跑 **${km} km** | 配速 **${pace}/km**${hr}${run.output_notes ? ` | 备注：${run.output_notes}` : ''}`)
      })
    }
    return lines.join('\n')
  }

  const handleGenerate = async () => {
    setLoading(true)
    try {
      const aiCfg = loadAIConfig()
      const baseUrl = aiCfg.baseUrl
      const model = aiCfg.model

      // 纯职场周报模式仅发送核心工作任务，避免把个人跑步/看书发给领导
      const targetTasks =
        reportMode === 'work_only' ? breakdown.workTasks : completedTasks

      if (window.electronAPI?.generateAIWeeklyReport) {
        const result = await window.electronAPI.generateAIWeeklyReport({
          apiKey: aiCfg.apiKey,
          baseUrl,
          model,
          tasks: targetTasks,
          userRole:
            reportMode === 'life_all'
              ? '兼顾高效工作、深度阅读与跑步体能训练的自律生活家'
              : undefined,
        })
        const finalReport =
          reportMode === 'life_all' && !result.includes('跑步与体能')
            ? `${result}${buildLifeAppendix()}`
            : result
        setReport(finalReport)
      } else {
        // Web fallback
        const header =
          reportMode === 'life_all'
            ? `# 🌟 TaskFlow 全维个人成长周报\n\n- **核心任务攻克**：${breakdown.workTasks.length} 项\n- **深度阅读沉淀**：${breakdown.totalPages} 页\n- **跑步体能突破**：${breakdown.totalKm} km (${breakdown.totalCalories} kcal)\n`
            : `# 💼 本周重点工作交付总结\n\n本周累计完成 ${breakdown.workTasks.length} 项核心工作任务：\n`
        const body = breakdown.workTasks
          .map((t, idx) => `${idx + 1}. **${t.title}** (${t.actual_minutes || t.estimated_minutes || 30}分钟)`)
          .join('\n')
        setReport(
          reportMode === 'life_all'
            ? `${header}\n## 📋 核心工作交付\n${body || '- 暂无记录'}${buildLifeAppendix()}`
            : `${header}\n${body || '- 暂无记录'}`
        )
      }
    } catch (err) {
      console.error('Failed to generate report:', err)
      setReport('生成报告失败，请检查网络或 API 配置。')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    if (!report) return
    navigator.clipboard.writeText(report)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-2xl ytm-modal rounded-3xl overflow-hidden flex flex-col max-h-[86vh] text-slate-900 dark:text-white transition-colors ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Modal Header */}
        <div className="px-6 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-slate-900 dark:text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                AI 跨模块智能周期复盘引擎
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                支持一键切换「全维个人生活战报」与「纯粹职场工作周报」
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-1.5">
            {onOpenAISettings && (
              <button
                type="button"
                onClick={onOpenAISettings}
                className="px-2.5 py-1.5 rounded-full text-[11px] font-medium text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] apple-press flex items-center space-x-1 cursor-pointer"
                title="前往「设置 → AI 大模型」配置全局 API Key 与模型"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>模型设置</span>
              </button>
            )}
            <button
              type="button"
              onClick={requestDismiss}
              className="p-2 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] apple-press cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Switcher + 3-Module Metric Pills */}
        <div className="px-6 py-3 border-b border-black/[0.05] dark:border-white/[0.06] bg-black/[0.015] dark:bg-white/[0.015] flex flex-wrap items-center justify-between gap-2">
          <div
            ref={modeTabs.containerRef}
            className="relative flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] space-x-1"
          >
            <span
              aria-hidden="true"
              style={modeTabs.indicatorStyle}
              className="pointer-events-none absolute top-0 left-0 rounded-full bg-white dark:bg-white shadow-xs z-0"
            />
            <button
              ref={modeTabs.registerItem('life_all')}
              onClick={() => {
                setReportMode('life_all')
                setReport('')
              }}
              className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 apple-press-subtle transition-colors duration-200 cursor-pointer ${
                reportMode === 'life_all'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>全维个人成长战报 (工作+阅读+跑步)</span>
            </button>
            <button
              ref={modeTabs.registerItem('work_only')}
              onClick={() => {
                setReportMode('work_only')
                setReport('')
              }}
              className={`relative z-10 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1.5 apple-press-subtle transition-colors duration-200 cursor-pointer ${
                reportMode === 'work_only'
                  ? 'text-slate-900 dark:text-black'
                  : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>纯职场工作周报 (过滤私人生活)</span>
            </button>
          </div>

          <div className="flex items-center space-x-2 text-[11px]">
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 font-semibold flex items-center space-x-1">
              <Briefcase className="w-3 h-3" />
              <span>工作 {breakdown.workTasks.length}</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-400 font-semibold flex items-center space-x-1">
              <BookOpen className="w-3 h-3" />
              <span>阅读 {breakdown.totalPages}页</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-orange-500/12 text-orange-600 dark:text-orange-400 font-semibold flex items-center space-x-1">
              <Activity className="w-3 h-3" />
              <span>跑步 {breakdown.totalKm}km</span>
            </span>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 p-6 overflow-y-auto space-y-4">
          {!report && !loading && (
            <div className="py-10 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-slate-900 dark:text-white">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {reportMode === 'life_all'
                  ? '一键生成涵盖「工作 · 阅读 · 跑步」的全维个人生活战报'
                  : '一键生成高专业度「纯职场工作周报」（自动剔除私人阅读与跑步记录）'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-md mx-auto leading-relaxed">
                {reportMode === 'life_all'
                  ? `已为你聚合 ${breakdown.workTasks.length} 项核心任务、${breakdown.totalPages} 页阅读沉淀与 ${breakdown.totalKm} km 跑步训练记录，全面复盘你的认知与体能增长。`
                  : `已为你筛选出 ${breakdown.workTasks.length} 项纯粹的职场/项目交付任务，自动按重点产出与下周规划结构化排版，可直接复制汇报。`}
              </p>
              <button
                onClick={handleGenerate}
                className="ytm-cta-primary mt-2 px-6 py-2.5 text-xs apple-press inline-flex items-center space-x-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {reportMode === 'life_all' ? '立即生成全维成长战报' : '立即生成职场工作周报'}
                </span>
              </button>
            </div>
          )}

          {loading && (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 text-slate-900 dark:text-white animate-spin mx-auto" />
              <p className="text-xs text-slate-600 dark:text-zinc-300 font-medium">
                AI 正在深度梳理您的跨模块成果与时间投入...
              </p>
            </div>
          )}

          {report && !loading && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {reportMode === 'life_all' ? '全维个人成长战报预览:' : '职场工作周报预览:'}
                </span>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleGenerate}
                    className="ytm-pill-btn px-3 py-1.5 text-xs font-medium apple-press-subtle"
                  >
                    重新生成
                  </button>
                  <button
                    onClick={handleCopy}
                    className="ytm-cta-primary px-3.5 py-1.5 text-xs flex items-center space-x-1.5 apple-press"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? '已复制到剪贴板' : '一键复制 Markdown'}</span>
                  </button>
                </div>
              </div>
              <pre className="p-4 rounded-2xl ytm-surface text-xs text-slate-700 dark:text-zinc-200 whitespace-pre-wrap font-sans leading-relaxed select-text">
                {report}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
