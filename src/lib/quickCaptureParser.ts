import { Task } from '../types'

export interface ParsedQuickTask {
  cleanTitle: string
  estimatedMinutes: number
  priority: Task['priority']
  dueDate?: string
  isToday?: boolean
  chips: Array<{
    key: string
    label: string
    tone: 'emerald' | 'amber' | 'rose' | 'sky'
  }>
}

function localOffsetDateStr(offsetDays: number): string {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * 零负担口语快录解析器：支持末尾或句中提取时长 (30m/1.5h/45分钟)、优先级 (!1/p1)、日期 (今天/明天/后天)
 */
export function parseQuickTaskInput(rawInput: string): ParsedQuickTask {
  let working = rawInput.trim()
  const chips: ParsedQuickTask['chips'] = []

  let estimatedMinutes = 30
  let priority: Task['priority'] = 'p2'
  let dueDate: string | undefined
  let isToday: boolean | undefined

  // 1. 时长识别
  const hourMatch = working.match(/(?:^|\s)(\d+(?:\.\d+)?)\s*(?:小时|h)(?=\s|$)/i)
  const minMatch = working.match(/(?:^|\s)(\d+)\s*(?:分钟|min|m)(?=\s|$)/i)
  if (hourMatch) {
    estimatedMinutes = Math.max(5, Math.round(parseFloat(hourMatch[1]) * 60))
    working = working.replace(hourMatch[0], ' ')
    chips.push({ key: 'dur', label: `⏱ ${estimatedMinutes}m`, tone: 'emerald' })
  } else if (minMatch) {
    estimatedMinutes = Math.max(5, parseInt(minMatch[1], 10))
    working = working.replace(minMatch[0], ' ')
    chips.push({ key: 'dur', label: `⏱ ${estimatedMinutes}m`, tone: 'emerald' })
  }

  // 2. 优先级识别 (!1 / !2 / !3 / p1 / p2 / p3)
  const prioMatch = working.match(/(?:^|\s)(?:!([1-3])|[pP]([1-3]))(?=\s|$)/)
  if (prioMatch) {
    const level = prioMatch[1] || prioMatch[2]
    priority = (`p${level}`) as Task['priority']
    working = working.replace(prioMatch[0], ' ')
    chips.push({
      key: 'prio',
      label: level === '1' ? '⚡ P1 关键' : `P${level}`,
      tone: level === '1' ? 'rose' : 'amber',
    })
  }

  // 3. 日期词识别（今天 / 明天 / 后天）
  if (/(?:^|\s)今天(?=\s|$)/.test(working)) {
    dueDate = localOffsetDateStr(0)
    isToday = true
    working = working.replace(/(?:^|\s)今天(?=\s|$)/, ' ')
    chips.push({ key: 'date', label: '☀️ 今天', tone: 'amber' })
  } else if (/(?:^|\s)明天(?=\s|$)/.test(working)) {
    dueDate = localOffsetDateStr(1)
    isToday = false
    working = working.replace(/(?:^|\s)明天(?=\s|$)/, ' ')
    chips.push({ key: 'date', label: '📅 明天', tone: 'sky' })
  } else if (/(?:^|\s)后天(?=\s|$)/.test(working)) {
    dueDate = localOffsetDateStr(2)
    isToday = false
    working = working.replace(/(?:^|\s)后天(?=\s|$)/, ' ')
    chips.push({ key: 'date', label: '📅 后天', tone: 'sky' })
  }

  const cleanTitle = working.replace(/\s+/g, ' ').trim() || rawInput.trim()
  return {
    cleanTitle,
    estimatedMinutes,
    priority,
    dueDate,
    isToday,
    chips,
  }
}
