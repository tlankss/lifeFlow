import React, { useState } from 'react'
import { Copy, MessageSquarePlus, Sparkles, Check, X, Loader2 } from 'lucide-react'
import { HighlightColor } from './types'
import { HIGHLIGHT_COLORS } from './themes'

interface ReaderSelectionPopoverProps {
  selectedText: string
  position: { x: number; y: number }
  bookTitle: string
  onHighlight: (color: HighlightColor, note?: string) => void
  onClose: () => void
}

export const ReaderSelectionPopover: React.FC<ReaderSelectionPopoverProps> = ({
  selectedText,
  position,
  bookTitle,
  onHighlight,
  onClose,
}) => {
  const [isWritingNote, setIsWritingNote] = useState(false)
  const [noteInput, setNoteInput] = useState('')
  const [selectedColor, setSelectedColor] = useState<HighlightColor>('amber')
  const [copied, setCopied] = useState(false)
  const [aiResult, setAiResult] = useState<string | null>(null)
  const [isExplaining, setIsExplaining] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedText)
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
        onClose()
      }, 650)
    } catch {
      onClose()
    }
  }

  const handleSaveNote = () => {
    onHighlight(selectedColor, noteInput.trim() || undefined)
    onClose()
  }

  const handleAIExplain = async () => {
    const apiKey = localStorage.getItem('taskflow_ai_key') || ''
    const baseUrl = localStorage.getItem('taskflow_ai_base_url') || 'https://api.deepseek.com/v1'
    const model = localStorage.getItem('taskflow_ai_model') || 'deepseek-chat'

    if (!apiKey) {
      setAiResult('请先在设置中配置 AI API Key 后即可一键解读段落核心观点。')
      return
    }

    setIsExplaining(true)
    setAiResult(null)
    try {
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: 'user',
              content: `我正在阅读《${bookTitle}》，请用简洁深刻、通俗易懂的语言（120字以内）帮我解读下面这段原文的核心含义与启发：\n\n「${selectedText.slice(0, 600)}」`,
            },
          ],
          temperature: 0.4,
        }),
      })
      if (!resp.ok) throw new Error('AI 请求失败')
      const data = await resp.json()
      const content = data.choices?.[0]?.message?.content?.trim()
      setAiResult(content || '未能生成解读，请稍后重试。')
    } catch {
      setAiResult('AI 解读暂时不可用，请检查网络或接口配置。')
    } finally {
      setIsExplaining(false)
    }
  }

  return (
    <div
      style={{
        left: `${Math.max(16, Math.min(window.innerWidth - 320, position.x))}px`,
        top: `${Math.max(56, position.y)}px`,
      }}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-50 -translate-x-1/2 -translate-y-full pb-2 select-none animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="rounded-2xl bg-zinc-900/95 text-white border border-white/15 shadow-2xl backdrop-blur-xl p-1.5 min-w-[260px] max-w-[340px]">
        {/* 主菜单条 */}
        <div className="flex items-center justify-between gap-1 px-1">
          {/* 4 种高亮划线圆点 */}
          <div className="flex items-center space-x-1.5 pr-2 border-r border-white/10">
            {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  onHighlight(c)
                  onClose()
                }}
                className={`w-5 h-5 rounded-full ${HIGHLIGHT_COLORS[c].dot} hover:scale-115 transition-transform flex items-center justify-center cursor-pointer`}
                title={`划线 (${HIGHLIGHT_COLORS[c].label})`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsWritingNote((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center space-x-1 transition-colors cursor-pointer ${
              isWritingNote ? 'bg-white/20 text-white' : 'hover:bg-white/10 text-zinc-200'
            }`}
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-emerald-400" />
            <span>写想法</span>
          </button>

          <button
            type="button"
            onClick={handleAIExplain}
            className="px-2.5 py-1 rounded-full text-xs font-medium hover:bg-white/10 text-zinc-200 flex items-center space-x-1 transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-400" />
            <span>AI 解读</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="p-1.5 rounded-full hover:bg-white/10 text-zinc-300 transition-colors cursor-pointer"
            title="复制选中文字"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* 写想法展开区 */}
        {isWritingNote && (
          <div className="mt-2 pt-2 border-t border-white/10 px-1 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span className="truncate max-w-[200px]">「{selectedText}」</span>
              <div className="flex items-center space-x-1 shrink-0">
                {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setSelectedColor(c)}
                    className={`w-3.5 h-3.5 rounded-full ${HIGHLIGHT_COLORS[c].dot} ${
                      selectedColor === c ? 'ring-2 ring-white' : 'opacity-50'
                    }`}
                  />
                ))}
              </div>
            </div>
            <textarea
              autoFocus
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="记录此刻的想法与批注..."
              className="w-full px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-emerald-400 resize-none"
            />
            <div className="flex justify-end space-x-1.5">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 rounded-full text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveNote}
                className="px-3.5 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-bold cursor-pointer"
              >
                保存划线与想法
              </button>
            </div>
          </div>
        )}

        {/* AI 解读展开区 */}
        {(isExplaining || aiResult) && (
          <div className="mt-2 pt-2 border-t border-white/10 px-1.5 pb-1 text-xs space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-sky-400 font-semibold">
              <span className="flex items-center space-x-1">
                <Sparkles className="w-3 h-3" />
                <span>AI 段落精读解析</span>
              </span>
              <button
                type="button"
                onClick={() => setAiResult(null)}
                className="p-0.5 rounded-full hover:bg-white/10 text-zinc-400"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            {isExplaining ? (
              <div className="flex items-center space-x-2 py-2 text-zinc-400 text-[11px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                <span>正在结合全书语境深度解析...</span>
              </div>
            ) : (
              <p className="text-[11px] leading-relaxed text-zinc-200 select-text">{aiResult}</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
