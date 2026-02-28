import { Mark, mergeAttributes } from '@tiptap/core'

// 自定义 markdown 语法:
// [[comment:<id>|<url-encoded-text>]]选中文本[[/comment]]
const COMMENT_OPEN = '[[comment:'
const COMMENT_REGEX = /^\[\[comment:([A-Za-z0-9_-]+)\|([\s\S]*?)\]\]([\s\S]+?)\[\[\/comment\]\]/

// 仅保留安全字符，避免 commentId 污染 DOM 属性或 markdown 语法。
const normalizeCommentId = (value) => {
  const normalized = String(value || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '')
  return normalized || `c_${Date.now().toString(36)}`
}

// 评论文本长度限制，避免写入过长属性影响性能。
const normalizeCommentText = (value) => String(value || '').trim().slice(0, 500)

const encodeCommentText = (value) => encodeURIComponent(String(value || ''))

const decodeCommentText = (value) => {
  if (!value) {
    return ''
  }
  try {
    return decodeURIComponent(value)
  } catch (error) {
    return String(value)
  }
}

const normalizeCommentAttrs = (attrs = {}) => ({
  commentId: normalizeCommentId(attrs.commentId),
  commentText: normalizeCommentText(attrs.commentText),
  createdAt: attrs.createdAt ? String(attrs.createdAt) : null
})

// Comment mark 负责“给文本打上评论元数据”。
// 真正的评论面板数据由 TiptapEditor 从 doc 中聚合得到。
const Comment = Mark.create({
  name: 'comment',
  inclusive: false,
  excludes: 'comment',

  addAttributes() {
    return {
      commentId: {
        default: null,
        parseHTML: (element) => normalizeCommentId(element.getAttribute('data-comment-id')),
        renderHTML: (attributes) =>
          attributes.commentId ? { 'data-comment-id': normalizeCommentId(attributes.commentId) } : {}
      },
      commentText: {
        default: '',
        parseHTML: (element) => normalizeCommentText(element.getAttribute('data-comment-text')),
        renderHTML: (attributes) =>
          attributes.commentText ? { 'data-comment-text': normalizeCommentText(attributes.commentText) } : {}
      },
      createdAt: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-comment-created-at'),
        renderHTML: (attributes) =>
          attributes.createdAt ? { 'data-comment-created-at': String(attributes.createdAt) } : {}
      }
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }]
  },

  renderHTML({ HTMLAttributes }) {
    const attrs = normalizeCommentAttrs(HTMLAttributes)
    const title = attrs.commentText || 'Comment'

    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        'data-comment-id': attrs.commentId,
        'data-comment-text': attrs.commentText,
        title
      }),
      0
    ]
  },

  parseMarkdown: (token, helpers) => {
    const attrs = normalizeCommentAttrs({
      commentId: token.commentId,
      commentText: decodeCommentText(token.commentText),
      createdAt: token.createdAt || null
    })
    return helpers.applyMark('comment', helpers.parseInline(token.tokens || []), attrs)
  },

  renderMarkdown: (node, helpers) => {
    const attrs = normalizeCommentAttrs(node.attrs || {})
    const encodedText = encodeCommentText(attrs.commentText)
    return `[[comment:${attrs.commentId}|${encodedText}]]${helpers.renderChildren(node)}[[/comment]]`
  },

  // 让 @tiptap/markdown 能识别并解析自定义 inline 语法。
  markdownTokenizer: {
    name: 'comment',
    level: 'inline',
    start: (src) => src.indexOf(COMMENT_OPEN),
    tokenize(src, _tokens, helpers) {
      const match = COMMENT_REGEX.exec(src)
      if (!match) {
        return undefined
      }

      const [, commentId, commentText, content] = match
      return {
        type: 'comment',
        raw: match[0],
        commentId,
        commentText,
        tokens: helpers.inlineTokens(content)
      }
    }
  },

  addCommands() {
    return {
      // 业务层主要使用 setComment / unsetComment。
      setComment:
        (attributes = {}) =>
        ({ commands }) =>
          commands.setMark(this.name, normalizeCommentAttrs(attributes)),
      toggleComment:
        (attributes = {}) =>
        ({ commands }) =>
          commands.toggleMark(this.name, normalizeCommentAttrs(attributes)),
      unsetComment:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name)
    }
  }
})

export default Comment
