export type ReaderTheme = 'sepia' | 'white' | 'mint' | 'gray' | 'dark' | 'navy'

export type ReaderFontFamily = 'sans' | 'serif' | 'kaiti'

export type ReaderLayoutColumn = 'single' | 'double'

export type HighlightColor = 'amber' | 'emerald' | 'sky' | 'rose'

export interface EpubChapter {
  id: string
  title: string
  html: string
  href: string
  plainText?: string
}

export interface ReaderHighlight {
  id: string
  bookId: string
  chapterIndex: number
  chapterTitle: string
  text: string
  note?: string
  color: HighlightColor
  createdAt: string
}

export interface ReaderBookmark {
  id: string
  bookId: string
  chapterIndex: number
  chapterTitle: string
  pageNumber?: number
  excerpt?: string
  createdAt: string
}

export interface SearchMatch {
  chapterIndex: number
  chapterTitle: string
  snippet: string
  matchIndex: number
}

export type ReaderDrawerTab = 'toc' | 'notes' | 'bookmarks' | 'search' | null
