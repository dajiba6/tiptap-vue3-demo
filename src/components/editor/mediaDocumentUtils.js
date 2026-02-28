const isPlainObject = (value) => value && typeof value === 'object' && !Array.isArray(value)

// 将 mediaResolver 的返回值统一成可直接渲染的 URL。
export const normalizeMediaResolverResult = (result) => {
  if (!result) {
    return ''
  }
  if (typeof result === 'string') {
    return result
  }
  if (isPlainObject(result) && typeof result.url === 'string') {
    return result.url
  }
  return ''
}

// 将 mediaUploader 的返回值统一成:
// - sourceRef: 用于持久化的稳定引用
// - displayUrl: 用于编辑器即时展示
export const normalizeMediaUploadResult = (result) => {
  if (!result) {
    return { sourceRef: '', displayUrl: '' }
  }

  if (typeof result === 'string') {
    return {
      sourceRef: result,
      displayUrl: result
    }
  }

  if (isPlainObject(result)) {
    const sourceRef = result.reference || result.sourceRef || result.url || ''
    const displayUrl = result.displayUrl || result.url || sourceRef
    return { sourceRef, displayUrl }
  }

  return { sourceRef: '', displayUrl: '' }
}

const isMediaNode = (nodeType) => nodeType === 'image' || nodeType === 'localVideo'

// 存储前归一化:
// 对媒体节点优先写入 sourceRef，避免把临时可访问地址当成持久化主数据。
export const normalizeDocumentForStorage = (node) => {
  if (!isPlainObject(node)) {
    return node
  }

  const normalized = { ...node }
  if (normalized.attrs) {
    normalized.attrs = { ...normalized.attrs }
  }

  if (isMediaNode(normalized.type) && normalized.attrs?.sourceRef) {
    normalized.attrs.src = normalized.attrs.sourceRef
  }

  if (Array.isArray(normalized.content)) {
    normalized.content = normalized.content.map((childNode) => normalizeDocumentForStorage(childNode))
  }

  return normalized
}

// 文档回填:
// 递归遍历 JSON，将 sourceRef 解析成浏览器可展示的 URL（写回 src）。
// 返回 changed 标记，调用方据此决定是否 setContent。
export const hydrateDocumentMediaSources = async (
  node,
  { mediaResolver = null, onResolveError = null } = {}
) => {
  if (!isPlainObject(node)) {
    return { node, changed: false }
  }

  const hydrated = { ...node }
  let changed = false

  if (hydrated.attrs) {
    hydrated.attrs = { ...hydrated.attrs }
  }

  if (isMediaNode(hydrated.type) && typeof mediaResolver === 'function') {
    const sourceRef = hydrated.attrs?.sourceRef || hydrated.attrs?.src || ''
    if (sourceRef) {
      try {
        const mediaType = hydrated.type === 'image' ? 'image' : 'video'
        const resolved = await mediaResolver(sourceRef, { type: mediaType })
        const resolvedUrl = normalizeMediaResolverResult(resolved)
        if (resolvedUrl && hydrated.attrs.src !== resolvedUrl) {
          hydrated.attrs.src = resolvedUrl
          hydrated.attrs.sourceRef = sourceRef
          changed = true
        }
      } catch (error) {
        if (typeof onResolveError === 'function') {
          const mediaType = hydrated.type === 'image' ? 'image' : 'video'
          // 错误上抛给调用层统一做 UI 提示，工具层不直接依赖组件状态。
          onResolveError({ mediaType, sourceRef, error })
        }
      }
    }
  }

  if (Array.isArray(hydrated.content)) {
    const childResults = await Promise.all(
      hydrated.content.map((childNode) =>
        hydrateDocumentMediaSources(childNode, { mediaResolver, onResolveError })
      )
    )
    hydrated.content = childResults.map((resultItem) => resultItem.node)
    if (childResults.some((resultItem) => resultItem.changed)) {
      changed = true
    }
  }

  return { node: hydrated, changed }
}
