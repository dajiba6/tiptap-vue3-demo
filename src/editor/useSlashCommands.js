import { ref } from 'vue'

const normalizeKeyword = (value) => String(value || '').trim().toLowerCase()

const resolveSlashContext = (instance) => {
  if (!instance?.state?.selection?.empty) {
    return null
  }

  const { $from } = instance.state.selection
  if (!$from?.parent?.isTextblock) {
    return null
  }

  const parentStart = $from.start()
  const textBefore = instance.state.doc.textBetween(parentStart, $from.pos, '\n', '\n')
  const slashIndex = textBefore.lastIndexOf('/')
  if (slashIndex < 0) {
    return null
  }

  const prevChar = slashIndex > 0 ? textBefore[slashIndex - 1] : ''
  if (slashIndex > 0 && !/\s/.test(prevChar)) {
    return null
  }

  const query = textBefore.slice(slashIndex + 1)
  if (/\s/.test(query)) {
    return null
  }

  return {
    from: parentStart + slashIndex,
    to: $from.pos,
    query
  }
}

const filterSlashCommands = (commands, query) => {
  const normalizedQuery = normalizeKeyword(query)
  if (!normalizedQuery) {
    return commands
  }

  return commands.filter((item) => {
    const title = normalizeKeyword(item.label || item.title || '')
    const keywords = Array.isArray(item.keywords)
      ? item.keywords.map((keyword) => normalizeKeyword(keyword)).join(' ')
      : ''
    return title.includes(normalizedQuery) || keywords.includes(normalizedQuery)
  })
}

export const useSlashCommands = ({
  getEditor,
  isReadonly,
  getCanvasElement,
  getSlashCommands
}) => {
  const slashMenu = ref({
    open: false,
    query: '',
    from: 0,
    to: 0,
    left: 0,
    top: 0,
    selectedIndex: 0,
    items: []
  })

  const closeSlashMenu = () => {
    slashMenu.value.open = false
    slashMenu.value.query = ''
    slashMenu.value.items = []
    slashMenu.value.selectedIndex = 0
  }

  const updateSlashMenu = (instanceArg = null) => {
    const instance = instanceArg || (typeof getEditor === 'function' ? getEditor() : null)
    if (!instance || isReadonly()) {
      closeSlashMenu()
      return
    }

    const context = resolveSlashContext(instance)
    if (!context) {
      closeSlashMenu()
      return
    }

    const commands = typeof getSlashCommands === 'function' ? getSlashCommands() : []
    const filteredCommands = filterSlashCommands(commands, context.query)
    const coords = instance.view.coordsAtPos(context.to)
    const canvasElement = typeof getCanvasElement === 'function' ? getCanvasElement() : null
    const canvasRect = canvasElement?.getBoundingClientRect?.() || null
    const left = canvasRect ? coords.left - canvasRect.left : coords.left
    const top = canvasRect ? coords.bottom - canvasRect.top + 8 : coords.bottom + 8

    const previousIndex = slashMenu.value.selectedIndex
    const nextIndex =
      filteredCommands.length === 0 ? 0 : Math.max(0, Math.min(previousIndex, filteredCommands.length - 1))

    slashMenu.value = {
      open: true,
      query: context.query,
      from: context.from,
      to: context.to,
      left: Math.max(8, Math.round(left)),
      top: Math.max(8, Math.round(top)),
      selectedIndex: nextIndex,
      items: filteredCommands
    }
  }

  const runSlashCommandByIndex = (commandIndex) => {
    const instance = typeof getEditor === 'function' ? getEditor() : null
    if (!instance) {
      return false
    }

    const menuState = slashMenu.value
    const command = menuState.items[commandIndex]
    if (!command || typeof command.run !== 'function') {
      return false
    }

    instance
      .chain()
      .focus()
      .deleteRange({ from: menuState.from, to: menuState.to })
      .run()

    command.run(instance)
    closeSlashMenu()
    return true
  }

  const selectSlashCommand = (commandId) => {
    const commandIndex = slashMenu.value.items.findIndex((item) => item.id === commandId)
    if (commandIndex < 0) {
      return false
    }
    return runSlashCommandByIndex(commandIndex)
  }

  const handleSlashKeyDown = (event) => {
    if (!slashMenu.value.open) {
      return false
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      closeSlashMenu()
      return true
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const total = slashMenu.value.items.length
      if (total <= 0) {
        return true
      }
      slashMenu.value.selectedIndex = (slashMenu.value.selectedIndex + 1) % total
      return true
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      const total = slashMenu.value.items.length
      if (total <= 0) {
        return true
      }
      slashMenu.value.selectedIndex = (slashMenu.value.selectedIndex - 1 + total) % total
      return true
    }

    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      return runSlashCommandByIndex(slashMenu.value.selectedIndex)
    }

    return false
  }

  return {
    slashMenu,
    closeSlashMenu,
    updateSlashMenu,
    handleSlashKeyDown,
    selectSlashCommand
  }
}
