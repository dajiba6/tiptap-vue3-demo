import { ref } from 'vue'

export const useEditorBlockDrag = ({
  getEditor,
  editorCanvasRef,
  isReadonly,
  persistContent,
  notifySaveState,
  defer = (callback) => callback()
}) => {
  const blockDragUi = ref({
    visible: false,
    dragging: false,
    sourceIndex: -1,
    targetInsertionIndex: -1,
    handleTop: 0,
    handleLeft: -26,
    indicatorTop: 0
  })

  const getEditorRootElement = () => {
    const canvasElement = editorCanvasRef.value
    if (!canvasElement) {
      return null
    }
    return canvasElement.querySelector('.tiptap')
  }

  const isScrollableElement = (element) => {
    if (!element || typeof window === 'undefined') {
      return false
    }
    const style = window.getComputedStyle(element)
    const overflowY = style?.overflowY || ''
    return /(auto|scroll|overlay)/.test(overflowY) && element.scrollHeight > element.clientHeight + 1
  }

  const getScrollContainer = () => {
    let current = editorCanvasRef.value?.parentElement || null
    while (current) {
      if (isScrollableElement(current)) {
        return current
      }
      current = current.parentElement
    }
    return window
  }

  const getTopLevelBlocks = () => {
    const editorRoot = getEditorRootElement()
    if (!editorRoot) {
      return []
    }
    return Array.from(editorRoot.children).filter(
      (childElement) => childElement.nodeType === window.Node.ELEMENT_NODE
    )
  }

  const hideBlockHandle = () => {
    if (blockDragUi.value.dragging) {
      return
    }
    blockDragUi.value.visible = false
    blockDragUi.value.sourceIndex = -1
  }

  const setBlockHandleByIndex = (blockIndex) => {
    const blockElements = getTopLevelBlocks()
    const blockElement = blockElements[blockIndex]
    const canvasElement = editorCanvasRef.value

    if (!blockElement || !canvasElement) {
      hideBlockHandle()
      return
    }

    const canvasRect = canvasElement.getBoundingClientRect()
    const blockRect = blockElement.getBoundingClientRect()

    blockDragUi.value.visible = true
    blockDragUi.value.sourceIndex = blockIndex
    blockDragUi.value.handleTop = blockRect.top - canvasRect.top + blockRect.height / 2 - 11
    blockDragUi.value.handleLeft = 4
  }

  const findTopLevelBlockByTarget = (target) => {
    const editorRoot = getEditorRootElement()
    if (!editorRoot || !target) {
      return null
    }

    const elementTarget =
      target.nodeType === window.Node.TEXT_NODE ? target.parentElement : target

    if (!elementTarget || typeof elementTarget.closest !== 'function') {
      return null
    }

    let current = elementTarget
    while (current && current !== editorRoot) {
      if (current.parentElement === editorRoot) {
        return current
      }
      current = current.parentElement
    }

    return null
  }

  const moveTopLevelBlock = (fromIndex, toIndex) => {
    const instance = typeof getEditor === 'function' ? getEditor() : null
    if (!instance) {
      return false
    }

    const currentDoc = instance.getJSON()
    if (!Array.isArray(currentDoc.content) || currentDoc.content.length <= 1) {
      return false
    }

    const totalBlocks = currentDoc.content.length
    const boundedFrom = Math.max(0, Math.min(fromIndex, totalBlocks - 1))
    const boundedTo = Math.max(0, Math.min(toIndex, totalBlocks - 1))

    if (boundedFrom === boundedTo) {
      return false
    }

    const nextContent = [...currentDoc.content]
    const [movedNode] = nextContent.splice(boundedFrom, 1)
    if (!movedNode) {
      return false
    }
    nextContent.splice(boundedTo, 0, movedNode)

    instance.commands.setContent(
      {
        ...currentDoc,
        content: nextContent
      },
      false
    )
    persistContent(instance)
    return true
  }

  const updateBlockDropIndicator = (insertionIndex) => {
    const blockElements = getTopLevelBlocks()
    const canvasElement = editorCanvasRef.value

    if (!canvasElement || blockElements.length === 0) {
      return
    }

    const canvasRect = canvasElement.getBoundingClientRect()
    const safeInsertion = Math.max(0, Math.min(insertionIndex, blockElements.length))

    let indicatorTop = 0
    if (safeInsertion === 0) {
      indicatorTop = blockElements[0].getBoundingClientRect().top - canvasRect.top
    } else if (safeInsertion >= blockElements.length) {
      indicatorTop =
        blockElements[blockElements.length - 1].getBoundingClientRect().bottom - canvasRect.top
    } else {
      indicatorTop = blockElements[safeInsertion].getBoundingClientRect().top - canvasRect.top
    }

    blockDragUi.value.indicatorTop = indicatorTop
    blockDragUi.value.targetInsertionIndex = safeInsertion
  }

  const getInsertionIndexByPointer = (clientY) => {
    const blockElements = getTopLevelBlocks()
    if (blockElements.length === 0) {
      return -1
    }

    for (let index = 0; index < blockElements.length; index += 1) {
      const rect = blockElements[index].getBoundingClientRect()
      if (clientY < rect.top + rect.height / 2) {
        return index
      }
    }

    return blockElements.length
  }

  const onBlockDragMouseMove = (event) => {
    if (!blockDragUi.value.dragging) {
      return
    }
    const insertionIndex = getInsertionIndexByPointer(event.clientY)
    if (insertionIndex >= 0) {
      updateBlockDropIndicator(insertionIndex)
    }
  }

  const endBlockDrag = (applyMove = true) => {
    if (!blockDragUi.value.dragging) {
      return
    }

    document.removeEventListener('mousemove', onBlockDragMouseMove)
    document.removeEventListener('mouseup', onBlockDragMouseUp)
    document.body.classList.remove('is-block-dragging')

    const fromIndex = blockDragUi.value.sourceIndex
    const insertionIndex = blockDragUi.value.targetInsertionIndex
    blockDragUi.value.dragging = false

    if (applyMove && fromIndex >= 0 && insertionIndex >= 0) {
      let targetIndex = insertionIndex
      if (targetIndex > fromIndex) {
        targetIndex -= 1
      }
      const moved = moveTopLevelBlock(fromIndex, targetIndex)
      if (moved) {
        notifySaveState('saved', 'Block moved')
        defer(() => setBlockHandleByIndex(targetIndex))
        return
      }
    }

    hideBlockHandle()
  }

  function onBlockDragMouseUp() {
    endBlockDrag(true)
  }

  const onBlockHandleMouseDown = (event) => {
    if (isReadonly() || !(typeof getEditor === 'function' && getEditor()) || event.button !== 0) {
      return
    }

    event.preventDefault()
    event.stopPropagation()

    const blockElements = getTopLevelBlocks()
    const sourceIndex = blockDragUi.value.sourceIndex
    if (sourceIndex < 0 || sourceIndex >= blockElements.length) {
      return
    }

    blockDragUi.value.dragging = true
    blockDragUi.value.targetInsertionIndex = sourceIndex
    updateBlockDropIndicator(sourceIndex)
    document.body.classList.add('is-block-dragging')
    document.addEventListener('mousemove', onBlockDragMouseMove)
    document.addEventListener('mouseup', onBlockDragMouseUp)
  }

  const handleEditorCanvasMouseMove = (event) => {
    if (isReadonly() || blockDragUi.value.dragging) {
      return
    }

    if (event.target?.closest?.('.block-drag-handle')) {
      return
    }

    const blockElement = findTopLevelBlockByTarget(event.target)
    if (!blockElement) {
      return
    }

    const blockElements = getTopLevelBlocks()
    const blockIndex = blockElements.indexOf(blockElement)
    if (blockIndex === -1) {
      hideBlockHandle()
      return
    }

    setBlockHandleByIndex(blockIndex)
  }

  const handleEditorCanvasMouseLeave = () => {
    hideBlockHandle()
  }

  return {
    blockDragUi,
    getScrollContainer,
    hideBlockHandle,
    endBlockDrag,
    onBlockHandleMouseDown,
    handleEditorCanvasMouseMove,
    handleEditorCanvasMouseLeave
  }
}
