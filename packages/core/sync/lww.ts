export interface LWWEntity {
  id: string
  updated_at?: string
  created_at?: string
  is_deleted?: boolean
}

export function getEntityTimestamp(item?: { updated_at?: string; created_at?: string }): number {
  if (!item) return 0
  const raw = item.updated_at || item.created_at
  if (!raw) return 0
  const ms = Date.parse(raw)
  return Number.isNaN(ms) ? 0 : ms
}

/**
 * 通用 Last-Write-Wins (LWW) 按 ID 合并算法，适用于所有多端同步实体。
 */
export function mergeByIdLWW<T extends LWWEntity>(localItems: T[], remoteItems: T[]): T[] {
  const mergedMap = new Map<string, T>()

  for (const item of localItems) {
    if (!item?.id) continue
    mergedMap.set(item.id, item)
  }

  for (const remote of remoteItems) {
    if (!remote?.id) continue
    const local = mergedMap.get(remote.id)
    if (!local) {
      mergedMap.set(remote.id, remote)
      continue
    }
    const localTs = getEntityTimestamp(local)
    const remoteTs = getEntityTimestamp(remote)
    if (remoteTs >= localTs) {
      mergedMap.set(remote.id, remote)
    }
  }

  return Array.from(mergedMap.values())
}
