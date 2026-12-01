import React from 'react'
import { Minus, Plus } from 'lucide-react'

interface NumberStepperProps {
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  prefix?: string
  suffix?: string
  className?: string
}

/**
 * 全站统一的简约数字累加器组件，替代浏览器默认丑陋的 number spinner。
 */
export const NumberStepper: React.FC<NumberStepperProps> = ({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  prefix,
  suffix,
  className = '',
}) => {
  const clamp = (n: number) => {
    let next = n
    if (typeof min === 'number') next = Math.max(min, next)
    if (typeof max === 'number') next = Math.min(max, next)
    return next
  }

  const handleStep = (delta: number) => {
    onChange(clamp(Number((value + delta).toFixed(4))))
  }

  return (
    <div
      className={`inline-flex items-center justify-between rounded-xl bg-black/[0.03] dark:bg-white/[0.06] border border-black/[0.08] dark:border-white/[0.12] px-1.5 py-1 gap-1 transition-colors focus-within:border-black/25 dark:focus-within:border-white/30 ${className}`}
    >
      <button
        type="button"
        onClick={() => handleStep(-step)}
        disabled={typeof min === 'number' && value <= min}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#666] dark:text-zinc-400 hover:text-[#191919] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
        aria-label="减少"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <div className="flex items-center justify-center flex-1 min-w-0 px-1 gap-1">
        {prefix && (
          <span className="text-xs font-medium text-[#7A7A7A] dark:text-zinc-400 select-none whitespace-nowrap shrink-0">
            {prefix}
          </span>
        )}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value)
            onChange(Number.isNaN(parsed) ? (typeof min === 'number' ? min : 0) : clamp(parsed))
          }}
          className="w-10 bg-transparent text-center text-sm font-semibold tabular-nums text-[#191919] dark:text-white focus:outline-none"
        />
        {suffix && (
          <span className="text-xs font-medium text-[#7A7A7A] dark:text-zinc-400 select-none whitespace-nowrap shrink-0">
            {suffix}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => handleStep(step)}
        disabled={typeof max === 'number' && value >= max}
        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#666] dark:text-zinc-400 hover:text-[#191919] dark:hover:text-white hover:bg-black/[0.06] dark:hover:bg-white/[0.10] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer shrink-0"
        aria-label="增加"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
