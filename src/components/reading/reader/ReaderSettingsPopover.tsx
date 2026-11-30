import React from 'react'
import {
  X,
  Columns2,
  AlignJustify,
  ScrollText,
  BookOpen,
  Gauge,
  Play,
  Pause,
  Zap,
} from 'lucide-react'
import { ReaderFontFamily, ReaderLayoutColumn, ReaderTheme } from './types'
import { THEME_STYLES, ThemePalette } from './themes'

interface ReaderSettingsPopoverProps {
  isOpen: boolean
  onClose: () => void
  theme: ReaderTheme
  themePalette: ThemePalette
  fontFamily: ReaderFontFamily
  fontSize: number
  lineHeight: number
  maxWidth: number
  layoutColumn: ReaderLayoutColumn
  readingMode: 'scroll' | 'page'
  isAutoScrolling: boolean
  autoScrollSpeed: number
  showReadingGuideLine: boolean
  onChangeTheme: (t: ReaderTheme) => void
  onChangeFontFamily: (f: ReaderFontFamily) => void
  onChangeFontSize: (delta: number) => void
  onChangeLineHeight: (lh: number) => void
  onChangeMaxWidth: (w: number) => void
  onChangeLayoutColumn: (col: ReaderLayoutColumn) => void
  onChangeReadingMode: (m: 'scroll' | 'page') => void
  onToggleAutoScroll: () => void
  onChangeAutoScrollSpeed: (s: number) => void
  onToggleGuideLine: () => void
}

