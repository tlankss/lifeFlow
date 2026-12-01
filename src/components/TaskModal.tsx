import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { X, Calendar, Clock, Inbox, Sun, Folder, Plus, Trash2, Check, ListTodo, MessageSquare, Sparkles, Loader2, Settings, ArrowRight, AlertCircle } from 'lucide-react'
import { Task, Project, SubTask } from '../types'
import { DurationPicker, formatDuration } from './DurationPicker'
import { DatePicker } from './DatePicker'
import { useModalDismiss } from '../hooks/useModalDismiss'
import { extractJsonFromAIResponse } from '../services/taskAI'
import { parseQuickTaskInput } from '../lib/quickCaptureParser'

interface TaskModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (taskData: Partial<Task>) => void
  editingTask?: Task | null
  projects: Project[]
  defaultIsToday?: boolean
  defaultDueDate?: string
  defaultProjectId?: string
  defaultSectionName?: string
  onOpenAISettings?: () => void
  onOpenSmartBreakdown?: () => void
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTask,
  projects,
  defaultIsToday = false,
  defaultDueDate,
  defaultProjectId = 'work',
  defaultSectionName,
  onOpenAISettings,
  onOpenSmartBreakdown,
}) => {
  const [title, setTitle] = useState('')
  const [titleError, setTitleError] = useState(false)
  const titleInputRef = useRef<HTMLInputElement>(null)
  const [notes, setNotes] = useState('')
  const [priority, setPriority] = useState<Task['priority']>('p2')
  const [projectId, setProjectId] = useState(defaultProjectId)
  const [sectionName, setSectionName] = useState<string>('')
  const [estimatedMinutes, setEstimatedMinutes] = useState(30)
  const [targetLocation, setTargetLocation] = useState<'inbox' | 'today' | 'date'>('inbox')
  const [dueDate, setDueDate] = useState(new Date().toISOString().split('T')[0])
  const [subtasks, setSubtasks] = useState<SubTask[]>([])
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [newSubtaskMinutes, setNewSubtaskMinutes] = useState(15)
  const [isSubtasksExpanded, setIsSubtasksExpanded] = useState(false)
  const [expandedNoteSubtaskId, setExpandedNoteSubtaskId] = useState<string | null>(null)
  const [isAIBreakingDown, setIsAIBreakingDown] = useState(false)
  const [pendingAISubtasks, setPendingAISubtasks] = useState<SubTask[] | null>(null)
  const [aiBreakdownError, setAiBreakdownError] = useState<string | null>(null)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  // Date Presets Calculation
  const todayObj = new Date()
  const todayStr = todayObj.toISOString().split('T')[0]

  const tomorrowObj = new Date()
  tomorrowObj.setDate(todayObj.getDate() + 1)
  const tomorrowStr = tomorrowObj.toISOString().split('T')[0]

  const nextMonObj = new Date()
  const dayOfWeek = todayObj.getDay()
  const daysUntilNextMon = dayOfWeek === 0 ? 1 : 8 - dayOfWeek
  nextMonObj.setDate(todayObj.getDate() + daysUntilNextMon)
  const nextMondayStr = nextMonObj.toISOString().split('T')[0]

  // Check if user has unsaved edits (Protect User's Work)
  const isDirty = useMemo(() => {
    if (editingTask) {
      const origLoc = editingTask.is_today ? 'today' : editingTask.due_date ? 'date' : 'inbox'
      const origDue = editingTask.due_date || todayStr
      return (
        title !== editingTask.title ||
        notes !== (editingTask.notes || '') ||
        priority !== editingTask.priority ||
        projectId !== (editingTask.project_id || 'work') ||
        estimatedMinutes !== (editingTask.estimated_minutes || 30) ||
        targetLocation !== origLoc ||
        (targetLocation === 'date' && dueDate !== origDue) ||
        JSON.stringify(subtasks) !== JSON.stringify(editingTask.subtasks || [])
      )
    }
    return Boolean(title.trim() || notes.trim() || subtasks.length > 0 || newSubtaskTitle.trim())
  }, [editingTask, title, notes, priority, projectId, estimatedMinutes, targetLocation, dueDate, subtasks, newSubtaskTitle, todayStr])

  const handleRequestClose = useCallback(() => {
    if (showDiscardConfirm) {
      setShowDiscardConfirm(false)
      onClose()
      return
    }
    if (isDirty) {
      setShowDiscardConfirm(true)
      return
    }
    onClose()
  }, [isDirty, showDiscardConfirm, onClose])

  const { backdropProps, isClosing } = useModalDismiss({
    isOpen,
    onDismiss: handleRequestClose,
    exitDurationMs: isDirty ? 0 : 180,
  })

  // Cmd/Ctrl+Enter to save
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault()
        formRef.current?.requestSubmit()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  useEffect(() => {
    setTitleError(false)
    setShowDiscardConfirm(false)
    setPendingAISubtasks(null)
    setAiBreakdownError(null)
    if (editingTask) {
      setTitle(editingTask.title)
      setNotes(editingTask.notes || '')
      setPriority(editingTask.priority)
      setProjectId(editingTask.project_id || 'work')
      setSectionName(editingTask.section_name || '')
      setEstimatedMinutes(editingTask.estimated_minutes || 30)
      setTargetLocation(editingTask.is_today ? 'today' : editingTask.due_date ? 'date' : 'inbox')
      setDueDate(editingTask.due_date || todayStr)
      setSubtasks(editingTask.subtasks ? [...editingTask.subtasks] : [])
    } else {
      setTitle('')
      setNotes('')
      setPriority('p2')
      setProjectId(defaultProjectId || 'work')
      setSectionName(defaultSectionName || '')
      setEstimatedMinutes(30)
      setSubtasks([])
      setNewSubtaskTitle('')
      setNewSubtaskMinutes(15)

      if (defaultDueDate) {
        setTargetLocation('date')
        setDueDate(defaultDueDate)
      } else if (defaultIsToday) {
        setTargetLocation('today')
        setDueDate(todayStr)
      } else {
        setTargetLocation('inbox')
        setDueDate(todayStr)
      }
    }
  }, [editingTask, isOpen, defaultIsToday, defaultDueDate, defaultProjectId, todayStr])

  const liveParsedPreview = useMemo(() => {
    if (editingTask || !title.trim()) return null
    const parsed = parseQuickTaskInput(title)
    const hasHint =
      parsed.cleanTitle !== title.trim() &&
      (parsed.dueDate || parsed.isToday || parsed.priority !== 'p2' || parsed.estimatedMinutes !== 30)
    return hasHint ? parsed : null
  }, [title, editingTask])

  if (!isOpen) return null

  const handleAddSubtask = () => {
    const text = newSubtaskTitle.trim()
    if (!text) return
    const newSt: SubTask = {
      id: 'st_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      title: text,
      completed: false,
      estimated_minutes: newSubtaskMinutes,
    }
    setSubtasks((prev) => [...prev, newSt])
    setNewSubtaskTitle('')
  }

  const handleToggleSubtask = (stId: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === stId ? { ...s, completed: !s.completed } : s))
    )
  }

  const handleUpdateSubtaskTitle = (stId: string, newTitle: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === stId ? { ...s, title: newTitle } : s))
    )
  }

  const handleUpdateSubtaskMinutes = (stId: string, minutes: number) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === stId ? { ...s, estimated_minutes: minutes } : s))
    )
  }

  const handleUpdateSubtaskNotes = (stId: string, notes: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === stId ? { ...s, notes } : s))
    )
  }

  // 完成多子任务后，可以总结出备注写入主任务说明（作为AI总结数据源）
  const handleSummarizeSubtasks = () => {
    const completed = subtasks.filter((s) => s.completed)
    const itemsToSummarize = completed.length > 0 ? completed : subtasks
    if (itemsToSummarize.length === 0) return

    const summaryLines = itemsToSummarize.map((s, idx) => {
      const notePart = s.notes && s.notes.trim() ? ` — 成果: ${s.notes.trim()}` : ''
      return `• 【步骤${idx + 1}】${s.title}${s.completed ? ' (已完成)' : ''}${notePart}`
    })

    const summaryBlock = `\n\n📌 **子步骤成果总结 (${completed.length}/${subtasks.length}已完成)**：\n` + summaryLines.join('\n')
    setNotes((prev) => (prev ? prev.trim() + summaryBlock : summaryBlock.trim()))
  }

  // AI 智能规划与子任务拆解
  const handleAIBreakdownTask = async () => {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) return
    setIsAIBreakingDown(true)
    setAiBreakdownError(null)
    setPendingAISubtasks(null)

    try {
      const apiKey = localStorage.getItem('taskflow_ai_key') || ''
      const baseUrl = localStorage.getItem('taskflow_ai_base_url') || ''
      const model = localStorage.getItem('taskflow_ai_model') || ''
      let result: { title: string; estimated_minutes: number }[] = []

      if (window.electronAPI?.aiBreakdownTask) {
        result = await window.electronAPI.aiBreakdownTask({
          title: trimmedTitle,
          notes: notes.trim(),
          apiKey,
          baseUrl,
          model,
        })
      } else {
        // 浏览器环境：若已配置 AI Key，优先走大模型结构化拆解，失败时自动降级本地启发式规则
        if (apiKey || (baseUrl && (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1')))) {
          try {
            const cleanUrl = (baseUrl || 'https://api.deepseek.com/v1').replace(/\/+$/, '')
            const resp = await fetch(`${cleanUrl}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
              },
              body: JSON.stringify({
                model: model || 'deepseek-chat',
                messages: [
                  {
                    role: 'system',
                    content: `你是反拖延任务拆解教练。请将用户的单个任务拆解为 3~5 个顺序推进、可直接执行的子步骤（第一步控制在 10~15 分钟内破冰启动，其余每步 15~45 分钟）。只返回严格 JSON：{"steps": [{"title": string, "estimated_minutes": number}]}`,
                  },
                  {
                    role: 'user',
                    content: `任务标题：${trimmedTitle}\n补充说明：${notes.trim() || '无'}`,
                  },
                ],
                temperature: 0.25,
              }),
            })
            if (resp.ok) {
              const data = await resp.json()
              const parsed = extractJsonFromAIResponse<{ steps?: { title: string; estimated_minutes: number }[] }>(
                data?.choices?.[0]?.message?.content || ''
              )
              if (Array.isArray(parsed?.steps) && parsed.steps.length > 0) {
                result = parsed.steps.map((s) => ({
                  title: String(s.title || '').trim(),
                  estimated_minutes: Math.max(5, Math.min(120, Number(s.estimated_minutes) || 20)),
                }))
              }
            }
          } catch {
            // fallback to local heuristic below
          }
        }
        // Fallback for browser environment without AI key or offline
        if (result.length === 0) {
          const text = `${trimmedTitle} ${notes || ''}`.toLowerCase()
        if (/(代码|开发|编程|接口|架构|重构|前端|后端|api|bug|上线|部署|优化|feature)/i.test(text)) {
          result = [
            { title: '梳理技术方案与设计核心接口规范', estimated_minutes: 25 },
            { title: '搭建基础代码结构与实现核心业务逻辑', estimated_minutes: 45 },
            { title: '编写边界测试用例与异常场景验证', estimated_minutes: 30 },
            { title: 'Code Review 与部署联调上线', estimated_minutes: 20 },
          ]
        } else if (/(文档|方案|需求|报告|总结|调研|立项|规划|prd)/i.test(text)) {
          result = [
            { title: '收集整理背景资料与核心诉求边界', estimated_minutes: 25 },
            { title: '拟定文档核心逻辑骨架与各章节大纲', estimated_minutes: 20 },
            { title: '撰写主体详细内容与关键数据图表论证', estimated_minutes: 45 },
            { title: '通篇润色排版与关键干系人对齐确认', estimated_minutes: 20 },
          ]
        } else if (/(会议|沟通|同步|汇报|对齐|讨论|周会)/i.test(text)) {
          result = [
            { title: '拟定会议议程与关键议题讨论清单', estimated_minutes: 15 },
            { title: '准备汇报演示文稿与核心支撑材料', estimated_minutes: 30 },
            { title: '组织召开会议并推动形成结论共识', estimated_minutes: 45 },
            { title: '梳理会议纪要并同步待办 Action Items', estimated_minutes: 15 },
          ]
        } else if (/(学习|阅读|读书|研究|复习|课程|考试|看书)/i.test(text)) {
          result = [
            { title: '通读全貌框架，标记核心概念与难点', estimated_minutes: 30 },
            { title: '精读重点章节并记录关键思考笔记', estimated_minutes: 45 },
            { title: '结合案例实操推演与知识点自测', estimated_minutes: 30 },
            { title: '梳理思维导图与形成个人实践心得', estimated_minutes: 25 },
          ]
        } else if (/(设计|ui|ux|原型|交互|视觉|海报)/i.test(text)) {
          result = [
            { title: '收集优秀参考案例与明确设计风格', estimated_minutes: 25 },
            { title: '绘制低保真线框图与梳理交互流转', estimated_minutes: 35 },
            { title: '产出高保真视觉稿与交互状态细节', estimated_minutes: 50 },
            { title: '组件规范整理与切图资源交付走查', estimated_minutes: 20 },
          ]
        } else {
          result = [
            { title: '明确核心目标与验收标准', estimated_minutes: 15 },
            { title: '准备执行所需资源与前置依赖', estimated_minutes: 20 },
            { title: '核心阶段攻坚与实质成果推进', estimated_minutes: 45 },
            { title: '复盘自查验收与交付成果归档', estimated_minutes: 20 },
          ]
        }
        }
      }

      if (result && result.length > 0) {
        const generatedSubtasks: SubTask[] = result.map((item, idx) => ({
          id: 'st_ai_' + Date.now() + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
          title: item.title,
          completed: false,
          estimated_minutes: item.estimated_minutes,
        }))

        if (subtasks.length > 0) {
          setPendingAISubtasks(generatedSubtasks)
        } else {
          setSubtasks(generatedSubtasks)
        }
      } else {
        setAiBreakdownError('未能生成有效子步骤，请补充任务描述后重试。')
      }
    } catch (err: any) {
      console.error('AI breakdown error:', err)
      setAiBreakdownError(err?.message || 'AI 规划拆解失败，请检查网络连接或 AI 模型配置后重试。')
    } finally {
      setIsAIBreakingDown(false)
    }
  }

  const handleDeleteSubtask = (stId: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== stId))
  }

  const subtasksTotalMinutes = subtasks.reduce(
    (acc, s) => acc + (s.estimated_minutes || 15),
    0
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const finalTitle = title.trim()
    if (!finalTitle) {
      setTitleError(true)
      titleInputRef.current?.focus()
      return
    }

    const isToday = targetLocation === 'today'
    const finalDueDate =
      targetLocation === 'date' ? dueDate : targetLocation === 'today' ? todayStr : ''

    // 如果有子任务，主任务用时直接使用子任务用时合集
    const finalCalculatedMinutes =
      subtasks.length > 0 ? subtasksTotalMinutes : (estimatedMinutes || 30)

    onSave({
      title: finalTitle,
      notes: notes.trim(),
      priority,
      project_id: projectId,
      section_name: sectionName || undefined,
      estimated_minutes: finalCalculatedMinutes,
      is_today: isToday,
      due_date: finalDueDate,
      status: editingTask ? editingTask.status : 'todo',
      subtasks,
    })
    onClose()
  }

  const completedSubtasksCount = subtasks.filter((s) => s.completed).length

  const handleApplyLiveParsed = () => {
    if (!liveParsedPreview) return
    setTitle(liveParsedPreview.cleanTitle)
    setPriority(liveParsedPreview.priority)
    setEstimatedMinutes(liveParsedPreview.estimatedMinutes)
    if (liveParsedPreview.isToday) {
      setTargetLocation('today')
    } else if (liveParsedPreview.dueDate) {
      setTargetLocation('date')
      setDueDate(liveParsedPreview.dueDate)
    }
  }

  return (
    <div
      {...backdropProps}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag ${
        isClosing ? 'animate-apple-fade-out' : 'animate-apple-fade-in'
      }`}
    >
      <div
        className={`w-full max-w-xl ytm-modal rounded-3xl overflow-hidden text-slate-900 dark:text-white flex flex-col max-h-[90vh] ${
          isClosing ? 'animate-apple-spring-out' : 'animate-apple-spring-in'
        }`}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between shrink-0 bg-black/[0.02] dark:bg-white/[0.02]">
          <div className="flex items-center space-x-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingTask ? '编辑任务' : '新建任务'}
            </h2>
            {subtasks.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-500/10 text-emerald-500 font-mono font-semibold">
                {completedSubtasksCount}/{subtasks.length} 步骤
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1.5">
            {!editingTask && onOpenSmartBreakdown && (
              <button
                type="button"
                onClick={() => {
                  onClose()
                  onOpenSmartBreakdown()
                }}
                className="ytm-pill-btn px-2.5 py-1 text-[11px] font-semibold flex items-center space-x-1 cursor-pointer"
                title="粘贴长文计划或课表截图，一键批量拆解入表"
              >
                <Sparkles className="w-3 h-3 text-emerald-400" />
                <span>长文/截图拆解</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="关闭弹窗"
              className="p-1.5 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Unsaved Changes Guard Banner */}
        {showDiscardConfirm && (
          <div className="px-5 py-2.5 bg-amber-500/12 border-b border-amber-500/25 flex items-center justify-between gap-2 text-xs shrink-0 animate-in fade-in duration-150">
            <div className="flex items-center space-x-2 text-amber-700 dark:text-amber-300 font-medium">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>有未保存的更改，确定放弃吗？</span>
            </div>
            <div className="flex items-center space-x-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowDiscardConfirm(false)}
                className="px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.10] hover:bg-black/[0.10] dark:hover:bg-white/[0.16] text-slate-700 dark:text-white font-semibold cursor-pointer"
              >
                继续编辑
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDiscardConfirm(false)
                  onClose()
                }}
                className="px-2.5 py-1 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 font-semibold cursor-pointer"
              >
                放弃更改
              </button>
            </div>
          </div>
        )}

        {/* Form Body + Sticky Footer */}
        <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 space-y-3.5 overflow-y-auto flex-1">
          {/* Unified Hero Title + Notes Card (Things 3 / Linear style) */}
          <div
            className={`rounded-2xl ytm-surface transition-all overflow-hidden ${
              titleError
                ? 'border-rose-500 ring-2 ring-rose-500/20'
                : 'focus-within:border-black/20 dark:focus-within:border-white/25'
            }`}
          >
            <div className="px-3.5 pt-3 pb-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  ref={titleInputRef}
                  type="text"
                  placeholder="想做点什么？（支持快捷语法如: 明天整理周报 45m !1）"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value)
                    if (titleError && e.target.value.trim()) {
                      setTitleError(false)
                    }
                  }}
                  autoFocus
                  className="w-full bg-transparent text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none"
                />
                {titleError && (
                  <span className="text-[11px] text-rose-500 font-medium shrink-0 flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>必填</span>
                  </span>
                )}
              </div>

              {liveParsedPreview && (
                <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px]">
                  <div className="flex items-center space-x-2 text-emerald-600 dark:text-emerald-300 truncate">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span className="truncate">
                      识别到: {liveParsedPreview.isToday ? '今天' : liveParsedPreview.dueDate || '未定日期'} ·{' '}
                      {liveParsedPreview.estimatedMinutes}m · {liveParsedPreview.priority.toUpperCase()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyLiveParsed}
                    className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold text-[10px] shrink-0 cursor-pointer"
                  >
                    一键填充
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-black/[0.05] dark:border-white/[0.06] px-3.5 py-2">
              <textarea
                placeholder="补充说明、关键要点或相关链接（可选）..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full bg-transparent text-xs text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none resize-none leading-relaxed"
              />
            </div>
          </div>

          {/* Compact Subtasks Section (Collapsed cleanly when 0 subtasks) */}
          <div className="p-3 rounded-2xl ytm-surface space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setIsSubtasksExpanded((v) => !v)}
                className="flex items-center space-x-1.5 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
              >
                <ListTodo className="w-3.5 h-3.5 text-emerald-400" />
                <span>子任务步骤 ({completedSubtasksCount}/{subtasks.length})</span>
                {subtasks.length === 0 && (
                  <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500">
                    {isSubtasksExpanded ? '· 收起' : '· 点击展开手动添加'}
                  </span>
                )}
              </button>
              <div className="flex items-center space-x-1.5">
                {subtasks.length > 0 && (
                  <div className="flex items-center space-x-1.5 mr-1">
                    <div className="w-12 h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-300"
                        style={{
                          width: `${Math.round((completedSubtasksCount / subtasks.length) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-emerald-400 font-mono font-medium">
                      {Math.round((completedSubtasksCount / subtasks.length) * 100)}%
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsSubtasksExpanded(true)
                    handleAIBreakdownTask()
                  }}
                  disabled={isAIBreakingDown || !title.trim()}
                  className="ytm-pill-btn flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  title={title.trim() ? 'AI 智能规划拆解步骤与建议时间' : '请先在上方输入任务标题'}
                >
                  {isAIBreakingDown ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                      <span>拆解中...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-emerald-400" />
                      <span>AI 拆解步骤</span>
                    </>
                  )}
                </button>

                {onOpenAISettings && (
                  <button
                    type="button"
                    onClick={onOpenAISettings}
                    className="p-1 rounded-full text-slate-400 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="配置大模型 API Key / 切换模型"
                  >
                    <Settings className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* AI Breakdown Error Recovery Banner */}
            {aiBreakdownError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center space-x-2 text-rose-600 dark:text-rose-300 min-w-0">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{aiBreakdownError}</span>
                </div>
                <div className="flex items-center space-x-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleAIBreakdownTask}
                    className="px-2 py-0.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-300 font-semibold cursor-pointer"
                  >
                    重试
                  </button>
                  {onOpenAISettings && (
                    <button
                      type="button"
                      onClick={onOpenAISettings}
                      className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-white/80 font-medium cursor-pointer"
                    >
                      AI 设置
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Inline 3-Way Choice when AI Breakdown has existing subtasks (replaces window.confirm) */}
            {pendingAISubtasks && (
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center space-x-1.5 text-emerald-700 dark:text-emerald-300 font-medium">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>已生成 {pendingAISubtasks.length} 项子步骤，如何处理现有清单？</span>
                </div>
                <div className="flex items-center space-x-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSubtasks(pendingAISubtasks)
                      setPendingAISubtasks(null)
                    }}
                    className="px-2.5 py-1 rounded-full bg-emerald-500 text-white font-semibold hover:bg-emerald-600 cursor-pointer"
                  >
                    覆盖现有
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubtasks((prev) => [...prev, ...pendingAISubtasks])
                      setPendingAISubtasks(null)
                    }}
                    className="px-2.5 py-1 rounded-full bg-black/[0.06] dark:bg-white/[0.12] hover:bg-black/[0.10] dark:hover:bg-white/[0.20] text-slate-800 dark:text-white font-semibold cursor-pointer"
                  >
                    追加末尾
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingAISubtasks(null)}
                    className="px-2 py-1 rounded-full text-slate-500 dark:text-white/60 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              </div>
            )}

            {/* List of subtasks */}
            {subtasks.length > 0 && (
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {subtasks.map((st) => (
                  <div
                    key={st.id}
                    className="p-2 rounded-xl bg-black/[0.025] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.07] text-xs group space-y-1.5 transition-all"
                  >
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSubtask(st.id)}
                        className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all shrink-0 ${
                          st.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : 'border-slate-300 dark:border-white/25 hover:border-white bg-transparent'
                        }`}
                      >
                        {st.completed && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </button>

                      {/* Inline title editing */}
                      <input
                        type="text"
                        value={st.title}
                        onChange={(e) => handleUpdateSubtaskTitle(st.id, e.target.value)}
                        className={`flex-1 min-w-0 bg-transparent border-none p-0 focus:outline-none focus:ring-0 text-xs ${
                          st.completed
                            ? 'line-through text-slate-400 dark:text-zinc-500'
                            : 'text-slate-800 dark:text-zinc-200'
                        }`}
                        placeholder="子任务名称..."
                      />

                      {/* Note button */}
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedNoteSubtaskId(
                            expandedNoteSubtaskId === st.id ? null : st.id
                          )
                        }
                        className={`p-1 rounded-full transition-colors ${
                          st.notes
                            ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                            : 'text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-200 opacity-60 group-hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
                        }`}
                        title={st.notes ? '已填写成果备注 (点击编辑)' : '添加完成备注/成果心得 (作为AI总结数据源)'}
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                      </button>

                      <DurationPicker
                        value={st.estimated_minutes || 15}
                        onChange={(m) => handleUpdateSubtaskMinutes(st.id, m)}
                        size="sm"
                      />

                      <button
                        type="button"
                        onClick={() => handleDeleteSubtask(st.id)}
                        className="p-1 text-slate-400 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        title="删除此子项"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Subtask Completion Note Row */}
                    {(st.notes !== undefined || expandedNoteSubtaskId === st.id) && (
                      <div className="flex items-center space-x-1.5 pt-1.5 border-t border-black/[0.04] dark:border-white/[0.06] pl-6">
                        <span className="text-[10px] text-emerald-400 font-medium shrink-0 flex items-center space-x-0.5">
                          <Sparkles className="w-2.5 h-2.5" />
                          <span>成果备注:</span>
                        </span>
                        <input
                          type="text"
                          value={st.notes || ''}
                          onChange={(e) => handleUpdateSubtaskNotes(st.id, e.target.value)}
                          placeholder="记录该步骤的心得、产出成果或结论 (作为AI总结数据源)..."
                          className="flex-1 bg-transparent border-none p-0 focus:outline-none focus:ring-0 text-[11px] text-slate-700 dark:text-zinc-300 placeholder-slate-400 dark:placeholder-zinc-500"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Subtask Rapid Input with Modern DurationPicker */}
            {(isSubtasksExpanded || subtasks.length > 0) && (
            <div className="flex items-center space-x-1.5">
              <input
                type="text"
                placeholder="添加子步骤，按 Enter 连续拆解录入..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddSubtask()
                  }
                }}
                className="flex-1 px-3 py-1.5 rounded-full bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:border-slate-900 dark:focus:border-white/40"
              />

              <DurationPicker
                value={newSubtaskMinutes}
                onChange={setNewSubtaskMinutes}
                size="md"
                showUnitText={true}
              />

              <button
                type="button"
                onClick={handleAddSubtask}
                disabled={!newSubtaskTitle.trim()}
                className="ytm-pill-btn px-3 py-1.5 disabled:opacity-40 text-xs font-semibold flex items-center space-x-1 transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>添加</span>
              </button>
            </div>
            )}

            {/* Smart Summary of Subtask Minutes & AI Subtask Summarizer */}
            {subtasks.length > 0 && (
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 pt-2 border-t border-black/[0.05] dark:border-white/[0.06] flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <span>
                    子项累计用时: <strong className="text-slate-700 dark:text-zinc-200 font-mono">{formatDuration(subtasksTotalMinutes, true)}</strong>
                  </span>
                  <span className="text-emerald-400 flex items-center space-x-1 font-medium">
                    <Check className="w-3 h-3 stroke-[3]" />
                    <span>已自动作为主任务总用时</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSummarizeSubtasks}
                  className="ytm-pill-btn flex items-center space-x-1 px-2.5 py-1 font-medium cursor-pointer"
                  title="将子任务执行成果与备注自动提炼汇总到上方任务说明中，作为后续 AI 周报的数据源"
                >
                  <Sparkles className="w-3 h-3 text-emerald-400" />
                  <span>提炼总结到任务备注 (AI数据源)</span>
                </button>
              </div>
            )}
          </div>

          {/* Storage Target Location Switcher */}
          <div className="space-y-1.5">
            <label className="block text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">
              归属日程
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTargetLocation('inbox')}
                className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                  targetLocation === 'inbox'
                    ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black shadow-sm font-semibold'
                    : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>待整理</span>
              </button>

              <button
                type="button"
                onClick={() => setTargetLocation('today')}
                className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                  targetLocation === 'today'
                    ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black shadow-sm font-semibold'
                    : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>今天</span>
              </button>

              <button
                type="button"
                onClick={() => setTargetLocation('date')}
                className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-full border text-xs font-medium transition-all cursor-pointer ${
                  targetLocation === 'date'
                    ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black shadow-sm font-semibold'
                    : 'bg-black/[0.03] dark:bg-white/[0.04] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>指定日期</span>
              </button>
            </div>
          </div>

          {/* Date Selector Box */}
          {targetLocation === 'date' && (
            <div className="p-3.5 rounded-2xl ytm-surface space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs text-slate-800 dark:text-zinc-200 font-semibold">安排具体执行日期:</label>
                <DatePicker
                  value={dueDate}
                  onChange={setDueDate}
                  size="sm"
                  align="right"
                />
              </div>

              {/* One-Tap Quick Date Presets */}
              <div className="flex items-center space-x-2 pt-1.5 border-t border-black/[0.05] dark:border-white/[0.06]">
                <span className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">快捷预设:</span>
                <button
                  type="button"
                  onClick={() => setDueDate(todayStr)}
                  className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                    dueDate === todayStr
                      ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                  }`}
                >
                  今天 ({todayStr.slice(5)})
                </button>
                <button
                  type="button"
                  onClick={() => setDueDate(tomorrowStr)}
                  className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                    dueDate === tomorrowStr
                      ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                  }`}
                >
                  明天 ({tomorrowStr.slice(5)})
                </button>
                <button
                  type="button"
                  onClick={() => setDueDate(nextMondayStr)}
                  className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
                    dueDate === nextMondayStr
                      ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold'
                      : 'bg-black/[0.03] dark:bg-white/[0.06] border-black/[0.06] dark:border-white/[0.08] text-slate-700 dark:text-zinc-300 hover:bg-black/[0.06] dark:hover:bg-white/[0.10]'
                  }`}
                >
                  下周一 ({nextMondayStr.slice(5)})
                </button>
              </div>
            </div>
          )}

          {/* Priority & Project Pill Chips (Zero Native Select) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <label className="block text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">优先级</label>
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1.5">
                {[
                  { id: 'p1' as const, label: 'P1 紧急', dot: 'bg-rose-500' },
                  { id: 'p2' as const, label: 'P2 重要', dot: 'bg-amber-400' },
                  { id: 'p3' as const, label: 'P3 常规', dot: 'bg-sky-400' },
                  { id: 'p4' as const, label: 'P4 低优', dot: 'bg-zinc-400' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPriority(opt.id)}
                    className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center space-x-1.5 transition-all cursor-pointer ${
                      priority === opt.id
                        ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold'
                        : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-300 hover:border-black/20 dark:hover:border-white/25'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${opt.dot}`} />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-[11px] text-slate-500 dark:text-zinc-400 font-semibold">所属项目 / 专项</label>
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1.5">
                {(projects || [])
                  .filter((p) => p.status !== 'completed' || p.id === projectId)
                  .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setProjectId(p.id)
                      setSectionName('')
                    }}
                    className={`px-2.5 py-1 rounded-full border text-[11px] flex items-center space-x-1.5 transition-all cursor-pointer ${
                      projectId === p.id
                        ? 'bg-slate-900 dark:bg-white border-slate-900 dark:border-white text-white dark:text-black font-semibold'
                        : 'bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.06] dark:border-white/[0.08] text-slate-600 dark:text-zinc-300 hover:border-black/20 dark:hover:border-white/25'
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: p.color || '#10B981' }}
                    />
                    <span className="truncate max-w-[110px]">{p.name}</span>
                  </button>
                ))}
              </div>
              {(() => {
                const selectedProj = (projects || []).find((p) => p.id === projectId)
                if (!selectedProj?.sections || selectedProj.sections.length === 0) return null
                return (
                  <div className="flex items-center space-x-1.5 flex-wrap gap-y-1 pt-1">
                    <span className="text-[10px] text-slate-400 dark:text-zinc-500">阶段:</span>
                    <button
                      type="button"
                      onClick={() => setSectionName('')}
                      className={`px-2 py-0.5 rounded-full text-[10px] transition-all cursor-pointer ${
                        !sectionName
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold'
                          : 'bg-black/[0.03] dark:bg-white/[0.05] text-slate-500 dark:text-zinc-400'
                      }`}
                    >
                      不分组
                    </button>
                    {selectedProj.sections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setSectionName(sec)}
                        className={`px-2 py-0.5 rounded-full text-[10px] transition-all cursor-pointer ${
                          sectionName === sec
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold'
                            : 'bg-black/[0.03] dark:bg-white/[0.05] text-slate-500 dark:text-zinc-400'
                        }`}
                      >
                        {sec}
                      </button>
                    ))}
                  </div>
                )
              })()}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <label className="text-[11px] text-slate-500 dark:text-zinc-400 font-medium">
                主任务预估总用时
              </label>
              {subtasks.length > 0 && (
                <span className="text-[10px] text-emerald-400 font-medium flex items-center space-x-1">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>已直接按子任务合集计算</span>
                </span>
              )}
            </div>

            {subtasks.length > 0 ? (
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl ytm-surface text-xs">
                <div className="flex items-center space-x-2 text-slate-700 dark:text-zinc-200">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    子任务共 <strong>{subtasks.length}</strong> 项，自动合并累计用时:
                  </span>
                </div>
                <div className="text-sm font-bold font-mono text-emerald-400 flex items-center space-x-1 tabular-nums">
                  <span>{subtasksTotalMinutes} 分钟</span>
                  <span className="text-[10px] font-normal text-slate-400 dark:text-zinc-500">({subtasksTotalMinutes}m)</span>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-1.5 flex-wrap gap-y-1.5">
                {[15, 25, 30, 45, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setEstimatedMinutes(m)}
                    className={`px-3 py-1 rounded-full text-xs font-mono transition-all ${
                      estimatedMinutes === m
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-black font-semibold'
                        : 'bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.08] hover:border-black/20 dark:hover:border-white/25 text-slate-700 dark:text-zinc-300'
                    }`}
                  >
                    {`${m}m`}
                  </button>
                ))}

                <div className="relative inline-flex items-center">
                  <input
                    type="number"
                    min={1}
                    max={480}
                    step={1}
                    value={estimatedMinutes}
                    onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
                    className="w-20 px-2.5 py-1 pr-6 rounded-full bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs font-mono text-slate-800 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-white/40"
                    placeholder="自定义"
                  />
                  <span className="absolute right-2.5 text-[10px] text-slate-400 dark:text-zinc-500 pointer-events-none">
                    分
                  </span>
                </div>
              </div>
            )}
          </div>
          </div>

          {/* Sticky Footer Buttons */}
          <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end space-x-2 shrink-0 bg-black/[0.02] dark:bg-white/[0.02]">
            <button
              type="button"
              onClick={handleRequestClose}
              className="ytm-pill-btn px-4 py-2 text-xs font-medium cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              className="ytm-cta-primary px-5 py-2 text-xs transition-all flex items-center space-x-1"
            >
              <span>保存任务</span>
              <span className="text-[10px] opacity-70 font-mono ml-0.5">(⌘↵)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
