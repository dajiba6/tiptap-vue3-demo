const toIntegerOrNull = (value) => {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) {
    return null
  }
  return Math.trunc(numberValue)
}

const getDocMaxPosition = (instance) => {
  const maxPosition = instance?.state?.doc?.content?.size
  return Number.isInteger(maxPosition) && maxPosition >= 0 ? maxPosition : null
}

const normalizeSelectionRange = (instance, rangeLike) => {
  const maxPosition = getDocMaxPosition(instance)
  if (!instance || !rangeLike || maxPosition === null) {
    return null
  }

  const rawFrom = toIntegerOrNull(rangeLike.from)
  const rawTo = toIntegerOrNull(rangeLike.to)
  if (rawFrom === null || rawTo === null) {
    return null
  }

  const left = Math.min(rawFrom, rawTo)
  const right = Math.max(rawFrom, rawTo)
  const from = Math.max(0, Math.min(left, maxPosition))
  const to = Math.max(0, Math.min(right, maxPosition))

  return { from, to, maxPosition }
}

const clampNumber = (value, min, max) => Math.min(Math.max(value, min), max)

const serializeMarkdownFromJson = (instance, docJson, fallback = '') => {
  if (!instance) {
    return fallback
  }
  const markdownManager = instance.storage?.markdown?.manager
  if (markdownManager && typeof markdownManager.serialize === 'function') {
    try {
      return String(markdownManager.serialize(docJson) || '')
    } catch (error) {
      return fallback
    }
  }
  if (docJson && typeof instance.getMarkdown === 'function') {
    try {
      return String(instance.getMarkdown() || '')
    } catch (error) {
      return fallback
    }
  }
  return fallback
}

const resolveScrollContainer = (getScrollContainer) => {
  if (typeof getScrollContainer === 'function') {
    const container = getScrollContainer()
    if (container) {
      return container
    }
  }
  if (typeof window !== 'undefined') {
    return window
  }
  return null
}

const smoothScrollToEditorPosition = (instance, position, options = {}, getScrollContainer) => {
  if (!instance?.view || !Number.isInteger(position) || position < 0) {
    return false
  }

  const docMaxPosition = getDocMaxPosition(instance)
  if (docMaxPosition === null) {
    return false
  }
  const safePosition = Math.max(0, Math.min(position, docMaxPosition))

  let coords = null
  try {
    coords = instance.view.coordsAtPos(safePosition)
  } catch (error) {
    return false
  }
  if (!coords) {
    return false
  }

  const scrollContainer = resolveScrollContainer(getScrollContainer)
  if (!scrollContainer) {
    return false
  }

  const behavior = options.behavior === 'auto' ? 'auto' : 'smooth'
  const block = options.block === 'start' ? 'start' : options.block === 'end' ? 'end' : 'center'
  const offset = Number.isFinite(Number(options.offset)) ? Number(options.offset) : 120

  if (typeof window !== 'undefined' && scrollContainer === window) {
    const viewportHeight = window.innerHeight || document.documentElement?.clientHeight || 0
    let targetTop = window.scrollY + coords.top - offset
    if (block === 'center') {
      targetTop = window.scrollY + coords.top - viewportHeight / 2
    } else if (block === 'end') {
      targetTop = window.scrollY + coords.bottom - viewportHeight + offset
    }
    window.scrollTo({
      top: Math.max(0, targetTop),
      behavior
    })
    return true
  }

  if (typeof scrollContainer.scrollTo !== 'function') {
    return false
  }

  const containerRect = scrollContainer.getBoundingClientRect()
  const relativeTop = coords.top - containerRect.top + scrollContainer.scrollTop
  const relativeBottom = coords.bottom - containerRect.top + scrollContainer.scrollTop
  let targetTop = relativeTop - offset

  if (block === 'center') {
    targetTop = relativeTop - scrollContainer.clientHeight / 2
  } else if (block === 'end') {
    targetTop = relativeBottom - scrollContainer.clientHeight + offset
  }

  scrollContainer.scrollTo({
    top: Math.max(0, targetTop),
    behavior
  })
  return true
}

