/* eslint-env jest */
import { createSharedApi } from '../../../src/api/sharedApi'

describe('sharedApi', () => {
  test('getDocument returns unified success result', async () => {
    const payload = {
      title: 'Demo',
      content: { type: 'doc' }
    }
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => payload
    })

    const api = createSharedApi({ baseUrl: '/__shared-api', fetchImpl })
    const result = await api.getDocument()

    expect(fetchImpl).toHaveBeenCalledWith('/__shared-api/document', { method: 'GET' })
    expect(result).toEqual({
      ok: true,
      message: '',
      code: 'OK',
      data: payload
    })
  })

  test('saveDocument returns unified http failure result', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: false,
      status: 413,
      json: async () => ({ message: 'Document payload too large' })
    })

    const api = createSharedApi({ fetchImpl })
    const result = await api.saveDocument({ title: 'x' })

    expect(result.ok).toBe(false)
    expect(result.message).toBe('Document payload too large')
    expect(result.code).toBe('HTTP_413')
    expect(result.data).toEqual({ message: 'Document payload too large' })
  })

  test('getDocument returns unified network error result', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new Error('offline'))
    const api = createSharedApi({ fetchImpl })
    const result = await api.getDocument()

    expect(result).toEqual({
      ok: false,
      message: 'offline',
      code: 'SHARED_DOCUMENT_GET_NETWORK_ERROR',
      data: null
    })
  })

  test('resolveMediaUrl and toMediaReference handle shared media prefix', async () => {
    const api = createSharedApi({ baseUrl: '/__shared-api', mediaPrefix: 'shared-media://' })

    const reference = api.toMediaReference('abc123')
    const resolved = await api.resolveMediaUrl(reference)

    expect(reference).toBe('shared-media://abc123')
    expect(resolved).toBe('/__shared-api/media/abc123')
  })
})
