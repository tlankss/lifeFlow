import React, { useState, useEffect, useRef, useMemo } from 'react'
import {
  X,
  BookOpen,
  ChevronUp,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Upload,
  Loader2,
  Bookmark,
  Cloud,
} from 'lucide-react'
import { Book, BookChapter, ReadingPlan } from '../../types'
import { getBookBinary, saveBookBinary } from '../../lib/bookStorage'
import { uploadBookFileToStorage, downloadBookFileFromStorage } from '../../lib/supabase'
import { correctBookTOCWithAI } from '../../lib/readingAI'
import * as pdfjsLib from 'pdfjs-dist'
import JSZip from 'jszip'
import {
  EpubChapter,
  HighlightColor,
  ReaderDrawerTab,
  ReaderFontFamily,
  ReaderHighlight,
  ReaderLayoutColumn,
  ReaderTheme,
} from './reader/types'
import { HIGHLIGHT_COLORS, THEME_STYLES } from './reader/themes'
import { useReaderAnnotations } from './reader/useReaderStorage'
import { applyHighlightsToHtml } from './reader/highlightRenderer'
import { ReaderFloatingDock } from './reader/ReaderFloatingDock'
import { ReaderSelectionPopover } from './reader/ReaderSelectionPopover'
import { ReaderHighlightInspector } from './reader/ReaderHighlightInspector'
import { ReaderSidebarDrawer } from './reader/ReaderSidebarDrawer'
import { ReaderSettingsPopover } from './reader/ReaderSettingsPopover'

interface BookReaderModalProps {
  isOpen: boolean
  onClose: () => void
  book: Book
  associatedPlan?: ReadingPlan | null
  onUpdateProgress?: (bookId: string, completedPages: number, elapsedMinutes: number) => void
  onUpdateBook?: (book: Book) => void
}

