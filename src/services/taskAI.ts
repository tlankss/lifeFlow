import type { Project, SubTask, Task } from '../types'
import { loadAIConfig, validateAIConfigForTest } from './aiConfig.ts'

export type Priority = Task['priority']

export interface DeferSuggestion {
  taskId: string
  suggestedDate: string
  reason: string
}

export interface TodayPlanResult {
  topFocusIds: string[]
  keepIds: string[]
  deferSuggestions: DeferSuggestion[]
  coachingSummary: string
  usedEngine: 'ai' | 'local'
}

export interface InboxTriageSuggestion {
  taskId: string
  projectId: string
  priority: Priority
  estimatedMinutes: number
  suggestedDueDate: string | null
  isToday: boolean
  reason: string
}

export interface InboxTriageResult {
  suggestions: InboxTriageSuggestion[]
  summary: string
  usedEngine: 'ai' | 'local'
}

export type ShutdownDisposition = 'defer_tomorrow' | 'move_to_inbox' | 'keep_today'

export interface ShutdownItemSuggestion {
  taskId: string
  disposition: ShutdownDisposition
  reason: string
}

export interface DailyShutdownResult {
  winSummary: string
  tomorrowFocusHint: string
  items: ShutdownItemSuggestion[]
  usedEngine: 'ai' | 'local'
}

/**
 * Robustly extracts a JSON object from an LLM response:
 * strips reasoning tags (<think>...</think>), markdown code fences, and surrounding prose.
 */
export function extractJsonFromAIResponse<T = any>(rawText: string): T | null {
  if (!rawText || typeof rawText !== 'string') return null

  const cleaned = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim()

  try {
    return JSON.parse(cleaned) as T
  } catch {
    const firstBrace = cleaned.indexOf('{')
    const lastBrace = cleaned.lastIndexOf('}')
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T
      } catch {
        return null
      }
    }
    return null
  }
}

function addDays(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, (m || 1) - 1, d || 1)
  dt.setDate(dt.getDate() + offset)
  const yy = dt.getFullYear()
  const mm = String(dt.getMonth() + 1).padStart(2, '0')
  const dd = String(dt.getDate()).padStart(2, '0')
  return `${yy}-${mm}-${dd}`
}

async function callStructuredAI<T>(params: {
  systemPrompt: string
  userPrompt: string
  temperature?: number
}): Promise<T | null> {
  const cfg = loadAIConfig()
  if (validateAIConfigForTest(cfg)) {
    return null
  }

  try {
    const resp = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: cfg.model,
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: params.userPrompt },
        ],
        temperature: params.temperature ?? 0.2,
      }),
    })

    if (!resp.ok) return null
    const data = await resp.json()
    const content = data?.choices?.[0]?.message?.content
    if (!content) return null
    return extractJsonFromAIResponse<T>(content)
  } catch {
    return null
  }
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  p1: 4,
  p2: 3,
  p3: 2,
  p4: 1,
}

/**
 * Deterministic local fallback for Today capacity-based scheduling.
 */
