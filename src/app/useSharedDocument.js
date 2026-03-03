import { ref, watch } from 'vue'
import { createSharedApi } from '../api/sharedApi'

export const DEFAULT_SHARED_CONTENT = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 1 },
      content: [{ type: 'text', text: 'Week 3 Shared Demo Editor' }]
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'This document is shared across LAN users via the local dev server API.'
        }
      ]
    }
  ]
}

export const useSharedDocument = ({
  pageTitle,
  defaultContent = DEFAULT_SHARED_CONTENT,
  sharedApiBase = '/__shared-api',
  sharedMediaPrefix = 'shared-media://',
  sharedApi = null
}) => {
  const sharedApiClient =
    sharedApi ||
    createSharedApi({
      baseUrl: sharedApiBase,
      mediaPrefix: sharedMediaPrefix
    })

  const sharedReady = ref(false)
  const sharedInitialContent = ref(defaultContent)
  const latestMarkdown = ref('')
  const latestJson = ref(defaultContent)
  const saveState = ref({
    status: 'ready',
    label: 'Ready'
  })

  let sharedSaveTimer = null
  let sharedSaveInFlight = false
  let pendingSharedPayload = null

  const loadSharedDocument = async () => {
    saveState.value = { status: 'saving', label: 'Loading shared document...' }

    try {
      const response = await sharedApiClient.getDocument()
      if (!response.ok) {
        throw new Error('load-shared-document-failed')
      }

      const payload = response.data
      if (typeof payload?.title === 'string' && payload.title.trim()) {
        pageTitle.value = payload.title
      }

      if (payload?.content && payload.content.type === 'doc') {
        sharedInitialContent.value = payload.content
        latestJson.value = payload.content
        saveState.value = { status: 'saved', label: 'Shared document loaded' }
      } else {
        sharedInitialContent.value = defaultContent
        latestJson.value = defaultContent
        saveState.value = { status: 'ready', label: 'Shared document ready' }
      }
    } catch (error) {
      sharedInitialContent.value = defaultContent
      latestJson.value = defaultContent
      saveState.value = { status: 'error', label: 'Shared storage unavailable' }
    } finally {
      sharedReady.value = true
    }
  }

  const flushSharedSave = async () => {
    if (sharedSaveInFlight || !pendingSharedPayload) {
      return
    }

    sharedSaveInFlight = true
    const payload = pendingSharedPayload
    pendingSharedPayload = null

    try {
      const response = await sharedApiClient.saveDocument(payload)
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

  const uploadMediaAsset = async (file, context = {}) => {
    const mediaType = context.type || 'asset'
    const response = await sharedApiClient.uploadMedia(file, { mediaType })
    if (!response.ok) {
      throw new Error('shared-media-upload-failed')
    }

    const reference = sharedApiClient.toMediaReference(response?.data?.id)
    if (!reference) {
      throw new Error('shared-media-invalid-response')
    }
    return {
      url: reference,
      reference
    }
  }

  const resolveMediaAsset = async (reference) => {
    if (typeof reference !== 'string' || reference.length === 0) {
      return ''
    }

    return sharedApiClient.resolveMediaUrl(reference)
  }

  const handleSaveStateChange = (payload) => {
    if (payload && payload.status && payload.label) {
      saveState.value = payload
    }
  }

  const handleEditorChange = (payload) => {
    latestMarkdown.value = payload?.markdown || ''
    if (payload?.json) {
      latestJson.value = payload.json
      scheduleSharedSave()
    }
  }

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

  const stopTitleWatch = watch(pageTitle, () => {
    scheduleSharedSave()
  })

  const dispose = () => {
    clearTimeout(sharedSaveTimer)
    stopTitleWatch()
  }

  return {
    sharedReady,
    sharedInitialContent,
    latestMarkdown,
    latestJson,
    saveState,
    loadSharedDocument,
    handleSaveStateChange,
    handleEditorChange,
    handleMediaUpload,
    uploadMediaAsset,
    resolveMediaAsset,
    scheduleSharedSave,
    dispose
  }
}
