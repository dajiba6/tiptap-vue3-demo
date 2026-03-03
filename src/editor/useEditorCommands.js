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
      .scrollIntoView()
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

  const scrollToSelection = () => {
    if (!editor.value) {
      return { ok: false, message: 'Editor is not ready' }
    }

    const currentSelection = editor.value.state?.selection
    const executed = editor.value.chain().focus().run()
    if (!executed) {
      return { ok: false, message: 'Scroll command failed' }
    }
    const smoothScrolled = smoothScrollToEditorPosition(
      editor.value,
      currentSelection?.from ?? 0,
      {},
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
    jumpToHeading,
    jumpToText,
    inspectTextNodes
  }
}
