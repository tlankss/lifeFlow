import { useCallback, useEffect, useRef, useState } from 'react'

interface UseModalDismissOptions {
  isOpen: boolean
  onDismiss: () => void
  enableEscape?: boolean
  enableBackdrop?: boolean
  exitDurationMs?: number
}

/**
 * Unified modal dismiss hook (IxD Consistency & Protect User's Work):
 * - Escape key dismisses cleanly
 * - Backdrop click only dismisses when BOTH mousedown & mouseup happen on the backdrop
 *   (prevents accidental close when dragging text selection outside modal bounds)
 * - Provides `isClosing` & `requestDismiss` for symmetric Apple spring exit animations
 */
export function useModalDismiss({
  isOpen,
  onDismiss,
  enableEscape = true,
  enableBackdrop = true,
  exitDurationMs = 180,
}: UseModalDismissOptions) {
  const mouseDownOnBackdropRef = useRef(false)
  const [isClosing, setIsClosing] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  useEffect(() => {
    if (isOpen) {
      setIsClosing(false)
    }
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
    }
  }, [isOpen])

  const requestDismiss = useCallback(() => {
    if (isClosing) return
    if (exitDurationMs <= 0) {
      onDismissRef.current()
      return
    }
    setIsClosing(true)
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null
      setIsClosing(false)
      onDismissRef.current()
    }, exitDurationMs)
  }, [isClosing, exitDurationMs])

  useEffect(() => {
    if (!isOpen || !enableEscape) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        requestDismiss()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, enableEscape, requestDismiss])

  const backdropProps = enableBackdrop
    ? {
        onMouseDown: (e: React.MouseEvent<HTMLElement>) => {
          mouseDownOnBackdropRef.current = e.target === e.currentTarget
        },
        onClick: (e: React.MouseEvent<HTMLElement>) => {
          if (e.target === e.currentTarget && mouseDownOnBackdropRef.current) {
            requestDismiss()
          }
          mouseDownOnBackdropRef.current = false
        },
      }
    : {}

  return { backdropProps, isClosing, requestDismiss }
}
