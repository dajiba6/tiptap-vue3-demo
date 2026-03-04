/* eslint-env jest */
import { ref } from 'vue'
import { useAgentPolling } from '../../../src/app/useAgentPolling'

describe('useAgentPolling', () => {
  test('executeEditorCommand dispatches select_range to editor bridge', async () => {
    const editorRef = ref({
      selectRange: jest.fn().mockReturnValue({ ok: true, data: { from: 3, to: 9 } })
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'select_range',
      payload: { from: 3, to: 9 }
    })

    expect(editorRef.value.selectRange).toHaveBeenCalledWith({ from: 3, to: 9 })
    expect(result).toEqual({ ok: true, data: { from: 3, to: 9 } })
  })

  test('executeEditorCommand validates focus_comment payload', async () => {
    const editorRef = ref({
      focusComment: jest.fn()
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'focus_comment',
      payload: {}
    })

    expect(result.ok).toBe(false)
    expect(result.code).toBe('FOCUS_COMMENT_ID_REQUIRED')
    expect(result.message).toContain('focus_comment requires')
    expect(editorRef.value.focusComment).not.toHaveBeenCalled()
  })

  test('executeEditorCommand dispatches get_visible_range to editor bridge', async () => {
    const editorRef = ref({
      getVisibleRange: jest.fn().mockReturnValue({ ok: true, data: { visible: true, from: 10, to: 40 } })
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'get_visible_range',
      payload: { visualize: true }
    })

    expect(editorRef.value.getVisibleRange).toHaveBeenCalledWith({ visualize: true })
    expect(result).toEqual({ ok: true, data: { visible: true, from: 10, to: 40 } })
  })

  test('executeEditorCommand dispatches get_visible_content to editor bridge', async () => {
    const editorRef = ref({
      getVisibleContent: jest.fn().mockReturnValue({
        ok: true,
        data: { visible: true, from: 10, to: 40, text: 'sample' }
      })
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'get_visible_content',
      payload: { maxChars: 1000 }
    })

    expect(editorRef.value.getVisibleContent).toHaveBeenCalledWith({ maxChars: 1000 })
    expect(result).toEqual({ ok: true, data: { visible: true, from: 10, to: 40, text: 'sample' } })
  })

  test('executeEditorCommand dispatches scroll_to_position to editor bridge', async () => {
    const editorRef = ref({
      scrollToPosition: jest.fn().mockReturnValue({ ok: true, data: { pos: 120 } })
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'scroll_to_position',
      payload: { pos: 120, smooth: false }
    })

    expect(editorRef.value.scrollToPosition).toHaveBeenCalledWith({ pos: 120, smooth: false })
    expect(result).toEqual({ ok: true, data: { pos: 120 } })
  })

  test('executeEditorCommand forwards focus_comment options to editor bridge', async () => {
    const editorRef = ref({
      focusComment: jest.fn().mockReturnValue({ ok: true, data: { commentId: 'c_1' } })
    })
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'focus_comment',
      payload: {
        commentId: 'c_1',
        select: false,
        smooth: true
      }
    })

    expect(editorRef.value.focusComment).toHaveBeenCalledWith({
      commentId: 'c_1',
      select: false,
      smooth: true
    })
    expect(result).toEqual({ ok: true, data: { commentId: 'c_1' } })
  })

  test('executeEditorCommand rejects unsupported command type', async () => {
    const editorRef = ref({})
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'unknown_command',
      payload: {}
    })

    expect(result).toEqual({
      ok: false,
      code: 'UNSUPPORTED_COMMAND_TYPE',
      message: 'Unsupported command type: unknown_command'
    })
  })

  test('executeEditorCommand returns not-ready error when editor bridge missing', async () => {
    const editorRef = ref(null)
    const sharedReady = ref(true)
    const { executeEditorCommand } = useAgentPolling({
      editorRef,
      sharedReady,
      agentApi: {
        pollCommand: jest.fn(),
        reportCommandResult: jest.fn()
      }
    })

    const result = await executeEditorCommand({
      type: 'select_range',
      payload: { from: 1, to: 2 }
    })

    expect(result).toEqual({
      ok: false,
      code: 'EDITOR_NOT_READY',
      message: 'Editor bridge is not ready'
    })
  })

  test('polling consumes command and reports execution result', async () => {
    const editorRef = ref({
      selectRange: jest.fn().mockReturnValue({ ok: true, data: { from: 1, to: 2 } })
    })
    const sharedReady = ref(true)
    const pollCommand = jest.fn().mockResolvedValue({
      ok: true,
      data: {
        command: {
          id: 'cmd_test_1',
          type: 'select_range',
          payload: { from: 1, to: 2 }
        }
      }
    })
    const reportCommandResult = jest.fn().mockResolvedValue({ ok: true })

    const { startAgentCommandPolling, stopAgentCommandPolling } = useAgentPolling({
      editorRef,
      sharedReady,
      pollIntervalMs: 5000,
      agentApi: {
        pollCommand,
        reportCommandResult
      }
    })

    startAgentCommandPolling()
    await new Promise((resolve) => setTimeout(resolve, 0))
    stopAgentCommandPolling()

    expect(pollCommand).toHaveBeenCalledTimes(1)
    expect(reportCommandResult).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'cmd_test_1',
        result: {
          ok: true,
          message: '',
          code: 'OK',
          data: { from: 1, to: 2 }
        }
      })
    )
  })
})