const VISIBLE_RANGE_OVERLAY_ID = '__agent-visible-range-overlay'
const VISIBLE_RANGE_OVERLAY_LABEL_ID = '__agent-visible-range-overlay-label'
let visibleRangeOverlayTimer = null

const toFiniteNumber = (value, fallback = 0) => {
  const numberValue = Number(value)
  if (!Number.isFinite(numberValue)) {
    return fallback
  }
  return numberValue
}

const toRectSnapshot = (rect) => {
  if (!rect) {
    return null
  }
  return {
    top: Math.round(toFiniteNumber(rect.top, 0)),
    right: Math.round(toFiniteNumber(rect.right, 0)),
    bottom: Math.round(toFiniteNumber(rect.bottom, 0)),
    left: Math.round(toFiniteNumber(rect.left, 0)),
    width: Math.max(0, Math.round(toFiniteNumber(rect.width, 0))),
    height: Math.max(0, Math.round(toFiniteNumber(rect.height, 0)))
  }
}

const getWindowViewportRect = () => {
  if (typeof window === 'undefined') {
    return null
  }
  const width = window.innerWidth || document.documentElement?.clientWidth || 0
  const height = window.innerHeight || document.documentElement?.clientHeight || 0
  return {
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    width,
    height
  }
}

const intersectRects = (firstRect, secondRect) => {
  if (!firstRect || !secondRect) {
    return null
  }

  const top = Math.max(firstRect.top, secondRect.top)
  const bottom = Math.min(firstRect.bottom, secondRect.bottom)
  const left = Math.max(firstRect.left, secondRect.left)
  const right = Math.min(firstRect.right, secondRect.right)
  if (bottom <= top || right <= left) {
    return null
  }

  return {
    top,
    right,
    bottom,
    left,
    width: right - left,
    height: bottom - top
  }
}

const resolveViewportRect = (scrollContainer) => {
  const windowRect = getWindowViewportRect()
  if (!windowRect) {
    return null
  }
  if (typeof window !== 'undefined' && scrollContainer === window) {
    return { rect: windowRect, source: 'window' }
  }

  if (scrollContainer && typeof scrollContainer.getBoundingClientRect === 'function') {
    const containerRect = scrollContainer.getBoundingClientRect()
    const clippedRect = intersectRects(containerRect, windowRect)
    return {
      rect: clippedRect,
      source: 'container',
      containerRect
    }
  }

  return { rect: windowRect, source: 'window' }
}

const resolveSampleXs = (instance, editorRect, payload = {}) => {
  const clampX = (value) => Math.min(Math.max(value, editorRect.left + 1), editorRect.right - 1)
  const dedupe = (values) => {
    const result = []
    for (const value of values) {
      const rounded = Math.round(value)
      if (!result.some((item) => Math.abs(item - rounded) <= 1)) {
        result.push(rounded)
      }
    }
    return result
  }

  const customSampleX = toFiniteNumber(payload.sampleX, NaN)
  if (Number.isFinite(customSampleX)) {
    return [clampX(customSampleX)]
  }

  const ratioRaw = toFiniteNumber(payload.sampleXRatio, NaN)
  if (Number.isFinite(ratioRaw)) {
    const ratio = Math.max(0.05, Math.min(0.95, ratioRaw))
    return [clampX(editorRect.left + editorRect.width * ratio)]
  }

  if (typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return dedupe([clampX(editorRect.left + editorRect.width / 2)])
  }

  const paddingSource = instance.view.dom?.closest?.('.tiptap') || instance.view.dom
  const style = window.getComputedStyle(paddingSource)
  const paddingLeft = toFiniteNumber(style?.paddingLeft, 0)
  const borderLeft = toFiniteNumber(style?.borderLeftWidth, 0)
  const contentInset = Math.ceil(paddingLeft + borderLeft + 8)
  const leftSample = clampX(editorRect.left + contentInset)
  const centerSample = clampX(editorRect.left + editorRect.width * 0.5)
  const rightSample = clampX(editorRect.right - contentInset)

  return dedupe([leftSample, centerSample, rightSample])
}

