import React, { useState, useEffect } from 'react'
import { Play, Pause, Check, Minimize2, Maximize2, X, RotateCcw, Plus } from 'lucide-react'
import confetti from 'canvas-confetti'
import { Task } from '../types'

interface FocusTimerBarProps {
  activeTask: Task | null
  onTaskCompleted: (task: Task) => void
  onCancel?: () => void
}

const FOCUS_PROGRESS_STORAGE_KEY = 'taskflow_focus_progress_v1'

interface SavedFocusProgress {
  seconds: number
  totalDuration: number
  updatedAt: number
}

function loadSavedFocusProgress(taskId: string): SavedFocusProgress | null {
  try {
    const raw = localStorage.getItem(FOCUS_PROGRESS_STORAGE_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<string, SavedFocusProgress>
    const item = map?.[taskId]
    if (!item || typeof item.seconds !== 'number' || typeof item.totalDuration !== 'number') return null
    return item
  } catch {
    return null
  }
}

function saveFocusProgress(taskId: string, seconds: number, totalDuration: number) {
  try {
    const raw = localStorage.getItem(FOCUS_PROGRESS_STORAGE_KEY)
    const map: Record<string, SavedFocusProgress> = raw ? JSON.parse(raw) : {}
    map[taskId] = { seconds, totalDuration, updatedAt: Date.now() }
    localStorage.setItem(FOCUS_PROGRESS_STORAGE_KEY, JSON.stringify(map))
  } catch {}
}

function clearSavedFocusProgress(taskId: string) {
  try {
    const raw = localStorage.getItem(FOCUS_PROGRESS_STORAGE_KEY)
    if (!raw) return
    const map = JSON.parse(raw) as Record<string, SavedFocusProgress>
    if (taskId in map) {
      delete map[taskId]
      localStorage.setItem(FOCUS_PROGRESS_STORAGE_KEY, JSON.stringify(map))
    }
  } catch {}
}

export const FocusTimerBar: React.FC<FocusTimerBarProps> = ({
  activeTask,
  onTaskCompleted,
  onCancel,
}) => {
  const initialDurationSecs = (activeTask?.estimated_minutes || 25) * 60
  const [totalDuration, setTotalDuration] = useState(initialDurationSecs)
  const [seconds, setSeconds] = useState(initialDurationSecs)
  const [isRunning, setIsRunning] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(() => {
    const saved = localStorage.getItem('taskflow_focus_prefer_fullscreen')
    return saved !== null ? saved === 'true' : true
  })
  const [confirmCancel, setConfirmCancel] = useState(false)

  const toggleFullscreenMode = (next: boolean) => {
    setIsFullscreen(next)
    localStorage.setItem('taskflow_focus_prefer_fullscreen', String(next))
  }

  useEffect(() => {
    if (activeTask) {
      const defaultSecs = (activeTask.estimated_minutes || 25) * 60
      const savedProgress = loadSavedFocusProgress(activeTask.id)
      if (savedProgress && savedProgress.seconds > 0 && savedProgress.seconds <= savedProgress.totalDuration) {
        setTotalDuration(savedProgress.totalDuration)
        setSeconds(savedProgress.seconds)
      } else {
        setTotalDuration(defaultSecs)
        setSeconds(defaultSecs)
      }
      setIsRunning(true)
      setConfirmCancel(false)
      const saved = localStorage.getItem('taskflow_focus_prefer_fullscreen')
      setIsFullscreen(saved !== null ? saved === 'true' : true)
    }
  }, [activeTask])

  // 实时持久化当前任务倒计时进度，退出/关闭应用后下次从断点继续
  useEffect(() => {
    if (!activeTask) return
    saveFocusProgress(activeTask.id, seconds, totalDuration)
  }, [activeTask, seconds, totalDuration])

  useEffect(() => {
    let interval: any = null
    if (isRunning && seconds > 0) {
      interval = setInterval(() => {
        setSeconds((prev) => {
          const next = prev - 1
          const mins = Math.floor(next / 60)
          const secs = next % 60
          const timeStr = `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`

          if (activeTask && window.electronAPI?.updateTrayTitle) {
            window.electronAPI.updateTrayTitle(`[${timeStr}] ${activeTask.title.slice(0, 10)}...`)
          }
          return next
        })
      }, 1000)
    } else if (seconds === 0 && isRunning) {
      setIsRunning(false)
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.7 } })
    }
    return () => clearInterval(interval)
  }, [isRunning, seconds, activeTask])

  // 同步当前专注状态到主进程，应用隐藏/最小化时自动展示桌面悬浮专注胶囊
  useEffect(() => {
    if (!window.electronAPI?.syncFocusState) return
    if (!activeTask) {
      window.electronAPI.syncFocusState({ active: false })
      return
    }
    window.electronAPI.syncFocusState({
      active: true,
      title: activeTask.title,
      seconds,
      totalDuration,
      isRunning,
    })
  }, [activeTask, seconds, totalDuration, isRunning])

  useEffect(() => {
    return () => {
      window.electronAPI?.syncFocusState?.({ active: false })
    }
  }, [])

  // 响应来自桌面悬浮胶囊的操作指令（暂停/继续、完成任务）
  useEffect(() => {
    if (!activeTask || !window.electronAPI?.onFocusFloatCommand) return
    const unsub = window.electronAPI.onFocusFloatCommand((action) => {
      if (action === 'togglePause') {
        setIsRunning((prev) => !prev)
      } else if (action === 'complete') {
        confetti({ particleCount: 110, spread: 75, origin: { y: 0.65 } })
        clearSavedFocusProgress(activeTask.id)
        onTaskCompleted(activeTask)
        setIsRunning(false)
        window.electronAPI?.updateTrayTitle?.('lifeFlow')
        window.electronAPI?.syncFocusState?.({ active: false })
      }
    })
    return () => unsub?.()
  }, [activeTask, onTaskCompleted])

  // Esc 键快捷收起全屏专注至右下角微胶囊
  useEffect(() => {
    if (!activeTask || !isFullscreen) return
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        toggleFullscreenMode(false)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [activeTask, isFullscreen])

  if (!activeTask) return null

  const formatTime = (totalSecs: number) => {
    const m = Math.floor(totalSecs / 60)
    const s = totalSecs % 60
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`
  }

  const handleFinish = () => {
    confetti({ particleCount: 110, spread: 75, origin: { y: 0.65 } })
    clearSavedFocusProgress(activeTask.id)
    onTaskCompleted(activeTask)
    setIsRunning(false)
    if (window.electronAPI?.updateTrayTitle) {
      window.electronAPI.updateTrayTitle('lifeFlow')
    }
  }

  const elapsedSecs = Math.max(0, totalDuration - seconds)

  const handleRequestCancel = () => {
    if (elapsedSecs >= 60 && !confirmCancel) {
      setConfirmCancel(true)
      return
    }
    setConfirmCancel(false)
    setIsRunning(false)
    saveFocusProgress(activeTask.id, seconds, totalDuration)
    if (window.electronAPI?.updateTrayTitle) {
      window.electronAPI.updateTrayTitle('lifeFlow')
    }
    onCancel?.()
  }

  const handleAdd5Mins = () => {
    setTotalDuration((prev) => prev + 300)
    setSeconds((prev) => prev + 300)
  }

  const handleReset = () => {
    const secs = (activeTask.estimated_minutes || 25) * 60
    setTotalDuration(secs)
    setSeconds(secs)
    clearSavedFocusProgress(activeTask.id)
  }

  const progressPct =
    totalDuration > 0
      ? Math.max(0, Math.min(100, Math.round(((totalDuration - seconds) / totalDuration) * 100)))
      : 0

  const taskDomain = activeTask.task_type || 'normal'
  const auraGradient =
    taskDomain === 'running'
      ? 'radial-gradient(circle at 24% 28%, rgba(249, 115, 22, 0.42) 0%, transparent 55%), radial-gradient(circle at 76% 28%, rgba(225, 29, 72, 0.34) 0%, transparent 55%), radial-gradient(circle at 50% 82%, rgba(180, 83, 9, 0.28) 0%, transparent 60%)'
      : taskDomain === 'reading'
      ? 'radial-gradient(circle at 22% 28%, rgba(14, 165, 233, 0.40) 0%, transparent 56%), radial-gradient(circle at 78% 28%, rgba(99, 102, 241, 0.34) 0%, transparent 56%), radial-gradient(circle at 50% 82%, rgba(16, 185, 129, 0.24) 0%, transparent 60%)'
      : 'radial-gradient(circle at 22% 28%, rgba(210, 45, 72, 0.34) 0%, transparent 55%), radial-gradient(circle at 75% 25%, rgba(16, 185, 129, 0.32) 0%, transparent 55%), radial-gradient(circle at 50% 80%, rgba(112, 58, 136, 0.28) 0%, transparent 60%)'

  // 收起态：右下角悬浮极简微胶囊（含进度条、完成、暂停、全屏切换）
  if (!isFullscreen) {
    return (
      <div className="fixed bottom-5 right-6 z-40 rounded-2xl bg-[#121215]/92 border border-white/15 backdrop-blur-2xl shadow-2xl overflow-hidden no-drag animate-apple-spring-in">
        <div className="px-3.5 py-2 flex items-center space-x-3">
          <div className="flex items-end space-x-[2px] h-3.5">
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-1' : 'h-1.5'}`} />
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-2' : 'h-2.5'}`} />
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-3' : 'h-1.5'}`} />
          </div>

          <span className="text-xs font-semibold text-white max-w-[140px] truncate">{activeTask.title}</span>
          <span className="font-mono text-xs font-extrabold text-emerald-400 tabular-nums">
            {formatTime(seconds)}
          </span>

          <div className="h-3.5 w-px bg-white/15" />

          <button
            onClick={() => setIsRunning(!isRunning)}
            className="text-white/80 hover:text-white apple-press cursor-pointer"
            title={isRunning ? '暂停' : '继续'}
            aria-label={isRunning ? '暂停专注' : '继续专注'}
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            onClick={handleFinish}
            className="text-emerald-400 hover:text-emerald-300 apple-press cursor-pointer"
            title="完成此项任务"
            aria-label="完成此项任务"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.8]" />
          </button>

          <button
            onClick={() => toggleFullscreenMode(true)}
            className="px-2 py-0.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold flex items-center space-x-1 apple-press cursor-pointer"
            title="展开全屏专注"
          >
            <Maximize2 className="w-3 h-3" />
            <span>全屏</span>
          </button>

          {onCancel && (
            <button
              onClick={handleRequestCancel}
              className="text-white/50 hover:text-rose-300 apple-press cursor-pointer"
              title="退出专注"
              aria-label="退出专注"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Inline cancel confirmation inside micro-capsule when focused >= 1 min */}
        {confirmCancel && (
          <div className="px-3.5 py-1.5 bg-rose-500/15 border-t border-rose-400/25 flex items-center justify-between space-x-3 text-[11px]">
            <span className="text-rose-200">已专注 {Math.floor(elapsedSecs / 60)} 分钟，放弃计时？</span>
            <div className="flex items-center space-x-1.5">
              <button
                onClick={() => setConfirmCancel(false)}
                className="px-2 py-0.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                继续
              </button>
              <button
                onClick={handleRequestCancel}
                className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-semibold hover:bg-rose-400 cursor-pointer"
              >
                放弃
              </button>
            </div>
          </div>
        )}

        {/* Slim bottom progress track */}
        <div className="w-full h-[2px] bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-1000"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>
      </div>
    )
  }

  // 全屏沉浸专注圣殿模式 (Fullscreen Focus Sanctuary)
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between pt-10 pb-10 px-8 sm:px-12 overflow-hidden select-none animate-apple-fade-in"
      style={{ background: '#030303' }}
    >
      {/* Dynamic Ambient Mesh Aura */}
      <div
        className="ytm-aura-pulse absolute inset-0 pointer-events-none"
        style={{ background: auraGradient }}
      />

      {/* Top Overlay Header Chrome */}
      <div className="relative z-10 flex items-center justify-between no-drag">
        <div className="flex items-center space-x-3">
          <div className="flex items-end space-x-[2.5px] h-4">
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-1' : 'h-1.5'}`} />
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-2' : 'h-3'}`} />
            <span className={`w-[2.5px] bg-emerald-400 rounded-full ${isRunning ? 'ytm-eq-3' : 'h-2'}`} />
          </div>
          <span className="text-xs font-bold tracking-widest uppercase text-white/80">
            Focus Sanctuary · 全屏沉浸专注
          </span>
          <span className="hidden sm:inline-flex text-[11px] px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/12 text-white/60">
            已同屏至 Mac 顶部状态栏
          </span>
        </div>

        <button
          onClick={() => toggleFullscreenMode(false)}
          className="px-3.5 py-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/15 text-xs font-semibold text-white/85 flex items-center space-x-1.5 apple-press cursor-pointer transition-all"
          title="按 Esc 也可收起至右下角后台继续计时"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>收起至后台 (返回列表)</span>
        </button>
      </div>

      {/* Center Stage: Task Cover Card + Giant Tabular Countdown Clock + Progress Track */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto space-y-6 max-w-2xl mx-auto w-full no-drag">
        {/* Current Task Identity Capsule */}
        <div className="flex items-center space-x-3.5 px-5 py-3 rounded-2xl bg-white/[0.06] border border-white/12 backdrop-blur-2xl shadow-2xl max-w-lg w-full">
          <div
            className="w-11 h-11 rounded-xl border border-white/20 flex items-center justify-center shrink-0 font-mono text-xs font-extrabold text-white shadow-lg"
            style={{
              background:
                taskDomain === 'running'
                  ? 'radial-gradient(circle at 80% 20%, #FB923C 0%, #9A3412 65%, #18181B 100%)'
                  : taskDomain === 'reading'
                  ? 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 60%, #38BDF8 100%)'
                  : 'linear-gradient(145deg, #27272A 0%, #09090B 65%, #7F1D1D 100%)',
            }}
          >
            {taskDomain === 'running' ? 'RUN' : taskDomain === 'reading' ? 'READ' : activeTask.priority.toUpperCase()}
          </div>
          <div className="text-left min-w-0 flex-1">
            <h2 className="text-base font-bold text-white truncate">{activeTask.title}</h2>
            <p className="text-xs text-white/55 truncate mt-0.5">
              {activeTask.notes || `预计专注 ${activeTask.estimated_minutes || 25} 分钟 • 当前仅需攻克此项`}
            </p>
          </div>
        </div>

        {/* Giant Apple-Style Tabular Clock */}
        <div className="space-y-4 w-full flex flex-col items-center">
          <div className="font-mono text-7xl sm:text-8xl font-extrabold tracking-tight text-white tabular-nums leading-none drop-shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
            {formatTime(seconds)}
          </div>

          {/* Slim Glowing Progress Track + Quick Time Adjust */}
          <div className="w-72 sm:w-96 space-y-2">
            <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-white transition-all duration-1000"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-white/45 font-mono">
              <span>进度 {progressPct}%</span>
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleAdd5Mins}
                  className="hover:text-white flex items-center space-x-0.5 cursor-pointer transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>加 5 分钟</span>
                </button>
                <button
                  onClick={handleReset}
                  className="hover:text-white flex items-center space-x-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>重置</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Transport Controls */}
      <div className="relative z-10 flex flex-col items-center space-y-3 no-drag">
        {confirmCancel && (
          <div className="px-4 py-2 rounded-full bg-rose-500/18 border border-rose-400/40 backdrop-blur-md flex items-center space-x-3 text-xs animate-in fade-in duration-150">
            <span className="text-rose-200 font-medium">
              已专注 {Math.floor(elapsedSecs / 60)} 分钟，确定放弃本次计时？
            </span>
            <button
              onClick={() => setConfirmCancel(false)}
              className="px-3 py-1 rounded-full bg-white/12 hover:bg-white/22 text-white font-semibold cursor-pointer"
            >
              继续专注
            </button>
            <button
              onClick={handleRequestCancel}
              className="px-3 py-1 rounded-full bg-rose-500 hover:bg-rose-400 text-white font-semibold cursor-pointer"
            >
              确认放弃
            </button>
          </div>
        )}

        <div className="flex items-center justify-center space-x-5">
        {onCancel && (
          <button
            onClick={handleRequestCancel}
            className="px-4 py-2.5 rounded-full bg-white/[0.07] hover:bg-rose-500/20 border border-white/12 hover:border-rose-400/40 text-xs font-semibold text-white/75 hover:text-rose-200 flex items-center space-x-1.5 apple-press cursor-pointer transition-all"
          >
            <X className="w-3.5 h-3.5" />
            <span>放弃专注</span>
          </button>
        )}

        <button
          onClick={() => setIsRunning(!isRunning)}
          className="w-14 h-14 rounded-full bg-white text-[#030303] hover:scale-105 active:scale-95 flex items-center justify-center shadow-[0_8px_30px_rgba(255,255,255,0.28)] cursor-pointer transition-all"
          title={isRunning ? '暂停专注' : '继续专注'}
        >
          {isRunning ? (
            <Pause className="w-6 h-6 fill-current" />
          ) : (
            <Play className="w-6 h-6 fill-current ml-0.5" />
          )}
        </button>

        <button
          onClick={handleFinish}
          className="px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#030303] text-xs font-extrabold flex items-center space-x-2 shadow-[0_8px_28px_rgba(16,185,129,0.35)] apple-press cursor-pointer transition-all"
        >
          <Check className="w-4 h-4 stroke-[3]" />
          <span>完成此项任务</span>
        </button>
        </div>
      </div>
    </div>
  )
}
