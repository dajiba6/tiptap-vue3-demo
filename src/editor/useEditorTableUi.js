import { ref } from 'vue'

export const useEditorTableUi = ({
  getEditor,
  editorCanvasRef,
  isReadonly,
  defer = (callback) => callback()
}) => {
  const tableUi = ref({
    visible: false,
    rowHandleTop: 0,
    rowHandleLeft: 0,
    colHandleTop: 0,
    colHandleLeft: 0,
    rowMenuTop: 0,
    rowMenuLeft: 0,
    colMenuTop: 0,
    colMenuLeft: 0,
    rowMenuOpen: false,
    colMenuOpen: false,
    rightTop: 0,
    rightLeft: 0,
    bottomTop: 0,
    bottomLeft: 0
  })

  const hideTableControls = () => {
    tableUi.value.visible = false
    tableUi.value.rowMenuOpen = false
    tableUi.value.colMenuOpen = false
  }

  const closeTableAxisMenus = () => {
    tableUi.value.rowMenuOpen = false
    tableUi.value.colMenuOpen = false
  }

  const findActiveCellElement = (instance) => {
    if (!instance || !instance.isActive('table')) {
      return null
    }

    const pos = instance.state.selection.from
    const domAtPos = instance.view.domAtPos(pos)
    const rawNode = domAtPos.node
    const elementNode = rawNode?.nodeType === window.Node.TEXT_NODE ? rawNode.parentElement : rawNode

    if (!elementNode || typeof elementNode.closest !== 'function') {
      return null
    }

    const cell = elementNode.closest('td,th')
    return cell || null
  }

  const findActiveTableElement = (instance) => {
    const cell = findActiveCellElement(instance)
    if (!cell) {
      return null
    }

    if (typeof cell.closest !== 'function') {
      return null
    }

    const table = cell.closest('table')
    if (!table) {
      return null
    }

    return table
  }

  const updateTableControls = (instanceArg) => {
    const instance = instanceArg || (typeof getEditor === 'function' ? getEditor() : null)
    if (!instance || isReadonly() || !editorCanvasRef.value) {
      hideTableControls()
      return
    }

    const tableElement = findActiveTableElement(instance)
    const activeCell = findActiveCellElement(instance)

    if (!tableElement || !activeCell) {
      hideTableControls()
      return
    }

    const activeRow = activeCell.parentElement
    const activeRowIndex = activeRow ? activeRow.rowIndex : -1
    const activeColIndex = activeCell.cellIndex

    if (activeRowIndex < 0 || activeColIndex < 0) {
      hideTableControls()
      return
    }

    const activeColCell = tableElement.rows?.[0]?.cells?.[activeColIndex] || activeCell
    if (!activeColCell) {
      hideTableControls()
      return
    }

    const canvasRect = editorCanvasRef.value.getBoundingClientRect()
    const tableRect = tableElement.getBoundingClientRect()
    const rowRect = activeRow.getBoundingClientRect()
    const colRect = activeColCell.getBoundingClientRect()

    if (!tableRect.width || !tableRect.height) {
      hideTableControls()
      return
    }

    const previousRowMenuOpen = tableUi.value.rowMenuOpen
    const previousColMenuOpen = tableUi.value.colMenuOpen
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
    const canvasWidth = canvasRect.width
    const canvasHeight = canvasRect.height
    const rowMenuWidth = 164
    const colMenuWidth = 168

    tableUi.value = {
      visible: true,
      rowHandleTop: clamp(rowRect.top - canvasRect.top + rowRect.height / 2 - 9, 4, canvasHeight - 24),
      rowHandleLeft: clamp(tableRect.left - canvasRect.left - 4, 2, canvasWidth - 10),
      colHandleTop: clamp(tableRect.top - canvasRect.top - 4, 2, canvasHeight - 10),
      colHandleLeft: clamp(colRect.left - canvasRect.left + colRect.width / 2 - 9, 4, canvasWidth - 24),
      rowMenuTop: clamp(rowRect.top - canvasRect.top + rowRect.height / 2 - 50, 4, canvasHeight - 120),
      rowMenuLeft: clamp(tableRect.left - canvasRect.left - 178, 4, canvasWidth - rowMenuWidth),
      colMenuTop: clamp(tableRect.top - canvasRect.top + 14, 4, canvasHeight - 120),
      colMenuLeft: clamp(colRect.left - canvasRect.left + colRect.width / 2 + 18, 4, canvasWidth - colMenuWidth),
      rowMenuOpen: previousRowMenuOpen,
      colMenuOpen: previousColMenuOpen,
      rightTop: clamp(tableRect.top - canvasRect.top + tableRect.height / 2 - 8, 4, canvasHeight - 20),
      rightLeft: clamp(tableRect.right - canvasRect.left + 8, 4, canvasWidth - 20),
      bottomTop: clamp(tableRect.bottom - canvasRect.top + 8, 4, canvasHeight - 20),
      bottomLeft: clamp(tableRect.left - canvasRect.left + tableRect.width / 2 - 8, 4, canvasWidth - 20)
    }
  }

  const toggleTableAxisMenu = (axis) => {
    if (axis === 'row') {
      tableUi.value.rowMenuOpen = !tableUi.value.rowMenuOpen
      tableUi.value.colMenuOpen = false
      return
    }

    tableUi.value.colMenuOpen = !tableUi.value.colMenuOpen
    tableUi.value.rowMenuOpen = false
  }

  const runTableAction = (action) => {
    const instance = typeof getEditor === 'function' ? getEditor() : null
    if (!instance || isReadonly() || !instance.isActive('table')) {
      return
    }

    const chain = instance.chain().focus()
    const actionMap = {
      addRowBefore: () => chain.addRowBefore().run(),
      addRowAfter: () => chain.addRowAfter().run(),
      deleteRow: () => chain.deleteRow().run(),
      addColumnBefore: () => chain.addColumnBefore().run(),
      addColumnAfter: () => chain.addColumnAfter().run(),
      deleteColumn: () => chain.deleteColumn().run(),
      mergeCells: () => chain.mergeCells().run(),
      splitCell: () => chain.splitCell().run(),
      deleteTable: () => chain.deleteTable().run()
    }

    const handler = actionMap[action]
    if (handler) {
      handler()
      closeTableAxisMenus()
      defer(() => updateTableControls(instance))
    }
  }

  const handleTableDocumentClick = (event) => {
    if (!editorCanvasRef.value || !tableUi.value.visible) {
      return
    }

    if (!editorCanvasRef.value.contains(event.target)) {
      closeTableAxisMenus()
      return
    }

    const clickedMenuButton = event.target.closest('.table-axis-handle,.table-axis-menu')
    if (!clickedMenuButton) {
      closeTableAxisMenus()
    }
  }

  return {
    tableUi,
    hideTableControls,
    closeTableAxisMenus,
    updateTableControls,
    toggleTableAxisMenu,
    runTableAction,
    handleTableDocumentClick
  }
}