const resolvePosAtCoords = (view, x, y, direction) => {
  const offsets = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128]
  for (const offset of offsets) {
    const candidateY = direction === 'up' ? y - offset : y + offset
    const result = view.posAtCoords({ left: x, top: candidateY })
    if (result && Number.isInteger(result.pos)) {
      return {
        ...result,
        y: candidateY
      }
    }
  }
  return null
}

const removeVisibleRangeOverlay = () => {
  if (typeof document === 'undefined') {
    return
  }
  const overlay = document.getElementById(VISIBLE_RANGE_OVERLAY_ID)
  if (overlay) {
    overlay.remove()
  }
  const label = document.getElementById(VISIBLE_RANGE_OVERLAY_LABEL_ID)
  if (label) {
    label.remove()
  }
  if (visibleRangeOverlayTimer) {
    clearTimeout(visibleRangeOverlayTimer)
    visibleRangeOverlayTimer = null
  }
}

const drawVisibleRangeOverlay = (intersectionRect, labelText, durationMs = 2000) => {
  if (typeof document === 'undefined' || !intersectionRect) {
    return
  }
  removeVisibleRangeOverlay()

  const overlay = document.createElement('div')
  overlay.id = VISIBLE_RANGE_OVERLAY_ID
  overlay.style.position = 'fixed'
  overlay.style.pointerEvents = 'none'
  overlay.style.zIndex = '2147483000'
  overlay.style.left = `${intersectionRect.left}px`
  overlay.style.top = `${intersectionRect.top}px`
  overlay.style.width = `${intersectionRect.width}px`
  overlay.style.height = `${intersectionRect.height}px`
  overlay.style.background = 'rgba(15, 127, 255, 0.16)'
  overlay.style.border = '2px solid rgba(15, 127, 255, 0.9)'
  overlay.style.borderRadius = '6px'
  overlay.style.boxSizing = 'border-box'
  document.body.appendChild(overlay)

  const label = document.createElement('div')
  label.id = VISIBLE_RANGE_OVERLAY_LABEL_ID
  label.style.position = 'fixed'
  label.style.pointerEvents = 'none'
  label.style.zIndex = '2147483001'
  label.style.left = `${intersectionRect.left}px`
  label.style.top = `${Math.max(4, intersectionRect.top - 28)}px`
  label.style.padding = '4px 8px'
  label.style.borderRadius = '4px'
  label.style.background = 'rgba(17, 24, 39, 0.92)'
  label.style.color = '#fff'
  label.style.fontSize = '12px'
  label.style.lineHeight = '1'
  label.style.fontFamily = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
  label.textContent = labelText || 'visible-range'
  document.body.appendChild(label)

  const safeDuration = Math.max(200, toFiniteNumber(durationMs, 2000))
  visibleRangeOverlayTimer = setTimeout(() => {
    removeVisibleRangeOverlay()
  }, safeDuration)
}

