/* eslint-env jest */
import { createAgentApi } from '../../../src/api/agentApi'

describe('agentApi', () => {
  test('submitCommand returns unified success result', async () => {
    const payload = { ok: true, id: 'cmd_1', status: 'pending' }
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => payload
    })

    const api = createAgentApi({ baseUrl: '/__shared-api/agent/command', fetchImpl })
    const result = await api.submitCommand({ type: 'jump_text', payload: { text: 'hello' } })

    expect(fetchImpl).toHaveBeenCalledTimes(1)
    expect(result).toEqual({
      ok: true,
      message: '',
      code: 'OK',
      data: payload
    })
  })

  test('pollCommand returns unified failure result on API rejection', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Unsupported command type', code: 'UNSUPPORTED_COMMAND' })
    })

    const api = createAgentApi({ fetchImpl })
    const result = await api.pollCommand({ clientId: 'web_1' })

    expect(result).toEqual({
      ok: false,
      message: 'Unsupported command type',
      code: 'UNSUPPORTED_COMMAND',
      data: { message: 'Unsupported command type', code: 'UNSUPPORTED_COMMAND' }
    })
  })

  test('reportCommandResult returns unified exception result', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('socket hang up'))
    const api = createAgentApi({ fetchImpl })

    const result = await api.reportCommandResult({
      id: 'cmd_1',
      clientId: 'web_1',
      result: { ok: true }
    })

    expect(result).toEqual({
      ok: false,
      message: 'socket hang up',
      code: 'AGENT_COMMAND_RESULT_NETWORK_ERROR',
      data: null
    })
  })

  test('getCommandHistory passes query params and returns unified success result', async () => {
    const payload = {
      ok: true,
      items: [],
      summary: null
    }
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => payload
    })
    const api = createAgentApi({ baseUrl: '/__shared-api/agent/command', fetchImpl })

    const result = await api.getCommandHistory({
      limit: 30,
      status: 'failed',
      type: 'jump_text',
      includeStats: true
    })

    expect(fetchImpl).toHaveBeenCalledWith(
      '/__shared-api/agent/command/history?limit=30&status=failed&type=jump_text&includeStats=1',
      { method: 'GET' }
    )
    expect(result).toEqual({
      ok: true,
      message: '',
      code: 'OK',
      data: payload
    })
  })
})