export function buildLocalTodayPlan(params: {
  tasks: Task[]
  budgetMinutes: number
  todayStr: string
}): TodayPlanResult {
  const { tasks, budgetMinutes, todayStr } = params
  const tomorrow = addDays(todayStr, 1)
  const dayAfter = addDays(todayStr, 2)

  const scored = [...tasks].sort((a, b) => {
    const pw = (PRIORITY_WEIGHT[b.priority] || 1) - (PRIORITY_WEIGHT[a.priority] || 1)
    if (pw !== 0) return pw
    const aDue = a.due_date && a.due_date <= todayStr ? 1 : 0
    const bDue = b.due_date && b.due_date <= todayStr ? 1 : 0
    if (bDue !== aDue) return bDue - aDue
    return (a.estimated_minutes || 30) - (b.estimated_minutes || 30)
  })

  const keepIds: string[] = []
  const topFocusIds: string[] = []
  const deferSuggestions: DeferSuggestion[] = []
  let usedMinutes = 0

  for (const t of scored) {
    const est = Math.max(10, t.estimated_minutes || 30)
    const isUrgentP1 = t.priority === 'p1'
    if (usedMinutes + est <= budgetMinutes || (keepIds.length === 0 && isUrgentP1)) {
      keepIds.push(t.id)
      if (topFocusIds.length < 3) topFocusIds.push(t.id)
      usedMinutes += est
    } else {
      const target = deferSuggestions.length % 2 === 0 ? tomorrow : dayAfter
      deferSuggestions.push({
        taskId: t.id,
        suggestedDate: target,
        reason: `超出今日 ${Math.round(budgetMinutes / 60)}h 专注预算，建议平滑延后`,
      })
    }
  }

  const coachingSummary =
    deferSuggestions.length > 0
      ? `已为你锁定今日 ${keepIds.length} 项核心聚焦（约 ${Math.round((usedMinutes / 60) * 10) / 10} 小时），建议将 ${deferSuggestions.length} 项低优任务平滑顺延以防过载。`
      : `今日任务总量处于 ${Math.round(budgetMinutes / 60)} 小时专注预算内，优先攻克 Top ${topFocusIds.length} 核心事项即可稳步推进。`

  return {
    topFocusIds,
    keepIds,
    deferSuggestions,
    coachingSummary,
    usedEngine: 'local',
  }
}

/**
 * 1. Today AI 晨间排期与削峰减负
 */
export async function planTodayWithAI(params: {
  tasks: Task[]
  budgetMinutes: number
  todayStr: string
}): Promise<TodayPlanResult> {
  const { tasks, budgetMinutes, todayStr } = params
  if (tasks.length === 0) {
    return {
      topFocusIds: [],
      keepIds: [],
      deferSuggestions: [],
      coachingSummary: '今日暂无待办事项，可以从「待整理」挑选几项开启专注。',
      usedEngine: 'local',
    }
  }

  const compactTasks = tasks.slice(0, 40).map((t) => ({
    id: t.id,
    title: t.title.slice(0, 60),
    priority: t.priority,
    estimated_minutes: t.estimated_minutes || 30,
    due_date: t.due_date || null,
    task_type: t.task_type || 'normal',
    subtask_count: t.subtasks?.length || 0,
  }))

  const systemPrompt = `你是 LifeFlow 的资深个人效能规划师，擅长精力预算管理（Energy & Time-Blocking，参考 Motion & Sunsama）。
你的职责是在用户的每日专注预算内，做克制、高可执行性的今日削峰排期。

决策准则：
1. 保留在 Today 的任务总预估时长应尽量 ≤ budget_minutes（允许 ±10% 弹性），绝不让用户一天排满 8 小时以上导致崩溃。
2. 优先保留：p1 紧急重要任务、今日到期任务、以及耗时短易闭环的日常打卡（如 15-30m 阅读/运动）。
3. 将非紧急 p3/p4 任务或可拆分的长周期任务平滑分配到未来 1~3 天（YYYY-MM-DD），每天分配均匀。
4. 选出最关键的 1~3 个任务放入 top_focus_ids。
5. 必须返回严格合法的 JSON，不要输出任何额外说明或 Markdown 标记。

JSON Schema:
{
  "top_focus_ids": ["task_id_1"],
  "keep_ids": ["task_id_1", "task_id_2"],
  "defer_suggestions": [
    { "taskId": "task_id_3", "suggestedDate": "YYYY-MM-DD", "reason": "12字以内的简短理由" }
  ],
  "coaching_summary": "40字以内的晨间行动建议，语气沉稳务实"
}`

  const userPrompt = JSON.stringify({
    today: todayStr,
    budget_minutes: budgetMinutes,
    tasks: compactTasks,
  })

  const aiRes = await callStructuredAI<{
    top_focus_ids?: string[]
    keep_ids?: string[]
    defer_suggestions?: DeferSuggestion[]
    coaching_summary?: string
  }>({ systemPrompt, userPrompt, temperature: 0.2 })

  if (aiRes && Array.isArray(aiRes.keep_ids)) {
    const validIds = new Set(tasks.map((t) => t.id))
    const keepIds = aiRes.keep_ids.filter((id) => validIds.has(id))
    const topFocusIds = (aiRes.top_focus_ids || []).filter((id) => validIds.has(id)).slice(0, 3)
    const deferSuggestions = (aiRes.defer_suggestions || [])
      .filter((d) => validIds.has(d.taskId) && !keepIds.includes(d.taskId))
      .map((d) => ({
        taskId: d.taskId,
        suggestedDate: /^\d{4}-\d{2}-\d{2}$/.test(d.suggestedDate)
          ? d.suggestedDate
          : addDays(todayStr, 1),
        reason: d.reason || '平滑顺延以保障今日聚焦',
      }))

    if (keepIds.length > 0 || deferSuggestions.length > 0) {
      return {
        topFocusIds,
        keepIds,
        deferSuggestions,
        coachingSummary: aiRes.coaching_summary || '已完成今日智能削峰排期。',
        usedEngine: 'ai',
      }
    }
  }

  return buildLocalTodayPlan(params)
}

