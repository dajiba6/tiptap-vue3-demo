import { ref, watch } from 'vue'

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
  sharedMediaPrefix = 'shared-media://'
}) => {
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

  const parseMediaRef = (value) => {
    if (typeof value !== 'string' || !value.startsWith(sharedMediaPrefix)) {
      return ''
    }
    return value.slice(sharedMediaPrefix.length)
  }

  const loadSharedDocument = async () => {
    saveState.value = { status: 'saving', label: 'Loading shared document...' }

    try {
      const response = await fetch(`${sharedApiBase}/document`, {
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
      const response = await fetch(`${sharedApiBase}/document`, {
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
    const response = await fetch(`${sharedApiBase}/media`, {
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
    const reference = `${sharedMediaPrefix}${payload.id}`
    return {
      url: reference,
      reference
    }
  }

  const resolveMediaAsset = async (reference) => {
    if (typeof reference !== 'string' || reference.length === 0) {
      return ''
    }

    if (!reference.startsWith(sharedMediaPrefix)) {
      return reference
    }

    const id = parseMediaRef(reference)
    if (!id) {
      return ''
    }

    return `${sharedApiBase}/media/${encodeURIComponent(id)}`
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
