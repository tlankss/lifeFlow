import { ParsedTaskItem } from '../types'

function parseDurationMinutes(str: string, fallback = 15): number {
  const hourMatch = str.match(/(\d+(?:\.\d+)?)\s*(?:小时|钟头|h\b)/i)
  if (hourMatch) {
    return Math.max(5, Math.round(parseFloat(hourMatch[1]) * 60))
  }
  const minMatch = str.match(/(\d+)\s*(?:分钟|分|min(?:ute)?s?|m\b)/i)
  if (minMatch) {
    return Math.max(5, parseInt(minMatch[1], 10))
  }
  const secMatch = str.match(/(\d+)\s*(?:组)\s*[×xX*]\s*(\d+)\s*秒/)
  if (secMatch) {
    return Math.max(5, Math.ceil((parseInt(secMatch[1], 10) * parseInt(secMatch[2], 10)) / 60) + 3)
  }
  return fallback
}

function formatLocalYMD(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * 浏览器端 / 离线兜底智能文本拆解引擎（同步支持单日、周计划、X选1与多周扩展）
 */
export function smartLocalTextParser(
  text: string,
  baseWeek: 'current' | 'next' = 'next',
  defaultProjectId: string = 'work',
  durationScope: string = 'auto'
): ParsedTaskItem[] {
  const now = new Date()
  const todayStr = formatLocalYMD(now)
  const currentDay = now.getDay()

  const monday = new Date(now)
  if (baseWeek === 'next') {
    const daysToNextMonday = currentDay === 0 ? 1 : 8 - currentDay
    monday.setDate(now.getDate() + daysToNextMonday)
  } else {
    const diff = currentDay === 0 ? -6 : 1 - currentDay
    monday.setDate(now.getDate() + diff)
  }

  const getWeekDate = (offsetDays: number) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + offsetDays)
    return formatLocalYMD(d)
  }

  const weekDayMap: Record<string, { offset: number; name: string }> = {
    周一: { offset: 0, name: '周一' },
    星期一: { offset: 0, name: '周一' },
    周二: { offset: 1, name: '周二' },
    星期二: { offset: 1, name: '周二' },
    周三: { offset: 2, name: '周三' },
    星期三: { offset: 2, name: '周三' },
    周四: { offset: 3, name: '周四' },
    星期四: { offset: 3, name: '周四' },
    周五: { offset: 4, name: '周五' },
    星期五: { offset: 4, name: '周五' },
    周六: { offset: 5, name: '周六' },
    星期六: { offset: 5, name: '周六' },
    周日: { offset: 6, name: '周日' },
    周天: { offset: 6, name: '周日' },
    星期日: { offset: 6, name: '周日' },
    星期天: { offset: 6, name: '周日' },
  }

  const normalizedText = text
    .replace(
      /(?<=[。；;！？!\n\r]|^)\s*(?=(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天]))/g,
      '\n'
    )
    .replace(
      /(?<=[^\n])(?=(?:周[一二三四五六日天]|星期[一二三四五六日天]|礼拜[一二三四五六日天])[\u4e00-\u9fa5]{0,6}[:：])/g,
      '\n'
    )
    .replace(/(?<=[。；;！？!\s])\s*(?=(?:周[一二三四五六日天][、\/和与及]?)+选一天)/g, '\n')

  const rawLines = normalizedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  const parsedTasks: ParsedTaskItem[] = []
  const hasWeekdayMarkers = rawLines.some((l) => Object.keys(weekDayMap).some((k) => l.includes(k)))

  if (hasWeekdayMarkers) {
    for (const line of rawLines) {
      if (line.includes('选一天') || line.includes('二、四、六') || line.includes('周二周四周六')) {
        const parts = line
          .split(/[，。；]/)
          .map((p) => p.trim())
          .filter(Boolean)

        let aerobicDesc = ''
        let aerobicMins = 40
        const optPartIdx = parts.findIndex((p) => p.includes('选一天'))
        if (optPartIdx !== -1) {
          const optPart = parts[optPartIdx].replace(/^.*选一天(?:做)?/, '').trim()
          if (
            optPartIdx + 1 < parts.length &&
            !parts[optPartIdx + 1].includes('剩下') &&
            !parts[optPartIdx + 1].includes('休息')
          ) {
            aerobicDesc = (optPart ? `${optPart} ` : '') + parts[optPartIdx + 1]
          } else {
            aerobicDesc = optPart
          }
        }
        if (!aerobicDesc) {
          aerobicDesc = parts.find((p) => /有氧|跳绳|跑|快走|慢跑/.test(p)) || '纯有氧训练'
        }
        const m1 =
          aerobicDesc.match(/(\d+)\s*分钟/) || line.match(/(\d+)\s*分钟(?:快走|慢跑|跳绳|跑|有氧)/)
        if (m1) aerobicMins = parseInt(m1[1], 10)

        let activateDesc = ''
        let activateMins = 20
        const remPart = parts.find((p) => /剩下|两天/.test(p) && /激活|哑铃|拉伸|自重/.test(p))
        if (remPart) {
          activateDesc = remPart.replace(/^.*(?:剩下两天|两天)(?:一天)?(?:做)?/, '').trim()
        } else {
          activateDesc = parts.find((p) => /激活|拉伸|恢复/.test(p)) || '全身激活与拉伸'
        }
        const m2 =
          activateDesc.match(/(\d+)\s*分钟/) || line.match(/(\d+)\s*分钟(?:全身激活|激活|拉伸|哑铃)/)
        if (m2) activateMins = parseInt(m2[1], 10)

        parsedTasks.push({
          title: `周二：${aerobicDesc.replace(/[，,]/g, ' ')}`,
          due_date: getWeekDate(1),
          priority: 'p2',
          project_id: defaultProjectId,
          estimated_minutes: aerobicMins,
          notes: line,
          engine: 'local',
          subtasks: [
            { title: '热身活动与心率提升 5分钟', estimated_minutes: 5 },
            { title: aerobicDesc, estimated_minutes: Math.max(10, aerobicMins - 5) },
          ],
        })

        parsedTasks.push({
          title: `周四：${activateDesc}`,
          due_date: getWeekDate(3),
          priority: 'p2',
          project_id: defaultProjectId,
          estimated_minutes: activateMins,
          notes: line,
          engine: 'local',
          subtasks: [{ title: activateDesc, estimated_minutes: activateMins }],
        })

        parsedTasks.push({
          title: `周六：${activateDesc}`,
          due_date: getWeekDate(5),
          priority: 'p2',
          project_id: defaultProjectId,
          estimated_minutes: activateMins,
          notes: line,
          engine: 'local',
          subtasks: [{ title: activateDesc, estimated_minutes: activateMins }],
        })
        continue
      }

      let matchedDayKey: string | null = null
      for (const k of Object.keys(weekDayMap)) {
        if (line.startsWith(k) || line.includes(`${k}：`) || line.includes(`${k}:`)) {
          matchedDayKey = k
          break
        }
      }

      if (matchedDayKey) {
        const { offset, name } = weekDayMap[matchedDayKey]
        const targetDate = getWeekDate(offset)

        let taskTitle = ''
        let detailsText = ''
        const colonIdx = line.search(/[:：]/)
        if (colonIdx !== -1) {
          const prefix = line.slice(0, colonIdx).trim()
          taskTitle = prefix.replace(/^周[一二三四五六日天]/, (m) => `${m} `)
          if (/胸/.test(taskTitle) && !/训练|练/.test(taskTitle)) taskTitle += '部训练'
          else if (/背/.test(taskTitle) && !/训练|练/.test(taskTitle)) taskTitle += '部训练'
          else if (/(肩|臂)/.test(taskTitle) && !/训练|练/.test(taskTitle)) taskTitle += '训练'
          else if (/腿/.test(taskTitle) && !/训练|练/.test(taskTitle)) taskTitle += '部训练'
          else if (/腹|核心/.test(taskTitle) && !/训练|练/.test(taskTitle)) taskTitle += '训练'
          detailsText = line.slice(colonIdx + 1).trim()
        } else {
          taskTitle = line
          detailsText = ''
        }

        const subItems = detailsText
          ? detailsText.split(/[，,；;。]/).map((s) => s.trim()).filter(Boolean)
          : []

        let totalMins = 0
        const subtasks = subItems.map((item) => {
          const cleanTitle = item.replace(/^(?:接|然后|最后|再做)\s*/, '')
          const mins = parseDurationMinutes(cleanTitle, 15)
          totalMins += mins
          return { title: cleanTitle, estimated_minutes: mins }
        })

        if (totalMins === 0) totalMins = 45

        parsedTasks.push({
          title:
            taskTitle.includes('：') || taskTitle.includes(':')
              ? taskTitle
              : `${name}：${taskTitle.replace(name, '').trim()}`,
          due_date: targetDate,
          priority: 'p2',
          project_id: defaultProjectId,
          estimated_minutes: totalMins,
          notes: detailsText,
          engine: 'local',
          subtasks,
        })
      }
    }
  }

  if (parsedTasks.length > 0) {
    parsedTasks.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''))
  }

  let detectedScope = durationScope || 'auto'
  if (detectedScope === 'auto') {
    if (/(\d+|[一两二三四五六七八九十]+)\s*个?月/.test(text)) {
      const m = text.match(/(\d+|[一两二三四五六七八九十]+)\s*个?月/)!
      const numMap: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 十: 10 }
      const val = parseInt(m[1], 10) || numMap[m[1]] || 1
      if (val >= 6) detectedScope = '6months'
      else if (val >= 3) detectedScope = '3months'
      else if (val >= 1) detectedScope = '1month'
    } else if (/半年/.test(text)) {
      detectedScope = '6months'
    } else if (/(\d+|[一两二三四五六七八九十]+)\s*周/.test(text)) {
      const m = text.match(/(\d+|[一两二三四五六七八九十]+)\s*周/)!
      const numMap: Record<string, number> = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 }
      const val = parseInt(m[1], 10) || numMap[m[1]] || 1
      if (val >= 12) detectedScope = '3months'
      else if (val >= 4) detectedScope = '1month'
      else if (val >= 2) detectedScope = '2weeks'
      else detectedScope = '1week'
    } else if (/季度/.test(text)) {
      detectedScope = '3months'
    }
  }

  let totalWeeks = 1
  if (detectedScope === '2weeks') totalWeeks = 2
  else if (detectedScope === '1month') totalWeeks = 4
  else if (detectedScope === '3months') totalWeeks = 12
  else if (detectedScope === '6months') totalWeeks = 24

  if (totalWeeks > 1 && parsedTasks.length > 0) {
    const multiWeekTasks: ParsedTaskItem[] = []
    for (let w = 1; w <= totalWeeks; w++) {
      const dayOffset = (w - 1) * 7
      const phaseMonth = Math.ceil(w / 4)
      for (const t of parsedTasks) {
        const d = new Date(t.due_date || todayStr)
        d.setDate(d.getDate() + dayOffset)
        const newDueDate = formatLocalYMD(d)
        const phaseNote = totalWeeks >= 4 ? `【第${phaseMonth}阶段·第${w}周进阶】` : `【第${w}周】`
        multiWeekTasks.push({
          ...t,
          title: t.title.startsWith('第') ? t.title : `第${w}周·${t.title}`,
          due_date: newDueDate,
          notes: `${phaseNote}${t.notes || ''}`.trim(),
          engine: 'local',
        })
      }
    }
    return multiWeekTasks
  }

  if (parsedTasks.length === 0) {
    for (const line of rawLines) {
      if (line.length < 3) continue
      const cleaned = line.replace(/^\d+[\.、\s]+/, '').replace(/^[-*•]\s+/, '').trim()
      if (!cleaned) continue

      const estMins = parseDurationMinutes(cleaned, 30)
      parsedTasks.push({
        title: cleaned.slice(0, 60),
        due_date: todayStr,
        priority: 'p2',
        project_id: defaultProjectId,
        estimated_minutes: estMins,
        notes: line.length > 60 ? line : '',
        engine: 'local',
        subtasks: [],
      })
    }
  }

  return parsedTasks
}
