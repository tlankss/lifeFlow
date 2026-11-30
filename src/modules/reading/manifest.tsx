import React from 'react'
import { BookOpen, Bookmark } from 'lucide-react'
import { TaskFlowModuleDefinition } from '../contract'

function formatDurationCompact(mins: number): string {
  if (!mins || mins <= 0) return '15分钟'
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0 && m > 0) return `${h}小时${m}分钟`
  if (h > 0) return `${h}小时`
  return `${m}分钟`
}

export const readingModule: TaskFlowModuleDefinition = {
  id: 'reading',
  version: '1.0.0',
  meta: {
    name: '阅读规划与私有书库',
    badge: '知识输入模块',
    tagline: 'AI 拍照/目录识页拆书 · 沉浸阅读器 · 进度自动汇入今天',
    description:
      '解决“买书如山倒、读书如抽丝”。通过 AI 将整本书科学拆解为每日页码任务并自动投递至今日待办，内置 EPUB/PDF 阅读器与导读笔记。',
    accentColor: 'sky',
    accentText: 'text-sky-600 dark:text-sky-400',
    accentBorder: 'border-sky-500/30',
    icon: <BookOpen className="w-5 h-5 text-sky-400" />,
    features: ['AI 章节排期生成', 'Today 页码快捷打卡', '私有云书库同步', '结构化导读与笔记'],
    getStatsSummary: (ctx) => `${ctx.books.length} 本藏书 · ${ctx.readingPlans.length} 个阅读计划`,
  },
  navigation: {
    label: '阅读与书库',
    icon: (isActive) => <Bookmark className={`w-4 h-4 shrink-0 ${isActive ? 'fill-current' : ''}`} />,
    getSidebarBadge: (ctx) => {
      const count = ctx.readingPlans.filter((p) => p.status === 'active').length
      return count > 0 ? `${count}在读` : null
    },
    todayFilterLabel: '深度阅读',
    collageSubtitle: (ctx) => {
      const activeCount = ctx.readingPlans.filter((p) => p.status === 'active').length
      return `${ctx.books.length} 本藏书 · ${activeCount} 本在读`
    },
  },
  taskIntegration: {
    matchTaskType: 'reading',
    formatSubtitle: (task, displayEstimatedMinutes) => {
      const parts: string[] = [formatDurationCompact(displayEstimatedMinutes)]
      const meta = task.reading_meta
      if (meta) {
        const span = meta.end_page >= meta.start_page ? meta.end_page - meta.start_page + 1 : 0
        if (span > 0) parts.push(`共 ${span} 页`)
        if (meta.book_title && !task.title.includes(meta.book_title)) {
          parts.unshift(meta.book_title)
        }
      }
      return parts
    },
    renderRowActions: (task, ctx) => {
      if (!task.reading_meta) return null
      return (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              ctx.openReaderFromTask(task)
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-opacity"
          >
            读原书
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              ctx.openReadingProgress(task)
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 ytm-pill-btn px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-opacity"
          >
            记页码
          </button>
        </>
      )
    },
    calendarStyle: {
      pillClass:
        'bg-sky-500/10 border-sky-500/25 text-sky-600 dark:text-sky-300 hover:border-sky-500/50',
      icon: <BookOpen className="w-3 h-3 text-blue-500 shrink-0 mt-0.5" />,
    },
  },
  getAnalyticsContribution: (ctx) => {
    const activeTasks = ctx.tasks.filter((t) => !t.is_deleted && t.task_type === 'reading')
    const completed = activeTasks.filter((t) => t.status === 'completed')
    const pages = completed.reduce((acc, t) => {
      if (t.reading_meta) {
        return acc + Math.max(0, t.reading_meta.end_page - t.reading_meta.start_page + 1)
      }
      return acc
    }, 0)
    const minutesInvested = activeTasks.reduce(
      (acc, t) => acc + (t.actual_minutes || (t.status === 'completed' ? t.estimated_minutes || 25 : 0)),
      0
    )
    return {
      moduleId: 'reading',
      label: '阅读与知识模块',
      subtitle: `${ctx.books.length} 本藏书 · ${ctx.readingPlans.length} 个排期`,
      colorHex: '#38BDF8',
      accentTextClass: 'text-sky-400',
      barClass: 'bg-sky-400',
      minutesInvested,
      completedCount: completed.length,
      totalCount: activeTasks.length,
      highlightMetrics: [
        { value: `${pages} 页`, label: '累计打卡页数' },
        { value: `${completed.length} 章/节`, label: '已完成阅读日课' },
      ],
    }
  },
  getCommandItems: (ctx) => [
    {
      id: 'view_reading',
      group: 'views',
      label: '进入 阅读与私有书库功能区',
      icon: <BookOpen className="w-4 h-4 text-sky-400" />,
      action: () => ctx.navigate('reading'),
    },
  ],
  backup: {
    storageNamespace: 'taskflow_mod_reading',
    exportData: () => {
      try {
        return {
          books: JSON.parse(localStorage.getItem('taskflow_books') || '[]'),
          readingPlans: JSON.parse(localStorage.getItem('taskflow_reading_plans') || '[]'),
        }
      } catch {
        return {}
      }
    },
    importData: (payload) => {
      if (Array.isArray(payload.books)) {
        localStorage.setItem('taskflow_books', JSON.stringify(payload.books))
      }
      if (Array.isArray(payload.readingPlans)) {
        localStorage.setItem('taskflow_reading_plans', JSON.stringify(payload.readingPlans))
      }
    },
  },
}
