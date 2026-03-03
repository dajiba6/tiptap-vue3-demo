import { hydrateDocumentMediaSources } from '../components/editor/mediaDocumentUtils'

export const useEditorPersistence = ({
  storageKey,
  defaultContent,
  initialContent,
  contentType,
  serializeDoc,
  notifySaveState,
  notifyChange,
  updateMetrics,
  updateTableControls,
  mediaResolver,
  notifyMediaUpload
}) => {
  let persistTimer = null

  const clearPersistTimer = () => {
    clearTimeout(persistTimer)
    persistTimer = null
  }

  const clearPersistedDraft = () => {
    localStorage.removeItem(storageKey)
  }

  const resolveInitialDocument = () => {
    try {
      if (initialContent !== null) {
        if (contentType === 'markdown' && typeof initialContent === 'string') {
          notifySaveState('ready', 'Loaded initial markdown')
          return { content: initialContent, contentType: 'markdown' }
        }

        if (contentType === 'json' && typeof initialContent === 'object') {
          notifySaveState('ready', 'Loaded initial JSON')
          return { content: initialContent, contentType: 'json' }
        }
      }

      const savedRaw = localStorage.getItem(storageKey)
      if (!savedRaw) {
        notifySaveState('ready', 'Ready')
        return { content: defaultContent, contentType: 'json' }
      }

      const parsed = JSON.parse(savedRaw)
      if (parsed && parsed.type === 'doc') {
        notifySaveState('saved', 'Recovered local draft')
        return { content: parsed, contentType: 'json' }
      }
    } catch (error) {
      notifySaveState('error', 'Invalid local draft, loaded default')
    }

    notifySaveState('ready', 'Ready')
    return { content: defaultContent, contentType: 'json' }
  }

  const persistContent = (instance) => {
    try {
      const serializableJson = serializeDoc(instance.getJSON())
      localStorage.setItem(storageKey, JSON.stringify(serializableJson))
      updateMetrics(instance)
      notifyChange(instance)
      notifySaveState('saved', `Saved ${new Date().toLocaleTimeString()}`)
    } catch (error) {
      const isQuota =
        error?.name === 'QuotaExceededError' ||
        error?.name === 'NS_ERROR_DOM_QUOTA_REACHED'
      notifySaveState('error', isQuota ? 'Storage full, media too large' : 'Save failed')
    }
  }

  const hydrateEditorMediaSources = async (instance) => {
    if (!instance || typeof mediaResolver !== 'function') {
      return
    }

    const hydratedResult = await hydrateDocumentMediaSources(instance.getJSON(), {
      mediaResolver,
      onResolveError: ({ mediaType }) => {
        notifyMediaUpload({
          type: mediaType,
          status: 'error',
          name: '',
          message: 'Media resolve failed'
        })
      }
    })
    if (hydratedResult.changed) {
      instance.commands.setContent(hydratedResult.node)
    }
  }

  const schedulePersist = (instance) => {
    notifySaveState('saving', 'Saving...')
    clearPersistTimer()
    persistTimer = setTimeout(() => {
      persistContent(instance)
      updateTableControls(instance)
    }, 260)
  }

  const dispose = () => {
    clearPersistTimer()
  }

  return {
    clearPersistTimer,
    clearPersistedDraft,
    resolveInitialDocument,
    persistContent,
    hydrateEditorMediaSources,
    schedulePersist,
    dispose
  }
}
