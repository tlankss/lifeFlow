import { HighlightColor, ReaderTheme } from './types'

export interface ThemePalette {
  name: string
  swatch: string
  /** Outer desk/canvas backdrop */
  backdropBg: string
  /** Inner paper sheet surface */
  paperBg: string
  /** Main text color */
  text: string
  /** Muted secondary text */
  mutedText: string
  /** Floating dock / drawer / bar glass surface */
  chromeBg: string
  /** Subtle surface / input background */
  subtleBg: string
  /** Hover surface */
  hoverBg: string
  /** Segmented pill track */
  pillTrackBg: string
  /** Segmented pill active item */
  pillActiveBg: string
  /** Placeholder class for inputs */
  placeholderText: string
  /** Drawer backdrop overlay */
  overlayBg: string
  /** Theme-harmonized accent text */
  accentText: string
  /** Theme-harmonized soft accent background + border */
  accentSoftBg: string
  /** Theme-harmonized solid accent button / dot */
  accentSolidBg: string
  /** Theme-harmonized primary CTA button */
  ctaBg: string
  /** Border token */
  border: string
  /** Accent hex for inline styles */
  accent: string
  isDark: boolean
}

export const THEME_STYLES: Record<ReaderTheme, ThemePalette> = {
  sepia: {
    name: '羊皮纸',
    swatch: '#F4ECD8',
    backdropBg: 'bg-[#EDE3CE]',
    paperBg: 'bg-[#FAF5E9]',
    text: 'text-[#36291D]',
    mutedText: 'text-[#7C6A58]',
    chromeBg: 'bg-[#F5ECD9]/95 backdrop-blur-xl',
    subtleBg: 'bg-[#36291D]/[0.05]',
    hoverBg: 'hover:bg-[#36291D]/[0.08]',
    pillTrackBg: 'bg-[#36291D]/[0.07]',
    pillActiveBg: 'bg-[#FFFDF8] text-[#2B1F14] shadow-xs',
    placeholderText: 'placeholder:text-[#8C7A68]',
    overlayBg: 'bg-[#2A1E12]/10',
    accentText: 'text-[#9A5B25]',
    accentSoftBg: 'bg-[#9A5B25]/12 text-[#854D1E] border-[#9A5B25]/25',
    accentSolidBg: 'bg-[#9A5B25] text-[#FFFDF8] shadow-md shadow-[#9A5B25]/25',
    ctaBg: 'bg-[#3B2B1C] text-[#FAF5E9] hover:bg-[#4D3926]',
    border: 'border-[#DFD2B7]',
    accent: '#9A5B25',
    isDark: false,
  },
  white: {
    name: '纯净白',
    swatch: '#FFFFFF',
    backdropBg: 'bg-[#F2F4F7]',
    paperBg: 'bg-[#FFFFFF]',
    text: 'text-[#1D2024]',
    mutedText: 'text-[#6E747E]',
    chromeBg: 'bg-white/95 backdrop-blur-xl',
    subtleBg: 'bg-slate-900/[0.04]',
    hoverBg: 'hover:bg-slate-900/[0.06]',
    pillTrackBg: 'bg-slate-900/[0.06]',
    pillActiveBg: 'bg-white text-slate-900 shadow-xs',
    placeholderText: 'placeholder:text-slate-400',
    overlayBg: 'bg-slate-900/12',
    accentText: 'text-emerald-600',
    accentSoftBg: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25',
    accentSolidBg: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25',
    ctaBg: 'bg-slate-900 text-white hover:bg-slate-800',
    border: 'border-slate-200/90',
    accent: '#059669',
    isDark: false,
  },
  mint: {
    name: '护眼绿',
    swatch: '#E5F0E7',
    backdropBg: 'bg-[#DAE8DC]',
    paperBg: 'bg-[#EEF6EF]',
    text: 'text-[#1B3424]',
    mutedText: 'text-[#4E6E59]',
    chromeBg: 'bg-[#E5F1E7]/95 backdrop-blur-xl',
    subtleBg: 'bg-[#1B3424]/[0.05]',
    hoverBg: 'hover:bg-[#1B3424]/[0.08]',
    pillTrackBg: 'bg-[#1B3424]/[0.07]',
    pillActiveBg: 'bg-[#F8FCF9] text-[#14291C] shadow-xs',
    placeholderText: 'placeholder:text-[#5B7D67]',
    overlayBg: 'bg-[#122619]/10',
    accentText: 'text-[#16794B]',
    accentSoftBg: 'bg-[#16794B]/12 text-[#13653E] border-[#16794B]/25',
    accentSolidBg: 'bg-[#16794B] text-white shadow-md shadow-[#16794B]/25',
    ctaBg: 'bg-[#1B3A28] text-[#EEF6EF] hover:bg-[#244D36]',
    border: 'border-[#C5DBC8]',
    accent: '#16794B',
    isDark: false,
  },
  gray: {
    name: '雅致灰',
    swatch: '#E8E7E2',
    backdropBg: 'bg-[#DFDED8]',
    paperBg: 'bg-[#EFEEE9]',
    text: 'text-[#272624]',
    mutedText: 'text-[#6B6963]',
    chromeBg: 'bg-[#E8E7E1]/95 backdrop-blur-xl',
    subtleBg: 'bg-[#272624]/[0.05]',
    hoverBg: 'hover:bg-[#272624]/[0.08]',
    pillTrackBg: 'bg-[#272624]/[0.07]',
    pillActiveBg: 'bg-[#F9F8F5] text-[#1E1D1B] shadow-xs',
    placeholderText: 'placeholder:text-[#7D7A73]',
    overlayBg: 'bg-stone-900/12',
    accentText: 'text-emerald-700',
    accentSoftBg: 'bg-emerald-600/10 text-emerald-800 border-emerald-600/25',
    accentSolidBg: 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20',
    ctaBg: 'bg-[#272624] text-[#EFEEE9] hover:bg-[#3A3936]',
    border: 'border-[#CECCC3]',
    accent: '#047857',
    isDark: false,
  },
  dark: {
    name: '深夜黑',
    swatch: '#161618',
    backdropBg: 'bg-[#0B0B0D]',
    paperBg: 'bg-[#151518]',
    text: 'text-[#D6D6DC]',
    mutedText: 'text-[#84848F]',
    chromeBg: 'bg-[#18181C]/94 backdrop-blur-xl',
    subtleBg: 'bg-white/[0.06]',
    hoverBg: 'hover:bg-white/[0.08]',
    pillTrackBg: 'bg-white/[0.06]',
    pillActiveBg: 'bg-white/[0.14] text-white border border-white/[0.12] shadow-xs',
    placeholderText: 'placeholder:text-zinc-500',
    overlayBg: 'bg-black/35',
    accentText: 'text-emerald-400',
    accentSoftBg: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    accentSolidBg: 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/25',
    ctaBg: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400',
    border: 'border-white/[0.09]',
    accent: '#10B981',
    isDark: true,
  },
  navy: {
    name: '深海蓝',
    swatch: '#0E1724',
    backdropBg: 'bg-[#080F18]',
    paperBg: 'bg-[#0F1824]',
    text: 'text-[#CED8E4]',
    mutedText: 'text-[#7C8EA5]',
    chromeBg: 'bg-[#111C2B]/94 backdrop-blur-xl',
    subtleBg: 'bg-white/[0.06]',
    hoverBg: 'hover:bg-white/[0.08]',
    pillTrackBg: 'bg-white/[0.06]',
    pillActiveBg: 'bg-white/[0.14] text-white border border-white/[0.12] shadow-xs',
    placeholderText: 'placeholder:text-slate-500',
    overlayBg: 'bg-black/35',
    accentText: 'text-sky-400',
    accentSoftBg: 'bg-sky-500/15 text-sky-400 border-sky-500/25',
    accentSolidBg: 'bg-sky-400 text-slate-950 shadow-md shadow-sky-400/25',
    ctaBg: 'bg-sky-400 text-slate-950 hover:bg-sky-300',
    border: 'border-white/[0.09]',
    accent: '#38BDF8',
    isDark: true,
  },
}

export const HIGHLIGHT_COLORS: Record<
  HighlightColor,
  { label: string; dot: string; bg: string; border: string; text: string }
> = {
  amber: {
    label: '琥珀黄',
    dot: 'bg-amber-400',
    bg: 'bg-amber-400/20',
    border: 'border-amber-400/50',
    text: 'text-amber-500 dark:text-amber-300',
  },
  emerald: {
    label: '薄荷绿',
    dot: 'bg-emerald-400',
    bg: 'bg-emerald-400/20',
    border: 'border-emerald-400/50',
    text: 'text-emerald-600 dark:text-emerald-300',
  },
  sky: {
    label: '天空蓝',
    dot: 'bg-sky-400',
    bg: 'bg-sky-400/20',
    border: 'border-sky-400/50',
    text: 'text-sky-600 dark:text-sky-300',
  },
  rose: {
    label: '珊瑚粉',
    dot: 'bg-rose-400',
    bg: 'bg-rose-400/20',
    border: 'border-rose-400/50',
    text: 'text-rose-600 dark:text-rose-300',
  },
}
