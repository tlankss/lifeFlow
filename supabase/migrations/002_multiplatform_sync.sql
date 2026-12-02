-- ============================================================================
-- lifeFlow Multi-Platform Incremental Sync Migration (Desktop + Mobile + Tablet)
-- 在 Supabase SQL Editor 中执行即可，幂等安全，可重复运行。
-- ============================================================================

-- 1. 补齐 tasks 表多端扩展字段（Things 3 阶段、跑步、投资元数据）
ALTER TABLE IF EXISTS public.tasks
  ADD COLUMN IF NOT EXISTS section_name TEXT,
  ADD COLUMN IF NOT EXISTS task_type TEXT DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS running_meta JSONB,
  ADD COLUMN IF NOT EXISTS invest_meta JSONB;

CREATE INDEX IF NOT EXISTS idx_tasks_user_updated
  ON public.tasks (user_id, updated_at DESC);

-- 2. Things 3 专项与领域表 (projects)
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#10B981',
  icon TEXT,
  kind TEXT NOT NULL DEFAULT 'area',         -- 'area' | 'initiative'
  status TEXT NOT NULL DEFAULT 'active',     -- 'active' | 'completed'
  notes TEXT,
  target_date TEXT,
  sections JSONB DEFAULT '[]'::jsonb,        -- Things 3 Heading 阶段列表
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON public.projects (user_id, updated_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "projects_owner_all" ON public.projects;
CREATE POLICY "projects_owner_all" ON public.projects
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 3. 投资盈亏与情绪复盘表 (invest_records)
CREATE TABLE IF NOT EXISTS public.invest_records (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  pnl DOUBLE PRECISION NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CNY',
  market TEXT NOT NULL DEFAULT 'crypto',
  custom_market TEXT,
  account_name TEXT,
  capital_base DOUBLE PRECISION,
  emotion TEXT NOT NULL DEFAULT 'calm',
  discipline_score SMALLINT NOT NULL DEFAULT 3,
  followed_plan BOOLEAN NOT NULL DEFAULT TRUE,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT,
  source TEXT DEFAULT 'manual',
  exchange TEXT,
  needs_review BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_invest_records_user_updated
  ON public.invest_records (user_id, updated_at DESC);

ALTER TABLE public.invest_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invest_records_owner_all" ON public.invest_records;
CREATE POLICY "invest_records_owner_all" ON public.invest_records
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 4. 投资风控红线配置表 (invest_risk_configs，每用户一条)
CREATE TABLE IF NOT EXISTS public.invest_risk_configs (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_loss_limit DOUBLE PRECISION NOT NULL DEFAULT 1000,
  consecutive_loss_limit INTEGER NOT NULL DEFAULT 3,
  monthly_loss_budget DOUBLE PRECISION NOT NULL DEFAULT 5000,
  default_currency TEXT NOT NULL DEFAULT 'CNY',
  desktop_notify BOOLEAN NOT NULL DEFAULT TRUE,
  auto_cooldown_task BOOLEAN NOT NULL DEFAULT TRUE,
  auto_sync_crypto BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.invest_risk_configs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "invest_risk_configs_owner_all" ON public.invest_risk_configs;
CREATE POLICY "invest_risk_configs_owner_all" ON public.invest_risk_configs
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- 5. 跑步周期训练计划表 (running_plans)
CREATE TABLE IF NOT EXISTS public.running_plans (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  goal_type TEXT NOT NULL DEFAULT '5k',
  weekly_target_km DOUBLE PRECISION NOT NULL DEFAULT 20,
  start_date TEXT NOT NULL,
  target_end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_running_plans_user_updated
  ON public.running_plans (user_id, updated_at DESC);

ALTER TABLE public.running_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "running_plans_owner_all" ON public.running_plans;
CREATE POLICY "running_plans_owner_all" ON public.running_plans
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
