import { detectMarkdownDowngrade } from '../components/editor/markdownUtils'
import { normalizeDocumentForStorage } from '../components/editor/mediaDocumentUtils'

export const useEditorDocumentActions = ({
  getEditor,
  isReadonly,
  calloutTypes,
  defer = (callback) => callback(),
  defaultContent,
  clearPersistTimer,
  clearPersistedDraft,
  persistContent,
  refreshCommentItems,
  syncActiveCommentFromSelection,
  notifySaveState,
  hideTableControls,
  hydrateEditorMediaSources,
  updateTableControls
}) => {
  const normalizeUrl = (rawUrl) => {
    const trimmed = rawUrl.trim()
    if (!trimmed) {
      return ''
    }
    if (/^(https?:\/\/|mailto:)/i.test(trimmed)) {
      return trimmed
    }
    return `https://${trimmed}`
  }

  const normalizeCalloutType = (value) => {
    const type = String(value || '')
      .trim()
      .toLowerCase()
    return calloutTypes.includes(type) ? type : 'info'
  }

  const setLink = () => {
    const editor = getEditor()
    if (!editor || isReadonly()) {
      return
    }

    const previousUrl = editor.getAttributes('link').href || ''
    const input = window.prompt('Link URL', previousUrl || 'https://')
    if (input === null) {
      return
    }

    const normalized = normalizeUrl(input)
    if (!normalized) {
      editor.chain().focus().unsetLink().run()
      return
    }

    editor.chain().focus().extendMarkRange('link').setLink({ href: normalized }).run()
  }

  const insertCallout = () => {
    const editor = getEditor()
    if (!editor || isReadonly()) {
      return
    }

    const typeInput = window.prompt(
      `Callout type (${calloutTypes.join('/')})`,
      editor.isActive('callout') ? editor.getAttributes('callout')?.type || 'info' : 'info'
    )
    if (typeInput === null) {
      return
    }

    const type = normalizeCalloutType(typeInput)

    if (editor.isActive('callout')) {
      editor.chain().focus().updateAttributes('callout', { type }).run()
      return
    }

    const textInput = window.prompt('Callout text', 'Key takeaway')
    if (textInput === null) {
      return
    }

    const text = textInput.trim() || 'Callout content'
    editor
      .chain()
      .focus()
      .setCallout(
        { type },
        [
          {
            type: 'paragraph',
            content: [{ type: 'text', text }]
          }
        ]
      )
      .insertContent({ type: 'paragraph' })
      .run()
  }

  const insertMath = () => {
    const editor = getEditor()
    if (!editor || isReadonly()) {
      return
    }

    const input = window.prompt('Math formula (LaTeX)', '\\frac{a^2+b^2}{c^2}')
    if (input === null) {
      return
    }

    const latex = input.trim()
    if (!latex) {
      return
    }

    editor
      .chain()
      .focus()
      .insertContent({
        type: 'inlineMath',
        attrs: {
          latex,
          evaluate: 'no',
          display: 'yes'
        }
      })
      .insertContent({ type: 'paragraph' })
      .run()
  }

  const resetContent = () => {
    const editor = getEditor()
    if (!editor || isReadonly()) {
      return
    }

    clearPersistTimer()
    clearPersistedDraft()
    editor.commands.setContent(defaultContent)
    persistContent(editor)
    refreshCommentItems(editor)
    syncActiveCommentFromSelection(editor)
    notifySaveState('ready', 'Reset to default content')
    hideTableControls()
  }

  const importMarkdown = (markdownText) => {
    const editor = getEditor()
    if (!editor) {
      return { ok: false, message: 'Editor is not ready' }
    }

    try {
      editor.commands.setContent(markdownText, { contentType: 'markdown' })
      persistContent(editor)
      notifySaveState('saved', 'Markdown imported')
      defer(async () => {
        await hydrateEditorMediaSources(editor)
        updateTableControls(editor)
        refreshCommentItems(editor)
        syncActiveCommentFromSelection(editor)
      })
      return { ok: true }
    } catch (error) {
      notifySaveState('error', 'Markdown import failed')
      return { ok: false, message: 'Markdown import failed' }
    }
  }

  const exportMarkdown = () => {
    const editor = getEditor()
    if (!editor || typeof editor.getMarkdown !== 'function') {
      return ''
    }
    const serializableJson = normalizeDocumentForStorage(editor.getJSON())
    const markdownManager = editor.storage?.markdown?.manager
    const markdown =
      markdownManager && typeof markdownManager.serialize === 'function'
        ? markdownManager.serialize(serializableJson)
        : editor.getMarkdown()
    const degradeState = detectMarkdownDowngrade(editor.getJSON())

    if (degradeState.hasVideo || degradeState.hasMath) {
      const notes = []
      if (degradeState.hasVideo) {
        notes.push('localVideo')
      }
      if (degradeState.hasMath) {
        notes.push('inlineMath')
      }
      notifySaveState('ready', `Markdown downgraded nodes: ${notes.join(', ')}`)
      return `${markdown}\n\n<!-- markdown-downgraded: ${notes.join(', ')} -->\n`
    }

    return markdown
  }

  return {
    setLink,
    insertCallout,
    insertMath,
    resetContent,
    importMarkdown,
    exportMarkdown
  }
}
