import React, { useState } from 'react'
import {
  X,
  Sparkles,
  BookOpen,
  FileText,
  Save,
  Check,
  Loader2,
  Quote,
  Lightbulb,
  BookMarked,
  Layers,
  Copy,
  CheckCheck,
} from 'lucide-react'
import { Book, ReadingPlan, Task } from '../../types'
import { summarizeReadingNotesWithDeepSeek } from '../../lib/readingAI'
import { useModalDismiss } from '../../hooks/useModalDismiss'

interface BookNotesModalProps {
  isOpen: boolean
  onClose: () => void
  book: Book
  plan?: ReadingPlan | null
  tasks?: Task[]
  onSaveNotes: (bookId: string, notes: string, aiSummary?: string) => void
}

export const BookNotesModal: React.FC<BookNotesModalProps> = ({
  isOpen,
  onClose,
  book,
  plan,
  tasks = [],
  onSaveNotes,
}) => {
  const [readingNotes, setReadingNotes] = useState(
    book.reading_notes || plan?.reading_notes || ''
  )
  const [aiSummary, setAiSummary] = useState(
    book.ai_summary || plan?.ai_summary || ''
  )
  const [isSummarizing, setIsSummarizing] = useState(false)
  const [copiedSummary, setCopiedSummary] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const { backdropProps } = useModalDismiss({ isOpen, onDismiss: onClose })

  if (!isOpen) return null

  // 提取与此书相关的所有已完成打卡任务的笔记
  const planTasks = tasks.filter(
    (t) =>
      t.reading_meta?.book_id === book.id ||
      (plan && t.reading_meta?.plan_id === plan.id)
  )
  const chapterNotes = planTasks
    .filter((t) => t.output_notes?.trim())
    .map((t) => ({
      chapterTitle: t.reading_meta?.chapter_title || t.title,
      notes: t.output_notes!.trim(),
    }))

  const handleGenerateAISummary = async () => {
    setIsSummarizing(true)
    try {
      const res = await summarizeReadingNotesWithDeepSeek({
        bookTitle: book.title,
        author: book.author,
        userNotes: readingNotes,
        chapterNotes,
        completedPages: plan?.completed_pages || 0,
        totalPages: book.total_pages,
      })

      const formatted = `### 📌 核心复盘精要\n${res.executive_summary}\n\n### 💬 经典金句提炼\n${res.golden_quotes
        .map((q) => `> 「${q}」`)
        .join('\n\n')}\n\n### 🚀 实践与行动启发\n${res.practical_takeaways
        .map((t, i) => `${i + 1}. ${t}`)
        .join('\n')}`

      setAiSummary(formatted)
    } finally {
      setIsSummarizing(false)
    }
  }

  const handleSave = () => {
    onSaveNotes(book.id, readingNotes, aiSummary)
    setSaveSuccess(true)
    setTimeout(() => {
      setSaveSuccess(false)
      onClose()
    }, 800)
  }

  const handleCopySummary = () => {
    if (!aiSummary) return
    navigator.clipboard.writeText(aiSummary)
    setCopiedSummary(true)
    setTimeout(() => setCopiedSummary(false), 2000)
  }

  return (
    <div
      {...backdropProps}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md no-drag animate-apple-fade-in"
    >
      <div className="w-full max-w-3xl ytm-modal rounded-3xl overflow-hidden flex flex-col max-h-[90vh] text-slate-900 dark:text-white transition-colors animate-apple-spring-in">
        {/* Header */}
        <div className="px-6 py-4 bg-black/[0.02] dark:bg-white/[0.02] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-emerald-400">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center space-x-2">
                <span>《{book.title}》读后感与笔记中心</span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                记录全书深度感悟，AI 自动提炼章节打卡零碎笔记生成结构化复盘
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

        {/* Modal Body */}
        <div className="flex-1 p-6 overflow-y-auto space-y-5 select-text">
          {/* 打卡阶段零碎笔记展示 */}
          {chapterNotes.length > 0 && (
            <div className="p-3.5 rounded-2xl ytm-surface space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-zinc-300">
                <div className="flex items-center space-x-1.5">
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>每日打卡过程记录的心得 ({chapterNotes.length} 条)</span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-zinc-500">AI 将自动整合至总结</span>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {chapterNotes.map((cn, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.05] dark:border-white/[0.06] text-xs"
                  >
                    <span className="font-semibold text-slate-800 dark:text-zinc-200">
                      {cn.chapterTitle}：
                    </span>
                    <span className="text-slate-600 dark:text-zinc-400 ml-1">
                      {cn.notes}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 读后感编写区 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center space-x-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
                <span>我的阅读感悟 / 读后感手记</span>
              </label>
              <button
                type="button"
                onClick={handleGenerateAISummary}
                disabled={isSummarizing}
                className="ytm-pill-btn px-3.5 py-1.5 disabled:opacity-50 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
              >
                {isSummarizing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                    <span>DeepSeek 深度总结中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>AI 智能提炼阅读总结 & 金句</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              rows={6}
              placeholder="在此记录你对整本书的思考、触动你的章节或落地想法...点击右上角按钮可由 DeepSeek 自动结合打卡笔记提炼结构化复盘。"
              value={readingNotes}
              onChange={(e) => setReadingNotes(e.target.value)}
              className="w-full p-3.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.10] text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-zinc-500 leading-relaxed focus:outline-none focus:border-slate-900 dark:focus:border-white/40 resize-y"
            />
          </div>

          {/* AI 智能总结区域 */}
          {aiSummary && (
            <div className="p-4 rounded-2xl bg-purple-500/[0.06] border border-purple-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 text-xs font-bold text-purple-600 dark:text-purple-300">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span>DeepSeek AI 提炼的深度读书复盘</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="ytm-pill-btn px-2.5 py-1 text-[11px] font-medium flex items-center space-x-1"
                >
                  {copiedSummary ? (
                    <>
                      <CheckCheck className="w-3 h-3 text-emerald-400" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>复制总结</span>
                    </>
                  )}
                </button>
              </div>

              <div className="text-xs text-slate-700 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed bg-black/[0.03] dark:bg-white/[0.04] p-3.5 rounded-xl border border-black/[0.05] dark:border-white/[0.06] font-sans">
                {aiSummary}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between bg-black/[0.02] dark:bg-white/[0.02]">
          <span className="text-[11px] text-slate-400 dark:text-zinc-500">
            笔记将自动永久保存在书架与云端中
          </span>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="ytm-pill-btn px-4 py-2 text-xs font-medium transition-colors"
            >
              取消
            </button>

            <button
              onClick={handleSave}
              className="ytm-cta-primary px-5 py-2 text-xs flex items-center space-x-1.5 transition-all"
            >
              {saveSuccess ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>已保存！</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>保存读后感与笔记</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
