import React from 'react'
import {
  List,
  Highlighter,
  Bookmark,
  Search,
  Type,
  Gauge,
  Sun,
  Moon,
} from 'lucide-react'
import { ReaderDrawerTab } from './types'
import { ThemePalette } from './themes'

interface ReaderFloatingDockProps {
  visible: boolean
  activeDrawer: ReaderDrawerTab
  isSettingsOpen: boolean
  isBookmarked: boolean
  isAutoScrolling: boolean
  highlightsCount: number
  bookmarksCount: number
  themePalette: ThemePalette
  onToggleDrawer: (tab: Exclude<ReaderDrawerTab, null>) => void
  onToggleSettings: () => void
  onToggleBookmark: () => void
  onToggleAutoScroll: () => void
  onToggleDarkQuick: () => void
}

export const ReaderFloatingDock: React.FC<ReaderFloatingDockProps> = ({
  visible,
  activeDrawer,
  isSettingsOpen,
  isBookmarked,
  isAutoScrolling,
  highlightsCount,
  bookmarksCount,
  themePalette,
  onToggleDrawer,
  onToggleSettings,
  onToggleBookmark,
  onToggleAutoScroll,
  onToggleDarkQuick,
}) => {
  const dockBtnBase =
    'relative w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer apple-press'

  const getActiveClass = (active: boolean) =>
    active
      ? themePalette.accentSolidBg
      : `${themePalette.hoverBg} opacity-75 hover:opacity-100`

  return (
    <aside
      className={`fixed right-4 sm:right-6 top-1/2 -translate-y-1/2 z-40 transition-all duration-300 select-none ${
        visible ? 'translate-x-0 opacity-100' : 'translate-x-16 opacity-0 pointer-events-none'
      }`}
    >
      <div
        className={`flex flex-col items-center space-y-1.5 p-1.5 rounded-full border shadow-xl ${themePalette.chromeBg} ${themePalette.border} ${themePalette.text}`}
      >
        {/* 1. 目录 */}
        <button
          type="button"
          onClick={() => onToggleDrawer('toc')}
          className={`${dockBtnBase} ${getActiveClass(activeDrawer === 'toc')}`}
          title="全书目录大纲"
        >
          <List className="w-4 h-4" />
        </button>

        {/* 2. 划线与想法笔记 */}
        <button
          type="button"
          onClick={() => onToggleDrawer('notes')}
          className={`${dockBtnBase} ${getActiveClass(activeDrawer === 'notes')}`}
          title={`划线与想法 (${highlightsCount})`}
        >
          <Highlighter className="w-4 h-4" />
          {highlightsCount > 0 && activeDrawer !== 'notes' && (
            <span className="absolute top-1.5 right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-400 text-black text-[9px] font-bold font-mono flex items-center justify-center">
              {highlightsCount > 99 ? '99+' : highlightsCount}
            </span>
          )}
        </button>

        {/* 3. 添加/管理书签 */}
        <button
          type="button"
          onClick={onToggleBookmark}
          onContextMenu={(e) => {
            e.preventDefault()
            onToggleDrawer('bookmarks')
          }}
          className={`${dockBtnBase} ${
            isBookmarked
              ? 'bg-sky-500/15 text-sky-500 dark:text-sky-400'
              : getActiveClass(activeDrawer === 'bookmarks')
          }`}
          title={isBookmarked ? '已加入书签（点击移除，右键查看列表）' : '添加书签'}
        >
          <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
          {bookmarksCount > 0 && (
            <span className="absolute bottom-1 right-1.5 w-1.5 h-1.5 rounded-full bg-sky-400" />
          )}
        </button>

        {/* 4. 全文搜索 */}
        <button
          type="button"
          onClick={() => onToggleDrawer('search')}
          className={`${dockBtnBase} ${getActiveClass(activeDrawer === 'search')}`}
          title="全书内容搜索"
        >
          <Search className="w-4 h-4" />
        </button>

        <div className="w-5 h-px bg-current opacity-10 my-0.5" />

        {/* 5. 排版与主题设置 */}
        <button
          type="button"
          onClick={onToggleSettings}
          className={`${dockBtnBase} ${getActiveClass(isSettingsOpen)}`}
          title="字体排版、双栏与背景设置"
        >
          <Type className="w-4 h-4" />
        </button>

        {/* 6. 自动滚屏 */}
        <button
          type="button"
          onClick={onToggleAutoScroll}
          className={`${dockBtnBase} ${
            isAutoScrolling
              ? themePalette.accentSolidBg
              : `${themePalette.hoverBg} opacity-75 hover:opacity-100`
          }`}
          title="一键开启/暂停自动滚屏 (空格键)"
        >
          <Gauge className="w-4 h-4" />
        </button>

        {/* 7. 日间/夜间快捷切换 */}
        <button
          type="button"
          onClick={onToggleDarkQuick}
          className={`${dockBtnBase} hover:bg-black/[0.06] dark:hover:bg-white/[0.10] opacity-75 hover:opacity-100`}
          title={themePalette.isDark ? '切换为羊皮纸日间阅读' : '切换为深夜黑夜间阅读'}
        >
          {themePalette.isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>
    </aside>
  )
}
