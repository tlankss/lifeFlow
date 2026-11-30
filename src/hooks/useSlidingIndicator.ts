import { useCallback, useLayoutEffect, useRef, useState } from 'react'

interface IndicatorRect {
  width: number
  height: number
  x: number
  y: number
  ready: boolean
  animate: boolean
}

/**
 * Measures the active tab/tag element inside a `position: relative` container
 * and drives a GPU-composited sliding pill/underline (`translate3d` + `width`).
 */
export function useSlidingIndicator(activeKey: string, deps: unknown[] = []) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map())
  const hasMeasuredRef = useRef(false)
  const prevKeyRef = useRef(activeKey)

  const [rect, setRect] = useState<IndicatorRect>({
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    ready: false,
    animate: false,
  })

  const registerItem = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) {
        itemRefs.current.set(key, el)
      } else {
        itemRefs.current.delete(key)
      }
    },
    []
  )

  const measure = useCallback(
    (shouldAnimate: boolean) => {
      const container = containerRef.current
      const activeEl = itemRefs.current.get(activeKey)
      if (!container || !activeEl) {
        setRect((prev) => (prev.ready ? { ...prev, ready: false } : prev))
        return
      }

      const nextX = activeEl.offsetLeft
      const nextY = activeEl.offsetTop
      const nextW = activeEl.offsetWidth
      const nextH = activeEl.offsetHeight

      setRect({
        width: nextW,
        height: nextH,
        x: nextX,
        y: nextY,
        ready: nextW > 0 && nextH > 0,
        animate: shouldAnimate,
      })
    },
    [activeKey]
  )

  useLayoutEffect(() => {
    const keyChanged = prevKeyRef.current !== activeKey
    prevKeyRef.current = activeKey
    const shouldAnimate = hasMeasuredRef.current && keyChanged
    measure(shouldAnimate)
    hasMeasuredRef.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, measure, ...deps])

  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measure(false))
    ro.observe(container)
    return () => ro.disconnect()
  }, [measure])

  const indicatorStyle: React.CSSProperties = {
    width: rect.width,
    height: rect.height,
    transform: `translate3d(${rect.x}px, ${rect.y}px, 0)`,
    opacity: rect.ready ? 1 : 0,
    transition: rect.animate
      ? 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1), width 260ms cubic-bezier(0.16, 1, 0.3, 1), opacity 160ms ease'
      : 'opacity 160ms ease',
  }

  return { containerRef, registerItem, indicatorStyle }
}