/**
 * 2. Inbox AI 批量分诊整理
 */
export async function triageInboxWithAI(params: {
  inboxTasks: Task[]
  projects: Project[]
  todayStr: string
}): Promise<InboxTriageResult> {
  const { inboxTasks, projects, todayStr } = params
  if (inboxTasks.length === 0) {
    return { suggestions: [], summary: '待整理箱已清空。', usedEngine: 'local' }
  }

  const defaultProjectId = projects[0]?.id || 'work'
  const tomorrow = addDays(todayStr, 1)

  const systemPrompt = `你是 GTD 收集箱分诊专家（参考 Todoist AI & Notion AI）。
请根据用户的项目分类，为「待整理」中的零散任务批量补全：归属项目 (projectId)、优先级 (p1/p2/p3/p4)、合理预估时长 (estimatedMinutes，10~120之间)、建议排期日 (suggestedDueDate，YYYY-MM-DD 或 null) 以及是否加入今天 (isToday)。

规则：
1. 涉及工作/代码/会议/汇报/客户归入 work 类项目；学习/阅读/健康/生活杂务归入 life 类项目。
2. 时长估算务必务实（简单回复 10-15m，常规事务 30-45m，深度创作 60-90m）。
3. 今日最多推荐 2 项紧急任务加入 isToday: true，其余按缓急排入明天或后天，纯备忘设 suggestedDueDate: null。
4. 必须返回严格合法的 JSON。

JSON Schema:
{
  "summary": "25字以内分诊总结",
  "suggestions": [
    {
      "taskId": "id",
      "projectId": "work",
      "priority": "p2",
      "estimatedMinutes": 30,
      "suggestedDueDate": "YYYY-MM-DD" | null,
      "isToday": false,
      "reason": "10字以内分类理由"
    }
  ]
}`

  const userPrompt = JSON.stringify({
    today: todayStr,
    projects: projects.map((p) => ({ id: p.id, name: p.name })),
    tasks: inboxTasks.slice(0, 30).map((t) => ({
      id: t.id,
      title: t.title,
      notes: t.notes?.slice(0, 80) || '',
      priority: t.priority,
      estimated_minutes: t.estimated_minutes,
    })),
  })

  const aiRes = await callStructuredAI<{
    summary?: string
    suggestions?: InboxTriageSuggestion[]
  }>({ systemPrompt, userPrompt, temperature: 0.2 })

  const validProjectIds = new Set(projects.map((p) => p.id))
  const validTaskIds = new Set(inboxTasks.map((t) => t.id))

  if (aiRes && Array.isArray(aiRes.suggestions) && aiRes.suggestions.length > 0) {
    const cleaned = aiRes.suggestions
      .filter((s) => validTaskIds.has(s.taskId))
      .map((s) => ({
        taskId: s.taskId,
        projectId: validProjectIds.has(s.projectId) ? s.projectId : defaultProjectId,
        priority: (['p1', 'p2', 'p3', 'p4'].includes(s.priority) ? s.priority : 'p2') as Priority,
        estimatedMinutes: Math.max(5, Math.min(240, Number(s.estimatedMinutes) || 30)),
        suggestedDueDate:
          s.suggestedDueDate && /^\d{4}-\d{2}-\d{2}$/.test(s.suggestedDueDate)
            ? s.suggestedDueDate
            : null,
        isToday: Boolean(s.isToday),
        reason: s.reason || 'AI 智能归类',
      }))

    if (cleaned.length > 0) {
      return {
        suggestions: cleaned,
        summary: aiRes.summary || `已完成 ${cleaned.length} 项待整理任务归类建议`,
        usedEngine: 'ai',
      }
    }
  }

  // Deterministic local fallback
  const localSuggestions: InboxTriageSuggestion[] = inboxTasks.slice(0, 30).map((t, idx) => {
    const titleLower = t.title.toLowerCase()
    const isLife = /买|家|健康|跑|书|医生|健身|水电|朋友|旅行/.test(titleLower)
    const projectId =
      projects.find((p) => (isLife ? p.id === 'life' : p.id === 'work'))?.id || defaultProjectId
    const isUrgent = /紧急|今天|马上|立刻|截止|ddl/i.test(titleLower) || t.priority === 'p1'
    return {
      taskId: t.id,
      projectId,
      priority: isUrgent ? 'p1' : t.priority || 'p2',
      estimatedMinutes: t.estimated_minutes || (titleLower.length < 12 ? 15 : 30),
      suggestedDueDate: isUrgent ? todayStr : idx < 3 ? tomorrow : null,
      isToday: isUrgent,
      reason: isUrgent ? '含高优关键词，建议今日推进' : isLife ? '归入个人生活排期' : '归入工作项目流转',
    }
  })

  return {
    suggestions: localSuggestions,
    summary: `本地规则已为 ${localSuggestions.length} 项任务生成分类与排期建议`,
    usedEngine: 'local',
  }
}

