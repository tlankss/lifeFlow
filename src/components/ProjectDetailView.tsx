import React, { useMemo, useState } from 'react'
import {
  Plus,
  Sparkles,
  CheckCircle2,
  RotateCcw,
  Edit3,
  Trash2,
  Calendar,
  Clock,
  ChevronDown,
  ChevronRight,
  FolderPlus,
} from 'lucide-react'
import { Project, Task, SubTask, ModuleId } from '../types'
import { ModuleContext } from '../modules/contract'
import { ProjectProgressRing } from './ProjectProgressRing'
import { TaskItem } from './TaskItem'

interface ProjectDetailViewProps {
  project: Project
  tasks: Task[]
  isCompact?: boolean
  enabledModules?: ModuleId[]
  moduleContext?: ModuleContext
  activeTimerTaskId?: string | null
  onQuickAddStep: (projectId: string, title: string, sectionName?: string) => void
  onOpenNewTaskModal: (projectId: string, sectionName?: string) => void
  onOpenAIBreakdown: (project: Project) => void
  onEditProject: (project: Project) => void
  onToggleCompleteProject: (project: Project) => void
  onDeleteProject: (project: Project) => void
  onAddSection: (projectId: string, sectionName: string) => void
  onToggleComplete: (task: Task) => void
  onDeleteTask: (id: string) => void
  onEditTask: (task: Task) => void
  onToggleTimer?: (task: Task) => void
  onToggleToday?: (task: Task) => void
  onDeferToTomorrow?: (task: Task) => void
  onScheduleDate?: (task: Task, dateStr: string) => void
  onOpenReadingProgress?: (task: Task) => void
  onOpenReader?: (task: Task) => void
  onOpenRunningLog?: (task: Task) => void
  onToggleSubTask?: (taskId: string, subtaskId: string) => void
  onUpdateSubTask?: (taskId: string, subtaskId: string, updates: Partial<SubTask>) => void
  onDeleteSubTask?: (taskId: string, subtaskId: string) => void
  onAddSubTask?: (taskId: string, subtask: Omit<SubTask, 'id'>) => void
}

