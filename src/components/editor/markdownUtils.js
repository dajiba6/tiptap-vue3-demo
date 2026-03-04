// 递归检测“导出到 markdown 时会语义降级”的节点。
// 当前仅关注 inlineMath:
// - inlineMath: 依赖扩展语法，不保证所有 markdown 渲染器可识别
export const detectMarkdownDowngrade = (node, state = { hasMath: false }) => {
  if (!node || typeof node !== 'object') {
    return state
  }

  if (node.type === 'inlineMath') {
    state.hasMath = true
  }

  if (Array.isArray(node.content)) {
    node.content.forEach((childNode) => detectMarkdownDowngrade(childNode, state))
  }

  return state
}
