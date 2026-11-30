import React, { useState } from 'react'
import { Trash2, MessageSquare, Check, X } from 'lucide-react'
import { HighlightColor, ReaderHighlight } from './types'
import { HIGHLIGHT_COLORS } from './themes'

interface ReaderHighlightInspectorProps {
  highlight: ReaderHighlight
  position: { x: number; y: number }
  onChangeColor: (id: string, color: HighlightColor) => void
  onUpdateNote: (id: string, note: string) => void
  onDelete: (id: string) => void
  onClose: () => void
}

export const ReaderHighlightInspector: React.FC<ReaderHighlightInspectorProps> = ({
  highlight,
  position,
  onChangeColor,
  onUpdateNote,
  onDelete,
  onClose,
}) => {
  const [isEditingNote, setIsEditingNote] = useState(false)
  const [noteDraft, setNoteDraft] = useState(highlight.note || '')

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
      <div className="rounded-2xl bg-zinc-900/95 text-white border border-white/15 shadow-2xl backdrop-blur-xl p-2 min-w-[240px] max-w-[330px] space-y-2">
        <div className="flex items-center justify-between gap-2">
          {/* 4 色切换 */}
          <div className="flex items-center space-x-1.5 pr-2 border-r border-white/10">
            {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onChangeColor(highlight.id, c)}
                className={`w-4.5 h-4.5 rounded-full ${HIGHLIGHT_COLORS[c].dot} transition-transform cursor-pointer flex items-center justify-center ${
                  highlight.color === c ? 'ring-2 ring-white scale-110' : 'opacity-65 hover:opacity-100'
                }`}
                title={HIGHLIGHT_COLORS[c].label}
              >
                {highlight.color === c && <Check className="w-2.5 h-2.5 text-black stroke-[3]" />}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1">
            <button
              type="button"
              onClick={() => setIsEditingNote((v) => !v)}
              className="px-2 py-1 rounded-full text-[11px] font-medium hover:bg-white/10 text-zinc-200 flex items-center space-x-1 cursor-pointer"
            >
              <MessageSquare className="w-3 h-3 text-emerald-400" />
              <span>{highlight.note ? '编辑想法' : '写想法'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onDelete(highlight.id)
                onClose()
              }}
              className="p-1.5 rounded-full hover:bg-rose-500/20 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer"
              title="移除划线"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {!isEditingNote && highlight.note && (
          <div className="px-2.5 py-2 rounded-xl bg-white/[0.07] text-[11px] leading-relaxed text-zinc-200 select-text">
            {highlight.note}
          </div>
        )}

        {isEditingNote && (
          <div className="space-y-1.5 pt-1 border-t border-white/10">
            <textarea
              autoFocus
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="写下你的批注想法..."
              className="w-full px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-zinc-400 focus:outline-none focus:border-emerald-400 resize-none"
            />
            <div className="flex justify-end space-x-1.5">
              <button
                type="button"
                onClick={() => setIsEditingNote(false)}
                className="px-2.5 py-1 rounded-full text-[11px] text-zinc-400 hover:text-white cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateNote(highlight.id, noteDraft.trim())
                  setIsEditingNote(false)
                }}
                className="px-3 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-bold cursor-pointer"
              >
                保存
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
