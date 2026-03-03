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

export const createAgentApi = ({
  baseUrl = '/__shared-api/agent/command',
  fetchImpl = typeof fetch === 'function' ? fetch : null
} = {}) => {
  const toHistoryQueryString = ({ limit, status, type, includeStats } = {}) => {
    const params = new URLSearchParams()
    if (Number.isFinite(Number(limit)) && Number(limit) > 0) {
      params.set('limit', String(Number(limit)))
    }
    if (typeof status === 'string' && status.trim()) {
      params.set('status', status.trim())
    }
    if (typeof type === 'string' && type.trim()) {
      params.set('type', type.trim())
    }
    if (includeStats === true) {
      params.set('includeStats', '1')
    }
    const queryString = params.toString()
    return queryString ? `?${queryString}` : ''
  }

  const submitCommand = ({ type, payload = {} } = {}) =>
    requestJson({
      fetchImpl,
      url: baseUrl,
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({ type, payload })
      },
      networkErrorCode: 'AGENT_COMMAND_SUBMIT_NETWORK_ERROR'
    })

  const pollCommand = ({ clientId } = {}) =>
    requestJson({
      fetchImpl,
      url: `${baseUrl}/poll?clientId=${encodeURIComponent(String(clientId || ''))}`,
      init: {
        method: 'GET'
      },
      networkErrorCode: 'AGENT_COMMAND_POLL_NETWORK_ERROR'
    })

  const reportCommandResult = ({ id, clientId, result } = {}) =>
    requestJson({
      fetchImpl,
      url: `${baseUrl}/result`,
      init: {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({ id, clientId, result })
      },
      networkErrorCode: 'AGENT_COMMAND_RESULT_NETWORK_ERROR'
    })

  const getCommandHistory = ({ limit = 20, status = '', type = '', includeStats = false } = {}) =>
    requestJson({
      fetchImpl,
      url: `${baseUrl}/history${toHistoryQueryString({ limit, status, type, includeStats })}`,
      init: {
        method: 'GET'
      },
      networkErrorCode: 'AGENT_COMMAND_HISTORY_NETWORK_ERROR'
    })

  return {
    submitCommand,
    pollCommand,
    reportCommandResult,
    getCommandHistory
  }
}