export const useEditorCommands = ({
  editor,
  commentItems,
  setActiveCommentId,
  getScrollContainer
}) => {
  const setActiveComment = (commentId) => {
    if (typeof setActiveCommentId === 'function') {
      setActiveCommentId(commentId)
    }
  }

  const focusComment = (payload = {}) => {
    const commentPayload =
      typeof payload === 'string' ? { commentId: payload } : payload && typeof payload === 'object' ? payload : {}
    const commentId = String(commentPayload.commentId || commentPayload.id || '').trim()
    const select = commentPayload?.select !== false
    const smooth = commentPayload?.smooth !== false

    if (!editor.value || !commentId) {
      return { ok: false, message: 'Comment id is required' }
    }

    const target = commentItems.value.find((item) => item.id === commentId)
    if (!target || !Array.isArray(target.ranges) || target.ranges.length === 0) {
      return { ok: false, message: 'Comment not found' }
    }

    const firstRange = normalizeSelectionRange(editor.value, target.ranges[0])
    if (!firstRange) {
      return { ok: false, message: 'Invalid comment range' }
    }

    if (select) {
      const executed = editor.value
        .chain()
        .focus()
        .setTextSelection({ from: firstRange.from, to: firstRange.to })
        .run()
      if (!executed) {
        return { ok: false, message: 'Focus comment command failed' }
      }
    }

    const smoothScrolled = smoothScrollToEditorPosition(
      editor.value,
      firstRange.from,
      {
        behavior: smooth ? 'smooth' : 'auto',
        block: 'center',
        offset: 108
      },
      getScrollContainer
    )
    if (!smoothScrolled) {
      if (select) {
        editor.value.commands.scrollIntoView()
      } else {
        return { ok: false, message: 'Focus comment scroll failed' }
      }
    }

    setActiveComment(commentId)
    return {
      ok: true,
      data: {
        commentId,
        from: firstRange.from,
        to: firstRange.to,
        select,
        smooth
      }
    }
  }

  const selectRange = (payload = {}) => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const normalizedRange = normalizeSelectionRange(editor.value, payload)
    if (!normalizedRange) {
      return { ok: false, message: 'Invalid selection payload, expected { from, to }' }
    }

    const executed = editor.value
      .chain()
      .focus()
      .setTextSelection({ from: normalizedRange.from, to: normalizedRange.to })
      .run()
    if (!executed) {
      return { ok: false, message: 'Select range command failed' }
    }

    return {
      ok: true,
      data: {
        from: normalizedRange.from,
        to: normalizedRange.to,
        maxPosition: normalizedRange.maxPosition
      }
    }
  }

  const scrollToSelection = (payload = {}) => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const currentSelection = editor.value.state?.selection
    const smooth = payload?.smooth !== false
    const block = payload?.block === 'start' ? 'start' : payload?.block === 'end' ? 'end' : 'center'
    const offset = Number.isFinite(Number(payload?.offset)) ? Number(payload.offset) : 120
    const smoothScrolled = smoothScrollToEditorPosition(
      editor.value,
      currentSelection?.from ?? 0,
      {
        behavior: smooth ? 'smooth' : 'auto',
        block,
        offset
      },
      getScrollContainer
    )
    if (!smoothScrolled) {
      editor.value.commands.scrollIntoView()
    }

    return {
      ok: true,
      data: {
        from: currentSelection?.from ?? null,
        to: currentSelection?.to ?? null
      }
    }
  }

  const scrollToPosition = (payload = {}) => {
    const instance = editor.value
    if (!instance) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const rawPos = toIntegerOrNull(payload?.pos ?? payload?.position)
    if (rawPos === null || rawPos < 0) {
      return { ok: false, message: 'Scroll position is required' }
    }

    const docMaxPosition = getDocMaxPosition(instance)
    if (docMaxPosition === null) {
      return { ok: false, message: 'Editor max position is unavailable' }
    }

    const pos = clampNumber(rawPos, 0, docMaxPosition)
    const smooth = payload?.smooth !== false
    const block = payload?.block === 'start' ? 'start' : payload?.block === 'end' ? 'end' : 'center'
    const offset = Number.isFinite(Number(payload?.offset)) ? Number(payload.offset) : 120

    const smoothScrolled = smoothScrollToEditorPosition(
      instance,
      pos,
      {
        behavior: smooth ? 'smooth' : 'auto',
        block,
        offset
      },
      getScrollContainer
    )
    if (!smoothScrolled) {
      return { ok: false, message: 'Scroll to position failed' }
    }

    return {
      ok: true,
      data: {
        pos,
        maxPosition: docMaxPosition,
        smooth,
        block,
        offset
      }
    }
  }

  const jumpToHeading = (payload = {}) => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const headingText = String(payload?.text || '')
      .trim()
      .toLowerCase()
    if (!headingText) {
      return { ok: false, message: 'Heading text is required' }
    }

    const headingLevel = toIntegerOrNull(payload?.level)
    if (headingLevel !== null && (headingLevel < 1 || headingLevel > 6)) {
      return { ok: false, message: 'Heading level must be between 1 and 6' }
    }

    const occurrenceRaw = toIntegerOrNull(payload?.occurrence)
    const occurrence = occurrenceRaw !== null ? Math.max(1, occurrenceRaw) : 1
    const smooth = payload?.smooth !== false
    const select = payload?.select !== false
    const matches = []

    editor.value.state.doc.descendants((node, pos) => {
      if (node.type.name !== 'heading') {
        return
      }

      const nodeLevel = Number(node.attrs?.level || 0)
      if (headingLevel !== null && nodeLevel !== headingLevel) {
        return
      }

      const currentText = String(node.textContent || '')
        .trim()
        .toLowerCase()
      if (currentText !== headingText) {
        return
      }

      const from = pos + 1
      const to = Math.max(from, pos + node.nodeSize - 1)
      matches.push({
        from,
        to,
        level: nodeLevel,
        text: node.textContent || ''
      })
    })

    const target = matches[occurrence - 1]
    if (!target) {
      return { ok: false, message: 'Heading not found' }
    }

    if (select) {
      const executed = editor.value
        .chain()
        .focus()
        .setTextSelection({ from: target.from, to: target.to })
        .run()
      if (!executed) {
        return { ok: false, message: 'Jump heading command failed' }
      }
    }

    const smoothScrolled = smoothScrollToEditorPosition(
      editor.value,
      target.from,
      {
        behavior: smooth ? 'smooth' : 'auto',
        block: 'center',
        offset: 108
      },
      getScrollContainer
    )
    if (!smoothScrolled) {
      if (select) {
        editor.value.commands.scrollIntoView()
      } else {
        return { ok: false, message: 'Jump heading scroll failed' }
      }
    }

    return {
      ok: true,
      data: {
        ...target,
        occurrence,
        smooth,
        select,
        totalMatches: matches.length
      }
    }
  }

  const jumpToText = (payload = {}) => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const queryRaw = String(payload?.text || '').trim()
    if (!queryRaw) {
      return { ok: false, message: 'Text query is required' }
    }

    const caseSensitive = payload?.caseSensitive === true
    const occurrenceRaw = toIntegerOrNull(payload?.occurrence)
    const occurrence = occurrenceRaw !== null ? Math.max(1, occurrenceRaw) : 1
    const smooth = payload?.smooth !== false
    const select = payload?.select !== false
    const needle = caseSensitive ? queryRaw : queryRaw.toLowerCase()
    const matches = []

    editor.value.state.doc.descendants((node, pos) => {
      if (!node?.isText || typeof node.text !== 'string' || node.text.length === 0) {
        return
      }

      const rawText = node.text
      const haystack = caseSensitive ? rawText : rawText.toLowerCase()
      let searchStart = 0

      while (searchStart <= haystack.length) {
        const matchIndex = haystack.indexOf(needle, searchStart)
        if (matchIndex === -1) {
          break
        }

        const from = pos + matchIndex
        const to = from + queryRaw.length
        const snippetStart = Math.max(0, matchIndex - 20)
        const snippetEnd = Math.min(rawText.length, matchIndex + queryRaw.length + 20)
        matches.push({
          from,
          to,
          snippet: rawText.slice(snippetStart, snippetEnd)
        })

        searchStart = matchIndex + Math.max(queryRaw.length, 1)
      }
    })

    const target = matches[occurrence - 1]
    if (!target) {
      return { ok: false, message: 'Text not found' }
    }

    if (select) {
      const executed = editor.value
        .chain()
        .focus()
        .setTextSelection({ from: target.from, to: target.to })
        .run()
      if (!executed) {
        return { ok: false, message: 'Jump text command failed' }
      }
    }

    const smoothScrolled = smoothScrollToEditorPosition(
      editor.value,
      target.from,
      {
        behavior: smooth ? 'smooth' : 'auto',
        block: 'center',
        offset: 108
      },
      getScrollContainer
    )
    if (!smoothScrolled) {
      if (select) {
        editor.value.commands.scrollIntoView()
      } else {
        return { ok: false, message: 'Jump text scroll failed' }
      }
    }

    return {
      ok: true,
      data: {
        ...target,
        text: queryRaw,
        occurrence,
        caseSensitive,
        smooth,
        select,
        totalMatches: matches.length
      }
    }
  }

  const getVisibleRange = (payload = {}) => {
    const instance = editor.value
    if (!instance?.view?.dom) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const editorRect = instance.view.dom.getBoundingClientRect()
    if (!editorRect || editorRect.width <= 0 || editorRect.height <= 0) {
      return { ok: false, message: 'Editor rect is invalid' }
    }

    const scrollContainer = resolveScrollContainer(getScrollContainer)
    const viewportResult = resolveViewportRect(scrollContainer)
    const viewportRect = viewportResult?.rect
    if (!viewportRect) {
      return { ok: false, message: 'Viewport rect is unavailable' }
    }

    const intersectionRect = intersectRects(editorRect, viewportRect)
    const includeRects = payload?.includeRects !== false
    const visualize = payload?.visualize === true

    if (!intersectionRect) {
      if (visualize) {
        removeVisibleRangeOverlay()
      }
      return {
        ok: true,
        data: {
          visible: false,
          from: null,
          to: null,
          maxPosition: getDocMaxPosition(instance),
          source: viewportResult?.source || 'window',
          ...(includeRects
            ? {
                editorRect: toRectSnapshot(editorRect),
                viewportRect: toRectSnapshot(viewportRect),
                intersectionRect: null
              }
            : {})
        }
      }
    }

    const topSampleY = Math.min(intersectionRect.bottom - 1, intersectionRect.top + 1)
    const bottomSampleY = Math.max(intersectionRect.top + 1, intersectionRect.bottom - 1)
    const maxPosition = getDocMaxPosition(instance)

    if (!Number.isInteger(maxPosition) || maxPosition < 0) {
      return { ok: false, message: 'Editor max position is unavailable' }
    }

    const sampleXs = resolveSampleXs(instance, editorRect, payload)
    const candidates = []
    for (const sampleX of sampleXs) {
      const topPos = resolvePosAtCoords(instance.view, sampleX, topSampleY, 'down')
      const bottomPos = resolvePosAtCoords(instance.view, sampleX, bottomSampleY, 'up')
      const rawFrom = topPos?.pos ?? bottomPos?.pos
      const rawTo = bottomPos?.pos ?? topPos?.pos
      if (!Number.isInteger(rawFrom) || !Number.isInteger(rawTo)) {
        continue
      }

      const from = Math.max(0, Math.min(Math.min(rawFrom, rawTo), maxPosition))
      const to = Math.max(0, Math.min(Math.max(rawFrom, rawTo), maxPosition))
      candidates.push({
        sampleX,
        from,
        to,
        span: Math.max(0, to - from),
        topPos,
        bottomPos
      })
    }

    if (candidates.length === 0) {
      return { ok: false, message: 'Visible range cannot be resolved' }
    }

    candidates.sort((left, right) => {
      if (right.span !== left.span) {
        return right.span - left.span
      }
      if (left.from !== right.from) {
        return left.from - right.from
      }
      return right.to - left.to
    })
    const best = candidates[0]
    const from = best.from
    const to = best.to
    const selectedSampleX = best.sampleX

    if (visualize) {
      drawVisibleRangeOverlay(
        intersectionRect,
        payload?.label || `visible-range ${from}-${to}`,
        payload?.visualDurationMs
      )
    }

    return {
      ok: true,
      data: {
        visible: true,
        from,
        to,
        maxPosition,
        sampleX: Math.round(selectedSampleX),
        source: viewportResult?.source || 'window',
        ...(includeRects
          ? {
              editorRect: toRectSnapshot(editorRect),
              viewportRect: toRectSnapshot(viewportRect),
              intersectionRect: toRectSnapshot(intersectionRect)
            }
          : {}),
        debug: {
          sampleCount: sampleXs.length,
          selectedSampleX: Math.round(selectedSampleX),
          samples: candidates.map((item) => ({
            sampleX: Math.round(item.sampleX),
            from: item.from,
            to: item.to,
            span: item.span
          })),
          topPoint: {
            x: Math.round(selectedSampleX),
            y: Math.round(best.topPos?.y ?? topSampleY),
            pos: Number.isInteger(best.topPos?.pos) ? best.topPos.pos : null
          },
          bottomPoint: {
            x: Math.round(selectedSampleX),
            y: Math.round(best.bottomPos?.y ?? bottomSampleY),
            pos: Number.isInteger(best.bottomPos?.pos) ? best.bottomPos.pos : null
          }
        }
      }
    }
  }

  const getVisibleContent = (payload = {}) => {
    const instance = editor.value
    if (!instance?.state?.doc) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const includeMarkdown = payload?.includeMarkdown !== false
    const includeText = payload?.includeText === true
    const includeBlocks = payload?.includeBlocks !== false
    const maxCharsRaw = toIntegerOrNull(payload?.maxChars)
    const maxChars = maxCharsRaw !== null ? clampNumber(maxCharsRaw, 1, 20000) : 4000
    const maxBlocksRaw = toIntegerOrNull(payload?.maxBlocks)
    const maxBlocks = maxBlocksRaw !== null ? clampNumber(maxBlocksRaw, 1, 500) : 120
    const maxBlockTextCharsRaw = toIntegerOrNull(payload?.maxBlockTextChars)
    const maxBlockTextChars =
      maxBlockTextCharsRaw !== null ? clampNumber(maxBlockTextCharsRaw, 20, 1000) : 240

    const explicitFrom = toIntegerOrNull(payload?.from)
    const explicitTo = toIntegerOrNull(payload?.to)
    const hasExplicitFrom = explicitFrom !== null
    const hasExplicitTo = explicitTo !== null
    if (hasExplicitFrom !== hasExplicitTo) {
      return { ok: false, message: 'Both from and to are required when using explicit range' }
    }

    let normalizedRange = null
    let rangeSource = 'visible_range'
    if (hasExplicitFrom && hasExplicitTo) {
      normalizedRange = normalizeSelectionRange(instance, { from: explicitFrom, to: explicitTo })
      rangeSource = 'payload'
    } else {
      const visibleRangeResult = getVisibleRange({ includeRects: false, visualize: false })
      if (!visibleRangeResult?.ok) {
        return visibleRangeResult || { ok: false, message: 'Visible range resolve failed' }
      }
      const visibleRange = visibleRangeResult.data
      if (!visibleRange?.visible) {
        return {
          ok: true,
          data: {
            visible: false,
            from: null,
            to: null,
            source: rangeSource,
            charCount: 0,
            truncated: false,
            ...(includeMarkdown ? { markdown: '' } : {}),
            ...(includeText ? { text: '' } : {}),
            ...(includeBlocks ? { blocks: [] } : {})
          }
        }
      }
      normalizedRange = normalizeSelectionRange(instance, {
        from: visibleRange.from,
        to: visibleRange.to
      })
    }

    if (!normalizedRange) {
      return { ok: false, message: 'Invalid content range' }
    }

    const selectedText = instance.state.doc.textBetween(normalizedRange.from, normalizedRange.to, '\n', '\n')
    const charCount = selectedText.length
    const truncated = charCount > maxChars
    const textOutput = truncated ? selectedText.slice(0, maxChars) : selectedText

    const data = {
      visible: true,
      from: normalizedRange.from,
      to: normalizedRange.to,
      source: rangeSource,
      charCount,
      truncated
    }

    const topLevelBlocks = []
    instance.state.doc.forEach((node, offset) => {
      const nodeFrom = offset + 1
      const nodeTo = Math.max(nodeFrom, offset + node.nodeSize - 1)
      if (nodeTo < normalizedRange.from || nodeFrom > normalizedRange.to) {
        return
      }
      topLevelBlocks.push({
        node,
        nodeFrom,
        nodeTo
      })
    })

    if (includeText) {
      data.text = textOutput
    }

    if (includeBlocks) {
      const blocks = []
      const totalBlocks = topLevelBlocks.length
      let blocksTruncated = false

      topLevelBlocks.forEach(({ node, nodeFrom, nodeTo }) => {
        if (blocks.length >= maxBlocks) {
          blocksTruncated = true
          return
        }

        const overlapFrom = Math.max(normalizedRange.from, nodeFrom)
        const overlapTo = Math.max(overlapFrom, Math.min(normalizedRange.to, nodeTo))
        const blockRawText = instance.state.doc.textBetween(overlapFrom, overlapTo, '\n', '\n').trim()
        const blockText =
          blockRawText.length > maxBlockTextChars
            ? blockRawText.slice(0, maxBlockTextChars)
            : blockRawText

        const block = {
          type: node.type?.name || 'unknown',
          from: overlapFrom,
          to: overlapTo,
          size: Math.max(0, overlapTo - overlapFrom),
          text: blockText
        }
        if (Number.isInteger(node?.attrs?.level)) {
          block.level = node.attrs.level
        }
        blocks.push(block)
      })

      data.blocks = blocks
      data.totalBlocks = totalBlocks
      data.blocksTruncated = blocksTruncated
    }

    if (includeMarkdown) {
      const snippetDocJson = {
        type: 'doc',
        content: topLevelBlocks.map(({ node }) => node.toJSON())
      }
      let markdown = serializeMarkdownFromJson(instance, snippetDocJson, textOutput)
      if (markdown.length > maxChars) {
        markdown = markdown.slice(0, maxChars)
      }
      data.markdown = markdown
    }

    return { ok: true, data }
  }

  const inspectTextNodes = (payload = {}) => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const limitRaw = toIntegerOrNull(payload?.limit)
    const limit = limitRaw !== null ? Math.max(1, Math.min(limitRaw, 500)) : 100
    const includeMarks = payload?.includeMarks !== false
    const queryRaw = String(payload?.query || '').trim()
    const caseSensitive = payload?.caseSensitive === true
    const query = caseSensitive ? queryRaw : queryRaw.toLowerCase()
    const rows = []
    let total = 0

    editor.value.state.doc.descendants((node, pos) => {
      if (!node?.isText || typeof node.text !== 'string' || node.text.length === 0) {
        return
      }

      const text = node.text
      if (query) {
        const haystack = caseSensitive ? text : text.toLowerCase()
        if (!haystack.includes(query)) {
          return
        }
      }

      total += 1
      if (rows.length >= limit) {
        return
      }

      const row = {
        from: pos,
        to: pos + text.length,
        size: text.length,
        text
      }

      if (includeMarks) {
        row.marks = Array.isArray(node.marks)
          ? node.marks.map((mark) => ({
              name: mark?.type?.name || '',
              attrs: mark?.attrs || {}
            }))
          : []
      }

      rows.push(row)
    })

    return {
      ok: true,
      data: {
        total,
        returned: rows.length,
        limit,
        query: queryRaw,
        caseSensitive,
        rows
      }
    }
  }

  return {
    focusComment,
    selectRange,
    scrollToSelection,
    scrollToPosition,
    jumpToHeading,
    jumpToText,
    getVisibleRange,
    getVisibleContent,
    inspectTextNodes
  }
}
