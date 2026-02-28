// 递归检测“导出到标准 markdown 时会语义降级”的节点。
// 当前关注:
// - localVideo: markdown 无原生视频节点
// - inlineMath: 依赖扩展语法，不保证所有 markdown 渲染器可识别
export const detectMarkdownDowngrade = (node, state = { hasVideo: false, hasMath: false }) => {
  if (!node || typeof node !== 'object') {
    return state
  }

  if (node.type === 'localVideo') {
    state.hasVideo = true
  }

  if (node.type === 'inlineMath') {
    state.hasMath = true
  }

  if (Array.isArray(node.content)) {
    node.content.forEach((childNode) => detectMarkdownDowngrade(childNode, state))
  }

  return state
}
