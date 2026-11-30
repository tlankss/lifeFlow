import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  mergeTasksLWW,
  mergeLocalSnapshots,
  parseLocalSnapshot,
  serializeLocalSnapshot,
  type LocalSyncSnapshot,
} from './localSync.ts'

describe('localSync service', () => {
  it('merges tasks by updated_at LWW and preserves unique tasks from both sides', () => {
    const localTasks = [
      { id: 't1', title: 'Local Older', updated_at: '2026-11-29T08:00:00Z', status: 'todo' },
      { id: 't2', title: 'Local Only', updated_at: '2026-11-29T09:00:00Z', status: 'todo' },
      { id: 't3', title: 'Local Newer', updated_at: '2026-11-29T12:00:00Z', status: 'completed' },
    ] as any[]

    const remoteTasks = [
      { id: 't1', title: 'Remote Newer', updated_at: '2026-11-29T10:00:00Z', status: 'completed' },
      { id: 't3', title: 'Remote Older', updated_at: '2026-11-29T11:00:00Z', status: 'todo' },
      { id: 't4', title: 'Remote Only', updated_at: '2026-11-29T10:30:00Z', status: 'todo' },
    ] as any[]

    const result = mergeTasksLWW(localTasks, remoteTasks)

    assert.equal(result.merged.length, 4)
    assert.equal(result.addedFromRemote, 1)
    assert.equal(result.updatedFromRemote, 1)
    assert.equal(result.merged.find((t) => t.id === 't1')?.title, 'Remote Newer')
    assert.equal(result.merged.find((t) => t.id === 't2')?.title, 'Local Only')
    assert.equal(result.merged.find((t) => t.id === 't3')?.title, 'Local Newer')
    assert.equal(result.merged.find((t) => t.id === 't4')?.title, 'Remote Only')
  })

  it('merges full snapshots and preserves enabledModules union', () => {
    const local: LocalSyncSnapshot = {
      version: '2.2.0',
      exported_at: '2026-11-29T10:00:00Z',
      tasks: [{ id: 'a', title: 'A', updated_at: '2026-11-29T09:00:00Z' } as any],
      books: [{ id: 'b1', title: 'Book 1' } as any],
      readingPlans: [],
      runningPlans: [],
      enabledModules: ['reading'],
    }
    const remote: LocalSyncSnapshot = {
      version: '2.2.0',
      exported_at: '2026-11-29T11:00:00Z',
      tasks: [{ id: 'b', title: 'B', updated_at: '2026-11-29T10:00:00Z' } as any],
      books: [{ id: 'b2', title: 'Book 2' } as any],
      readingPlans: [{ id: 'rp1' } as any],
      runningPlans: [],
      enabledModules: ['running'],
    }

    const res = mergeLocalSnapshots(local, remote)
    assert.equal(res.snapshot.tasks.length, 2)
    assert.equal(res.snapshot.books.length, 2)
    assert.equal(res.snapshot.readingPlans.length, 1)
    assert.deepEqual(res.snapshot.enabledModules.sort(), ['reading', 'running'])
    assert.equal(res.stats.addedTasks, 1)
  })

  it('serializes and parses valid snapshots, and rejects invalid JSON', () => {
    const raw = serializeLocalSnapshot({
      tasks: [{ id: 'x', title: 'Test' } as any],
      books: [],
      readingPlans: [],
      runningPlans: [],
      enabledModules: ['reading'],
    })
    const parsed = parseLocalSnapshot(raw)
    assert.equal(parsed.tasks.length, 1)
    assert.equal(parsed.tasks[0].id, 'x')

    assert.throws(() => parseLocalSnapshot('not-json'), /格式无效/)
    assert.throws(() => parseLocalSnapshot('{"foo":"bar"}'), /缺少有效的任务数据/)
  })
})
