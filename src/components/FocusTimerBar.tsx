import React, { useState, useEffect } from 'react'
import { Play, Pause, RotateCcw, CheckCircle2, Flame, BellRing, X } from 'lucide-react'
import confetti from 'canvas-confetti'
import { Task } from '../types'

interface FocusTimerBarProps {
  activeTask: Task | null
  onTaskCompleted: (task: Task) => void
  onCancel?: () => void
}

export const FocusTimerBar: React.FC<FocusTimerBarProps> = ({
  activeTask,
  onTaskCompleted,
  onCancel,
}) => {
  const [seconds, setSeconds] = useState(25 * 60)
  const [isRunning, setIsRunning] = useState(false)

  useEffect(() => {
    if (activeTask) {
      setSeconds((activeTask.estimated_minutes || 25) * 60)
      setIsRunning(true)
    }
  }, [activeTask])

  useEffect(() => {
    let interval: any = null
    if (isRunning && seconds > 0) {
      interval = setInterval(() => {
        setSeconds((prev) => {
          const next = prev - 1
          const mins = Math.floor(next / 60)
          const secs = next % 60
          const timeStr = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`

          // Sync with macOS Menu Bar
          if (activeTask && window.electronAPI?.updateTrayTitle) {
            window.electronAPI.updateTrayTitle(`[${timeStr}] ${activeTask.title.slice(0, 10)}...`)
          }
          return next
        })
      }, 1000)
    } else if (seconds === 0 && isRunning) {
      setIsRunning(false)
      // Confetti celebration
      confetti({ particleCount: 80, spread: 60, origin: { y: 0.8 } })
    }
    return () => clearInterval(interval)
  }, [isRunning, seconds, activeTask])

  if (!activeTask) return null

  const formatTime = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60)
    const s = totalSecs % 60
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`
  }

  const handleFinish = () => {
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.7 } })
    onTaskCompleted(activeTask)
    setIsRunning(false)
    if (window.electronAPI?.updateTrayTitle) {
      window.electronAPI.updateTrayTitle('TaskFlow')
    }
  }

  return (
    <div className="mx-6 mb-4 p-3.5 rounded-2xl apple-glass bg-white/80 dark:bg-[#1C1C1E]/80 border border-black/[0.06] dark:border-white/[0.1] shadow-apple-card hover:shadow-apple-card-hover flex items-center justify-between no-drag transition-all duration-300">
      <div className="flex items-center space-x-3.5 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-500/20 border border-emerald-500/25 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 shadow-xs">
          <Flame className="w-5 h-5 animate-pulse" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center space-x-2">
            <span className="text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              专注进行中
            </span>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-xs">{activeTask.title}</h4>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tracking-tight">
            预估用时: {activeTask.estimated_minutes || 25}m · 已同屏至 Mac 顶部菜单栏
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-3.5 shrink-0">
        {/* Timer Display (Apple San Francisco Mono style) */}
        <div className="font-mono text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 tabular-nums px-2.5 py-1 rounded-lg bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.06]">
          {formatTime(seconds)}
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsRunning(!isRunning)}
            className="p-2 rounded-xl bg-black/[0.05] dark:bg-white/[0.08] hover:bg-black/[0.09] dark:hover:bg-white/[0.15] text-slate-700 dark:text-white transition-all apple-press shadow-xs cursor-pointer"
            title={isRunning ? '暂停' : '继续'}
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            onClick={handleFinish}
            className="px-3.5 py-2 rounded-xl bg-[#07C160] hover:bg-[#06AD56] active:bg-[#059B4D] text-white text-xs font-semibold shadow-apple-card hover:shadow-apple-card-hover shadow-[#07C160]/25 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3)] flex items-center space-x-1.5 apple-press transition-all cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>完成此项</span>
          </button>

          {onCancel && (
            <button
              onClick={() => {
                setIsRunning(false)
                if (window.electronAPI?.updateTrayTitle) {
                  window.electronAPI.updateTrayTitle('TaskFlow')
                }
                onCancel()
              }}
              className="p-2 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] hover:bg-rose-500/10 dark:hover:bg-rose-500/20 text-slate-400 hover:text-rose-600 dark:text-slate-500 dark:hover:text-rose-400 transition-all apple-press shadow-xs cursor-pointer ml-1"
              title="退出专注计时 (不标记完成)"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
