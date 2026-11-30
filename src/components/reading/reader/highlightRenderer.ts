import { ReaderHighlight } from './types'

/**
 * Safely wraps matching highlight text inside HTML without breaking HTML tags or attributes.
 * Walks text nodes so multi-tag selections (e.g. text spanning <em> or <span>) are also highlighted.
 */
export function applyHighlightsToHtml(
  rawHtml: string,
  chapterHighlights: ReaderHighlight[]
): string {
  if (!rawHtml || !chapterHighlights || chapterHighlights.length === 0) {
    return rawHtml
  }
  if (typeof document === 'undefined') {
    return rawHtml
  }

  const container = document.createElement('div')
  container.innerHTML = rawHtml

  for (const hl of chapterHighlights) {
    const target = hl.text?.trim()
    if (!target || target.length < 2) continue

    // Collect current text nodes inside container
    const textNodes: Text[] = []
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement
        if (!parent) return NodeFilter.FILTER_REJECT
        if (parent.closest('mark[data-hl-id], script, style')) {
          return NodeFilter.FILTER_REJECT
        }
        return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
      },
    })

    let current: Node | null
    while ((current = walker.nextNode())) {
      textNodes.push(current as Text)
    }

    if (textNodes.length === 0) continue

    // Build concatenated text map for exact or whitespace-normalized matching
    let fullText = ''
    const segments: { node: Text; start: number; end: number }[] = []
    for (const node of textNodes) {
      const val = node.nodeValue || ''
      const start = fullText.length
      fullText += val
      segments.push({ node, start, end: fullText.length })
    }

    let matchStart = fullText.indexOf(target)
    let matchLength = target.length

    // Fallback: whitespace-collapsed match if exact match fails across line breaks
    if (matchStart === -1) {
      const collapsedTarget = target.replace(/\s+/g, ' ')
      // Map non-whitespace character indices
      const nonWsChars: { char: string; origIdx: number }[] = []
      for (let i = 0; i < fullText.length; i++) {
        if (!/\s/.test(fullText[i])) {
          nonWsChars.push({ char: fullText[i], origIdx: i })
        }
      }
      const pureTarget = collapsedTarget.replace(/\s+/g, '')
      if (pureTarget.length >= 2) {
        const pureText = nonWsChars.map((c) => c.char).join('')
        const pureIdx = pureText.indexOf(pureTarget)
        if (pureIdx !== -1) {
          matchStart = nonWsChars[pureIdx].origIdx
          const endOrig = nonWsChars[pureIdx + pureTarget.length - 1].origIdx
          matchLength = endOrig - matchStart + 1
        }
      }
    }

    if (matchStart === -1) continue
    const matchEnd = matchStart + matchLength

    // Wrap overlapping text node slices in <mark>
    for (const seg of segments) {
      if (seg.end <= matchStart || seg.start >= matchEnd) continue

      const localStart = Math.max(0, matchStart - seg.start)
      const localEnd = Math.min(seg.node.nodeValue?.length || 0, matchEnd - seg.start)
      if (localEnd <= localStart) continue

      const textVal = seg.node.nodeValue || ''
      const before = textVal.slice(0, localStart)
      const middle = textVal.slice(localStart, localEnd)
      const after = textVal.slice(localEnd)

      const frag = document.createDocumentFragment()
      if (before) frag.appendChild(document.createTextNode(before))

      const mark = document.createElement('mark')
      mark.setAttribute('data-hl-id', hl.id)
      mark.className = `reader-hl reader-hl-${hl.color}${hl.note ? ' reader-hl-noted' : ''}`
      mark.title = hl.note ? `想法：${hl.note}` : '点击修改或移除划线'
      mark.textContent = middle
      frag.appendChild(mark)

      if (after) frag.appendChild(document.createTextNode(after))

      seg.node.parentNode?.replaceChild(frag, seg.node)
    }
  }

  return container.innerHTML
}
