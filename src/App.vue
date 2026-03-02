<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="topbar-left">
        <span class="crumb">Workspace</span>
        <span class="divider">/</span>
        <span class="crumb current">{{ pageTitle }}</span>
      </div>
      <div class="topbar-right">
        <span class="save-pill" :class="`is-${saveState.status}`">
          {{ saveState.label }}
        </span>
        <div ref="moreMenuRef" class="more-menu-wrap">
          <button
            type="button"
            class="more-button"
            :aria-expanded="isMoreOpen ? 'true' : 'false'"
            aria-haspopup="true"
            @click="toggleMore"
          >
            More
          </button>
          <div v-if="isMoreOpen" class="more-menu">
            <button type="button" class="more-item" @click="handleMoreAction('import-markdown')">
              Import Markdown
            </button>
            <button type="button" class="more-item" @click="handleMoreAction('export-markdown')">
              Export Markdown
            </button>
            <button type="button" class="more-item" @click="handleMoreAction('toggle-readonly')">
              {{ isReadonly ? 'Switch To Editing' : 'Switch To Readonly' }}
            </button>
          </div>
        </div>
      </div>
    </header>
    <main class="workspace">
      <section class="page">
        <header class="page-header">
          <div class="page-cover">
            <div class="cover-placeholder">Cover slot reserved</div>
          </div>
          <p class="page-tag">Notes</p>
          <div class="page-icon-row">
            <button type="button" class="page-icon-placeholder" aria-label="Icon slot reserved">
              Add icon
            </button>
          </div>
          <div class="page-title-row">
            <input
              v-model.trim="pageTitle"
              class="page-title-input"
              type="text"
              maxlength="100"
              aria-label="Page title"
            >
          </div>
          <p class="page-subtitle">Icon slot reserved for later phase</p>
        </header>
        <section class="page-body">
          <div class="page-gutter" aria-hidden="true"></div>
          <div class="editor-column">
            <TiptapEditor
              v-if="sharedReady"
              ref="editorRef"
              :initial-content="sharedInitialContent"
              content-type="json"
              :readonly="isReadonly"
              :image-max-mb="5"
              :video-max-mb="100"
              :media-uploader="uploadMediaAsset"
              :media-resolver="resolveMediaAsset"
              @save-state-change="handleSaveStateChange"
              @change="handleEditorChange"
              @media-upload="handleMediaUpload"
            />
            <div v-else class="editor-loading">
              Loading shared document...
            </div>
          </div>
        </section>
      </section>
    </main>
    <input
      ref="markdownInputRef"
      type="file"
      class="hidden-file-input"
      accept=".md,.markdown,text/markdown,text/plain"
      @change="onMarkdownFileChange"
    >
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import TiptapEditor from './components/TiptapEditor.vue'

// 共享文档的兜底初始内容（后端无数据或异常时使用）。
const DEFAULT_SHARED_CONTENT = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Week 3 Shared Demo Editor' }]
    },
    {
      type: 'paragraph',
      content: [{ type: 'text', text: 'This document is shared across LAN users via the local dev server API.' }]
    }
  ]
}

const SHARED_API_BASE = '/__shared-api'
const SHARED_MEDIA_PREFIX = 'shared-media://'
const AGENT_BRIDGE_KEY = 'editorAgent'
const AGENT_COMMAND_API_BASE = `${SHARED_API_BASE}/agent/command`
const AGENT_POLL_INTERVAL_MS = 900

