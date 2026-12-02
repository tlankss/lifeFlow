import { LWWEntity, mergeByIdLWW } from './lww'

export interface IncrementalSyncResult<T> {
  merged: T[]
  pushedCount: number
  pulledCount: number
  syncedAt: string
}

/**
 * 平台无关的 Supabase 行级增量同步引擎（Desktop / React Native 通用）。
 * 1. 拉取 updated_at > lastSyncedAt 的远端变更（首次全量拉取）；
 * 2. 用 LWW 合并本地与远端；
 * 3. 将本地更新于 lastSyncedAt 之后（或远端缺失）的记录批量 upsert 到云端。
 */
export async function syncTableIncremental<T extends LWWEntity>(params: {
  client: any
  table: string
  userId: string
  localItems: T[]
  lastSyncedAt?: string | null
  toRow: (item: T, userId: string) => Record<string, any>
  fromRow: (row: Record<string, any>) => T
}): Promise<IncrementalSyncResult<T>> {
  const { client, table, userId, localItems, lastSyncedAt, toRow, fromRow } = params
  const syncedAt = new Date().toISOString()

  let query = client.from(table).select('*').eq('user_id', userId)
  if (lastSyncedAt) {
    query = query.gt('updated_at', lastSyncedAt)
  }

  const { data: remoteRows, error: pullError } = await query
  if (pullError) {
    throw pullError
  }

  const remoteItems = Array.isArray(remoteRows) ? remoteRows.map(fromRow) : []
  const remoteMap = new Map(remoteItems.map((r) => [r.id, r]))

  // 找出需要推送到云端的本地记录
  const lastSyncMs = lastSyncedAt ? Date.parse(lastSyncedAt) : 0
  const toPush = localItems.filter((item) => {
    const remote = remoteMap.get(item.id)
    if (remote) {
      const localTs = Date.parse(item.updated_at || item.created_at || '') || 0
      const remoteTs = Date.parse(remote.updated_at || remote.created_at || '') || 0
      return localTs > remoteTs
    }
    if (!lastSyncedAt) return true
    const localTs = Date.parse(item.updated_at || item.created_at || '') || 0
    return localTs > lastSyncMs
  })

  if (toPush.length > 0) {
    const chunkSize = 100
    for (let i = 0; i < toPush.length; i += chunkSize) {
      const chunk = toPush.slice(i, i + chunkSize).map((item) => toRow(item, userId))
      const { error: pushError } = await client.from(table).upsert(chunk, { onConflict: 'id' })
      if (pushError) {
        throw pushError
      }
    }
  }

  const merged = mergeByIdLWW(localItems, remoteItems)

  return {
    merged,
    pushedCount: toPush.length,
    pulledCount: remoteItems.length,
    syncedAt,
  }
}
