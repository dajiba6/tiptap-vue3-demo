export const COMMENT_MARK_NAME = 'comment'

// 统一评论文本清洗策略:
// 1) 去除首尾空白
// 2) 控制长度，避免侧栏与 markdown 属性过大
export const normalizeCommentText = (value) => String(value || '').trim().slice(0, 500)

// 评论主键生成规则:
// - 前缀 c_ 便于与业务 ID 区分
// - 时间戳 + 随机串，满足 demo 场景唯一性
export const generateCommentId = () =>
  `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

// 从 ProseMirror doc 聚合出“评论侧栏可直接渲染”的扁平结构。
// 返回值中包含 ranges，后续可用于定位/删除评论 mark。
export const collectCommentItemsFromDoc = (doc) => {
  if (!doc) {
    return []
  }

  const comments = new Map()

  doc.descendants((node, pos) => {
    if (!node.isText || !Array.isArray(node.marks) || node.marks.length === 0) {
      return
    }

    node.marks.forEach((mark) => {
      if (mark?.type?.name !== COMMENT_MARK_NAME) {
        return
      }

      const attrs = mark.attrs || {}
      const id = String(attrs.commentId || '').trim()
      if (!id) {
        return
      }

      const snippetPart = String(node.text || '').trim()
      const previous = comments.get(id)

      if (!previous) {
        comments.set(id, {
          id,
          text: normalizeCommentText(attrs.commentText),
          createdAt: attrs.createdAt ? String(attrs.createdAt) : '',
          snippet: snippetPart.slice(0, 120),
          ranges: [{ from: pos, to: pos + node.nodeSize }]
        })
        return
      }

      previous.ranges.push({ from: pos, to: pos + node.nodeSize })
      if (!previous.snippet && snippetPart) {
        previous.snippet = snippetPart.slice(0, 120)
      }
    })
  })

  // 按创建时间倒序，确保新评论优先展示。
  return [...comments.values()].sort((a, b) => {
    const left = a.createdAt || ''
    const right = b.createdAt || ''
    if (left === right) {
      return a.id.localeCompare(b.id)
    }
    return right.localeCompare(left)
  })
}
