import { useState, useEffect, useCallback } from 'react'
import { HighlightColor, ReaderBookmark, ReaderHighlight } from './types'

const HIGHLIGHTS_KEY_PREFIX = 'taskflow_reader_highlights_'
const BOOKMARKS_KEY_PREFIX = 'taskflow_reader_bookmarks_'

export function useReaderAnnotations(bookId: string) {
  const [highlights, setHighlights] = useState<ReaderHighlight[]>(() => {
    try {
      const raw = localStorage.getItem(`${HIGHLIGHTS_KEY_PREFIX}${bookId}`)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>(() => {
    try {
      const raw = localStorage.getItem(`${BOOKMARKS_KEY_PREFIX}${bookId}`)
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      const rawH = localStorage.getItem(`${HIGHLIGHTS_KEY_PREFIX}${bookId}`)
      setHighlights(rawH ? JSON.parse(rawH) : [])
      const rawB = localStorage.getItem(`${BOOKMARKS_KEY_PREFIX}${bookId}`)
      setBookmarks(rawB ? JSON.parse(rawB) : [])
    } catch {
      // ignore storage errors
    }
  }, [bookId])

  const saveHighlights = useCallback(
    (next: ReaderHighlight[]) => {
      setHighlights(next)
      try {
        localStorage.setItem(`${HIGHLIGHTS_KEY_PREFIX}${bookId}`, JSON.stringify(next))
      } catch {
        // ignore quota errors
      }
    },
    [bookId]
  )

  const addHighlight = useCallback(
    (item: Omit<ReaderHighlight, 'id' | 'bookId' | 'createdAt'>) => {
      const newItem: ReaderHighlight = {
        ...item,
        id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        bookId,
        createdAt: new Date().toISOString(),
      }
      saveHighlights([newItem, ...highlights])
      return newItem
    },
    [bookId, highlights, saveHighlights]
  )

  const updateHighlightNote = useCallback(
    (id: string, note: string) => {
      saveHighlights(highlights.map((h) => (h.id === id ? { ...h, note: note || undefined } : h)))
    },
    [highlights, saveHighlights]
  )

  const updateHighlightColor = useCallback(
    (id: string, color: HighlightColor) => {
      saveHighlights(highlights.map((h) => (h.id === id ? { ...h, color } : h)))
    },
    [highlights, saveHighlights]
  )

  const removeHighlight = useCallback(
    (id: string) => {
      saveHighlights(highlights.filter((h) => h.id !== id))
    },
    [highlights, saveHighlights]
  )

  const saveBookmarks = useCallback(
    (next: ReaderBookmark[]) => {
      setBookmarks(next)
      try {
        localStorage.setItem(`${BOOKMARKS_KEY_PREFIX}${bookId}`, JSON.stringify(next))
      } catch {
        // ignore quota errors
      }
    },
    [bookId]
  )

  const toggleBookmark = useCallback(
    (params: { chapterIndex: number; chapterTitle: string; pageNumber?: number; excerpt?: string }) => {
      const existing = bookmarks.find(
        (b) =>
          b.chapterIndex === params.chapterIndex &&
          (params.pageNumber === undefined || b.pageNumber === params.pageNumber)
      )
      if (existing) {
        saveBookmarks(bookmarks.filter((b) => b.id !== existing.id))
        return false
      }
      const newBm: ReaderBookmark = {
        id: `bm_${Date.now()}`,
        bookId,
        chapterIndex: params.chapterIndex,
        chapterTitle: params.chapterTitle,
        pageNumber: params.pageNumber,
        excerpt: params.excerpt,
        createdAt: new Date().toISOString(),
      }
      saveBookmarks([newBm, ...bookmarks])
      return true
    },
    [bookId, bookmarks, saveBookmarks]
  )

  const removeBookmark = useCallback(
    (id: string) => {
      saveBookmarks(bookmarks.filter((b) => b.id !== id))
    },
    [bookmarks, saveBookmarks]
  )

  return {
    highlights,
    bookmarks,
    addHighlight,
    updateHighlightNote,
    updateHighlightColor,
    removeHighlight,
    toggleBookmark,
    removeBookmark,
  }
}