const createAgentClientId = () =>
  `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
const AGENT_CLIENT_ID = createAgentClientId()

// 页面级状态:
// - UI 状态（菜单、只读）
// - 编辑器桥接状态（latestJson / latestMarkdown）
// - 共享存储同步状态（saveState）
const pageTitle = ref('Markdown Editor Demo')
const isMoreOpen = ref(false)
const isReadonly = ref(false)
const moreMenuRef = ref(null)
const editorRef = ref(null)
const markdownInputRef = ref(null)
const sharedReady = ref(false)
const sharedInitialContent = ref(DEFAULT_SHARED_CONTENT)
const latestMarkdown = ref('')
const latestJson = ref(DEFAULT_SHARED_CONTENT)
const saveState = ref({
  status: 'ready',
  label: 'Ready'
})
let sharedSaveTimer = null
let sharedSaveInFlight = false
let pendingSharedPayload = null
let previousAgentBridge = undefined
let agentPollTimer = null
let agentPollInFlight = false

// 将 shared-media://<id> 解析回后端媒体 ID。
const parseMediaRef = (value) => {
  if (typeof value !== 'string' || !value.startsWith(SHARED_MEDIA_PREFIX)) {
    return ''
  }
  return value.slice(SHARED_MEDIA_PREFIX.length)
}

// 首次加载共享文档。
// 成功后把远端内容喂给 TiptapEditor 的 initial-content。
const loadSharedDocument = async () => {
  saveState.value = { status: 'saving', label: 'Loading shared document...' }

  try {
    const response = await fetch(`${SHARED_API_BASE}/document`, {
      method: 'GET'
    })

    if (!response.ok) {
      throw new Error('load-shared-document-failed')
    }

    const payload = await response.json()
    if (typeof payload?.title === 'string' && payload.title.trim()) {
      pageTitle.value = payload.title
    }

    if (payload?.content && payload.content.type === 'doc') {
      sharedInitialContent.value = payload.content
      latestJson.value = payload.content
      saveState.value = { status: 'saved', label: 'Shared document loaded' }
    } else {
      sharedInitialContent.value = DEFAULT_SHARED_CONTENT
      latestJson.value = DEFAULT_SHARED_CONTENT
      saveState.value = { status: 'ready', label: 'Shared document ready' }
    }
  } catch (error) {
    sharedInitialContent.value = DEFAULT_SHARED_CONTENT
    latestJson.value = DEFAULT_SHARED_CONTENT
    saveState.value = { status: 'error', label: 'Shared storage unavailable' }
  } finally {
    sharedReady.value = true
  }
}

// 共享文档写入“串行化”:
// - 同一时刻只允许一个请求在飞
// - 如果期间有新内容，当前请求结束后继续 flush 下一轮
const flushSharedSave = async () => {
  if (sharedSaveInFlight || !pendingSharedPayload) {
    return
  }

  sharedSaveInFlight = true
  const payload = pendingSharedPayload
  pendingSharedPayload = null

  try {
    const response = await fetch(`${SHARED_API_BASE}/document`, {
      method: 'PUT',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    })

    if (!response.ok) {
      throw new Error('save-shared-document-failed')
    }

    if (saveState.value.status !== 'saving') {
      saveState.value = { status: 'saved', label: 'Shared draft synced' }
    }
  } catch (error) {
    saveState.value = { status: 'error', label: 'Shared save failed' }
  } finally {
    sharedSaveInFlight = false
    if (pendingSharedPayload) {
      flushSharedSave()
    }
  }
}

// 共享文档保存去抖。
const scheduleSharedSave = () => {
  if (!sharedReady.value || !latestJson.value || latestJson.value.type !== 'doc') {
    return
  }

  pendingSharedPayload = {
    title: pageTitle.value || 'Untitled',
    content: latestJson.value,
    updatedAt: Date.now()
  }

  clearTimeout(sharedSaveTimer)
  sharedSaveTimer = setTimeout(() => {
    flushSharedSave()
  }, 450)
}

// 媒体上传桥接给后端，返回稳定引用（shared-media://id）。
const uploadMediaAsset = async (file, context = {}) => {
  const mediaType = context.type || 'asset'
  const response = await fetch(`${SHARED_API_BASE}/media`, {
    method: 'POST',
    headers: {
      'content-type': file.type || 'application/octet-stream',
      'x-file-name': encodeURIComponent(file.name || 'asset'),
      'x-media-type': mediaType
    },
    body: file
  })

  if (!response.ok) {
    throw new Error('shared-media-upload-failed')
  }

  const payload = await response.json()
  const reference = `${SHARED_MEDIA_PREFIX}${payload.id}`
  return {
    url: reference,
    reference
  }
}

// 渲染时把稳定引用解析为可访问 URL。
const resolveMediaAsset = async (reference) => {
  if (typeof reference !== 'string' || reference.length === 0) {
    return ''
  }

  if (!reference.startsWith(SHARED_MEDIA_PREFIX)) {
    return reference
  }

  const id = parseMediaRef(reference)
  if (!id) {
    return ''
  }

  return `${SHARED_API_BASE}/media/${encodeURIComponent(id)}`
}

// 接收子组件保存状态，更新顶部 save pill。
const handleSaveStateChange = (payload) => {
  if (payload && payload.status && payload.label) {
    saveState.value = payload
  }
}

const toggleMore = () => {
  isMoreOpen.value = !isMoreOpen.value
}

const closeMore = () => {
  isMoreOpen.value = false
}

// 导出 markdown 文件到本地。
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

// More 菜单动作路由:
// - markdown 导入/导出
// - readonly 切换
const handleMoreAction = (action) => {
  closeMore()

  if (action === 'import-markdown') {
    markdownInputRef.value?.click()
    return
  }

  if (action === 'export-markdown') {
    const markdownText = editorRef.value?.exportMarkdown?.() || latestMarkdown.value
    if (typeof markdownText === 'string' && markdownText.length > 0) {
      downloadMarkdown(markdownText)
    }
    return
  }

  if (action === 'toggle-readonly') {
    isReadonly.value = !isReadonly.value
  }
}

// 本地 markdown 文件导入入口，最终由 TiptapEditor.importMarkdown 执行解析。
const onMarkdownFileChange = async (event) => {
  const file = event.target?.files?.[0]
  if (!file) {
    return
  }

  try {
    const markdownText = await file.text()
    const result = editorRef.value?.importMarkdown?.(markdownText)
    if (result && result.ok === false) {
      saveState.value = { status: 'error', label: result.message || 'Markdown import failed' }
    }
  } catch (error) {
    saveState.value = { status: 'error', label: 'Markdown import failed' }
  } finally {
    event.target.value = ''
  }
}

// 接收编辑器变更:
// - 缓存 markdown 用于导出
// - 缓存 json 并触发共享存储保存
const handleEditorChange = (payload) => {
  latestMarkdown.value = payload?.markdown || ''
  if (payload?.json) {
    latestJson.value = payload.json
    scheduleSharedSave()
  }
}

const normalizeAgentCommandType = (value) => String(value || '').trim().toLowerCase()

const resolveCommentId = (payload) => {
  if (typeof payload === 'string') {
    return payload.trim()
  }
  if (!payload || typeof payload !== 'object') {
    return ''
  }
  return String(payload.commentId || payload.id || '').trim()
}

const executeEditorCommand = async (commandPayload = {}) => {
  const type = normalizeAgentCommandType(commandPayload?.type)
  if (!type) {
    return { ok: false, message: 'Command type is required' }
  }

  const editorBridge = editorRef.value
  if (!editorBridge) {
    return { ok: false, message: 'Editor bridge is not ready' }
  }

  const payload =
    commandPayload?.payload && typeof commandPayload.payload === 'object'
      ? commandPayload.payload
      : {}

  const runEditorMethod = (methodName, ...args) => {
    const method = editorBridge?.[methodName]
    if (typeof method !== 'function') {
      return { ok: false, message: `Unsupported editor method: ${methodName}` }
    }
    const result = method(...args)
    if (result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'ok')) {
      return result
    }
    return { ok: true, data: result ?? null }
  }

  if (type === 'select_range') {
    return runEditorMethod('selectRange', payload)
  }

  if (type === 'scroll_to_selection') {
    return runEditorMethod('scrollToSelection')
  }

  if (type === 'jump_heading') {
    return runEditorMethod('jumpToHeading', payload)
  }

  if (type === 'jump_text') {
    return runEditorMethod('jumpToText', payload)
  }

  if (type === 'inspect_text_nodes') {
    return runEditorMethod('inspectTextNodes', payload)
  }

  if (type === 'focus_comment') {
    const commentId = resolveCommentId(commandPayload?.payload)
    if (!commentId) {
      return { ok: false, message: 'focus_comment requires payload.commentId or payload.id' }
    }
    return runEditorMethod('focusComment', commentId)
  }

  return { ok: false, message: `Unsupported command type: ${type}` }
}

const normalizeAgentCommandResult = (result) => {
  if (result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'ok')) {
    return {
      ok: result.ok === true,
      message: result?.message ? String(result.message) : '',
      data: result?.data ?? null
    }
  }
  return {
    ok: true,
    message: '',
    data: result ?? null
  }
}

const reportAgentCommandResult = async (commandId, result) => {
  await fetch(`${AGENT_COMMAND_API_BASE}/result`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      id: commandId,
      clientId: AGENT_CLIENT_ID,
      result: normalizeAgentCommandResult(result)
    })
  })
}

const pollAgentCommandOnce = async () => {
  if (agentPollInFlight || !sharedReady.value) {
    return
  }

  agentPollInFlight = true
  try {
    const pollResponse = await fetch(
      `${AGENT_COMMAND_API_BASE}/poll?clientId=${encodeURIComponent(AGENT_CLIENT_ID)}`,
      {
        method: 'GET'
      }
    )
    if (!pollResponse.ok) {
      return
    }

    const pollPayload = await pollResponse.json()
    const command = pollPayload?.command
    if (!command?.id || !command?.type) {
      return
    }

    let executionResult = null
    try {
      executionResult = await executeEditorCommand({
        type: command.type,
        payload: command.payload || {}
      })
    } catch (error) {
      executionResult = {
        ok: false,
        message: error?.message || 'Command execution crashed'
      }
    }

    await reportAgentCommandResult(command.id, executionResult)
  } catch (error) {
    // 轮询网络故障不阻断页面交互，下一轮自动重试。
  } finally {
    agentPollInFlight = false
  }
}

const startAgentCommandPolling = () => {
  if (agentPollTimer) {
    clearInterval(agentPollTimer)
  }
  agentPollTimer = setInterval(() => {
    pollAgentCommandOnce()
  }, AGENT_POLL_INTERVAL_MS)
  pollAgentCommandOnce()
}

const stopAgentCommandPolling = () => {
  if (agentPollTimer) {
    clearInterval(agentPollTimer)
    agentPollTimer = null
  }
}

// 媒体上传状态桥接到顶部 save pill。
const handleMediaUpload = (payload) => {
  if (!payload) {
    return
  }

  if (payload.status === 'uploading') {
    saveState.value = { status: 'saving', label: `Uploading ${payload.type}...` }
    return
  }

  if (payload.status === 'success') {
    saveState.value = { status: 'saved', label: `${payload.type} uploaded` }
    return
  }

  if (payload.status === 'error') {
    saveState.value = { status: 'error', label: payload.message || `${payload.type} upload failed` }
  }
}

// 点击页面空白处自动关闭 More 菜单。
const handleDocumentClick = (event) => {
  if (!moreMenuRef.value || !isMoreOpen.value) {
    return
  }

  if (!moreMenuRef.value.contains(event.target)) {
    closeMore()
  }
}

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  // 开发期调试入口：允许在控制台通过 window.editorAgent.execute(...) 调命令。
  const currentBridge = window[AGENT_BRIDGE_KEY]
  previousAgentBridge = currentBridge
  window[AGENT_BRIDGE_KEY] = {
    ...(currentBridge && typeof currentBridge === 'object' ? currentBridge : {}),
    execute: executeEditorCommand,
    commands: [
      'select_range',
      'scroll_to_selection',
      'jump_heading',
      'jump_text',
      'inspect_text_nodes',
      'focus_comment'
    ]
  }
  startAgentCommandPolling()
  loadSharedDocument()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  clearTimeout(sharedSaveTimer)
  stopAgentCommandPolling()
  const currentBridge = window[AGENT_BRIDGE_KEY]
  if (currentBridge && typeof currentBridge === 'object' && currentBridge.execute === executeEditorCommand) {
    if (typeof previousAgentBridge === 'undefined') {
      delete window[AGENT_BRIDGE_KEY]
    } else {
      window[AGENT_BRIDGE_KEY] = previousAgentBridge
    }
  }
})

watch(pageTitle, () => {
  // 页面标题也属于共享文档内容，需要同步保存。
  scheduleSharedSave()
})
</script>

<style>
:root {
  --app-font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC',
    'Hiragino Sans GB', 'Noto Sans CJK SC', 'Microsoft YaHei', sans-serif;
  --color-bg: #fbfbfa;
  --color-surface: #ffffff;
  --color-text: #37352f;
  --color-subtle: #787774;
  --color-border: #e9e9e7;
  --color-hover: #f1f1ef;
  --color-strong: #2f3437;
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  color: var(--color-text);
  background: var(--color-bg);
  font-family: var(--app-font-sans);
}

.app-shell {
  min-height: 100vh;
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  height: 48px;
  padding: 0 16px;
  border-bottom: 1px solid var(--color-border);
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.crumb {
  color: var(--color-subtle);
  font-size: 13px;
  white-space: nowrap;
}

.crumb.current {
  color: var(--color-text);
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.divider {
  color: #b3b3b1;
  font-size: 13px;
}

.save-pill {
  padding: 4px 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 1;
  border: 1px solid transparent;
}

.save-pill.is-ready,
.save-pill.is-saved {
  color: #4f4e49;
  background: #f3f3f1;
}

.save-pill.is-saving {
  color: #615f57;
  background: #f6f6f4;
  border-color: #e9e9e7;
}

.save-pill.is-error {
  color: #a33a3a;
  background: #fdf2f2;
  border-color: #f4cece;
}

.more-menu-wrap {
  position: relative;
}

.more-button {
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}

.more-button:hover {
  background: var(--color-hover);
}

.more-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 8px);
  min-width: 220px;
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 8px 24px rgba(15, 15, 15, 0.06);
  padding: 6px;
}

.more-item {
  width: 100%;
  border: none;
  background: transparent;
  text-align: left;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--color-text);
  cursor: pointer;
}

.more-item:hover {
  background: #f2f2f0;
}

.workspace {
  padding: 48px 20px 72px;
}

.page {
  width: 100%;
  max-width: 900px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 16px;
}

.page-cover {
  height: 180px;
  border-radius: 10px;
  border: 1px dashed #e4e4e1;
  background: linear-gradient(180deg, #fcfcfb 0%, #f6f6f4 100%);
  margin-bottom: 18px;
  overflow: hidden;
}

.cover-placeholder {
  height: 100%;
  display: grid;
  place-items: center;
  color: #9c9b96;
  font-size: 13px;
  letter-spacing: 0.01em;
}

.page-tag {
  margin: 0 0 6px;
  color: var(--color-subtle);
  font-size: 13px;
}

.page-title-row {
  display: block;
}

.page-icon-row {
  margin: 0 0 8px;
}

.page-icon-placeholder {
  border: 1px dashed #d8d8d5;
  border-radius: 8px;
  color: #8e8d88;
  background: transparent;
  padding: 5px 10px;
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
}

.page-icon-placeholder:hover {
  background: #f1f1ef;
  border-color: #cbcbc7;
}

.page-title-input {
  width: 100%;
  margin: 0;
  border: none;
  outline: none;
  background: #fff;
  color: var(--color-strong);
  font-size: 40px;
  line-height: 1.2;
  font-weight: 700;
  padding: 0;
}

.page-title-input::placeholder {
  color: #adaca7;
}

.page-subtitle {
  margin: 8px 0 0 76px;
  color: #8f8e89;
  font-size: 12px;
}

.page-body {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
}

.page-gutter {
  min-height: 1px;
}

.editor-column {
  min-width: 0;
}

.editor-loading {
  min-height: 320px;
  border: 1px solid #ececea;
  border-radius: 10px;
  background: #fff;
  color: #7f7e79;
  display: grid;
  place-items: center;
  font-size: 14px;
}

.hidden-file-input {
  display: none;
}

@media (max-width: 768px) {
  .topbar {
    padding: 0 12px;
  }

  .workspace {
    padding: 28px 14px 40px;
  }

  .save-pill {
    display: none;
  }

  .page-cover {
    height: 128px;
    margin-bottom: 14px;
  }

  .page-icon-placeholder {
    font-size: 12px;
    padding: 5px 9px;
  }

  .page-title-input {
    font-size: 32px;
  }

  .page-subtitle {
    margin-left: 64px;
  }

  .page-body {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