/**
 * 3. 15 分钟反拖延破冰微步拆解
 */
export async function generateStarterSubtasksWithAI(params: {
  task: Task
}): Promise<{ subtasks: SubTask[]; usedEngine: 'ai' | 'local' }> {
  const { task } = params

  const systemPrompt = `你是反拖延微行动教练（参考 Goblin Tools Magic ToDo）。
针对一个耗时较长或容易拖延的任务，拆解出 2~3 个极度具体、零心理阻力、每步 10~15 分钟就能完成的「破冰启动步骤」。

要求：
1. 第一步必须能在 10 分钟内无痛开始（动作动词开头：打开、列出、草拟、确认）。
2. 每步预估时长在 10~20 分钟之间。
3. 必须返回严格合法的 JSON。

JSON Schema:
{
  "steps": [
    { "title": "15字以内具体动作", "estimated_minutes": 10 }
  ]
}`

  const userPrompt = JSON.stringify({
    title: task.title,
    notes: task.notes?.slice(0, 150) || '',
    estimated_minutes: task.estimated_minutes || 60,
  })

  const aiRes = await callStructuredAI<{
    steps?: { title: string; estimated_minutes?: number }[]
  }>({ systemPrompt, userPrompt, temperature: 0.3 })

  const now = Date.now()
  if (aiRes && Array.isArray(aiRes.steps) && aiRes.steps.length > 0) {
    const subtasks: SubTask[] = aiRes.steps.slice(0, 4).map((s, i) => ({
      id: `sub_ai_${now}_${i}`,
      title: (s.title || `启动步骤 ${i + 1}`).trim(),
      completed: false,
      estimated_minutes: Math.max(5, Math.min(30, Number(s.estimated_minutes) || 15)),
    }))
    return { subtasks, usedEngine: 'ai' }
  }

  return {
    subtasks: [
      {
        id: `sub_local_${now}_0`,
        title: `破冰 10 分钟：明确「${task.title.slice(0, 14)}」核心目标与交付标准`,
        completed: false,
        estimated_minutes: 10,
      },
      {
        id: `sub_local_${now}_1`,
        title: '搭好最小骨架或搜集所需关键资料',
        completed: false,
        estimated_minutes: 15,
      },
    ],
    usedEngine: 'local',
  }
}

