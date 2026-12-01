import React, { useState, useEffect } from 'react'
import { X, Target, Plus, Trash2 } from 'lucide-react'
import { Project } from '../types'
import { DatePicker } from './DatePicker'

interface InitiativeModalProps {
  isOpen: boolean
  editingProject?: Project | null
  onClose: () => void
  onSave: (project: Project) => void
}

const PRESET_COLORS = [
  '#10B981', // Emerald
  '#3B82F6', // Blue
  '#8B5CF6', // Violet
  '#F59E0B', // Amber
  '#F43F5E', // Rose
  '#06B6D4', // Cyan
  '#EC4899', // Pink
  '#6366F1', // Indigo
]

export const InitiativeModal: React.FC<InitiativeModalProps> = ({
  isOpen,
  editingProject,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [color, setColor] = useState(PRESET_COLORS[0])
  const [targetDate, setTargetDate] = useState('')
  const [sections, setSections] = useState<string[]>([])
  const [newSection, setNewSection] = useState('')

  useEffect(() => {
    if (!isOpen) return
    if (editingProject) {
      setName(editingProject.name)
      setNotes(editingProject.notes || '')
      setColor(editingProject.color || PRESET_COLORS[0])
      setTargetDate(editingProject.target_date || '')
      setSections(editingProject.sections || [])
    } else {
      setName('')
      setNotes('')
      setColor(PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)])
      setTargetDate('')
      setSections([])
    }
    setNewSection('')
  }, [isOpen, editingProject])

  if (!isOpen) return null

  const handleAddSection = () => {
    const trimmed = newSection.trim()
    if (!trimmed || sections.includes(trimmed)) return
    setSections((prev) => [...prev, trimmed])
    setNewSection('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    const now = new Date().toISOString()
    const saved: Project = {
      ...(editingProject || {}),
      id: editingProject?.id || `init-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      color,
      kind: 'initiative',
      status: editingProject?.status || 'active',
      notes: notes.trim() || undefined,
      target_date: targetDate || undefined,
      sections: sections.length > 0 ? sections : undefined,
      created_at: editingProject?.created_at || now,
    }
    onSave(saved)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-apple-fade-in"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md apple-glass rounded-3xl shadow-apple-modal overflow-hidden animate-apple-spring-in no-drag"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div
              className="w-7 h-7 rounded-xl flex items-center justify-center text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              <Target className="w-4 h-4" />
            </div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
              {editingProject ? '编辑进行中的专项' : '新建一件专项（Project）'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
              这件事叫什么？
            </label>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：上线个人博客、准备半程马拉松、Q4 述职"
              className="w-full px-3.5 py-2.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
              目标描述 / 完成标准（可选）
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="写下做成这件事的标准或关键里程碑..."
              className="w-full px-3.5 py-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-none"
            />
          </div>

          {/* Color & Target Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                进度环配色
              </label>
              <div className="flex items-center flex-wrap gap-1.5 pt-1">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      color === c ? 'scale-125 ring-2 ring-offset-2 ring-slate-400 dark:ring-white/60 dark:ring-offset-zinc-900' : 'hover:scale-110'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
                目标完成日期（可选）
              </label>
              <DatePicker
                value={targetDate}
                onChange={setTargetDate}
                placeholder="设定截止日"
              />
            </div>
          </div>

          {/* Sections (Things 3 Headings) */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-white/55 mb-1.5">
              阶段划分 / Heading（可选，如：调研 / 执行 / 上线）
            </label>
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={newSection}
                onChange={(e) => setNewSection(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddSection()
                  }
                }}
                placeholder="输入阶段名后按回车添加"
                className="flex-1 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              <button
                type="button"
                onClick={handleAddSection}
                className="px-2.5 py-1.5 rounded-xl bg-black/[0.06] dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15 text-xs font-medium text-slate-700 dark:text-white/80 flex items-center space-x-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>添加</span>
              </button>
            </div>

            {sections.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {sections.map((sec) => (
                  <span
                    key={sec}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[11px] font-medium text-slate-700 dark:text-white/80"
                  >
                    <span>{sec}</span>
                    <button
                      type="button"
                      onClick={() => setSections((prev) => prev.filter((s) => s !== sec))}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-white/70 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-5 py-2 rounded-full text-xs font-semibold text-white bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 shadow-sm apple-press cursor-pointer"
            >
              {editingProject ? '保存修改' : '创建专项'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
