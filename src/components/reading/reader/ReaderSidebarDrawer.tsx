import React, { useMemo, useState } from 'react'
import {
  X,
  List,
  Highlighter,
  Bookmark,
  Search,
  Sparkles,
  Filter,
  Loader2,
  Trash2,
  MessageSquare,
} from 'lucide-react'
import { BookChapter } from '../../../types'
import {
  EpubChapter,
  ReaderBookmark,
  ReaderDrawerTab,
  ReaderHighlight,
  SearchMatch,
} from './types'
import { HIGHLIGHT_COLORS, ThemePalette } from './themes'

interface ReaderSidebarDrawerProps {
  activeTab: ReaderDrawerTab
  onSelectTab: (tab: Exclude<ReaderDrawerTab, null>) => void
  onClose: () => void
  themePalette: ThemePalette
  // TOC props
  epubChapters: EpubChapter[]
  bookChapters: BookChapter[]
  currentChapterIndex: number
  currentPage: number
  isCorrectingTOC: boolean
  aiTOCSuccessMsg: string | null
  aiTOCErrorMsg: string | null
  onJumpToChapter: (idx: number) => void
  onJumpToPage: (page: number) => void
  onAICorrectTOC: () => void
  // Highlights & Bookmarks
  highlights: ReaderHighlight[]
  bookmarks: ReaderBookmark[]
  onRemoveHighlight: (id: string) => void
  onUpdateHighlightNote: (id: string, note: string) => void
  onRemoveBookmark: (id: string) => void
}

