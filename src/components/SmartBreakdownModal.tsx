import React, { useState, useEffect } from 'react'
import {
  X,
  Sparkles,
  Calendar,
  Clock,
  Check,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Folder,
  ArrowRight,
  Loader2,
  FileText,
  Dumbbell,
  Laptop,
  BookOpen,
  Bot,
  Zap,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Image as ImageIcon,
  Sliders,
} from 'lucide-react'
import confetti from 'canvas-confetti'
import { Project, Task, ParsedTaskItem, SubTask } from '../types'
import { formatDuration } from './DurationPicker'
import { smartLocalTextParser } from '../lib/smartTextParser'
import { extractJsonFromAIResponse } from '../services/taskAI'
import { compressImageFile, formatByteSize } from '../services/imageCompression'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { CustomSelect } from './CustomSelect'

interface SmartBreakdownModalProps {
  isOpen: boolean
  onClose: () => void
  projects: Project[]
  defaultProjectId?: string
  onCreateInitiative?: (name: string) => Project
  onBatchAddTasks: (tasks: Partial<Task>[]) => Promise<void>
}

// 预设优秀范例文本，方便用户一键体验
const PRESET_EXAMPLES = [
  {
    icon: Dumbbell,
    name: '居家自重燃脂塑形计划',
    content: `那就纯无器械，主打自重燃脂加线条雕刻，刚好适配你要的穿衣显瘦脱衣有轮廓。周一胸：标准俯卧撑4组×15次，窄距俯卧撑3组×12次，跪姿夹胸俯卧撑3组×18次，接30分钟原地高抬腿。周三背：桌沿反屈伸4组×15次，超人式伸展4组×20次，俯身Y字抬背3组×18次，卷腹3组×20次，接25分钟跳绳或原地跑。周五肩腹：靠墙静推4组×45秒，侧平举自重空臂训练4组×25次，俄罗斯转体3组×30次，接15分钟波比跳间歇。周二周四周六选一天做40分钟快走或慢跑，剩下两天做15分钟全身激活，周日休息。全程不用任何器材，靠自重多次数压体脂，肩胸背的薄线条很快能出来。`,
    defaultProject: 'personal',
  },
  {
    icon: Dumbbell,
    name: '居家哑铃增肌周计划',
    content: `那就改成纯居家哑铃版，不用健身房器械，按一周6练1休来，直接能记进表。
周一胸：热身5分钟开合跳，哑铃平板卧推4组×12次，上斜哑铃卧推用枕头垫背4组×12次，哑铃臂屈伸3组×10次，最后原地高抬腿30分钟。
周三背：哑铃单臂划船左右各4组×12次，俯身哑铃划船4组×12次，哑铃耸肩3组×15次，平板支撑3组×60秒。
周五肩臂：哑铃推举4组×12次，哑铃侧平举4组×15次，哑铃弯举3组×12次，颈后哑铃臂屈伸3组×12次，波比跳15分钟间歇。
周二、四、六选一天纯有氧，跳绳或原地跑45分钟，剩下两天一天做轻量哑铃激活，周日休息。组间歇90秒，重量选做到第12次刚好力竭的，每周慢慢加次数或重量`,
    defaultProject: 'personal',
  },
  {
    icon: Laptop,
    name: '敏捷研发冲刺周排期',
    content: `周一：梳理新版本核心业务需求，对齐原型细节与后端接口协议，组织研发评审会。
周二：搭建数据模型表结构与本地迁移，实现用户鉴权与会话缓存模块。
周三：联调第三方云存储与大文件分片上传功能，编写接口单元测试用例。
周四：前端完成看板视图与日历网格拖拽联动，修复边缘偶发渲染卡顿问题。
周五：全量集成测试与预发布验证，编写发版更新说明并完成线上自动化部署。`,
    defaultProject: 'work',
  },
  {
    icon: BookOpen,
    name: '考研/考试周度复习计划',
    content: `周一：高数第七章微分方程考点复盘，精做历年真题大题10道并整理错题本。
周二：英语真题阅读精读2篇，整理生词与长难句结构，背诵高频写作句型。
周三：专业课数据结构树与图算法推演，手写经典遍历与最短路径代码实现。
周四：高数多元函数积分计算专项突破，限时模拟做题并自测评分。
周五：政治马原核心考点梳理，刷选择题100道并标记易混淆知识盲区。
周六：全真全真全科模拟实战模考，周日整理全周错题并查漏补缺。`,
    defaultProject: 'personal',
  },
]

