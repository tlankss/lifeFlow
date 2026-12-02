import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient, SupabaseClient } from '@supabase/supabase-js'
import {
  investRecordFromRow,
  investRecordToRow,
  projectFromRow,
  projectToRow,
  runningPlanFromRow,
  runningPlanToRow,
  syncTableIncremental,
  type InvestRecord,
  type Project,
  type RunningPlan,
} from '@lifeflow/core'

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || ''
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || ''

let client: SupabaseClient | null = null

export function getMobileSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

export async function syncMobileProjects(localProjects: Project[], lastSyncedAt?: string | null) {
  const sb = getMobileSupabase()
  if (!sb) return null
  const { data } = await sb.auth.getUser()
  if (!data?.user?.id) return null
  return syncTableIncremental({
    client: sb,
    table: 'projects',
    userId: data.user.id,
    localItems: localProjects,
    lastSyncedAt,
    toRow: projectToRow,
    fromRow: projectFromRow,
  })
}

export async function syncMobileInvestRecords(localRecords: InvestRecord[], lastSyncedAt?: string | null) {
  const sb = getMobileSupabase()
  if (!sb) return null
  const { data } = await sb.auth.getUser()
  if (!data?.user?.id) return null
  return syncTableIncremental({
    client: sb,
    table: 'invest_records',
    userId: data.user.id,
    localItems: localRecords,
    lastSyncedAt,
    toRow: investRecordToRow,
    fromRow: investRecordFromRow,
  })
}

export async function syncMobileRunningPlans(localPlans: RunningPlan[], lastSyncedAt?: string | null) {
  const sb = getMobileSupabase()
  if (!sb) return null
  const { data } = await sb.auth.getUser()
  if (!data?.user?.id) return null
  return syncTableIncremental({
    client: sb,
    table: 'running_plans',
    userId: data.user.id,
    localItems: localPlans,
    lastSyncedAt,
    toRow: runningPlanToRow,
    fromRow: runningPlanFromRow,
  })
}
