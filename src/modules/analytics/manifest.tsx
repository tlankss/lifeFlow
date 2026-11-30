import React from 'react'
import { BarChart3 } from 'lucide-react'
import { TaskFlowModuleDefinition } from '../contract'

export const analyticsModule: TaskFlowModuleDefinition = {
  id: 'analytics',
  version: '1.0.0',
  meta: {
    name: '成果档案与全维洞察',
    badge: '复盘洞察模块',
    tagline: '跨模块精力分布 · 已完成成果档案 · AI 全维周期复盘战报',
    description:
      '将工作任务、阅读页数、奔跑里程以及历史完成成果统一沉淀，支持误勾选恢复与周末一键生成 AI 个人成长战报。',
    accentColor: 'emerald',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    accentBorder: 'border-emerald-500/30',
    icon: <BarChart3 className="w-5 h-5 text-emerald-400" />,
    features: ['多维精力投入占比', '已完成成果恢复/归档', 'AI 跨模块生活周报'],
    getStatsSummary: (ctx) => {
      const activeCount = ctx.tasks.filter((t) => !t.is_deleted).length
      const doneCount = ctx.tasks.filter((t) => !t.is_deleted && t.status === 'completed').length
      return `已追踪 ${activeCount} 项记录 · 已交付 ${doneCount} 项`
    },
  },
  navigation: {
    label: '成果与洞察',
    icon: () => <BarChart3 className="w-4 h-4 shrink-0" />,
  },
  getCommandItems: (ctx) => [
    {
      id: 'view_analytics',
      group: 'views',
      label: '查看 成果档案与全维洞察看板',
      icon: <BarChart3 className="w-4 h-4 text-emerald-400" />,
      action: () => ctx.navigate('analytics'),
    },
  ],
  backup: {
    storageNamespace: 'taskflow_mod_analytics',
    exportData: () => ({}),
    importData: () => {},
  },
}
