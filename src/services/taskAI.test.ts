import test from 'node:test'
import assert from 'node:assert/strict'
import { extractJsonFromAIResponse, buildLocalTodayPlan } from './taskAI.ts'
import type { Task } from '../types.ts'

test('taskAI service', async (t) => {
  await t.test('extracts JSON from markdown code fences and <think> reasoning blocks', () => {
    const raw = `<think>Let me analyze the tasks carefully...</think>
Here is the structured plan:
\`\`\`json
{
  "top_focus_ids": ["t1"],
  "keep_ids": ["t1", "t2"],
  "defer_suggestions": []
}
\`\`\``
    const parsed = extractJsonFromAIResponse<{ top_focus_ids: string[]; keep_ids: string[] }>(raw)
    assert.deepEqual(parsed?.top_focus_ids, ['t1'])
    assert.deepEqual(parsed?.keep_ids, ['t1', 't2'])
  })

  await t.test('buildLocalTodayPlan packs high-priority tasks within budget and defers overflow', () => {
    const tasks: Task[] = [
      {
        id: 't1',
        title: 'Urgent PRD',
        priority: 'p1',
        project_id: 'work',
        estimated_minutes: 120,
        actual_minutes: 0,
        due_date: '2026-11-29',
        is_today: true,
        status: 'todo',
        created_at: '',
        updated_at: '',
      },
      {
        id: 't2',
        title: 'Code review',
        priority: 'p2',
        project_id: 'work',
        estimated_minutes: 90,
        actual_minutes: 0,
        due_date: '2026-11-29',
        is_today: true,
        status: 'todo',
        created_at: '',
        updated_at: '',
      },
      {
        id: 't3',
        title: 'Optional cleanup',
        priority: 'p4',
        project_id: 'work',
        estimated_minutes: 60,
        actual_minutes: 0,
        due_date: '2026-11-29',
        is_today: true,
        status: 'todo',
        created_at: '',
        updated_at: '',
      },
    ]

    const plan = buildLocalTodayPlan({ tasks, budgetMinutes: 240, todayStr: '2026-11-29' })
    assert.deepEqual(plan.keepIds, ['t1', 't2'])
    assert.equal(plan.deferSuggestions.length, 1)
    assert.equal(plan.deferSuggestions[0].taskId, 't3')
    assert.equal(plan.deferSuggestions[0].suggestedDate, '2026-11-30')
  })
})