export const SmartBreakdownModal: React.FC<SmartBreakdownModalProps> = ({
  isOpen,
  onClose,
  projects,
  defaultProjectId,
  onCreateInitiative,
  onBatchAddTasks,
}) => {
  const [inputText, setInputText] = useState('')
  const [baseWeek, setBaseWeek] = useState<'current' | 'next'>('next')
  const [durationScope, setDurationScope] = useState<'auto' | '1week' | '2weeks' | '1month' | '3months' | '6months'>('auto')
  const [granularity, setGranularity] = useState<'concise' | 'standard' | 'micro'>('standard')
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageCompressInfo, setImageCompressInfo] = useState<string | null>(null)
  const [isCompressingImage, setIsCompressingImage] = useState(false)
  const [selectedProjectId, setSelectedProjectId] = useState(defaultProjectId || 'personal')
  const [saveAsInitiative, setSaveAsInitiative] = useState(false)
  const [initiativeTitle, setInitiativeTitle] = useState('')
  const [isParsing, setIsParsing] = useState(false)
  const [parsedItems, setParsedItems] = useState<ParsedTaskItem[]>([])
  const [hasParsed, setHasParsed] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const { backdropProps, isClosing, requestDismiss } = useModalDismiss({ isOpen, onDismiss: onClose, enableEscape: false })

  // Sync defaultProjectId when modal opens
  useEffect(() => {
    if (!isOpen) return
    if (defaultProjectId) {
      setSelectedProjectId(defaultProjectId)
      setSaveAsInitiative(false)
    }
  }, [isOpen, defaultProjectId])

  // Keyboard Shortcuts: Esc to close, Cmd/Ctrl+Enter to parse / submit
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        if (hasParsed && parsedItems.length > 0 && !isSubmitting) {
          handleBatchSubmit()
        } else if (!hasParsed && (inputText.trim() || imagePreview) && !isParsing) {
          handleParse()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose, hasParsed, parsedItems, inputText, imagePreview, isParsing, isSubmitting])

  // 是否启用 AI 深度解析开关（支持持久化记忆）
  const [enableAI, setEnableAI] = useState(() => {
    const saved = localStorage.getItem('taskflow_use_ai_breakdown')
    return saved !== null ? saved === 'true' : true
  })

  const toggleEnableAI = () => {
    const nextVal = !enableAI
    setEnableAI(nextVal)
    localStorage.setItem('taskflow_use_ai_breakdown', String(nextVal))
  }

  // 从全局通用设置中获取通用大模型配置
  const globalApiKey = localStorage.getItem('taskflow_ai_key') || ''
  const globalBaseUrl = localStorage.getItem('taskflow_ai_base_url') || ''
  const globalModel = localStorage.getItem('taskflow_ai_model') || 'deepseek-chat'

  if (!isOpen) return null

  const processPlanImage = async (file: File) => {
    if (!file || !file.type.startsWith('image/')) return
    setIsCompressingImage(true)
    setParseError(null)
    try {
      const res = await compressImageFile(file, {
        maxWidth: 1280,
        maxHeight: 1280,
        quality: 0.82,
        mimeType: 'image/jpeg',
      })
      setImagePreview(res.dataUrl)
      setImageCompressInfo(
        `${formatByteSize(res.originalBytes)} → ${formatByteSize(res.compressedBytes)} (-${res.savedPercent}%)`
      )
    } catch (err: any) {
      setParseError(err?.message || '图片压缩处理失败，请重试')
    } finally {
      setIsCompressingImage(false)
    }
  }

  // 执行智能拆解
  const handleParse = async () => {
    const trimmed = inputText.trim()
    if (!trimmed && !imagePreview) return
    setIsParsing(true)
    setParseError(null)

    const granularityRule =
      granularity === 'concise'
        ? '仅生成主任务，subtasks 保持为空数组 []。'
        : granularity === 'micro'
        ? '采用反拖延微步模式：每个任务拆解 3~5 个极具体子步骤，且第一步必须控制在 10~15 分钟内无痛启动。'
        : '每个任务拆解 2~4 个清晰可落地的 subtasks。'

    try {
      // 若开启 AI 且全局设置已配置 Key，则走大模型；若关闭或未配 Key 则走本地离线规则
      const effectiveKey = enableAI ? globalApiKey.trim() : ''
      const effectiveBaseUrl = enableAI ? globalBaseUrl.trim() : ''
      const effectiveModel = enableAI ? globalModel.trim() : ''

      let result: ParsedTaskItem[] = []

      if (imagePreview) {
        if (!effectiveKey) {
          setParseError('识别计划截图需要先在「设置 -> AI 模型」中配置支持视觉的多模态 API Key（如 GPT-4o / Qwen-VL / Gemini）。')
          return
        }
        const cleanUrl = (effectiveBaseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '')
        const resp = await fetch(`${cleanUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${effectiveKey}`,
          },
          body: JSON.stringify({
            model: effectiveModel || 'gpt-4o-mini',
            messages: [
              {
                role: 'system',
                content: `你是 LifeFlow 的资深多模态日程规划师。请识别图片中的课表、训练计划、甘特图或待办清单，提取为结构化 JSON：
{"tasks": [{"title": string, "due_date": "YYYY-MM-DD", "priority": "p1"|"p2"|"p3", "estimated_minutes": number, "notes": string, "subtasks": [{"title": string, "estimated_minutes": number}]}]}
粒度要求：${granularityRule} 只返回严格合法 JSON。`,
              },
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: `起始周=${baseWeek}，跨度=${durationScope}${trimmed ? `\n补充说明：${trimmed}` : ''}`,
                  },
                  {
                    type: 'image_url',
                    image_url: { url: imagePreview },
                  },
                ],
              },
            ],
            temperature: 0.2,
          }),
        })
        if (resp.ok) {
          const data = await resp.json()
          const parsed = extractJsonFromAIResponse<{ tasks?: any[] }>(
            data?.choices?.[0]?.message?.content || '{}'
          )
          if (Array.isArray(parsed?.tasks) && parsed.tasks.length > 0) {
            result = parsed.tasks.map((t: any) => ({
              ...t,
              project_id: selectedProjectId,
              engine: 'ai' as const,
            }))
          }
        }
      } else if (window.electronAPI?.smartParseTasks && granularity === 'standard') {
        result = await window.electronAPI.smartParseTasks({
          text: trimmed,
          baseWeek,
          durationScope,
          defaultProjectId: selectedProjectId,
          apiKey: effectiveKey,
          baseUrl: effectiveBaseUrl,
          model: effectiveModel,
        })
      } else {
        if (effectiveKey) {
          try {
            const resp = await fetch(`${effectiveBaseUrl || 'https://api.deepseek.com/v1'}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${effectiveKey}`,
              },
              body: JSON.stringify({
                model: effectiveModel || 'deepseek-chat',
                messages: [
                  {
                    role: 'system',
                    content: `你是 LifeFlow 的资深任务规划与时间排期专家。请将用户输入的工作、学习、训练或生活计划文本，精准拆解为可执行的结构化任务清单。

拆解准则：
1. 识别文本中的日期线索（如“周一/明天/第1周/Day 1”），结合起始基准日期合理推算 YYYY-MM-DD 格式的 due_date。
2. 每个任务必须包含：简明动词开头的 title、合理的 estimated_minutes（15~120 之间）、准确的 priority（p1 紧急核心 / p2 重要推进 / p3 常规）。
3. 拆解粒度要求：${granularityRule}
4. 严禁虚构原文完全无关的事项；若文本本身已是单日清单，保持粒度清晰不过度拆分。
5. 只返回严格合法的 JSON 对象，不要包含额外解释：
{"tasks": [{"title": string, "due_date": "YYYY-MM-DD", "priority": "p1"|"p2"|"p3", "estimated_minutes": number, "notes": string, "subtasks": [{"title": string, "estimated_minutes": number}]}]}`,
                  },
                  {
                    role: 'user',
                    content: `起始周=${baseWeek}，跨度=${durationScope}：\n${trimmed}`,
                  },
                ],
                temperature: 0.2,
              }),
            })
            if (resp.ok) {
              const data = await resp.json()
              const raw = data?.choices?.[0]?.message?.content || '{}'
              const parsed = extractJsonFromAIResponse<{ tasks?: any[] }>(raw)
              if (Array.isArray(parsed?.tasks) && parsed.tasks.length > 0) {
                result = parsed.tasks.map((t: any) => ({
                  ...t,
                  project_id: selectedProjectId,
                  engine: 'ai' as const,
                }))
              }
            }
          } catch (aiErr) {
            console.warn('Web AI smart parse failed, falling back to local heuristic parser:', aiErr)
          }
        }
        if (!result || result.length === 0) {
          result = smartLocalTextParser(trimmed, baseWeek, selectedProjectId, durationScope)
        }
      }

      // 粒度后处理：确保精简/微步模式在本地兜底引擎下同样生效
      if (result.length > 0) {
        if (granularity === 'concise') {
          result = result.map((r) => ({ ...r, subtasks: [] }))
        } else if (granularity === 'micro') {
          result = result.map((r) => {
            const subs = r.subtasks || []
            const hasStarter = subs.some((s) => (s.estimated_minutes || 20) <= 15)
            return {
              ...r,
              subtasks: hasStarter
                ? subs
                : [
                    {
                      id: `micro_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                      title: `破冰启动：梳理「${r.title.slice(0, 12)}」第一步所需资源`,
                      completed: false,
                      estimated_minutes: 10,
                    },
                    ...subs,
                  ],
            }
          })
        }
      }

      if (!result || result.length === 0) {
        setParseError('未从输入文本中解析出明确的任务项。请检查内容是否包含周次/日期/具体待办，或尝试使用预设范例。')
        return
      }

      const formatted = result.map((item, idx) => ({
        ...item,
        id: `parsed_${Date.now()}_${idx}`,
        selected: true,
      }))

      setParsedItems(formatted)
      setHasParsed(true)
      const isTargetingInitiative = projects.some(
        (p) => p.id === selectedProjectId && p.kind === 'initiative'
      )
      if (!isTargetingInitiative && onCreateInitiative && formatted.length >= 2) {
        const firstLine = (inputText.trim().split('\n')[0] || '智能拆解专项').slice(0, 24)
        setInitiativeTitle(firstLine)
        setSaveAsInitiative(true)
      } else {
        setSaveAsInitiative(false)
      }
      if (formatted.length > 0) {
        setExpandedIndex(0)
      }
    } catch (err: any) {
      console.error('Smart parse error:', err)
      setParseError(
        err?.message || '智能拆解遇到异常，请检查 AI 配置（API Key / Base URL）或网络连接，或关闭 AI 深度解析使用内置离线规则。'
      )
    } finally {
      setIsParsing(false)
    }
  }

  // 批量入表保存
  const handleBatchSubmit = async () => {
    const selectedTasks = parsedItems.filter((item) => item.selected !== false)
    if (selectedTasks.length === 0) return

    setIsSubmitting(true)
    try {
      let targetProjectIdOverride: string | undefined
      if (saveAsInitiative && onCreateInitiative && initiativeTitle.trim()) {
        const created = onCreateInitiative(initiativeTitle.trim())
        targetProjectIdOverride = created.id
      }

      const tasksToCreate: Partial<Task>[] = selectedTasks.map((item) => ({
        title: item.title,
        notes: item.notes || '',
        priority: item.priority || 'p2',
        project_id: targetProjectIdOverride || item.project_id || selectedProjectId,
        estimated_minutes: item.estimated_minutes || 30,
        due_date: item.due_date,
        is_today: item.is_today ?? false,
        status: 'todo',
        subtasks: (item.subtasks || []).map((st, sIdx) => ({
          id: `st_${Date.now()}_${sIdx}_${Math.random().toString(36).slice(2, 6)}`,
          title: st.title,
          completed: false,
          estimated_minutes: st.estimated_minutes || 15,
        })),
      }))

      await onBatchAddTasks(tasksToCreate)

      // 释放礼花特效
      try {
        confetti({
          particleCount: 60,
          spread: 70,
          origin: { y: 0.6 },
        })
      } catch {}

      onClose()
      // 重置状态
      setInputText('')
      setParsedItems([])
      setHasParsed(false)
    } catch (err) {
      console.error('Batch add tasks error:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const selectedCount = parsedItems.filter((i) => i.selected !== false).length
  const totalSubtasksCount = parsedItems.reduce(
    (acc, curr) => acc + (curr.subtasks?.length || 0),
    0
  )
  const totalEstimatedMinutes = parsedItems.reduce(
    (acc, curr) => acc + (curr.estimated_minutes || 0),
    0
  )
  const sortedDates = parsedItems
    .map((i) => i.due_date)
    .filter(Boolean)
    .sort() as string[]
  const dateRangeStr =
    sortedDates.length > 0
      ? sortedDates[0] === sortedDates[sortedDates.length - 1]
        ? sortedDates[0]
        : `${sortedDates[0]} ~ ${sortedDates[sortedDates.length - 1]}`
      : ''

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-2xl ytm-modal rounded-3xl overflow-hidden text-slate-900 dark:text-white flex flex-col max-h-[86vh] ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0 bg-black/[0.02] dark:bg-white/[0.02]">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-slate-900 dark:text-white">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-1.5">
                <span>文本智能拆解与排期入表</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-emerald-500 dark:text-emerald-400 font-mono font-medium">
                  AI + 规则双引擎
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                粘贴长篇计划、排期表或健身方案，自动识别星期日期并拆解为可执行待办与子步骤
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Quick Preset Buttons */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-zinc-400 font-medium">
              <span>快速填入示例体验:</span>
              {inputText && (
                <button
                  type="button"
                  onClick={() => setInputText('')}
                  className="text-slate-400 hover:text-rose-500 transition-colors"
                >
                  清空输入
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PRESET_EXAMPLES.map((ex, idx) => {
                const Icon = ex.icon
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setInputText(ex.content)
                      setSelectedProjectId(ex.defaultProject)
                    }}
                    className="ytm-chip flex items-center justify-center space-x-1.5 px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer min-w-0"
                    title={ex.name}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ex.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Driver Engine Status & AI Toggle */}
          <div className="flex items-center justify-between px-1 text-xs">
            <div className="flex items-center space-x-2">
              <span className="text-slate-400 dark:text-zinc-400 font-medium">驱动模式:</span>
              {enableAI ? (
                globalApiKey.trim() ? (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium border border-emerald-500/20">
                    <Bot className="w-3.5 h-3.5 text-emerald-400" />
                    <span>AI 大模型深度语义解析 ({globalModel})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium border border-amber-500/20">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>已启用 AI，但全局未配 Key (自动降级为本地规则)</span>
                  </span>
                )
              ) : (
                <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-600 dark:text-sky-400 font-medium border border-sky-500/20">
                  <Zap className="w-3.5 h-3.5 text-sky-400" />
                  <span>本地启发式规则引擎 (离线·免Key·极速)</span>
                </span>
              )}
            </div>

            <div className="flex items-center space-x-3">
              <label className="flex items-center space-x-1.5 cursor-pointer select-none">
                <span className="text-slate-600 dark:text-zinc-300 font-medium text-xs">
                  启用 AI 转化
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enableAI}
                  onClick={toggleEnableAI}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    enableAI ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/20'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                      enableAI ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </label>
            </div>
          </div>

          {/* Text + Multimodal Screenshot Input Area */}
          <div className="space-y-2">
            <div className="relative">
              <textarea
                rows={hasParsed ? 3 : 5}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value)
                  if (parseError) setParseError(null)
                }}
                onPaste={(e) => {
                  const items = e.clipboardData?.items
                  if (!items) return
                  for (let i = 0; i < items.length; i++) {
                    if (items[i].type.startsWith('image/')) {
                      const file = items[i].getAsFile()
                      if (file) {
                        e.preventDefault()
                        processPlanImage(file)
                      }
                      break
                    }
                  }
                }}
                placeholder="在此粘贴包含多天排期、周度计划、训练安排或待办清单的文本（也支持直接 ⌘V 粘贴课表/计划截图）...&#10;系统将自动提取每天主题、安排具体日期、预估用时并智能拆解子任务动作！"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40 transition-all font-sans leading-relaxed"
              />

              <label
                className="absolute right-2.5 bottom-2.5 px-2.5 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.09] hover:bg-black/[0.10] dark:hover:bg-white/[0.16] text-[11px] font-medium text-slate-600 dark:text-zinc-300 flex items-center space-x-1 cursor-pointer transition-colors"
                title="上传计划表/课表截图（自动压缩）"
              >
                <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                <span>{isCompressingImage ? '压缩中...' : '上传截图'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.value = ''
                    if (f) processPlanImage(f)
                  }}
                />
              </label>
            </div>

            {imagePreview && (
              <div className="p-2.5 rounded-2xl ytm-surface flex items-center justify-between gap-3">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <img
                    src={imagePreview}
                    alt="计划截图预览"
                    className="w-12 h-12 rounded-xl object-cover border border-black/10 dark:border-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-800 dark:text-zinc-200 truncate">
                      已附加计划截图（多模态识别）
                    </div>
                    {imageCompressInfo && (
                      <div className="text-[10px] font-mono text-emerald-500">
                        已自动压缩: {imageCompressInfo}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(null)
                    setImageCompressInfo(null)
                  }}
                  className="p-1.5 rounded-full hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                  title="移除截图"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Parse Error Notification Banner */}
          {parseError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-start justify-between space-x-2 text-xs text-rose-700 dark:text-rose-300 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-start space-x-2 min-w-0">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <p className="font-semibold">{parseError}</p>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    提示：可尝试在右上角关闭「AI 深度解析」使用本地极速离线规则，或在设置中检查 API Key 与 Base URL。
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setParseError(null)}
                className="p-1 rounded-full text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 hover:bg-rose-500/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Parse Options Grid (Aligned Columns, Zero Orphan Wrapping) */}
          <div className="pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {/* Project selector */}
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium flex items-center space-x-1">
                <Folder className="w-3 h-3" />
                <span>归属项目</span>
              </div>
              <CustomSelect
                size="sm"
                className="w-full"
                value={selectedProjectId}
                onChange={(v) => setSelectedProjectId(String(v))}
                options={(projects || []).map((p) => ({
                  value: p.id,
                  label: p.name,
                  color: p.color,
                }))}
              />
            </div>

            {/* Target week selector */}
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium flex items-center space-x-1">
                <Calendar className="w-3 h-3" />
                <span>排期基准</span>
              </div>
              <CustomSelect
                size="sm"
                className="w-full"
                value={baseWeek}
                onChange={(v) => setBaseWeek(v as 'current' | 'next')}
                options={[
                  { value: 'next', label: '下周起排' },
                  { value: 'current', label: '本周起排' },
                ]}
              />
            </div>

            {/* Duration scope selector */}
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium flex items-center space-x-1">
                <Clock className="w-3 h-3" />
                <span>周期跨度</span>
              </div>
              <CustomSelect
                size="sm"
                className="w-full"
                value={durationScope}
                onChange={(v) => setDurationScope(v as any)}
                options={[
                  { value: 'auto', label: '智能识别' },
                  { value: '1week', label: '单周 (7天)' },
                  { value: '2weeks', label: '双周冲刺' },
                  { value: '1month', label: '月度 (4周)' },
                  { value: '3months', label: '季度 (12周)' },
                  { value: '6months', label: '半年 (24周)' },
                ]}
              />
            </div>

            {/* Granularity selector */}
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium flex items-center space-x-1">
                <Sliders className="w-3 h-3" />
                <span>拆解粒度</span>
              </div>
              <CustomSelect
                size="sm"
                className="w-full"
                value={granularity}
                onChange={(v) => setGranularity(v as 'concise' | 'standard' | 'micro')}
                options={[
                  { value: 'concise', label: '精简（仅主任务）' },
                  { value: 'standard', label: '标准（主+子步骤）' },
                  { value: 'micro', label: '微步破冰（10m起步）' },
                ]}
              />
            </div>
          </div>

          {/* Parsed Tasks List Preview */}
          {hasParsed && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200">
                    拆解预览 (勾选需入表的项目)
                  </span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 font-medium">
                    共 {parsedItems.length} 项主任务{dateRangeStr ? ` · 跨度: ${dateRangeStr}` : ''} · {totalSubtasksCount} 个子步骤 · 预计总投入 {formatDuration(totalEstimatedMinutes, true)}
                  </span>
                </div>

                <div className="flex items-center space-x-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const allSelected = parsedItems.every((i) => i.selected !== false)
                      setParsedItems((prev) =>
                        prev.map((item) => ({ ...item, selected: !allSelected }))
                      )
                    }}
                    className="text-slate-600 dark:text-zinc-300 hover:underline font-medium text-[11px]"
                  >
                    {parsedItems.every((i) => i.selected !== false) ? '取消全选' : '全选'}
                  </button>
                </div>
              </div>

              {/* Tasks Cards */}
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                {parsedItems.map((item, idx) => {
                  const isExpanded = expandedIndex === idx
                  return (
                    <div
                      key={item.id || idx}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        item.selected !== false
                          ? 'ytm-surface'
                          : 'bg-black/[0.015] dark:bg-white/[0.02] border-black/[0.04] dark:border-white/[0.05] opacity-60'
                      }`}
                    >
                      {/* Top Row: Checkbox, Date, Title, Minutes */}
                      <div className="flex items-center space-x-2.5">
                        <input
                          type="checkbox"
                          checked={item.selected !== false}
                          onChange={(e) => {
                            const checked = e.target.checked
                            setParsedItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, selected: checked } : it))
                            )
                          }}
                          className="w-4 h-4 rounded accent-emerald-500 border-slate-300 dark:border-white/20 cursor-pointer"
                        />

                        {/* Date badge */}
                        <div className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-mono font-medium shrink-0">
                          <Calendar className="w-3 h-3" />
                          <span>{item.due_date}</span>
                        </div>

                        {/* Engine tag */}
                        {item.engine === 'ai' ? (
                          <div className="flex items-center space-x-0.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 text-[10px] font-mono font-medium shrink-0">
                            <Bot className="w-3 h-3" />
                            <span>AI拆解</span>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-0.5 px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-500 dark:text-sky-400 text-[10px] font-mono font-medium shrink-0">
                            <Zap className="w-3 h-3" />
                            <span>规则拆解</span>
                          </div>
                        )}

                        {/* Title Input */}
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => {
                            const val = e.target.value
                            setParsedItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, title: val } : it))
                            )
                          }}
                          className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.06] focus:bg-black/[0.04] dark:focus:bg-white/[0.06] text-xs font-semibold text-slate-800 dark:text-white focus:outline-none transition-colors"
                        />

                        {/* Estimated Minutes */}
                        <div className="flex items-center space-x-1 text-slate-500 dark:text-zinc-400 font-mono text-[11px] shrink-0">
                          <Clock className="w-3 h-3 text-amber-400" />
                          <span>{item.estimated_minutes}m</span>
                        </div>

                        {/* Expand Subtasks Button */}
                        {item.subtasks && item.subtasks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandedIndex(isExpanded ? null : idx)}
                            className="p-1 rounded-full hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
                            title="展开/折叠子任务明细"
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      {/* Subtasks Accordion Content */}
                      {isExpanded && item.subtasks && item.subtasks.length > 0 && (
                        <div className="mt-2.5 pt-2.5 border-t border-black/[0.05] dark:border-white/[0.06] space-y-1.5 pl-6">
                          <div className="text-[10px] text-slate-400 dark:text-zinc-400 font-medium flex items-center justify-between">
                            <span>子任务拆解步骤 ({item.subtasks.length} 项):</span>
                            {item.notes && <span className="text-slate-400 dark:text-zinc-500 truncate max-w-[280px]">说明: {item.notes}</span>}
                          </div>
                          <div className="space-y-1">
                            {item.subtasks.map((st, sIdx) => (
                              <div
                                key={sIdx}
                                className="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06]"
                              >
                                <div className="flex items-center space-x-1.5 min-w-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                                  <span className="truncate text-slate-700 dark:text-zinc-300 font-medium">
                                    {st.title}
                                  </span>
                                </div>
                                <span className="text-[10px] text-slate-400 dark:text-zinc-500 font-mono shrink-0 ml-2">
                                  {st.estimated_minutes || 15} 分钟
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0 bg-black/[0.02] dark:bg-white/[0.02]">
          <div className="text-xs text-slate-400 dark:text-zinc-400 flex items-center flex-wrap gap-2">
            {hasParsed ? (
              <>
                <span>
                  已勾选 <strong className="text-emerald-400 font-semibold">{selectedCount}</strong> / {parsedItems.length} 项
                </span>
                {onCreateInitiative && !projects.some((p) => p.id === selectedProjectId && p.kind === 'initiative') && (
                  <label className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAsInitiative}
                      onChange={(e) => setSaveAsInitiative(e.target.checked)}
                      className="w-3.5 h-3.5 rounded accent-emerald-500 cursor-pointer"
                    />
                    <span className="font-medium">打包为专项追踪进度</span>
                    {saveAsInitiative && (
                      <input
                        type="text"
                        value={initiativeTitle}
                        onChange={(e) => setInitiativeTitle(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="专项名称"
                        className="ml-1 w-28 px-1.5 py-0.5 rounded bg-white/80 dark:bg-black/30 text-[11px] text-slate-800 dark:text-white focus:outline-none"
                      />
                    )}
                  </label>
                )}
              </>
            ) : (
              <span>点击「开始智能拆解」预览任务明细与排期</span>
            )}
          </div>

          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="ytm-pill-btn px-4 py-2 text-xs transition-colors cursor-pointer"
            >
              取消
            </button>

            <button
              type="button"
              onClick={handleParse}
              disabled={isParsing || (!inputText.trim() && !imagePreview)}
              className={`${
                hasParsed ? 'ytm-pill-btn px-4 py-2 font-semibold' : 'ytm-cta-primary px-5 py-2'
              } text-xs flex items-center space-x-1.5 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer`}
            >
              {isParsing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>正在解析...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{hasParsed ? '重新拆解' : '开始智能拆解'}</span>
                  {!hasParsed && <span className="text-[10px] opacity-70 font-mono ml-0.5">(⌘↵)</span>}
                </>
              )}
            </button>

            {hasParsed && (
              <button
                type="button"
                onClick={handleBatchSubmit}
                disabled={isSubmitting || selectedCount === 0}
                className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>正在批量入表...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>一键批量生成 ({selectedCount} 项)</span>
                    <span className="text-[10px] opacity-70 font-mono ml-0.5">(⌘↵)</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
