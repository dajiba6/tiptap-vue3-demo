const isObjectRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const normalizeCode = (payload, fallbackCode) => {
  if (isObjectRecord(payload) && typeof payload.code === 'string' && payload.code.trim()) {
    return payload.code.trim()
  }
  return fallbackCode
}

const normalizeMessage = (payload, fallbackMessage = '') => {
  if (isObjectRecord(payload) && typeof payload.message === 'string' && payload.message.trim()) {
    return payload.message.trim()
  }
  return fallbackMessage
}

const toApiResult = ({ ok, message = '', code = 'OK', data = null }) => ({
  ok: ok === true,
  message,
  code,
  data
})

const safeParseJson = async (response) => {
  try {
    return await response.json()
  } catch (error) {
    return null
  }
}

const requestJson = async ({ fetchImpl, url, init, networkErrorCode }) => {
  if (typeof fetchImpl !== 'function') {
    return toApiResult({
      ok: false,
      message: 'Fetch API is unavailable',
      code: 'FETCH_UNAVAILABLE'
    })
  }

  try {
    const response = await fetchImpl(url, init)
    const payload = await safeParseJson(response)

    if (!response.ok) {
      return toApiResult({
        ok: false,
        message: normalizeMessage(payload, `Request failed (${response.status})`),
        code: normalizeCode(payload, `HTTP_${response.status}`),
        data: payload
      })
    }

    if (isObjectRecord(payload) && payload.ok === false) {
      return toApiResult({
        ok: false,
        message: normalizeMessage(payload, 'Request rejected'),
        code: normalizeCode(payload, 'API_REJECTED'),
        data: payload
      })
    }

    return toApiResult({ ok: true, data: payload })
  } catch (error) {
    return toApiResult({
      ok: false,
      message: error?.message ? String(error.message) : 'Network request failed',
      code: networkErrorCode,
      data: null
    })
  }
}

export const createSharedApi = ({
  baseUrl = '/__shared-api',
  mediaPrefix = 'shared-media://',
  fetchImpl = typeof fetch === 'function' ? fetch : null
} = {}) => {
  const parseMediaRef = (value) => {
    if (typeof value !== 'string' || !value.startsWith(mediaPrefix)) {
      return ''
    }
    return value.slice(mediaPrefix.length)
  }

  const toMediaReference = (id) => {
    const normalized = String(id || '').trim()
    return normalized ? `${mediaPrefix}${normalized}` : ''
  }

  const getDocument = () =>
    requestJson({
      fetchImpl,
      url: `${baseUrl}/document`,
      init: { method: 'GET' },
      networkErrorCode: 'SHARED_DOCUMENT_GET_NETWORK_ERROR'
    })

  const saveDocument = (payload) =>
    requestJson({
      fetchImpl,
      url: `${baseUrl}/document`,
      init: {
        method: 'PUT',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify(payload || {})
      },
      networkErrorCode: 'SHARED_DOCUMENT_SAVE_NETWORK_ERROR'
    })

  const uploadMedia = (file, { mediaType = 'asset' } = {}) => {
    if (!(file instanceof Blob)) {
      return Promise.resolve(
        toApiResult({
          ok: false,
          message: 'Invalid media file',
          code: 'INVALID_MEDIA_FILE'
        })
      )
    }

    return requestJson({
      fetchImpl,
      url: `${baseUrl}/media`,
      init: {
        method: 'POST',
        headers: {
          'content-type': file.type || 'application/octet-stream',
          'x-file-name': encodeURIComponent(file.name || 'asset'),
          'x-media-type': mediaType
        },
        body: file
      },
      networkErrorCode: 'SHARED_MEDIA_UPLOAD_NETWORK_ERROR'
    })
  }

  const resolveMediaUrl = async (reference) => {
    if (typeof reference !== 'string' || reference.length === 0) {
      return ''
    }

    if (!reference.startsWith(mediaPrefix)) {
      return reference
    }

    const id = parseMediaRef(reference)
    if (!id) {
      return ''
    }

    return `${baseUrl}/media/${encodeURIComponent(id)}`
  }

  return {
    getDocument,
    saveDocument,
    uploadMedia,
    toMediaReference,
    resolveMediaUrl
  }
}
