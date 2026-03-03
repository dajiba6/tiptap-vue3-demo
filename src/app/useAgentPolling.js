const DEFAULT_AGENT_COMMANDS = [
  'select_range',
  'scroll_to_selection',
  'jump_heading',
  'jump_text',
  'inspect_text_nodes',
  'focus_comment'
]

const createAgentClientId = () =>
  `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`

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

export const useAgentPolling = ({
  editorRef,
  sharedReady,
  agentBridgeKey = 'editorAgent',
  agentCommandApiBase = '/__shared-api/agent/command',
  pollIntervalMs = 900
}) => {
  const agentClientId = createAgentClientId()
  let previousAgentBridge = undefined
  let agentPollTimer = null
  let agentPollInFlight = false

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
      if (
        result &&
        typeof result === 'object' &&
        Object.prototype.hasOwnProperty.call(result, 'ok')
      ) {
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

  const reportAgentCommandResult = async (commandId, result) => {
    await fetch(`${agentCommandApiBase}/result`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        id: commandId,
        clientId: agentClientId,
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
        `${agentCommandApiBase}/poll?clientId=${encodeURIComponent(agentClientId)}`,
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
    }, pollIntervalMs)
    pollAgentCommandOnce()
  }

  const stopAgentCommandPolling = () => {
    if (agentPollTimer) {
      clearInterval(agentPollTimer)
      agentPollTimer = null
    }
  }

  const mountAgentBridge = () => {
    const currentBridge = window[agentBridgeKey]
    previousAgentBridge = currentBridge
    window[agentBridgeKey] = {
      ...(currentBridge && typeof currentBridge === 'object' ? currentBridge : {}),
      execute: executeEditorCommand,
      commands: DEFAULT_AGENT_COMMANDS
    }
  }

  const unmountAgentBridge = () => {
    const currentBridge = window[agentBridgeKey]
    if (currentBridge && typeof currentBridge === 'object' && currentBridge.execute === executeEditorCommand) {
      if (typeof previousAgentBridge === 'undefined') {
        delete window[agentBridgeKey]
      } else {
        window[agentBridgeKey] = previousAgentBridge
      }
    }
  }

  return {
    executeEditorCommand,
    startAgentCommandPolling,
    stopAgentCommandPolling,
    mountAgentBridge,
    unmountAgentBridge
  }
}