/**
 * 4. 晚间 AI 收工仪式 (Daily Shutdown)
 */
export async function generateDailyShutdownWithAI(params: {
  completedToday: Task[]
  unfinishedToday: Task[]
  todayStr: string
}): Promise<DailyShutdownResult> {
  const { completedToday, unfinishedToday, todayStr } = params

  const systemPrompt = `你是 Sunsama 风格的晚间复盘助手，帮助用户在每天结束时从容关机（Daily Shutdown）。
请基于今日已完成成果和未完成事项，给出：
1. winSummary：35字以内肯定今日完成的核心进展（客观温暖，不浮夸）。
2. tomorrowFocusHint：25字以内明日优先关注的一句话建议。
3. items：对每个未完成任务给出建议去向：
   - "defer_tomorrow"（值得明天继续）
   - "move_to_inbox"（本周暂不紧急，退回待整理）
   - "keep_today"（今晚还想收尾）
4. 严格输出 JSON。

JSON Schema:
{
  "winSummary": "...",
  "tomorrowFocusHint": "...",
  "items": [
    { "taskId": "id", "disposition": "defer_tomorrow", "reason": "10字以内理由" }
  ]
}`

  const userPrompt = JSON.stringify({
    today: todayStr,
    completed: completedToday.slice(0, 20).map((t) => ({
      title: t.title,
      minutes: t.actual_minutes || t.estimated_minutes || 25,
    })),
    unfinished: unfinishedToday.slice(0, 25).map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      estimated_minutes: t.estimated_minutes || 30,
    })),
  })

  const aiRes = await callStructuredAI<{
    winSummary?: string
    tomorrowFocusHint?: string
    items?: ShutdownItemSuggestion[]
  }>({ systemPrompt, userPrompt, temperature: 0.3 })

  const validIds = new Set(unfinishedToday.map((t) => t.id))
  if (aiRes && aiRes.winSummary) {
    const items: ShutdownItemSuggestion[] = (aiRes.items || [])
      .filter((it) => validIds.has(it.taskId))
      .map((it) => ({
        taskId: it.taskId,
        disposition: (['defer_tomorrow', 'move_to_inbox', 'keep_today'].includes(it.disposition)
          ? it.disposition
          : 'defer_tomorrow') as ShutdownDisposition,
        reason: it.reason || '建议明日继续',
      }))

    return {
      winSummary: aiRes.winSummary,
      tomorrowFocusHint: aiRes.tomorrowFocusHint || '明日优先处理最重要的一项任务。',
      items,
      usedEngine: 'ai',
    }
  }

  const totalMins = completedToday.reduce(
    (sum, t) => sum + (t.actual_minutes || t.estimated_minutes || 25),
    0
  )

  return {
    winSummary:
      completedToday.length > 0
        ? `今日已完成 ${completedToday.length} 项任务，累计推进约 ${Math.round((totalMins / 60) * 10) / 10} 小时，进展扎实。`
        : '今日已收尾，先梳理未完成项再安心休息。',
    tomorrowFocusHint:
      unfinishedToday.length > 0
        ? `明日优先攻克「${unfinishedToday[0].title.slice(0, 16)}」`
        : '明天轻装上阵，保持专注节奏。',
    items: unfinishedToday.map((t) => ({
      taskId: t.id,
      disposition: t.priority === 'p3' || t.priority === 'p4' ? 'move_to_inbox' : 'defer_tomorrow',
      reason: t.priority === 'p3' || t.priority === 'p4' ? '低优任务先回收集箱' : '顺延至明日优先推进',
    })),
    usedEngine: 'local',
  }
}
