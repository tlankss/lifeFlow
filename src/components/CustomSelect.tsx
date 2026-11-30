import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'

export interface CustomSelectOption<T extends string | number = string> {
  value: T
  label: string
  color?: string
}

interface CustomSelectProps<T extends string | number = string> {
  value: T
  options: CustomSelectOption<T>[]
  onChange: (value: T) => void
  icon?: React.ReactNode
  size?: 'sm' | 'md'
  className?: string
  placeholder?: string
}

export function CustomSelect<T extends string | number = string>({
  value,
  options,
  onChange,
  icon,
  size = 'md',
  className = '',
  placeholder = '请选择',
}: CustomSelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number; minWidth: number; openUp: boolean }>({
    top: 0,
    left: 0,
    minWidth: 140,
    openUp: false,
  })

  const selectedOption = options.find((o) => o.value === value)

  useEffect(() => {
    if (!isOpen) return

    const updatePos = () => {
      if (!triggerRef.current) return
      const rect = triggerRef.current.getBoundingClientRect()
      const spaceBelow = window.innerHeight - rect.bottom
      const estimatedHeight = Math.min(260, options.length * 36 + 16)
      const openUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight
      setCoords({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        left: Math.min(rect.left, window.innerWidth - Math.max(rect.width, 168) - 12),
        minWidth: Math.max(rect.width, 148),
        openUp,
      })
    }

    updatePos()

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return
      }
      setIsOpen(false)
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setIsOpen(false)
      }
    }

    window.addEventListener('mousedown', handleClickOutside, true)
    window.addEventListener('keydown', handleKeyDown, true)
    window.addEventListener('resize', updatePos)
    return () => {
      window.removeEventListener('mousedown', handleClickOutside, true)
      window.removeEventListener('keydown', handleKeyDown, true)
      window.removeEventListener('resize', updatePos)
    }
  }, [isOpen, options.length])

  const padClass = size === 'sm' ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className={`inline-flex items-center justify-between gap-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] hover:bg-black/[0.07] dark:hover:bg-white/[0.11] border border-black/[0.08] dark:border-white/[0.12] text-slate-800 dark:text-white font-medium transition-all cursor-pointer ${padClass} ${className}`}
      >
        <span className="flex items-center space-x-1.5 min-w-0">
          {icon && <span className="shrink-0 opacity-75">{icon}</span>}
          {selectedOption?.color && (
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: selectedOption.color }}
            />
          )}
          <span className="truncate">{selectedOption?.label || placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-60 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: `${coords.top}px`,
              left: `${Math.max(12, coords.left)}px`,
              minWidth: `${coords.minWidth}px`,
              transform: coords.openUp ? 'translateY(-100%)' : undefined,
            }}
            className="z-[999] ytm-modal rounded-2xl p-1.5 shadow-2xl border border-black/10 dark:border-white/15 max-h-64 overflow-y-auto animate-in fade-in zoom-in-95 duration-120 select-none"
          >
            {options.map((opt) => {
              const isSelected = opt.value === value
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => {
                    onChange(opt.value)
                    setIsOpen(false)
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-xl text-xs flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold'
                      : 'text-slate-700 dark:text-zinc-200 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="flex items-center space-x-2 min-w-0">
                    {opt.color && (
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: opt.color }}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />}
                </button>
              )
            })}
          </div>,
          document.body
        )}
    </>
  )
}
