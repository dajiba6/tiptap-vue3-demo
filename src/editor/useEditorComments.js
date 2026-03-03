import { ref } from 'vue'
import {
  collectCommentItemsFromDoc,
  COMMENT_MARK_NAME,
  generateCommentId,
  normalizeCommentText
} from '../components/editor/commentUtils'

export const useEditorComments = ({
  getEditor,
  isReadonly,
  persistContent,
  notifySaveState
}) => {
  const commentItems = ref([])
  const activeCommentId = ref('')

  const setActiveCommentId = (commentId) => {
    activeCommentId.value = String(commentId || '').trim()
  }

  const getEditorInstance = () => (typeof getEditor === 'function' ? getEditor() : null)

  const collectCommentItems = (instance) => collectCommentItemsFromDoc(instance?.state?.doc)

  const refreshCommentItems = (instance) => {
    const items = collectCommentItems(instance)
    commentItems.value = items
    if (!items.some((item) => item.id === activeCommentId.value)) {
      activeCommentId.value = ''
    }
  }

  const syncActiveCommentFromSelection = (instance) => {
    if (!instance) {
      return
    }

    const attrs = instance.getAttributes(COMMENT_MARK_NAME)
    const commentId = String(attrs?.commentId || '').trim()

    if (commentId && commentItems.value.some((item) => item.id === commentId)) {
      activeCommentId.value = commentId
      return
    }

    if (!instance.isActive(COMMENT_MARK_NAME)) {
      activeCommentId.value = ''
    }
  }

  const addComment = () => {
    const instance = getEditorInstance()
    if (!instance || isReadonly()) {
      return
    }

    const { empty, from, to } = instance.state.selection
    const activeAttrs = instance.getAttributes(COMMENT_MARK_NAME) || {}
    const defaultText = normalizeCommentText(activeAttrs.commentText)

    if (empty && !instance.isActive(COMMENT_MARK_NAME)) {
      notifySaveState('ready', 'Select text to add a comment')
      return
    }

    const input = window.prompt('Comment', defaultText || 'Need follow-up')
    if (input === null) {
      return
    }

    const commentText = normalizeCommentText(input)
    if (!commentText) {
      return
    }

    const commentId = activeAttrs.commentId || generateCommentId()
    const createdAt = activeAttrs.createdAt || new Date().toISOString()

    if (empty && instance.isActive(COMMENT_MARK_NAME)) {
      instance
        .chain()
        .focus()
        .updateAttributes(COMMENT_MARK_NAME, {
          commentId,
          commentText,
          createdAt
        })
        .run()
    } else {
      instance
        .chain()
        .focus()
        .setTextSelection({ from, to })
        .setComment({
          commentId,
          commentText,
          createdAt
        })
        .run()
    }

    persistContent(instance)
    refreshCommentItems(instance)
    activeCommentId.value = commentId
    notifySaveState('saved', 'Comment saved')
  }

  const removeComment = (commentId) => {
    const instance = getEditorInstance()
    if (!instance || isReadonly() || !commentId) {
      return
    }

    const target = commentItems.value.find((item) => item.id === commentId)
    if (!target || !Array.isArray(target.ranges) || target.ranges.length === 0) {
      return
    }

    const ranges = [...target.ranges].sort((a, b) => b.from - a.from)
    const chain = instance.chain().focus()
    ranges.forEach((range) => {
      chain.setTextSelection({ from: range.from, to: range.to }).unsetComment()
    })
    chain.run()

    persistContent(instance)
    refreshCommentItems(instance)
    syncActiveCommentFromSelection(instance)
    notifySaveState('saved', 'Comment removed')
  }

  const handleCommentSpanClick = (event) => {
    const targetElement = event.target?.closest?.('span[data-comment-id]')
    if (!targetElement) {
      return
    }
    const commentId = String(targetElement.getAttribute('data-comment-id') || '').trim()
    if (commentId) {
      activeCommentId.value = commentId
    }
  }

  return {
    commentItems,
    activeCommentId,
    setActiveCommentId,
    refreshCommentItems,
    syncActiveCommentFromSelection,
    addComment,
    removeComment,
    handleCommentSpanClick
  }
}