export const ProjectDetailView: React.FC<ProjectDetailViewProps> = ({
  project,
  tasks,
  isCompact = false,
  enabledModules,
  moduleContext,
  activeTimerTaskId,
  onQuickAddStep,
  onOpenNewTaskModal,
  onOpenAIBreakdown,
  onEditProject,
  onToggleCompleteProject,
  onDeleteProject,
  onAddSection,
  onToggleComplete,
  onDeleteTask,
  onEditTask,
  onToggleTimer,
  onToggleToday,
  onDeferToTomorrow,
  onScheduleDate,
  onOpenReadingProgress,
  onOpenReader,
  onOpenRunningLog,
  onToggleSubTask,
  onUpdateSubTask,
  onDeleteSubTask,
  onAddSubTask,
}) => {
  const [showCompleted, setShowCompleted] = useState(false)
  const [isAddingSection, setIsAddingSection] = useState(false)
  const [newSectionTitle, setNewSectionTitle] = useState('')
  const [inlineInputs, setInlineInputs] = useState<Record<string, string>>({})

  const isInitiative = project.kind === 'initiative'
  const isProjectCompleted = project.status === 'completed'

  const projectTasks = useMemo(
    () =>
      tasks
        .filter((t) => !t.is_deleted && t.project_id === project.id)
        .sort((a, b) => (a.created_at || '').localeCompare(b.created_at || '')),
    [tasks, project.id]
  )

  const activeTasks = useMemo(
    () => projectTasks.filter((t) => t.status !== 'completed' && t.status !== 'cancelled'),
    [projectTasks]
  )

  const completedTasks = useMemo(
    () => projectTasks.filter((t) => t.status === 'completed'),
    [projectTasks]
  )

  const totalCount = projectTasks.length
  const completedCount = completedTasks.length
  const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const totalFocusMinutes = useMemo(
    () => projectTasks.reduce((sum, t) => sum + (t.actual_minutes || 0), 0),
    [projectTasks]
  )

  const daysRemaining = useMemo(() => {
    if (!project.target_date) return null
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const target = new Date(`${project.target_date}T00:00:00`)
    return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  }, [project.target_date])

  const sections = project.sections || []

  // 将活跃任务按 Heading 阶段分组
  const { unsectionedTasks, sectionedGroups } = useMemo(() => {
    const known = new Set(sections)
    const unsectioned = activeTasks.filter((t) => !t.section_name || !known.has(t.section_name))
    const groups = sections.map((sec) => ({
      name: sec,
      items: activeTasks.filter((t) => t.section_name === sec),
    }))
    return { unsectionedTasks: unsectioned, sectionedGroups: groups }
  }, [activeTasks, sections])

  const handleInlineSubmit = (key: string, sectionName?: string) => {
    const title = (inlineInputs[key] || '').trim()
    if (!title) return
    onQuickAddStep(project.id, title, sectionName)
    setInlineInputs((prev) => ({ ...prev, [key]: '' }))
  }

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = newSectionTitle.trim()
    if (!trimmed) return
    onAddSection(project.id, trimmed)
    setNewSectionTitle('')
    setIsAddingSection(false)
  }

  const renderTaskCard = (task: Task) => (
    <TaskItem
      key={task.id}
      task={task}
      isCompact={isCompact}
      viewContext={`project-${project.id}`}
      enabledModules={enabledModules}
      moduleContext={moduleContext}
      isTimerRunning={activeTimerTaskId === task.id}
      onToggleComplete={onToggleComplete}
      onDelete={onDeleteTask}
      onEdit={onEditTask}
      onToggleTimer={onToggleTimer}
      onToggleToday={onToggleToday}
      onDeferToTomorrow={onDeferToTomorrow}
      onScheduleDate={onScheduleDate}
      onOpenReadingProgress={onOpenReadingProgress}
      onOpenReader={onOpenReader}
      onOpenRunningLog={onOpenRunningLog}
      onToggleSubTask={onToggleSubTask}
      onUpdateSubTask={onUpdateSubTask}
      onDeleteSubTask={onDeleteSubTask}
      onAddSubTask={onAddSubTask}
    />
  )

  return (
    <div className="space-y-5 animate-apple-content-in">
      {/* Things 3 风格顶部进度总览卡片 */}
      <div className="rounded-2xl p-5 bg-white/80 dark:bg-white/[0.04] border border-black/[0.07] dark:border-white/[0.08] shadow-sm space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start space-x-3.5 min-w-0 flex-1">
            <div className="pt-1">
              <ProjectProgressRing
                completed={completedCount}
                total={totalCount}
                color={project.color}
                size={26}
                isProjectCompleted={isProjectCompleted}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  {project.name}
                </h2>
                {isInitiative && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      isProjectCompleted
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-white/70'
                    }`}
                  >
                    {isProjectCompleted ? '已完成归档' : '进行中专项'}
                  </span>
                )}
              </div>

              {project.notes && (
                <p className="mt-1 text-xs text-slate-500 dark:text-white/55 leading-relaxed">
                  {project.notes}
                </p>
              )}

              <div className="mt-2.5 flex items-center flex-wrap gap-3 text-[11px] text-slate-500 dark:text-white/55">
                <span className="font-semibold tabular-nums text-slate-700 dark:text-white/80">
                  已完成 {completedCount} / {totalCount} 步（{progressPct}%）
                </span>
                {totalFocusMinutes > 0 && (
                  <span className="inline-flex items-center space-x-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    <span>累计专注 {(totalFocusMinutes / 60).toFixed(1)}h</span>
                  </span>
                )}
                {project.target_date && (
                  <span
                    className={`inline-flex items-center space-x-1 tabular-nums ${
                      daysRemaining !== null && daysRemaining < 0 && !isProjectCompleted
                        ? 'text-rose-500 font-semibold'
                        : ''
                    }`}
                  >
                    <Calendar className="w-3 h-3" />
                    <span>
                      目标 {project.target_date}
                      {daysRemaining !== null && !isProjectCompleted && (
                        daysRemaining > 0
                          ? `（剩 ${daysRemaining} 天）`
                          : daysRemaining === 0
                          ? '（就是今天）'
                          : `（已超期 ${Math.abs(daysRemaining)} 天）`
                      )}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 操作按钮组 */}
          <div className="flex items-center flex-wrap gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAIBreakdown(project)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 hover:bg-emerald-500/20 flex items-center space-x-1.5 apple-press cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI 拆解步骤</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddingSection((v) => !v)}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-black/[0.05] dark:bg-white/[0.08] text-slate-700 dark:text-white/80 hover:bg-black/10 dark:hover:bg-white/15 flex items-center space-x-1 apple-press cursor-pointer"
              title="按阶段划分步骤（Things Heading）"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>添加阶段</span>
            </button>

            {isInitiative && (
              <>
                <button
                  type="button"
                  onClick={() => onEditProject(project)}
                  className="p-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-slate-600 dark:text-white/70 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  title="编辑专项"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCompleteProject(project)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center space-x-1 apple-press cursor-pointer ${
                    isProjectCompleted
                      ? 'bg-black/[0.06] dark:bg-white/10 text-slate-700 dark:text-white/80'
                      : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  }`}
                >
                  {isProjectCompleted ? (
                    <>
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>重新激活</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>标记完成</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProject(project)}
                  className="p-1.5 rounded-full bg-red-500/10 text-red-500 hover:bg-red-500/20 cursor-pointer"
                  title="删除专项"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* 进度条 */}
        <div className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/[0.08] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${isProjectCompleted ? 100 : progressPct}%`,
              backgroundColor: project.color,
            }}
          />
        </div>

        {/* 添加阶段输入框 */}
        {isAddingSection && (
          <form onSubmit={handleCreateSection} className="flex items-center space-x-2 pt-1">
            <input
              type="text"
              autoFocus
              value={newSectionTitle}
              onChange={(e) => setNewSectionTitle(e.target.value)}
              placeholder="输入新阶段名称（例如：调研准备 / 核心开发 / 上线复盘）"
              className="flex-1 px-3 py-1.5 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.1] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
            <button
              type="submit"
              className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              确定
            </button>
            <button
              type="button"
              onClick={() => setIsAddingSection(false)}
              className="px-2.5 py-1.5 rounded-xl text-xs text-slate-500 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              取消
            </button>
          </form>
        )}
      </div>

      {/* 未归类步骤 / 默认步骤列表 */}
      <div className="space-y-1.5">
        {unsectionedTasks.map(renderTaskCard)}

        {/* 快速内联新增一步 */}
        <div className="flex items-center space-x-2 px-3 py-2 rounded-xl border border-dashed border-black/[0.1] dark:border-white/[0.1] hover:border-emerald-500/40 transition-colors">
          <Plus className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={inlineInputs['__default__'] || ''}
            onChange={(e) => setInlineInputs((prev) => ({ ...prev, __default__: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleInlineSubmit('__default__')
              }
            }}
            placeholder="快速添加一步（回车直接创建）..."
            className="flex-1 bg-transparent text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-white/35 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => onOpenNewTaskModal(project.id)}
            className="text-[11px] font-medium text-slate-400 hover:text-emerald-500 cursor-pointer shrink-0"
          >
            详细排期
          </button>
        </div>
      </div>

      {/* Things 3 Heading 阶段分组 */}
      {sectionedGroups.map((group) => (
        <div key={group.name} className="space-y-2 pt-2">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-black/[0.06] dark:border-white/[0.08]">
            <div className="flex items-center space-x-2">
              <span
                className="w-1.5 h-3.5 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              <h3 className="text-xs font-bold text-slate-800 dark:text-white tracking-wide">
                {group.name}
              </h3>
              <span className="text-[11px] font-mono text-slate-400 dark:text-white/40">
                {group.items.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewTaskModal(project.id, group.name)}
              className="text-[11px] text-slate-400 hover:text-emerald-500 flex items-center space-x-0.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>新增步骤</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {group.items.map(renderTaskCard)}
            <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.02]">
              <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={inlineInputs[group.name] || ''}
                onChange={(e) =>
                  setInlineInputs((prev) => ({ ...prev, [group.name]: e.target.value }))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleInlineSubmit(group.name, group.name)
                  }
                }}
                placeholder={`在「${group.name}」下添加一步...`}
                className="flex-1 bg-transparent text-xs text-slate-800 dark:text-white placeholder-slate-400 dark:placeholder-white/30 focus:outline-none"
              />
            </div>
          </div>
        </div>
      ))}

      {/* 可折叠的已完成步骤 */}
      {completedTasks.length > 0 && (
        <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setShowCompleted((v) => !v)}
            className="flex items-center space-x-1.5 text-xs font-semibold text-slate-500 dark:text-white/55 hover:text-slate-800 dark:hover:text-white cursor-pointer mb-2"
          >
            {showCompleted ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
            <span>已完成步骤 ({completedTasks.length})</span>
          </button>

          {showCompleted && (
            <div className="space-y-1.5 opacity-80">
              {completedTasks.map(renderTaskCard)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