export const ReaderSidebarDrawer: React.FC<ReaderSidebarDrawerProps> = ({
  activeTab,
  onSelectTab,
  onClose,
  themePalette,
  epubChapters,
  bookChapters,
  currentChapterIndex,
  currentPage,
  isCorrectingTOC,
  aiTOCSuccessMsg,
  aiTOCErrorMsg,
  onJumpToChapter,
  onJumpToPage,
  onAICorrectTOC,
  highlights,
  bookmarks,
  onRemoveHighlight,
  onUpdateHighlightNote,
  onRemoveBookmark,
}) => {
  const [tocQuery, setTocQuery] = useState('')
  const [filterMeaningfulOnly, setFilterMeaningfulOnly] = useState(false)
  const [fullTextQuery, setFullTextQuery] = useState('')
  const [editingHighlightId, setEditingHighlightId] = useState<string | null>(null)
  const [editingNoteText, setEditingNoteText] = useState('')

  const fullTextMatches = useMemo<SearchMatch[]>(() => {
    const q = fullTextQuery.trim().toLowerCase()
    if (!q || q.length < 1 || epubChapters.length === 0) return []
    const matches: SearchMatch[] = []
    for (let i = 0; i < epubChapters.length; i++) {
      const ch = epubChapters[i]
      const text = ch.plainText || ''
      const lower = text.toLowerCase()
      let startIndex = 0
      let foundCount = 0
      while (foundCount < 3 && matches.length < 60) {
        const idx = lower.indexOf(q, startIndex)
        if (idx === -1) break
        const snippetStart = Math.max(0, idx - 24)
        const snippetEnd = Math.min(text.length, idx + q.length + 38)
        const prefix = snippetStart > 0 ? '...' : ''
        const suffix = snippetEnd < text.length ? '...' : ''
        matches.push({
          chapterIndex: i,
          chapterTitle: ch.title,
          snippet: `${prefix}${text.slice(snippetStart, snippetEnd)}${suffix}`,
          matchIndex: idx,
        })
        startIndex = idx + q.length
        foundCount++
      }
      if (matches.length >= 60) break
    }
    return matches
  }, [fullTextQuery, epubChapters])

  if (!activeTab) return null

  const meaningfulRegex =
    /第[一二三四五六七八九十百千万0-9]+[章节部篇卷回]|Chapter|Part|序|前言|导言|引言|结语|后记|附录/i

  const rawTocList =
    epubChapters.length > 0
      ? epubChapters.map((ch, idx) => ({
          key: ch.id,
          idx,
          title: ch.title,
          page: undefined as number | undefined,
          isActive: currentChapterIndex === idx,
        }))
      : bookChapters.map((ch, idx) => ({
          key: `bk_${idx}`,
          idx,
          title: ch.title,
          page: ch.start_page,
          isActive: currentPage >= ch.start_page && currentPage <= ch.end_page,
        }))

  const filteredToc = rawTocList.filter((item, arrIdx, arr) => {
    if (tocQuery && !item.title.toLowerCase().includes(tocQuery.toLowerCase())) return false
    if (filterMeaningfulOnly) {
      if (!meaningfulRegex.test(item.title) || /[(（]续[)）]/.test(item.title)) return false
      if (arrIdx > 0 && item.title.trim() === arr[arrIdx - 1].title.trim()) return false
    }
    return true
  })

  return (
    <div
      className="fixed inset-0 z-50 flex justify-start"
      onClick={onClose}
    >
      <div className={`absolute inset-0 ${themePalette.overlayBg} backdrop-blur-[1px]`} />
      <aside
        onClick={(e) => e.stopPropagation()}
        className={`relative w-80 sm:w-[340px] h-full pt-10 border-r shadow-2xl flex flex-col select-none animate-in slide-in-from-left duration-200 ${themePalette.chromeBg} ${themePalette.border} ${themePalette.text}`}
      >
        {/* 顶部分段 Tab (已避让左上角 macOS 红黄绿窗口控制区) */}
        <div className={`px-3 pb-2.5 pt-1 border-b ${themePalette.border} flex items-center justify-between gap-1.5 shrink-0`}>
          <div className={`flex items-center space-x-0.5 ${themePalette.pillTrackBg} p-1 rounded-full flex-1 min-w-0`}>
            {[
              { id: 'toc' as const, label: '目录', icon: List },
              { id: 'notes' as const, label: '笔记', icon: Highlighter, count: highlights.length },
              { id: 'bookmarks' as const, label: '书签', icon: Bookmark, count: bookmarks.length },
              { id: 'search' as const, label: '搜索', icon: Search },
            ].map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`flex-1 py-1.5 px-1.5 rounded-full text-[11px] font-semibold flex items-center justify-center space-x-1 whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? themePalette.pillActiveBg
                      : `${themePalette.mutedText} hover:opacity-100`
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{tab.label}</span>
                  {tab.count !== undefined && tab.count > 0 && (
                    <span className="text-[9px] font-mono opacity-75">
                      {tab.count > 99 ? '99+' : tab.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded-full ${themePalette.hoverBg} ${themePalette.mutedText} hover:opacity-100 shrink-0 cursor-pointer`}
            title="收起面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* TAB 1: 目录 */}
        {activeTab === 'toc' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className={`p-3 border-b ${themePalette.border} space-y-2 shrink-0`}>
              <div className="relative">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${themePalette.mutedText}`} />
                <input
                  type="text"
                  placeholder="搜索章节名称..."
                  value={tocQuery}
                  onChange={(e) => setTocQuery(e.target.value)}
                  className={`w-full pl-8 pr-3 py-1.5 rounded-full ${themePalette.subtleBg} ${themePalette.placeholderText} border ${themePalette.border} text-xs focus:outline-none`}
                />
              </div>

              <div className="flex items-center justify-between text-[11px]">
                <span className={themePalette.mutedText}>共 {rawTocList.length} 节</span>
                <button
                  type="button"
                  onClick={() => setFilterMeaningfulOnly((v) => !v)}
                  className={`flex items-center space-x-1 px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                    filterMeaningfulOnly
                      ? `${themePalette.accentSoftBg} font-semibold`
                      : `${themePalette.mutedText} hover:opacity-100`
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>{filterMeaningfulOnly ? '已过滤非正文章' : '仅看核心章节'}</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onAICorrectTOC}
                disabled={isCorrectingTOC}
                className={`w-full py-1.5 px-3 rounded-full border text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors disabled:opacity-50 cursor-pointer ${themePalette.accentSoftBg}`}
              >
                {isCorrectingTOC ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isCorrectingTOC ? '正在校对目录...' : 'AI 智能规范目录'}</span>
              </button>

              {aiTOCSuccessMsg && (
                <p className={`text-[11px] px-2.5 py-1.5 rounded-xl border ${themePalette.accentSoftBg}`}>
                  {aiTOCSuccessMsg}
                </p>
              )}
              {aiTOCErrorMsg && (
                <p className="text-[11px] text-rose-500 bg-rose-500/10 px-2.5 py-1.5 rounded-xl">
                  {aiTOCErrorMsg}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {filteredToc.length === 0 ? (
                <div className={`py-12 text-center text-xs ${themePalette.mutedText}`}>未找到匹配的章节</div>
              ) : (
                filteredToc.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      if (item.page !== undefined) onJumpToPage(item.page)
                      else onJumpToChapter(item.idx)
                      onClose()
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between cursor-pointer ${
                      item.isActive
                        ? `${themePalette.accentSoftBg} font-semibold`
                        : `${themePalette.hoverBg} opacity-85 hover:opacity-100`
                    }`}
                  >
                    <span className="truncate pr-2">{item.title}</span>
                    <span className={`text-[10px] font-mono shrink-0 ${themePalette.mutedText}`}>
                      {item.page !== undefined ? `P.${item.page}` : `#${item.idx + 1}`}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 2: 划线与想法笔记 */}
        {activeTab === 'notes' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {highlights.length === 0 ? (
              <div className="py-16 text-center space-y-2 opacity-60">
                <Highlighter className="w-8 h-8 mx-auto opacity-40" />
                <p className="text-xs font-medium">暂无划线与想法</p>
                <p className="text-[11px] opacity-75 px-4">
                  在正文中划选任意文字，即可触发微信读书风格划线、写想法或 AI 解析
                </p>
              </div>
            ) : (
              highlights.map((hl) => {
                const style = HIGHLIGHT_COLORS[hl.color]
                const isEditing = editingHighlightId === hl.id
                return (
                  <div
                    key={hl.id}
                    className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] space-y-2 group"
                  >
                    <div className="flex items-center justify-between text-[10px] opacity-60">
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToChapter(hl.chapterIndex)
                          onClose()
                        }}
                        className="truncate max-w-[200px] hover:text-emerald-400 font-medium cursor-pointer"
                      >
                        {hl.chapterTitle}
                      </button>
                      <div className="flex items-center space-x-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHighlightId(hl.id)
                            setEditingNoteText(hl.note || '')
                          }}
                          className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          title="编辑想法"
                        >
                          <MessageSquare className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveHighlight(hl.id)}
                          className="p-1 rounded-full hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                          title="删除此条划线"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div
                      onClick={() => {
                        onJumpToChapter(hl.chapterIndex)
                        onClose()
                      }}
                      className={`pl-2.5 border-l-2 ${style.border} text-xs leading-relaxed opacity-90 cursor-pointer line-clamp-4`}
                    >
                      {hl.text}
                    </div>

                    {isEditing ? (
                      <div className="space-y-1.5 pt-1">
                        <textarea
                          rows={2}
                          value={editingNoteText}
                          onChange={(e) => setEditingNoteText(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.08] border border-black/10 dark:border-white/15 text-xs focus:outline-none focus:border-emerald-500 resize-none"
                          placeholder="写下你的批注..."
                        />
                        <div className="flex justify-end space-x-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingHighlightId(null)}
                            className="px-2.5 py-1 rounded-full text-[11px] opacity-60 hover:opacity-100 cursor-pointer"
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateHighlightNote(hl.id, editingNoteText.trim())
                              setEditingHighlightId(null)
                            }}
                            className="px-3 py-1 rounded-full bg-emerald-500 text-black text-[11px] font-bold cursor-pointer"
                          >
                            保存
                          </button>
                        </div>
                      </div>
                    ) : (
                      hl.note && (
                        <div className={`p-2 rounded-xl text-[11px] leading-relaxed ${style.bg}`}>
                          {hl.note}
                        </div>
                      )
                    )}
                  </div>
                )
              })
            )}
          </div>
        )}

        {/* TAB 3: 书签 */}
        {activeTab === 'bookmarks' && (
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {bookmarks.length === 0 ? (
              <div className="py-16 text-center space-y-2 opacity-60">
                <Bookmark className="w-8 h-8 mx-auto opacity-40" />
                <p className="text-xs font-medium">暂无书签</p>
                <p className="text-[11px] opacity-75">点击右侧悬浮栏书签图标即可一键标记当前位置</p>
              </div>
            ) : (
              bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  onClick={() => {
                    if (bm.pageNumber) onJumpToPage(bm.pageNumber)
                    else onJumpToChapter(bm.chapterIndex)
                    onClose()
                  }}
                  className="p-3 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] hover:border-emerald-500/40 transition-colors cursor-pointer group space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold truncate pr-2 flex items-center space-x-1.5">
                      <Bookmark className="w-3.5 h-3.5 text-sky-400 fill-current shrink-0" />
                      <span className="truncate">{bm.chapterTitle}</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveBookmark(bm.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-full hover:bg-rose-500/15 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  {bm.excerpt && (
                    <p className="text-[11px] opacity-60 line-clamp-2 leading-relaxed">{bm.excerpt}</p>
                  )}
                  <p className="text-[10px] opacity-40 font-mono">
                    {new Date(bm.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: 全文搜索 */}
        {activeTab === 'search' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className={`p-3 border-b ${themePalette.border} shrink-0`}>
              <div className="relative">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${themePalette.mutedText}`} />
                <input
                  type="text"
                  autoFocus
                  placeholder="输入关键词检索全书正文..."
                  value={fullTextQuery}
                  onChange={(e) => setFullTextQuery(e.target.value)}
                  className={`w-full pl-8 pr-8 py-1.5 rounded-full ${themePalette.subtleBg} ${themePalette.placeholderText} border ${themePalette.border} text-xs focus:outline-none`}
                />
                {fullTextQuery && (
                  <button
                    type="button"
                    onClick={() => setFullTextQuery('')}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full ${themePalette.mutedText} hover:opacity-100`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              {fullTextQuery && (
                <p className={`text-[10px] mt-1.5 px-1 ${themePalette.mutedText}`}>
                  找到 {fullTextMatches.length} 处匹配片段{fullTextMatches.length >= 60 ? '（仅显示前 60 条）' : ''}
                </p>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {!fullTextQuery.trim() ? (
                <div className="py-16 text-center text-xs opacity-50">
                  支持检索 EPUB 全书正文内容并一键直达章节
                </div>
              ) : fullTextMatches.length === 0 ? (
                <div className="py-12 text-center text-xs opacity-50">
                  未在正文中检索到「{fullTextQuery}」
                </div>
              ) : (
                fullTextMatches.map((m, i) => (
                  <button
                    key={`${m.chapterIndex}_${i}`}
                    type="button"
                    onClick={() => {
                      onJumpToChapter(m.chapterIndex)
                      onClose()
                    }}
                    className="w-full text-left p-2.5 rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] hover:border-emerald-500/40 border border-transparent transition-colors space-y-1 cursor-pointer"
                  >
                    <div className="text-[10px] font-semibold text-emerald-500 truncate">
                      {m.chapterTitle}
                    </div>
                    <p className="text-[11px] opacity-80 leading-relaxed line-clamp-3">
                      {m.snippet}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