export const BookReaderModal: React.FC<BookReaderModalProps> = ({
  isOpen,
  onClose,
  book,
  associatedPlan,
  onUpdateProgress,
  onUpdateBook,
}) => {
  // 核心状态
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [fileBuffer, setFileBuffer] = useState<ArrayBuffer | null>(null)
  const [isUploadingToCloud, setIsUploadingToCloud] = useState(false)
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null)

  // 阅读排版偏好设置 (持久化于 localStorage)
  const [theme, setTheme] = useState<ReaderTheme>(() => {
    return (localStorage.getItem('taskflow_reader_theme') as ReaderTheme) || 'sepia'
  })
  const [fontSize, setFontSize] = useState<number>(() => {
    return Number(localStorage.getItem('taskflow_reader_fontsize')) || 18
  })
  const [lineHeight, setLineHeight] = useState<number>(() => {
    return Number(localStorage.getItem('taskflow_reader_lineheight')) || 1.8
  })
  const [maxWidth, setMaxWidth] = useState<number>(() => {
    return Number(localStorage.getItem('taskflow_reader_maxwidth')) || 780
  })
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>(() => {
    return (localStorage.getItem('taskflow_reader_fontfamily') as ReaderFontFamily) || 'sans'
  })
  const [layoutColumn, setLayoutColumn] = useState<ReaderLayoutColumn>(() => {
    return (localStorage.getItem('taskflow_reader_layout_column') as ReaderLayoutColumn) || 'single'
  })

  // 阅读布局模式：'scroll' 上下无缝连续滑动 (微信读书主打)，'page' 单节翻页
  const [readingMode, setReadingMode] = useState<'scroll' | 'page'>('scroll')

  // 微信读书风格交互控制：抽屉、设置浮窗、划词批注浮窗
  const [showControls, setShowControls] = useState(true)
  const [activeDrawer, setActiveDrawer] = useState<ReaderDrawerTab>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [selectionPopover, setSelectionPopover] = useState<{
    text: string
    x: number
    y: number
    chapterIndex: number
    chapterTitle: string
  } | null>(null)

  const [inspectedHighlight, setInspectedHighlight] = useState<{
    id: string
    x: number
    y: number
  } | null>(null)

  const {
    highlights,
    bookmarks,
    addHighlight,
    updateHighlightNote,
    updateHighlightColor,
    removeHighlight,
    toggleBookmark,
    removeBookmark,
  } = useReaderAnnotations(book.id)

  // 自动滚动引擎状态
  const [isAutoScrolling, setIsAutoScrolling] = useState(false)
  const [autoScrollSpeed, setAutoScrollSpeed] = useState<number>(() => {
    return Number(localStorage.getItem('taskflow_reader_autoscroll_speed')) || 1.5
  })
  const autoScrollRafRef = useRef<number | null>(null)
  const accumulatedScrollRef = useRef<number>(0)
  const [isPausedByManualScroll, setIsPausedByManualScroll] = useState(false)
  const manualScrollResumeTimerRef = useRef<NodeJS.Timeout | null>(null)
  // 定时自动翻页（用于 PDF 文档或单节翻页模式，单位：秒/页）
  const [autoPageTurnInterval, setAutoPageTurnInterval] = useState<number>(15)
  const [pageTurnRemaining, setPageTurnRemaining] = useState<number>(15)
  // 视线聚焦辅助线
  const [showReadingGuideLine, setShowReadingGuideLine] = useState<boolean>(() => {
    return localStorage.getItem('taskflow_reader_guideline') === 'true'
  })

  // AI 智能矫正目录状态
  const [isCorrectingTOC, setIsCorrectingTOC] = useState(false)
  const [aiTOCSuccessMsg, setAiTOCSuccessMsg] = useState<string | null>(null)
  const [aiTOCErrorMsg, setAiTOCErrorMsg] = useState<string | null>(null)

  // 进度与章节定位
  const [currentChapterIndex, setCurrentChapterIndex] = useState(0)
  const [currentPage, setCurrentPage] = useState<number>(() => {
    return associatedPlan?.completed_pages ? Math.max(1, associatedPlan.completed_pages) : 1
  })
  const [pdfTotalPages, setPdfTotalPages] = useState<number>(book.total_pages || 100)
  const [progressPercentage, setProgressPercentage] = useState(0)

  // 计时与统计 (专注阅读时长统计)
  const [readingSeconds, setReadingSeconds] = useState(0)
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // 电子书渲染数据
  const [epubChapters, setEpubChapters] = useState<EpubChapter[]>([])
  const [textContent, setTextContent] = useState<string[]>([])
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const pdfDocRef = useRef<any>(null)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)

  // 1. 加载文件二进制数据 (从 IndexedDB 或云端 URL / Supabase Storage)
  useEffect(() => {
    if (!isOpen) return

    let isMounted = true
    setIsLoading(true)
    setLoadError(null)

    async function loadData() {
      try {
        // 先查本地 IndexedDB
        let buffer = await getBookBinary(book.id)

        // 若本地没有，尝试从云端书库拉取
        if (!buffer) {
          buffer = await downloadBookFileFromStorage(book)
          if (buffer) {
            // 自动存回本地 IndexedDB，下次免下载秒开
            saveBookBinary(book.id, buffer, book.file_name || 'book').catch(() => {})
          }
        }

        if (!isMounted) return

        if (buffer) {
          setFileBuffer(buffer)
          await parseBufferForReading(buffer)
        } else {
          setIsLoading(false)
        }
      } catch (err: any) {
        if (!isMounted) return
        setLoadError(err.message || '加载书籍文件失败')
        setIsLoading(false)
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [isOpen, book.id, book.cloud_file_url])

  // 2. 解析文件供直接阅读渲染
  const parseBufferForReading = async (buffer: ArrayBuffer) => {
    setIsLoading(true)
    try {
      const format = (book.file_format || '').toLowerCase()

      if (format === 'epub' || book.file_name?.endsWith('.epub')) {
        await parseEpubContent(buffer)
      } else if (format === 'pdf' || book.file_name?.endsWith('.pdf')) {
        await parsePdfContent(buffer)
      } else {
        // TXT / Markdown
        parseTextContent(buffer)
      }
    } catch (err: any) {
      console.error('[BookReader] parseBufferForReading error:', err)
      setLoadError(err.message || '解析书籍内容失败')
    } finally {
      setIsLoading(false)
    }
  }

  // 解析 EPUB 内容与章节，并提取真实的 NCX/NAV 章节名和完整图片
  const parseEpubContent = async (buffer: ArrayBuffer) => {
    const zip = await JSZip.loadAsync(buffer)

    // 读取 META-INF/container.xml 找到 OPF 路径
    const containerXml = await zip.file('META-INF/container.xml')?.async('text')
    let opfPath = 'content.opf'
    if (containerXml) {
      const doc = new DOMParser().parseFromString(containerXml, 'application/xml')
      const rootfile = doc.querySelector('rootfile')
      if (rootfile && rootfile.getAttribute('full-path')) {
        opfPath = rootfile.getAttribute('full-path')!
      }
    }

    const opfContent = await zip.file(opfPath)?.async('text')
    if (!opfContent) throw new Error('无法读取 EPUB 描述文件')

    const opfDir = opfPath.includes('/') ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : ''
    const doc = new DOMParser().parseFromString(opfContent, 'application/xml')

    // Manifest: 收集所有资源映射及 TOC 文件路径 (ncx / nav)
    const manifestItems = new Map<string, string>()
    let ncxHref: string | null = null
    let navHref: string | null = null

    doc.querySelectorAll('manifest > item').forEach((item) => {
      const id = item.getAttribute('id') || ''
      const href = item.getAttribute('href') || ''
      const mediaType = item.getAttribute('media-type') || ''
      const props = item.getAttribute('properties') || ''

      if (id && href) manifestItems.set(id, href)
      if (mediaType === 'application/x-dtbncx+xml' || id.toLowerCase().includes('ncx') || href.endsWith('.ncx')) {
        ncxHref = href
      }
      if (props.includes('nav') || id.toLowerCase().includes('nav') || href.includes('nav.xhtml') || href.includes('toc.xhtml')) {
        navHref = href
      }
    })

    // 解析 NCX 目录结构得到真实的章节名称映射 (href/file -> Title)
    const ncxTitleMap = new Map<string, string>()
    if (ncxHref) {
      const ncxFile = zip.file(opfDir + ncxHref) || zip.file(ncxHref) || zip.file(decodeURIComponent(opfDir + ncxHref))
      if (ncxFile) {
        try {
          const ncxContent = await ncxFile.async('text')
          const ncxDoc = new DOMParser().parseFromString(ncxContent, 'application/xml')
          ncxDoc.querySelectorAll('navPoint').forEach((np) => {
            const labelText = np.querySelector('navLabel > text')?.textContent?.trim()
            const contentSrc = np.querySelector('content')?.getAttribute('src')?.split('#')[0]
            if (labelText && contentSrc) {
              ncxTitleMap.set(contentSrc, labelText)
              ncxTitleMap.set(decodeURIComponent(contentSrc), labelText)
              const baseName = contentSrc.split('/').pop() || contentSrc
              ncxTitleMap.set(baseName, labelText)
            }
          })
        } catch {}
      }
    }

    // Spine 排序
    const spineItemRefs: string[] = []
    doc.querySelectorAll('spine > itemref').forEach((itemref) => {
      const idref = itemref.getAttribute('idref')
      if (idref && manifestItems.has(idref)) {
        spineItemRefs.push(manifestItems.get(idref)!)
      }
    })

    // 提取每个章节的 HTML 内容，并替换内部图片相对路径
    const extractedChapters: EpubChapter[] = []

    for (let i = 0; i < spineItemRefs.length; i++) {
      const href = spineItemRefs[i]
      const fullPath = opfDir + href
      const chapterFile = zip.file(fullPath) || zip.file(decodeURIComponent(fullPath))
      if (!chapterFile) continue

      let rawHtml = await chapterFile.async('text')
      const chapterDoc = new DOMParser().parseFromString(rawHtml, 'text/html')

      // 提取标题：优先 NCX/NAV 真实章节目录
      const baseHref = href.split('/').pop() || href
      let title = ncxTitleMap.get(href) || ncxTitleMap.get(baseHref) || ''

      // 1. 若已有合法且非未知的已保存章节标题，优先复用（防止重新解析时抹除已矫正的标题）
      if (!title || /^(未知|未命名|无标题|无题|untitled|unknown)$/i.test(title.trim())) {
        if (
          book.chapters &&
          book.chapters[i]?.title &&
          !/^(未知|未命名|无标题|无题|untitled|unknown)$/i.test(book.chapters[i].title.trim())
        ) {
          title = book.chapters[i].title
        }
      }

      // 2. 若依然无标题或属于占位词，在 DOM 中寻找有实质内容的标题（排除纯数字、<title>未知</title>等）
      if (!title || /^(未知|未命名|无标题|无题|untitled|unknown)$/i.test(title.trim())) {
        const headingCandidates = Array.from(
          chapterDoc.querySelectorAll('h1, h2, h3, h4, .chapter-title, p strong, p b, .title')
        )
        for (const el of headingCandidates) {
          const t = el.textContent?.replace(/\s+/g, ' ').trim() || ''
          // 过滤纯数字、符号或占位字符
          if (
            t &&
            !/^\d+$/.test(t) &&
            t.length >= 2 &&
            t.length <= 60 &&
            !/^(未知|未命名|无标题|无题|untitled|unknown|chapter|text|page\s*\d+)$/i.test(t)
          ) {
            title = t
            break
          }
        }
      }

      // 3. 识别封面、扉页、目录
      if (i === 0 && (href.toLowerCase().includes('cover') || title.toLowerCase() === 'cover')) {
        title = '封面'
      } else if (href.toLowerCase().includes('titlepage')) {
        title = '扉页'
      } else if (href.toLowerCase().includes('toc') && !title.includes('目录')) {
        title = '目录'
      } else if (!title || /^(未知|未命名|无标题|无题|untitled|unknown)$/i.test(title.trim())) {
        // 4. 从正文第一段有意义文本中尝试识别章节名（例如“第六章 思维之乐”或“第一节 体验的结构”）
        const bodyText = chapterDoc.body?.textContent?.replace(/\s+/g, ' ').trim() || ''
        const firstLine = bodyText.slice(0, 45).split(/[。！？\n]/)[0]?.trim() || ''
        if (
          firstLine &&
          firstLine.length >= 2 &&
          firstLine.length <= 35 &&
          !/^(未知|未命名|untitled)/i.test(firstLine) &&
          /(章|节|篇|部|序|引言|结语|心流|导论|前言|致谢)/.test(firstLine)
        ) {
          title = firstLine
        } else {
          const prevChapter = extractedChapters[extractedChapters.length - 1]
          if (prevChapter && !prevChapter.title.includes('封面') && !prevChapter.title.includes('目录')) {
            const cleanPrev = prevChapter.title.replace(/\s*\(续.*?\)$/, '')
            title = `${cleanPrev} (续)`
          } else {
            title = `第 ${i + 1} 节`
          }
        }
      }

      // 替换图片引用：兼容 <img> 以及 SVG 内嵌的 <image xlink:href="...">
      const imgElements = chapterDoc.querySelectorAll('img, image')
      for (let j = 0; j < imgElements.length; j++) {
        const img = imgElements[j]
        const src = img.getAttribute('src') || img.getAttribute('xlink:href') || img.getAttribute('href')
        if (src && !src.startsWith('http') && !src.startsWith('data:')) {
          const chapterDir = fullPath.includes('/') ? fullPath.substring(0, fullPath.lastIndexOf('/') + 1) : ''
          const imgPath = resolveRelativePath(chapterDir, src)
          const imgZipFile = zip.file(imgPath) || zip.file(decodeURIComponent(imgPath))
          if (imgZipFile) {
            const imgData = await imgZipFile.async('base64')
            const ext = imgPath.split('.').pop()?.toLowerCase() || 'jpg'
            const mime = ext === 'png' ? 'image/png' : ext === 'svg' ? 'image/svg+xml' : ext === 'webp' ? 'image/webp' : 'image/jpeg'
            const dataUrl = `data:${mime};base64,${imgData}`
            img.setAttribute('src', dataUrl)
            img.setAttribute('xlink:href', dataUrl)
            img.setAttribute('href', dataUrl)
          }
        }
      }

      // 清除可能截断内容或阻碍滚动的破坏性内联样式 (如 overflow:hidden, height:100vh)
      if (chapterDoc.body) {
        chapterDoc.body.style.height = 'auto'
        chapterDoc.body.style.overflow = 'visible'
        chapterDoc.body.querySelectorAll('*').forEach((el: any) => {
          const s = el.getAttribute('style') || ''
          if (s.includes('overflow') || s.includes('height') || s.includes('position: fixed') || s.includes('position: absolute')) {
            el.style.overflow = 'visible'
            el.style.height = 'auto'
            el.style.maxHeight = 'none'
            if (el.style.position === 'fixed' || el.style.position === 'absolute') {
              el.style.position = 'static'
            }
          }
        })
      }

      // 获取 body 内容与纯文本（支撑全书正文搜索）
      const bodyHtml = chapterDoc.body ? chapterDoc.body.innerHTML : rawHtml
      const plainText = (chapterDoc.body?.textContent || '').replace(/\s+/g, ' ').trim()
      extractedChapters.push({
        id: `ch_${i}`,
        title,
        html: bodyHtml,
        href,
        plainText,
      })
    }

    setEpubChapters(extractedChapters)
  }

  // 相对路径解析辅助函数
  const resolveRelativePath = (base: string, relative: string) => {
    const stack = base.split('/').filter(Boolean)
    const parts = relative.split('/')
    for (const part of parts) {
      if (part === '.') continue
      if (part === '..') {
        stack.pop()
      } else {
        stack.push(part)
      }
    }
    return stack.join('/')
  }

  // 解析 PDF
  const parsePdfContent = async (buffer: ArrayBuffer) => {
    const loadingTask = pdfjsLib.getDocument({ data: buffer })
    const pdfDoc = await loadingTask.promise
    pdfDocRef.current = pdfDoc
    setPdfTotalPages(pdfDoc.numPages)
    renderPdfPage(currentPage, pdfDoc)
  }

  // 渲染 PDF 指定页
  const renderPdfPage = async (pageNumber: number, pdfInstance?: any) => {
    const pdf = pdfInstance || pdfDocRef.current
    if (!pdf) return

    try {
      const page = await pdf.getPage(pageNumber)
      const canvas = pdfCanvasRef.current
      if (!canvas) return

      const context = canvas.getContext('2d')
      if (!context) return

      // Retina 屏幕高 DPI 清晰渲染
      const pixelRatio = window.devicePixelRatio || 1
      const viewport = page.getViewport({ scale: 1.5 })

      canvas.height = viewport.height * pixelRatio
      canvas.width = viewport.width * pixelRatio
      canvas.style.height = `${viewport.height}px`
      canvas.style.width = `${viewport.width}px`

      context.scale(pixelRatio, pixelRatio)

      const renderContext = {
        canvasContext: context,
        viewport,
      }

      await page.render(renderContext).promise
    } catch (err: any) {
      if (err.name !== 'RenderingCancelledException') {
        console.warn('PDF render page error:', err)
      }
    }
  }

  // 解析纯文本
  const parseTextContent = (buffer: ArrayBuffer) => {
    let decoder = new TextDecoder('utf-8')
    let text = decoder.decode(buffer)
    if (text.includes('')) {
      try {
        decoder = new TextDecoder('gbk')
        text = decoder.decode(buffer)
      } catch {}
    }
    const paragraphs = text
      .split('\n')
      .map((p) => p.trim())
      .filter(Boolean)
    setTextContent(paragraphs)
  }

  // 监听容器上下连续滑动，实时计算进度与当前可视章节
  const handleContainerScroll = () => {
    const container = scrollContainerRef.current
    if (!container) return

    // 1. 计算总滚动百分比
    const maxScroll = container.scrollHeight - container.clientHeight
    if (maxScroll > 0) {
      const pct = Math.min(100, Math.max(0, Math.round((container.scrollTop / maxScroll) * 100)))
      setProgressPercentage(pct)
    }

    // 2. 识别当前视口顶部的章节
    if (readingMode === 'scroll') {
      const sections = container.querySelectorAll('.chapter-section')
      const containerTop = container.getBoundingClientRect().top
      for (let i = 0; i < sections.length; i++) {
        const rect = sections[i].getBoundingClientRect()
        if (rect.bottom > containerTop + 80) {
          setCurrentChapterIndex(i)
          break
        }
      }
    }
  }

  // 点击目录章节立即平滑跳转到对应章节位置
  const jumpToChapter = (index: number) => {
    if (index < 0 || index >= epubChapters.length) return
    setCurrentChapterIndex(index)

    if (readingMode === 'scroll') {
      const targetEl = document.getElementById(`chapter-section-${index}`)
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    } else {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  // 调用 AI 智能分析与矫正当前书籍目录大纲
  const handleAICorrectTOC = async () => {
    if (epubChapters.length === 0) return
    setIsCorrectingTOC(true)
    setAiTOCErrorMsg(null)
    setAiTOCSuccessMsg(null)

    try {
      // 提取每个章节的 HTML 标题线索 + 开篇纯文本摘要（最多 180 字），为 AI 提供精准的章节真实线索
      const chaptersWithExcerpt = epubChapters.map((ch, idx) => {
        let excerpt = ''
        let headingHint = ''
        try {
          const doc = new DOMParser().parseFromString(ch.html, 'text/html')
          const headingEl = doc.querySelector('h1, h2, h3, h4')
          const rawHeading = headingEl?.textContent?.replace(/\s+/g, ' ').trim() || ''
          if (rawHeading && rawHeading.length <= 60) {
            headingHint = rawHeading
          }
          excerpt = doc.body.textContent?.replace(/\s+/g, ' ').trim() || ''
        } catch {
          excerpt = ch.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
        }
        return {
          index: idx + 1,
          title: ch.title,
          headingHint: headingHint || undefined,
          excerpt: excerpt.slice(0, 180),
          charCount: excerpt.length,
        }
      })

      const correctedList = await correctBookTOCWithAI({
        bookTitle: book.title,
        author: book.author,
        chapters: chaptersWithExcerpt,
      })

      if (correctedList && correctedList.length > 0) {
        // 1. 更新当前阅读器中的章节标题
        const updatedEpubChapters = epubChapters.map((ch, idx) => {
          const matched = correctedList.find((c) => c.index === idx + 1)
          return {
            ...ch,
            title: matched?.title || ch.title,
          }
        })
        setEpubChapters(updatedEpubChapters)

        // 2. 自动同步保存回书籍主数据与云端 (book.chapters)
        const updatedChaptersData: BookChapter[] = updatedEpubChapters.map((ch, idx) => {
          const existing = book.chapters?.[idx]
          const sp =
            existing?.start_page ||
            Math.max(1, Math.round(((idx + 1) / Math.max(1, epubChapters.length)) * book.total_pages))
          const ep = existing?.end_page || sp
          return {
            index: idx + 1,
            title: ch.title,
            start_page: sp,
            end_page: ep,
            page_count: Math.max(1, ep - sp + 1),
          }
        })

        const updatedBook: Book = {
          ...book,
          chapters: updatedChaptersData,
          updated_at: new Date().toISOString(),
        }
        onUpdateBook?.(updatedBook)

        setAiTOCSuccessMsg(`AI 目录矫正成功：已规范整理全部 ${updatedEpubChapters.length} 个章节`)
        setTimeout(() => setAiTOCSuccessMsg(null), 5000)
      }
    } catch (err: any) {
      console.error('AI TOC Correction error:', err)
      setAiTOCErrorMsg(err?.message || 'AI 矫正目录失败，请检查网络或在个人设置中配置 API Key')
      setTimeout(() => setAiTOCErrorMsg(null), 6000)
    } finally {
      setIsCorrectingTOC(false)
    }
  }

  // 上一页 / 上一屏翻页
  const handlePrevPage = () => {
    const format = (book.file_format || '').toLowerCase()
    if (format === 'pdf' || book.file_name?.endsWith('.pdf')) {
      if (currentPage > 1) {
        const nextP = currentPage - 1
        setCurrentPage(nextP)
        renderPdfPage(nextP)
      }
    } else if (readingMode === 'scroll') {
      // 连续滑动模式下向上翻一整屏
      scrollContainerRef.current?.scrollBy({
        top: -window.innerHeight * 0.8,
        behavior: 'smooth',
      })
    } else {
      // 单节模式下上一节
      if (currentChapterIndex > 0) {
        jumpToChapter(currentChapterIndex - 1)
      }
    }
  }

  // 下一页 / 下一屏翻页
  const handleNextPage = () => {
    const format = (book.file_format || '').toLowerCase()
    if (format === 'pdf' || book.file_name?.endsWith('.pdf')) {
      if (currentPage < pdfTotalPages) {
        const nextP = currentPage + 1
        setCurrentPage(nextP)
        renderPdfPage(nextP)
      }
    } else if (readingMode === 'scroll') {
      // 连续滑动模式下向下翻一整屏
      scrollContainerRef.current?.scrollBy({
        top: window.innerHeight * 0.8,
        behavior: 'smooth',
      })
    } else {
      // 单节模式下下一节
      if (currentChapterIndex < epubChapters.length - 1) {
        jumpToChapter(currentChapterIndex + 1)
      }
    }
  }

  // 切换自动滚动主控制
  const toggleAutoScroll = () => {
    if (!isAutoScrolling) {
      // 若处于 EPUB/TXT 的单节翻页模式，自动无缝切换为连读滑动，防止被单节截断
      if (readingMode === 'page' && book.file_format !== 'pdf' && !book.file_name?.endsWith('.pdf')) {
        setReadingMode('scroll')
      }
      if (scrollContainerRef.current) {
        accumulatedScrollRef.current = scrollContainerRef.current.scrollTop
      }
      setIsAutoScrolling(true)
      setIsPausedByManualScroll(false)
      setPageTurnRemaining(autoPageTurnInterval)
    } else {
      setIsAutoScrolling(false)
      setIsPausedByManualScroll(false)
      if (manualScrollResumeTimerRef.current) {
        clearTimeout(manualScrollResumeTimerRef.current)
      }
    }
  }

  // 监听用户鼠标滚轮/手势滑动：临时挂起自动滚屏，防止与用户视线打架
  const handleWheelOrTouch = () => {
    if (!isAutoScrolling) return

    // 同步最新的真实 scrollTop 到浮点累加器，杜绝位置回跳
    if (scrollContainerRef.current) {
      accumulatedScrollRef.current = scrollContainerRef.current.scrollTop
    }

    // 暂停滚屏
    setIsPausedByManualScroll(true)

    if (manualScrollResumeTimerRef.current) {
      clearTimeout(manualScrollResumeTimerRef.current)
    }

    // 1.8 秒内无新滚动操作后平滑恢复自动滚屏
    manualScrollResumeTimerRef.current = setTimeout(() => {
      if (scrollContainerRef.current) {
        accumulatedScrollRef.current = scrollContainerRef.current.scrollTop
      }
      setIsPausedByManualScroll(false)
    }, 1800)
  }

  // 自动滚动引擎（支持平滑连续滚屏与 PDF/单节定时翻页双模式）
  useEffect(() => {
    if (!isAutoScrolling) {
      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current)
        autoScrollRafRef.current = null
      }
      return
    }

    const isPageFlippingMode =
      book.file_format === 'pdf' || book.file_name?.endsWith('.pdf') || readingMode === 'page'

    // 模式 A：PDF 或单节翻页模式下的定时倒计时自动翻页
    if (isPageFlippingMode) {
      setPageTurnRemaining(autoPageTurnInterval)
      const countdownInterval = setInterval(() => {
        if (isPausedByManualScroll) return
        setPageTurnRemaining((prev) => {
          if (prev <= 1) {
            handleNextPage()
            return autoPageTurnInterval
          }
          return prev - 1
        })
      }, 1000)

      return () => clearInterval(countdownInterval)
    }

    // 模式 B：上下连续连读模式下的高帧率平滑滚屏（带高精度浮点累加）
    const container = scrollContainerRef.current
    if (container) {
      accumulatedScrollRef.current = container.scrollTop
    }

    let lastTimestamp = performance.now()

    const step = (now: number) => {
      const dt = (now - lastTimestamp) / 1000
      lastTimestamp = now

      // 当用户手动微调或浏览时挂起推进
      if (!isPausedByManualScroll) {
        const c = scrollContainerRef.current
        if (c) {
          // 速度基准：1.0x 对应每秒 30 像素
          const pixelsPerSecond = 30 * autoScrollSpeed
          accumulatedScrollRef.current += pixelsPerSecond * dt
          c.scrollTop = accumulatedScrollRef.current

          // 触底自动停止并解除状态
          if (c.scrollTop + c.clientHeight >= c.scrollHeight - 6) {
            setIsAutoScrolling(false)
            setIsPausedByManualScroll(false)
            return
          }
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(step)
    }

    autoScrollRafRef.current = requestAnimationFrame(step)

    return () => {
      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current)
        autoScrollRafRef.current = null
      }
    }
  }, [
    isAutoScrolling,
    autoScrollSpeed,
    readingMode,
    isPausedByManualScroll,
    autoPageTurnInterval,
    book.file_format,
    book.file_name,
  ])

  const updateAutoScrollSpeed = (speed: number) => {
    const clamped = Math.max(0.4, Math.min(6.0, Number(speed.toFixed(1))))
    setAutoScrollSpeed(clamped)
    localStorage.setItem('taskflow_reader_autoscroll_speed', String(clamped))
  }

  const toggleReadingGuideLine = () => {
    setShowReadingGuideLine((prev) => {
      const next = !prev
      localStorage.setItem('taskflow_reader_guideline', String(next))
      return next
    })
  }

  // 键盘快捷翻页与自动滚动调速监听
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (e.key === ' ') {
        e.preventDefault()
        toggleAutoScroll()
      } else if (e.key === '=' || e.key === '+' || e.key === ']') {
        e.preventDefault()
        updateAutoScrollSpeed(autoScrollSpeed + 0.2)
      } else if (e.key === '-' || e.key === '_' || e.key === '[') {
        e.preventDefault()
        updateAutoScrollSpeed(autoScrollSpeed - 0.2)
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        handlePrevPage()
      } else if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        handleNextPage()
      } else if (e.key === 'Escape') {
        handleExit()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [
    isOpen,
    readingMode,
    currentChapterIndex,
    currentPage,
    epubChapters.length,
    pdfTotalPages,
    isAutoScrolling,
    autoScrollSpeed,
  ])

  // 专注计时器
  useEffect(() => {
    if (!isOpen) return
    timerIntervalRef.current = setInterval(() => {
      setReadingSeconds((prev) => prev + 1)
    }, 1000)

    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }
  }, [isOpen])

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60)
    const secs = totalSec % 60
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }

  // 偏好设置持久化
  const updateTheme = (t: ReaderTheme) => {
    setTheme(t)
    localStorage.setItem('taskflow_reader_theme', t)
  }

  const updateFontSize = (delta: number) => {
    setFontSize((prev) => {
      const next = Math.max(12, Math.min(32, prev + delta))
      localStorage.setItem('taskflow_reader_fontsize', String(next))
      return next
    })
  }

  const updateLineHeight = (lh: number) => {
    setLineHeight(lh)
    localStorage.setItem('taskflow_reader_lineheight', String(lh))
  }

  // 本地补传电子书文件并同步至云端书库
  const handleUploadLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsLoading(true)
    setLoadError(null)
    setCloudSyncStatus('正在载入并解析本地文件...')
    try {
      // 1. 立即缓存至本地 IndexedDB，保证本设备立即秒开阅读
      await saveBookBinary(book.id, file, file.name)
      const buffer = await file.arrayBuffer()
      setFileBuffer(buffer)
      await parseBufferForReading(buffer)

      // 2. 检测文件格式并组装更新对象
      const ext = file.name.split('.').pop()?.toLowerCase() || book.file_format || 'epub'
      let updatedBookData: Book = {
        ...book,
        file_name: file.name,
        file_size: file.size,
        file_format: (ext as any) || book.file_format,
      }

      // 3. 异步/同步将原书上传至 Supabase Storage 云端书库
      setIsUploadingToCloud(true)
      setCloudSyncStatus('正在同步原书至云端书库...')
      uploadBookFileToStorage(file, file.name, book.id)
        .then((res) => {
          setIsUploadingToCloud(false)
          if (res.success && res.url) {
            updatedBookData = {
              ...updatedBookData,
              cloud_file_url: res.url,
              cloud_synced: true,
              updated_at: new Date().toISOString(),
            }
            onUpdateBook?.(updatedBookData)
            setCloudSyncStatus('已成功备份同步至云端书库')
            setTimeout(() => setCloudSyncStatus(null), 4000)
          } else {
            onUpdateBook?.(updatedBookData)
            if (res.error) {
              setCloudSyncStatus(`本地已就绪 (云端提示: ${res.error})`)
              setTimeout(() => setCloudSyncStatus(null), 5000)
            }
          }
        })
        .catch(() => {
          setIsUploadingToCloud(false)
          onUpdateBook?.(updatedBookData)
          setCloudSyncStatus(null)
        })
    } catch (err: any) {
      setLoadError(err.message || '上传文件失败')
      setIsLoading(false)
      setIsUploadingToCloud(false)
      setCloudSyncStatus(null)
    }
  }

  // 退出阅读器时同步进度与专注时长
  const handleExit = () => {
    const elapsedMins = Math.max(1, Math.round(readingSeconds / 60))
    let calculatedPage = currentPage
    if ((book.file_format === 'epub' || book.file_name?.endsWith('.epub')) && epubChapters.length > 0) {
      calculatedPage = Math.round(
        ((currentChapterIndex + 1) / Math.max(1, epubChapters.length)) * book.total_pages
      )
    }

    if (onUpdateProgress) {
      onUpdateProgress(book.id, calculatedPage, elapsedMins)
    }
    onClose()
  }

  // 预计算注入了正文划线标记的章节 HTML（保证滚动 60fps 流畅）
  const highlightedChapterHtmls = useMemo(() => {
    if (epubChapters.length === 0) return []
    return epubChapters.map((ch, idx) => {
      const chHighlights = highlights.filter((h) => h.chapterIndex === idx)
      return chHighlights.length > 0 ? applyHighlightsToHtml(ch.html, chHighlights) : ch.html
    })
  }, [epubChapters, highlights])

  if (!isOpen) return null

  const currentTheme = THEME_STYLES[theme]
  const currentEpubChapter = epubChapters[currentChapterIndex]
  const isPdfBook = book.file_format === "pdf" || Boolean(book.file_name?.endsWith(".pdf"))

  // 计算当前阅读进度百分比与剩余阅读预估
  let displayPercentage = progressPercentage
  if (displayPercentage === 0) {
    if (isPdfBook) {
      displayPercentage = Math.round((currentPage / Math.max(1, pdfTotalPages)) * 100)
    } else if (epubChapters.length > 0) {
      displayPercentage = Math.round(((currentChapterIndex + 1) / epubChapters.length) * 100)
    }
  }

  const remainingPages = Math.max(0, Math.round((book.total_pages || 200) * (1 - displayPercentage / 100)))
  const estimatedMinutesLeft = Math.max(1, Math.round(remainingPages * 1.1))

  const updateFontFamily = (f: ReaderFontFamily) => {
    setFontFamily(f)
    localStorage.setItem("taskflow_reader_fontfamily", f)
  }

  const updateMaxWidth = (w: number) => {
    setMaxWidth(w)
    localStorage.setItem("taskflow_reader_maxwidth", String(w))
  }

  const updateLayoutColumn = (col: ReaderLayoutColumn) => {
    setLayoutColumn(col)
    localStorage.setItem("taskflow_reader_layout_column", col)
  }

  const isCurrentBookmarked = bookmarks.some(
    (b) => b.chapterIndex === currentChapterIndex && (!isPdfBook || b.pageNumber === currentPage)
  )

  const handleToggleBookmark = () => {
    const chTitle = isPdfBook
      ? `第 ${currentPage} 页`
      : currentEpubChapter?.title || `第 ${currentChapterIndex + 1} 节`
    const excerpt = currentEpubChapter?.plainText?.slice(0, 80)
    toggleBookmark({
      chapterIndex: currentChapterIndex,
      chapterTitle: chTitle,
      pageNumber: isPdfBook ? currentPage : undefined,
      excerpt,
    })
  }

  const handleToggleDrawer = (tab: Exclude<ReaderDrawerTab, null>) => {
    setIsSettingsOpen(false)
    setActiveDrawer((prev) => (prev === tab ? null : tab))
  }

  const handleToggleDarkQuick = () => {
    updateTheme(currentTheme.isDark ? "sepia" : "dark")
  }

  const handleMouseUpTextSelection = () => {
    const sel = window.getSelection()
    if (!sel || sel.isCollapsed) {
      return
    }
    const text = sel.toString().trim()
    if (text.length < 2) return
    const range = sel.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    if (!rect || (rect.width === 0 && rect.height === 0)) return

    // 精确定位划词所在的章节索引（支持上下连读模式跨章节划词）
    let targetChapIdx = currentChapterIndex
    const commonEl =
      range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? (range.commonAncestorContainer as HTMLElement)
        : range.commonAncestorContainer.parentElement
    const articleEl = commonEl?.closest('article[data-chapter-idx]')
    if (articleEl) {
      const parsedIdx = Number(articleEl.getAttribute('data-chapter-idx'))
      if (!Number.isNaN(parsedIdx)) targetChapIdx = parsedIdx
    }

    setInspectedHighlight(null)
    setSelectionPopover({
      text,
      x: rect.left + rect.width / 2,
      y: rect.top - 8,
      chapterIndex: targetChapIdx,
      chapterTitle: epubChapters[targetChapIdx]?.title || `第 ${targetChapIdx + 1} 节`,
    })
  }

  // 双栏模式仅在桌面大屏且处于非 PDF 模式时激活，提升阅读舒适度
  const effectiveWidth = layoutColumn === "double" && !isPdfBook ? Math.max(maxWidth, 1060) : maxWidth
  const chapterHighlights = highlights.filter((h) => h.chapterIndex === currentChapterIndex)

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col ${currentTheme.backdropBg} ${currentTheme.text} transition-colors duration-200 select-text overflow-hidden`}
      style={{
        fontFamily:
          fontFamily === "serif"
            ? "Georgia, Songti SC, SimSun, serif"
            : fontFamily === "kaiti"
            ? "KaiTi, STKaiti, serif"
            : "system-ui, -apple-system, PingFang SC, sans-serif",
      }}
    >
      {/* 注入微信读书风格排版 CSS */}
      <style>{`
        .reader-html-content {
          overflow: visible !important;
          height: auto !important;
          max-height: none !important;
          word-break: break-word !important;
        }
        .reader-html-content * {
          max-height: none !important;
          box-sizing: border-box !important;
        }
        .reader-html-content p {
          margin-bottom: 1.35em !important;
          text-align: justify !important;
          text-justify: inter-ideograph !important;
          text-indent: 2em !important;
          line-height: inherit !important;
        }
        .reader-html-content h1, .reader-html-content h2, .reader-html-content h3 {
          margin-top: 1.6em !important;
          margin-bottom: 0.8em !important;
          font-weight: 700 !important;
          line-height: 1.4 !important;
          break-after: avoid !important;
        }
        .reader-html-content img, .reader-html-content svg {
          max-width: 100% !important;
          height: auto !important;
          max-height: 70vh !important;
          object-fit: contain !important;
          margin: 1.5rem auto !important;
          display: block !important;
          border-radius: 10px !important;
          break-inside: avoid !important;
        }
        .reader-html-content svg image {
          width: 100% !important;
          height: auto !important;
        }
        /* 微信读书风格正文划线与想法角标 */
        .reader-hl {
          border-radius: 3px;
          padding: 1px 0;
          color: inherit !important;
          cursor: pointer;
          transition: filter 120ms ease;
        }
        .reader-hl:hover {
          filter: brightness(0.95);
        }
        .reader-hl-amber {
          background-color: rgba(251, 191, 36, 0.24) !important;
          border-bottom: 2px solid rgba(245, 158, 11, 0.72);
        }
        .reader-hl-emerald {
          background-color: rgba(16, 185, 129, 0.20) !important;
          border-bottom: 2px solid rgba(16, 185, 129, 0.72);
        }
        .reader-hl-sky {
          background-color: rgba(56, 189, 248, 0.22) !important;
          border-bottom: 2px solid rgba(14, 165, 233, 0.72);
        }
        .reader-hl-rose {
          background-color: rgba(251, 113, 133, 0.22) !important;
          border-bottom: 2px solid rgba(244, 63, 94, 0.72);
        }
        .reader-hl-noted::after {
          content: ' ✎';
          font-size: 0.72em;
          opacity: 0.75;
          vertical-align: super;
          margin-left: 1px;
        }
      `}</style>

      {/* 极简顶部悬浮导航条 (避让 macOS 红黄绿窗口区) */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
          showControls ? "translate-y-0 opacity-100" : "-translate-y-full opacity-0 pointer-events-none"
        } ${currentTheme.chromeBg} border-b ${currentTheme.border} pl-20 sm:pl-24 pr-4 sm:pr-6 py-2 flex items-center justify-between select-none`}
      >
        <div className="flex items-center space-x-3 min-w-0">
          <button
            type="button"
            onClick={handleExit}
            className={`px-3 py-1 rounded-full ${currentTheme.hoverBg} border ${currentTheme.border} transition-colors flex items-center space-x-1 text-xs font-semibold shrink-0 cursor-pointer`}
            title="退出阅读并同步进度 (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">退出</span>
          </button>

          <div className="min-w-0 flex items-center space-x-2">
            <h3 className="text-xs sm:text-sm font-bold truncate max-w-[180px] sm:max-w-xs">
              《{book.title}》
            </h3>
            <span className={`text-[11px] truncate hidden md:inline ${currentTheme.mutedText}`}>
              · {currentEpubChapter?.title || (book.author ? `${book.author} 著` : "沉浸专研")}
            </span>
          </div>
        </div>

        {/* 右侧极简状态胶囊 */}
        <div className="flex items-center space-x-2 shrink-0">
          {chapterHighlights.length > 0 && (
            <button
              type="button"
              onClick={() => handleToggleDrawer("notes")}
              className="hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-500 dark:text-amber-300 text-[11px] font-medium cursor-pointer"
              title="查看本章划线与想法"
            >
              <span>本章 {chapterHighlights.length} 条划线</span>
            </button>
          )}

          {isCurrentBookmarked && (
            <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-1 rounded-full bg-sky-500/15 text-sky-500 text-[11px] font-medium">
              <Bookmark className="w-3 h-3 fill-current" />
              <span>已加书签</span>
            </span>
          )}

          <div className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full ${currentTheme.subtleBg} text-xs font-mono font-medium`}>
            <Clock className={`w-3.5 h-3.5 ${currentTheme.accentText}`} />
            <span>{formatTimer(readingSeconds)}</span>
          </div>

          {cloudSyncStatus ? (
            <div className={`hidden lg:flex items-center space-x-1 px-2.5 py-1 rounded-full border text-[11px] font-medium ${currentTheme.accentSoftBg}`}>
              {isUploadingToCloud && <Loader2 className="w-3 h-3 animate-spin" />}
              <span>{cloudSyncStatus}</span>
            </div>
          ) : book.cloud_file_url ? (
            <div
              className={`hidden lg:flex items-center space-x-1 px-2.5 py-1 rounded-full border text-[11px] font-medium ${currentTheme.accentSoftBg}`}
              title="电子书原文件已备份至云端"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>已同步云端</span>
            </div>
          ) : null}
        </div>
      </header>

      {/* 中央主阅读视口（纸张画布 + 沉浸正文） */}
      <div
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        onWheel={handleWheelOrTouch}
        onTouchMove={handleWheelOrTouch}
        onMouseUp={handleMouseUpTextSelection}
        onClick={(e) => {
          const target = e.target as HTMLElement
          const markEl = target.closest('mark[data-hl-id]') as HTMLElement | null
          if (markEl) {
            const hlId = markEl.getAttribute('data-hl-id')
            if (hlId) {
              const rect = markEl.getBoundingClientRect()
              setSelectionPopover(null)
              setInspectedHighlight({
                id: hlId,
                x: rect.left + rect.width / 2,
                y: rect.top - 8,
              })
              return
            }
          }
          if (target.closest("button, a, input, textarea, [role=\"button\"]")) return
          const sel = window.getSelection()
          if (sel && !sel.isCollapsed) return

          if (inspectedHighlight) {
            setInspectedHighlight(null)
            return
          }
          if (selectionPopover) {
            setSelectionPopover(null)
            return
          }
          if (isSettingsOpen) {
            setIsSettingsOpen(false)
            return
          }
          if (isAutoScrolling) {
            if (isPausedByManualScroll) setIsPausedByManualScroll(false)
            else setIsAutoScrolling(false)
            return
          }
          // 微信读书体验：点击正文空白处优雅显隐上下栏与右侧悬浮坞
          setShowControls((prev) => !prev)
        }}
        className="flex-1 h-full overflow-y-auto px-3 sm:px-8 pt-14 pb-20 flex flex-col items-center relative"
      >
        {/* 视线聚焦点辅助引导线 */}
        {showReadingGuideLine && isAutoScrolling && !isPausedByManualScroll && (
          <div
            className="fixed left-0 right-0 pointer-events-none z-20 flex items-center justify-center transition-opacity duration-300"
            style={{ top: "38%" }}
          >
            <div className="w-full max-w-4xl mx-auto flex items-center px-6">
              <div
                className="h-[1.5px] flex-1 opacity-35"
                style={{
                  background: `linear-gradient(to right, transparent, ${currentTheme.accent}, transparent)`,
                }}
              />
              <span
                className={`px-2.5 py-0.5 text-[10px] font-mono rounded-full select-none backdrop-blur-xs border ${currentTheme.chromeBg} ${currentTheme.border} ${currentTheme.accentText}`}
              >
                视线聚焦点
              </span>
              <div
                className="h-[1.5px] flex-1 opacity-35"
                style={{
                  background: `linear-gradient(to right, transparent, ${currentTheme.accent}, transparent)`,
                }}
              />
            </div>
          </div>
        )}

        {/* 纸感阅读画布卡片 */}
        <div
          className={`w-full shrink-0 min-h-[calc(100vh-8.5rem)] rounded-3xl ${currentTheme.paperBg} border ${currentTheme.border} shadow-sm px-6 sm:px-12 md:px-16 py-8 sm:py-12 transition-all duration-200`}
          style={{
            maxWidth: `${effectiveWidth}px`,
            fontSize: `${fontSize}px`,
            lineHeight: `${lineHeight}`,
          }}
        >
          {/* 加载中 */}
          {isLoading && (
            <div className="py-32 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
              <p className="text-xs font-mono opacity-60">正在载入《{book.title}》全文排版...</p>
            </div>
          )}

          {/* 无本地文件状态 */}
          {!isLoading && !fileBuffer && (
            <div className="py-24 text-center space-y-4 max-w-md mx-auto p-6 rounded-2xl border border-dashed border-black/10 dark:border-white/10">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold">本地暂未缓存本书原始文件</h4>
                <p className="text-xs opacity-60 mt-1 leading-relaxed">
                  请选择本地 EPUB、PDF 或 TXT 电子书。选择后系统将<b>自动保存至离线存储</b>并<b>同步至云端书库</b>，后续打开免下载秒开。
                </p>
              </div>

              {isUploadingToCloud ? (
                <div className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-full bg-emerald-500/10 text-emerald-500 text-xs font-semibold">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>正在解析并同步原书至云端书库...</span>
                </div>
              ) : (
                <label className="ytm-cta-primary inline-flex items-center space-x-1.5 px-5 py-2.5 text-xs cursor-pointer transition-all">
                  <Upload className="w-4 h-4" />
                  <span>选择本地电子书文件（自动同步云端）</span>
                  <input
                    type="file"
                    accept=".epub,.pdf,.txt,.md"
                    onChange={handleUploadLocalFile}
                    className="hidden"
                  />
                </label>
              )}

              {cloudSyncStatus && (
                <p className="text-xs font-medium text-emerald-500 mt-2">{cloudSyncStatus}</p>
              )}
            </div>
          )}

          {/* 1. EPUB 正文渲染 */}
          {!isLoading && epubChapters.length > 0 && (
            <>
              {readingMode === "scroll" ? (
                <div className="space-y-16">
                  {epubChapters.map((ch, idx) => (
                    <article
                      key={ch.id}
                      id={`chapter-section-${idx}`}
                      data-chapter-idx={idx}
                      className="chapter-section pt-4 border-b border-black/[0.05] dark:border-white/[0.06] pb-12 last:border-b-0"
                    >
                      <div className="py-4 mb-6 border-b border-black/[0.05] dark:border-white/[0.06] text-center">
                        <span className={`text-[11px] font-mono uppercase tracking-widest ${currentTheme.mutedText}`}>
                          Chapter {idx + 1} / {epubChapters.length}
                        </span>
                        <h2 className="text-xl font-bold mt-1">{ch.title}</h2>
                      </div>

                      <div
                        className={`reader-html-content leading-relaxed ${
                          layoutColumn === "double" ? "lg:columns-2 lg:gap-12 lg:column-rule" : ""
                        }`}
                        dangerouslySetInnerHTML={{ __html: highlightedChapterHtmls[idx] || ch.html }}
                      />
                    </article>
                  ))}
                </div>
              ) : (
                currentEpubChapter && (
                  <article data-chapter-idx={currentChapterIndex} className="space-y-4 animate-in fade-in duration-200">
                    <div className="py-3 mb-4 border-b border-black/[0.05] dark:border-white/[0.06] text-center">
                      <span className={`text-[11px] font-mono uppercase tracking-widest ${currentTheme.mutedText}`}>
                        Chapter {currentChapterIndex + 1} / {epubChapters.length}
                      </span>
                      <h2 className="text-xl font-bold mt-1">{currentEpubChapter.title}</h2>
                    </div>
                    <div
                      className={`reader-html-content leading-relaxed ${
                        layoutColumn === "double" ? "lg:columns-2 lg:gap-12" : ""
                      }`}
                      dangerouslySetInnerHTML={{
                        __html: highlightedChapterHtmls[currentChapterIndex] || currentEpubChapter.html,
                      }}
                    />
                  </article>
                )
              )}
            </>
          )}

          {/* 2. PDF Canvas 渲染 */}
          {!isLoading && isPdfBook && fileBuffer && (
            <div className="flex flex-col items-center space-y-4 animate-in fade-in duration-200">
              <div className="shadow-xl rounded-xl overflow-hidden border border-black/10">
                <canvas ref={pdfCanvasRef} className="block max-w-full h-auto" />
              </div>
            </div>
          )}

          {/* 3. TXT 纯文本渲染 */}
          {!isLoading && textContent.length > 0 && (
            <article
              data-chapter-idx={0}
              className={`space-y-4 animate-in fade-in duration-200 ${
                layoutColumn === "double" ? "lg:columns-2 lg:gap-12" : ""
              }`}
            >
              {textContent.map((p, idx) => {
                const escaped = p
                  .replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                const markedHtml =
                  highlights.length > 0 ? applyHighlightsToHtml(escaped, highlights) : escaped
                return (
                  <p
                    key={idx}
                    className="indent-8 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: markedHtml }}
                  />
                )
              })}
            </article>
          )}
        </div>
      </div>

      {/* 微信读书风格：右侧悬浮工具坞 */}
      <ReaderFloatingDock
        visible={showControls}
        activeDrawer={activeDrawer}
        isSettingsOpen={isSettingsOpen}
        isBookmarked={isCurrentBookmarked}
        isAutoScrolling={isAutoScrolling}
        highlightsCount={highlights.length}
        bookmarksCount={bookmarks.length}
        themePalette={currentTheme}
        onToggleDrawer={handleToggleDrawer}
        onToggleSettings={() => {
          setActiveDrawer(null)
          setIsSettingsOpen((v) => !v)
        }}
        onToggleBookmark={handleToggleBookmark}
        onToggleAutoScroll={toggleAutoScroll}
        onToggleDarkQuick={handleToggleDarkQuick}
      />

      {/* 划词悬浮菜单（4色划线 / 写想法 / AI 解读 / 复制） */}
      {selectionPopover && (
        <ReaderSelectionPopover
          selectedText={selectionPopover.text}
          position={{ x: selectionPopover.x, y: selectionPopover.y }}
          bookTitle={book.title}
          onHighlight={(color: HighlightColor, note?: string) => {
            addHighlight({
              chapterIndex: selectionPopover.chapterIndex,
              chapterTitle: selectionPopover.chapterTitle,
              text: selectionPopover.text,
              note,
              color,
            })
          }}
          onClose={() => {
            setSelectionPopover(null)
            window.getSelection()?.removeAllRanges()
          }}
        />
      )}

      {/* 点击正文已有划线时弹出的编辑/查看浮窗 */}
      {inspectedHighlight && (() => {
        const activeHl = highlights.find((h) => h.id === inspectedHighlight.id)
        if (!activeHl) return null
        return (
          <ReaderHighlightInspector
            highlight={activeHl}
            position={{ x: inspectedHighlight.x, y: inspectedHighlight.y }}
            onChangeColor={updateHighlightColor}
            onUpdateNote={updateHighlightNote}
            onDelete={removeHighlight}
            onClose={() => setInspectedHighlight(null)}
          />
        )
      })()}

      {/* 左侧滑出多功能抽屉（目录 / 笔记划线 / 书签 / 全文搜） */}
      <ReaderSidebarDrawer
        activeTab={activeDrawer}
        onSelectTab={(tab) => setActiveDrawer(tab)}
        onClose={() => setActiveDrawer(null)}
        themePalette={currentTheme}
        epubChapters={epubChapters}
        bookChapters={book.chapters || []}
        currentChapterIndex={currentChapterIndex}
        currentPage={currentPage}
        isCorrectingTOC={isCorrectingTOC}
        aiTOCSuccessMsg={aiTOCSuccessMsg}
        aiTOCErrorMsg={aiTOCErrorMsg}
        onJumpToChapter={jumpToChapter}
        onJumpToPage={(p) => setCurrentPage(p)}
        onAICorrectTOC={handleAICorrectTOC}
        highlights={highlights}
        bookmarks={bookmarks}
        onRemoveHighlight={removeHighlight}
        onUpdateHighlightNote={updateHighlightNote}
        onRemoveBookmark={removeBookmark}
      />

      {/* 右侧悬浮排版设置弹窗 */}
      <ReaderSettingsPopover
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        themePalette={currentTheme}
        fontFamily={fontFamily}
        fontSize={fontSize}
        lineHeight={lineHeight}
        maxWidth={maxWidth}
        layoutColumn={layoutColumn}
        readingMode={readingMode}
        isAutoScrolling={isAutoScrolling}
        autoScrollSpeed={autoScrollSpeed}
        showReadingGuideLine={showReadingGuideLine}
        onChangeTheme={updateTheme}
        onChangeFontFamily={updateFontFamily}
        onChangeFontSize={updateFontSize}
        onChangeLineHeight={updateLineHeight}
        onChangeMaxWidth={updateMaxWidth}
        onChangeLayoutColumn={updateLayoutColumn}
        onChangeReadingMode={setReadingMode}
        onToggleAutoScroll={toggleAutoScroll}
        onChangeAutoScrollSpeed={updateAutoScrollSpeed}
        onToggleGuideLine={toggleReadingGuideLine}
      />

      {/* 底部极简翻页与进度条 */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-40 transition-all duration-300 ${
          showControls ? "translate-y-0 opacity-100" : "translate-y-full opacity-0 pointer-events-none"
        } ${currentTheme.chromeBg} border-t ${currentTheme.border} px-4 sm:px-8 py-2 flex items-center justify-between select-none`}
      >
        {/* 顶部超薄全书进度线 */}
        <div className={`absolute top-0 left-0 right-0 h-[2px] ${currentTheme.subtleBg}`}>
          <div
            className="h-full transition-all duration-300"
            style={{ width: `${displayPercentage}%`, backgroundColor: currentTheme.accent }}
          />
        </div>

        <div className="flex items-center space-x-1.5">
          {epubChapters.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToChapter(currentChapterIndex - 1)}
              disabled={currentChapterIndex <= 0}
              className={`p-1.5 rounded-full border ${currentTheme.border} ${currentTheme.hoverBg} text-xs font-semibold disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer`}
              title="上一章"
            >
              <ChevronsLeft className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handlePrevPage}
            className={`px-3 py-1 rounded-full border ${currentTheme.border} ${currentTheme.hoverBg} text-xs font-semibold flex items-center space-x-1 transition-all cursor-pointer`}
            title="上一页 (PageUp)"
          >
            <ChevronUp className="w-3.5 h-3.5" />
            <span>上一页</span>
          </button>
        </div>

        <div className="flex items-center space-x-2.5 text-[11px] font-mono">
          <span className={`max-w-[140px] sm:max-w-xs truncate font-medium ${currentTheme.mutedText}`}>
            {epubChapters.length > 0
              ? currentEpubChapter?.title || `第 ${currentChapterIndex + 1} 节`
              : `第 ${currentPage} / ${pdfTotalPages} 页`}
          </span>
          <span className={`px-2 py-0.5 rounded-full border font-bold ${currentTheme.accentSoftBg}`}>
            {displayPercentage}%
          </span>
          <span className={`hidden sm:inline ${currentTheme.mutedText}`}>
            · 约剩 {estimatedMinutesLeft} 分钟
          </span>
        </div>

        <div className="flex items-center space-x-1.5">
          <button
            type="button"
            onClick={handleNextPage}
            className={`px-3.5 py-1 rounded-full text-xs font-bold flex items-center space-x-1 transition-all cursor-pointer active:scale-97 ${currentTheme.ctaBg}`}
            title="下一页 (PageDown / 空格)"
          >
            <span>下一页</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          {epubChapters.length > 0 && (
            <button
              type="button"
              onClick={() => jumpToChapter(currentChapterIndex + 1)}
              disabled={currentChapterIndex >= epubChapters.length - 1}
              className={`p-1.5 rounded-full border ${currentTheme.border} ${currentTheme.hoverBg} text-xs font-semibold disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer`}
              title="下一章"
            >
              <ChevronsRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </footer>

      {/* 悬浮自动滚动控制胶囊 */}
      {isAutoScrolling && (
        <div
          className={`fixed bottom-16 right-6 z-50 flex items-center space-x-2 px-3.5 py-1.5 rounded-full shadow-xl border animate-in fade-in slide-in-from-bottom-3 duration-200 select-none ${currentTheme.chromeBg} ${currentTheme.border} ${currentTheme.text}`}
        >
          {isPausedByManualScroll ? (
            <>
              <div className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-xs font-semibold text-amber-500">手动微调挂起中</span>
              <button
                type="button"
                onClick={() => setIsPausedByManualScroll(false)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${currentTheme.ctaBg}`}
              >
                恢复
              </button>
            </>
          ) : (
            <>
              <div
                className="w-2 h-2 rounded-full animate-ping"
                style={{ backgroundColor: currentTheme.accent }}
              />
              <span className="text-xs font-semibold">
                {isPdfBook || readingMode === "page"
                  ? `自动翻页 (${pageTurnRemaining}s)`
                  : "自动滚动中"}
              </span>
              {!(isPdfBook || readingMode === "page") && (
                <>
                  <span className={`text-xs font-mono font-bold ${currentTheme.accentText}`}>
                    {autoScrollSpeed.toFixed(1)}x
                  </span>
                  <button
                    type="button"
                    onClick={() => updateAutoScrollSpeed(autoScrollSpeed - 0.2)}
                    className={`w-5 h-5 rounded-full ${currentTheme.hoverBg} flex items-center justify-center text-xs font-mono transition-colors cursor-pointer`}
                  >
                    -
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={toggleAutoScroll}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer ${currentTheme.ctaBg}`}
              >
                暂停
              </button>
              {!(isPdfBook || readingMode === "page") ? (
                <button
                  type="button"
                  onClick={() => updateAutoScrollSpeed(autoScrollSpeed + 0.2)}
                  className={`w-5 h-5 rounded-full ${currentTheme.hoverBg} flex items-center justify-center text-xs font-mono transition-colors cursor-pointer`}
                >
                  +
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    handleNextPage()
                    setPageTurnRemaining(autoPageTurnInterval)
                  }}
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold transition-colors cursor-pointer ${currentTheme.ctaBg}`}
                >
                  下一页
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setIsAutoScrolling(false)
              setIsPausedByManualScroll(false)
            }}
            className={`w-5 h-5 rounded-full ${currentTheme.mutedText} ${currentTheme.hoverBg} hover:opacity-100 flex items-center justify-center ml-0.5 text-xs cursor-pointer`}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}
