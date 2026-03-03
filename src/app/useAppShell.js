import { ref } from 'vue'

export const useAppShell = ({
  pageTitle,
  editorRef,
  markdownInputRef,
  latestMarkdownRef,
  saveStateRef
}) => {
  const isMoreOpen = ref(false)
  const isReadonly = ref(false)
  const moreMenuRef = ref(null)

  const setSaveState = (nextState) => {
    if (saveStateRef && nextState && nextState.status && nextState.label) {
      saveStateRef.value = nextState
    }
  }

  const toggleMore = () => {
    isMoreOpen.value = !isMoreOpen.value
  }

  const closeMore = () => {
    isMoreOpen.value = false
  }

  const downloadMarkdown = (markdownText) => {
    const blob = new Blob([markdownText], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const normalizedTitle = (pageTitle.value || 'document').replace(/[\\/:*?"<>|]/g, '-').trim()
    const fileName = `${normalizedTitle || 'document'}.md`
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = fileName
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const handleMoreAction = (action) => {
    closeMore()

    if (action === 'import-markdown') {
      markdownInputRef.value?.click()
      return
    }

    if (action === 'export-markdown') {
      const markdownText = editorRef.value?.exportMarkdown?.() || latestMarkdownRef.value
      if (typeof markdownText === 'string' && markdownText.length > 0) {
        downloadMarkdown(markdownText)
      }
      return
    }

    if (action === 'toggle-readonly') {
      isReadonly.value = !isReadonly.value
    }
  }

  const onMarkdownFileChange = async (event) => {
    const file = event.target?.files?.[0]
    if (!file) {
      return
    }

    try {
      const markdownText = await file.text()
      const result = editorRef.value?.importMarkdown?.(markdownText)
      if (result && result.ok === false) {
        setSaveState({ status: 'error', label: result.message || 'Markdown import failed' })
      }
    } catch (error) {
      setSaveState({ status: 'error', label: 'Markdown import failed' })
    } finally {
      event.target.value = ''
    }
  }

  const handleDocumentClick = (event) => {
    if (!moreMenuRef.value || !isMoreOpen.value) {
      return
    }

    if (!moreMenuRef.value.contains(event.target)) {
      closeMore()
    }
  }

  return {
    pageTitle,
    isMoreOpen,
    isReadonly,
    moreMenuRef,
    toggleMore,
    closeMore,
    handleMoreAction,
    onMarkdownFileChange,
    handleDocumentClick
  }
}
