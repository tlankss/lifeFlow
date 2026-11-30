import React from 'react'
import { Task, SubTask } from '../types'
import { TaskItem } from './TaskItem'

interface MatrixViewProps {
  tasks: Task[]
  onToggleComplete: (task: Task) => void
  onToggleToday?: (task: Task) => void
  onDelete: (id: string) => void
  onEdit: (task: Task) => void
  onToggleTimer: (task: Task) => void
  activeTimerTaskId?: string
  onToggleSubTask?: (taskId: string, subtaskId: string) => void
  onUpdateSubTask?: (taskId: string, subtaskId: string, updates: Partial<SubTask>) => void
  onDeleteSubTask?: (taskId: string, subtaskId: string) => void
  onAddSubTask?: (taskId: string, subtask: Omit<SubTask, 'id'>) => void
}

export const MatrixView: React.FC<MatrixViewProps> = ({
  tasks,
  onToggleComplete,
  onToggleToday,
  onDelete,
  onEdit,
  onToggleTimer,
  activeTimerTaskId,
  onToggleSubTask,
  onUpdateSubTask,
  onDeleteSubTask,
  onAddSubTask,
}) => {
  const p1Tasks = tasks.filter((t) => t.priority === 'p1' && t.status !== 'completed')
  const p2Tasks = tasks.filter((t) => t.priority === 'p2' && t.status !== 'completed')
  const p3Tasks = tasks.filter((t) => t.priority === 'p3' && t.status !== 'completed')
  const p4Tasks = tasks.filter((t) => t.priority === 'p4' && t.status !== 'completed')

  return (
    <div className="flex-1 min-h-0 p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 md:grid-rows-2 gap-3 sm:gap-4 overflow-y-auto md:overflow-hidden no-drag">
      {/* Q1: P1 紧急且重要 */}
      <div className="flex flex-col rounded-3xl ytm-surface border-rose-500/20 p-4 overflow-hidden">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-rose-500/15">
          <h3 className="text-xs font-semibold text-rose-600 dark:text-rose-300 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            <span>象限一：紧急且重要 (P1 - 马上做)</span>
          </h3>
          <span className="text-[10px] text-rose-500 dark:text-rose-400 font-mono font-semibold">{p1Tasks.length} 项</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {p1Tasks.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onToggleComplete={onToggleComplete}
              onToggleToday={onToggleToday}
              onDelete={onDelete}
              onEdit={onEdit}
              onToggleTimer={onToggleTimer}
              isTimerRunning={activeTimerTaskId === t.id}
              onToggleSubTask={onToggleSubTask}
              onUpdateSubTask={onUpdateSubTask}
              onDeleteSubTask={onDeleteSubTask}
              onAddSubTask={onAddSubTask}
            />
          ))}
        </div>
      </div>

      {/* Q2: P2 重要不紧急 */}
      <div className="flex flex-col rounded-3xl ytm-surface border-amber-500/20 p-4 overflow-hidden">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-amber-500/15">
          <h3 className="text-xs font-semibold text-amber-600 dark:text-amber-300 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>象限二：重要不紧急 (P2 - 规划做)</span>
          </h3>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono font-semibold">{p2Tasks.length} 项</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {p2Tasks.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onToggleComplete={onToggleComplete}
              onToggleToday={onToggleToday}
              onDelete={onDelete}
              onEdit={onEdit}
              onToggleTimer={onToggleTimer}
              isTimerRunning={activeTimerTaskId === t.id}
              onToggleSubTask={onToggleSubTask}
              onUpdateSubTask={onUpdateSubTask}
              onDeleteSubTask={onDeleteSubTask}
              onAddSubTask={onAddSubTask}
            />
          ))}
        </div>
      </div>

      {/* Q3: P3 紧急不重要 */}
      <div className="flex flex-col rounded-3xl ytm-surface border-sky-500/20 p-4 overflow-hidden">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-sky-500/15">
          <h3 className="text-xs font-semibold text-sky-600 dark:text-sky-300 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            <span>象限三：紧急不重要 (P3 - 快速做/授权)</span>
          </h3>
          <span className="text-[10px] text-sky-600 dark:text-sky-400 font-mono font-semibold">{p3Tasks.length} 项</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {p3Tasks.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onToggleComplete={onToggleComplete}
              onToggleToday={onToggleToday}
              onDelete={onDelete}
              onEdit={onEdit}
              onToggleTimer={onToggleTimer}
              isTimerRunning={activeTimerTaskId === t.id}
              onToggleSubTask={onToggleSubTask}
              onUpdateSubTask={onUpdateSubTask}
              onDeleteSubTask={onDeleteSubTask}
              onAddSubTask={onAddSubTask}
            />
          ))}
        </div>
      </div>

      {/* Q4: P4 不紧急不重要 */}
      <div className="flex flex-col rounded-3xl ytm-surface p-4 overflow-hidden">
        <div className="flex items-center justify-between pb-2 mb-2 border-b border-black/[0.06] dark:border-white/[0.08]">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-zinc-300 flex items-center space-x-1.5">
            <span className="w-2 h-2 rounded-full bg-zinc-400" />
            <span>象限四：不紧急不重要 (P4 - 空闲做)</span>
          </h3>
          <span className="text-[10px] text-slate-500 dark:text-zinc-400 font-mono font-semibold">{p4Tasks.length} 项</span>
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {p4Tasks.map((t) => (
            <TaskItem
              key={t.id}
              task={t}
              onToggleComplete={onToggleComplete}
              onToggleToday={onToggleToday}
              onDelete={onDelete}
              onEdit={onEdit}
              onToggleTimer={onToggleTimer}
              isTimerRunning={activeTimerTaskId === t.id}
              onToggleSubTask={onToggleSubTask}
              onUpdateSubTask={onUpdateSubTask}
              onDeleteSubTask={onDeleteSubTask}
              onAddSubTask={onAddSubTask}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
