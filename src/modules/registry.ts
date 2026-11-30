import { TaskFlowModuleDefinition, ModuleContext, ModuleAnalyticsContribution, ModuleCommandItem } from './contract'
import { readingModule } from './reading/manifest'
import { runningModule } from './running/manifest'
import { investModule } from './invest/manifest'
import { analyticsModule } from './analytics/manifest'
import { ModuleId } from '../types'

/**
 * TaskFlow 全局模块注册中心
 * 新增任何独立业务模块只需在此处添加一行声明，无需修改核心视图与任务行代码。
 */
export const MODULE_REGISTRY: TaskFlowModuleDefinition[] = [
  readingModule,
  runningModule,
  investModule,
  analyticsModule,
]

export function getModuleById(id: string): TaskFlowModuleDefinition | undefined {
  return MODULE_REGISTRY.find((m) => m.id === id)
}

export function getEnabledModuleDefs(enabledIds: ModuleId[]): TaskFlowModuleDefinition[] {
  return MODULE_REGISTRY.filter((m) => enabledIds.includes(m.id))
}

/**
 * 根据 task.task_type 匹配当前已启用的模块。
 * 若对应模块已被拆卸或未注册，返回 undefined，由 Core OS 自动降级为标准任务行渲染。
 */
export function lookupEnabledModuleForTaskType(
  taskType: string | undefined,
  enabledIds: ModuleId[]
): TaskFlowModuleDefinition | undefined {
  if (!taskType || taskType === 'normal') return undefined
  return MODULE_REGISTRY.find(
    (m) => enabledIds.includes(m.id) && m.taskIntegration?.matchTaskType === taskType
  )
}

/**
 * 动态收集所有已启用模块在「全维洞察」中的贡献指标，实现零硬编码扩展。
 */
export function collectAnalyticsContributions(
  enabledIds: ModuleId[],
  ctx: ModuleContext
): ModuleAnalyticsContribution[] {
  const list: ModuleAnalyticsContribution[] = []
  for (const mod of MODULE_REGISTRY) {
    if (!enabledIds.includes(mod.id) || !mod.getAnalyticsContribution) continue
    list.push(mod.getAnalyticsContribution(ctx))
  }
  return list
}

/**
 * 动态收集所有已启用模块向 CommandPalette 注册的命令与视图跳转入口。
 */
export function collectModuleCommandItems(
  enabledIds: ModuleId[],
  ctx: ModuleContext
): ModuleCommandItem[] {
  const items: ModuleCommandItem[] = []
  for (const mod of MODULE_REGISTRY) {
    if (!enabledIds.includes(mod.id) || !mod.getCommandItems) continue
    items.push(...mod.getCommandItems(ctx))
  }
  return items
}

/**
 * 收集所有注册模块的私有数据切片用于备份导出。
 */
export function collectModuleBackupSlices(): Record<string, Record<string, unknown>> {
  const slices: Record<string, Record<string, unknown>> = {}
  for (const mod of MODULE_REGISTRY) {
    if (!mod.backup) continue
    slices[mod.id] = mod.backup.exportData()
  }
  return slices
}

export function restoreModuleBackupSlices(moduleSlices?: Record<string, Record<string, unknown>>): void {
  if (!moduleSlices) return
  for (const mod of MODULE_REGISTRY) {
    if (!mod.backup) continue
    const slice = moduleSlices[mod.id]
    if (slice && typeof slice === 'object') {
      mod.backup.importData(slice)
    }
  }
}