export const ReaderSettingsPopover: React.FC<ReaderSettingsPopoverProps> = ({
  isOpen,
  onClose,
  theme,
  themePalette,
  fontFamily,
  fontSize,
  lineHeight,
  maxWidth,
  layoutColumn,
  readingMode,
  isAutoScrolling,
  autoScrollSpeed,
  showReadingGuideLine,
  onChangeTheme,
  onChangeFontFamily,
  onChangeFontSize,
  onChangeLineHeight,
  onChangeMaxWidth,
  onChangeLayoutColumn,
  onChangeReadingMode,
  onToggleAutoScroll,
  onChangeAutoScrollSpeed,
  onToggleGuideLine,
}) => {
  if (!isOpen) return null

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className={`fixed right-16 sm:right-20 top-1/2 -translate-y-1/2 z-50 w-80 max-h-[82vh] overflow-y-auto rounded-3xl border shadow-2xl p-4 space-y-4 select-none animate-in fade-in zoom-in-95 duration-150 ${themePalette.chromeBg} ${themePalette.border} ${themePalette.text}`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-black/[0.06] dark:border-white/[0.08]">
        <span className="text-xs font-bold">阅读排版与背景</span>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 1. 纸感背景主题 */}
      <div className="space-y-2">
        <div className="text-[11px] opacity-65 font-medium">纸张背景</div>
        <div className="grid grid-cols-3 gap-1.5">
          {(Object.keys(THEME_STYLES) as ReaderTheme[]).map((tKey) => {
            const t = THEME_STYLES[tKey]
            const active = theme === tKey
            return (
              <button
                key={tKey}
                type="button"
                onClick={() => onChangeTheme(tKey)}
                className={`py-2 px-2 rounded-2xl border flex items-center space-x-2 text-[11px] transition-all cursor-pointer ${
                  active
                    ? 'border-emerald-500 ring-1 ring-emerald-500/40 font-semibold'
                    : 'border-black/[0.08] dark:border-white/[0.1] opacity-80 hover:opacity-100'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: t.swatch }}
                />
                <span className="truncate">{t.name}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 2. 书页版式：单栏 / 双栏 & 翻页方式 */}
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <div className="text-[11px] opacity-65 font-medium">书页栏数</div>
          <div className={`flex p-0.5 rounded-full ${themePalette.pillTrackBg}`}>
            <button
              type="button"
              onClick={() => onChangeLayoutColumn('single')}
              className={`flex-1 py-1 rounded-full text-[11px] font-medium flex items-center justify-center space-x-1 cursor-pointer ${
                layoutColumn === 'single'
                  ? themePalette.pillActiveBg
                  : 'opacity-65'
              }`}
            >
              <AlignJustify className="w-3 h-3" />
              <span>单栏</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeLayoutColumn('double')}
              className={`flex-1 py-1 rounded-full text-[11px] font-medium flex items-center justify-center space-x-1 cursor-pointer ${
                layoutColumn === 'double'
                  ? themePalette.pillActiveBg
                  : 'opacity-65'
              }`}
            >
              <Columns2 className="w-3 h-3" />
              <span>双栏</span>
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] opacity-65 font-medium">阅读流</div>
          <div className={`flex p-0.5 rounded-full ${themePalette.pillTrackBg}`}>
            <button
              type="button"
              onClick={() => onChangeReadingMode('scroll')}
              className={`flex-1 py-1 rounded-full text-[11px] font-medium flex items-center justify-center space-x-1 cursor-pointer ${
                readingMode === 'scroll'
                  ? themePalette.pillActiveBg
                  : 'opacity-65'
              }`}
            >
              <ScrollText className="w-3 h-3" />
              <span>连读</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeReadingMode('page')}
              className={`flex-1 py-1 rounded-full text-[11px] font-medium flex items-center justify-center space-x-1 cursor-pointer ${
                readingMode === 'page'
                  ? themePalette.pillActiveBg
                  : 'opacity-65'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>单章</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. 字号调节 */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="opacity-65 font-medium">字号大小</span>
          <span className="font-mono font-bold text-emerald-500">{fontSize}px</span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => onChangeFontSize(-1)}
            className="flex-1 py-1.5 rounded-full border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => onChangeFontSize(1)}
            className="flex-1 py-1.5 rounded-full border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/10 text-sm font-semibold cursor-pointer"
          >
            A+
          </button>
        </div>
      </div>

      {/* 4. 字体风格 */}
      <div className="space-y-1.5">
        <div className={`text-[11px] font-medium ${themePalette.mutedText}`}>字体风格</div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'sans' as const, label: '黑体简洁' },
            { id: 'serif' as const, label: '宋体典雅' },
            { id: 'kaiti' as const, label: '楷体书韵' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onChangeFontFamily(f.id)}
              className={`py-1.5 rounded-full border text-[11px] transition-all cursor-pointer ${
                fontFamily === f.id
                  ? `${themePalette.accentSoftBg} font-semibold`
                  : `${themePalette.border} ${themePalette.hoverBg} opacity-80 hover:opacity-100`
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* 5. 行间距 & 版面宽度 */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="opacity-65 font-medium">行间距</span>
            <span className="font-mono font-semibold">{lineHeight.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min={1.4}
            max={2.4}
            step={0.1}
            value={lineHeight}
            onChange={(e) => onChangeLineHeight(Number(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="opacity-65 font-medium">版面宽度</span>
            <span className="font-mono font-semibold">{maxWidth}px</span>
          </div>
          <input
            type="range"
            min={640}
            max={1200}
            step={20}
            value={maxWidth}
            onChange={(e) => onChangeMaxWidth(Number(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>
      </div>

      {/* 6. 自动滚屏微调 */}
      <div className={`pt-2 border-t ${themePalette.border} space-y-2.5`}>
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold flex items-center space-x-1.5">
            <Gauge className={`w-3.5 h-3.5 ${themePalette.accentText}`} />
            <span>自动平滑滚屏</span>
          </span>
          <button
            type="button"
            onClick={onToggleAutoScroll}
            className={`px-3 py-1 rounded-full text-[11px] font-bold flex items-center space-x-1 cursor-pointer border ${
              isAutoScrolling
                ? themePalette.accentSolidBg
                : themePalette.accentSoftBg
            }`}
          >
            {isAutoScrolling ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isAutoScrolling ? '暂停' : '开启'}</span>
          </button>
        </div>

        <div className="flex items-center space-x-2 text-[11px]">
          <span className={`shrink-0 ${themePalette.mutedText}`}>速度</span>
          <input
            type="range"
            min={0.4}
            max={5.0}
            step={0.2}
            value={autoScrollSpeed}
            onChange={(e) => onChangeAutoScrollSpeed(Number(e.target.value))}
            className="flex-1 cursor-pointer"
            style={{ accentColor: themePalette.accent }}
          />
          <span className="font-mono font-bold w-9 text-right">{autoScrollSpeed.toFixed(1)}x</span>
        </div>

        <button
          type="button"
          onClick={onToggleGuideLine}
          className={`w-full py-1.5 px-3 rounded-full text-[11px] font-medium flex items-center justify-between border transition-colors cursor-pointer ${
            showReadingGuideLine
              ? themePalette.accentSoftBg
              : `${themePalette.border} opacity-75`
          }`}
        >
          <span className="flex items-center space-x-1.5">
            <Zap className="w-3 h-3" />
            <span>视线聚焦参考线</span>
          </span>
          <span>{showReadingGuideLine ? '已开启' : '已关闭'}</span>
        </button>
      </div>
    </div>
  )
}
