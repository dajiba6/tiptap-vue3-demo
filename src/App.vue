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
import { onBeforeUnmount, onMounted, ref } from 'vue'
import TiptapEditor from './components/TiptapEditor.vue'
import { useAgentPolling } from './app/useAgentPolling'
import { DEFAULT_SHARED_CONTENT, useSharedDocument } from './app/useSharedDocument'
import { useAppShell } from './app/useAppShell'
import { createSharedApi } from './api/sharedApi'
import { createAgentApi } from './api/agentApi'

const SHARED_API_BASE = '/__shared-api'
const SHARED_MEDIA_PREFIX = 'shared-media://'
const AGENT_BRIDGE_KEY = 'editorAgent'
const AGENT_COMMAND_API_BASE = `${SHARED_API_BASE}/agent/command`
const AGENT_POLL_INTERVAL_MS = 900
const sharedApiClient = createSharedApi({
  baseUrl: SHARED_API_BASE,
  mediaPrefix: SHARED_MEDIA_PREFIX
})
const agentApiClient = createAgentApi({
  baseUrl: AGENT_COMMAND_API_BASE
})

const editorRef = ref(null)
const markdownInputRef = ref(null)
const pageTitle = ref('Markdown Editor Demo')

const {
  sharedReady,
  sharedInitialContent,
  latestMarkdown,
  saveState,
  handleEditorChange,
  handleSaveStateChange,
  handleMediaUpload,
  uploadMediaAsset,
  resolveMediaAsset,
  loadSharedDocument,
  dispose: disposeSharedDocument
} = useSharedDocument({
  pageTitle,
  defaultContent: DEFAULT_SHARED_CONTENT,
  sharedApiBase: SHARED_API_BASE,
  sharedMediaPrefix: SHARED_MEDIA_PREFIX,
  sharedApi: sharedApiClient
})

const {
  isMoreOpen,
  isReadonly,
  moreMenuRef,
  toggleMore,
  handleMoreAction,
  onMarkdownFileChange,
  handleDocumentClick
} = useAppShell({
  pageTitle,
  editorRef,
  markdownInputRef,
  latestMarkdownRef: latestMarkdown,
  saveStateRef: saveState
})

const {
  startAgentCommandPolling,
  stopAgentCommandPolling,
  mountAgentBridge,
  unmountAgentBridge
} = useAgentPolling({
  editorRef,
  sharedReady,
  agentBridgeKey: AGENT_BRIDGE_KEY,
  agentCommandApiBase: AGENT_COMMAND_API_BASE,
  pollIntervalMs: AGENT_POLL_INTERVAL_MS,
  agentApi: agentApiClient
})

onMounted(() => {
  document.addEventListener('click', handleDocumentClick)
  mountAgentBridge()
  startAgentCommandPolling()
  loadSharedDocument()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', handleDocumentClick)
  stopAgentCommandPolling()
  unmountAgentBridge()
  disposeSharedDocument()
})
</script>

<style src="./styles/app-shell.css"></style>
