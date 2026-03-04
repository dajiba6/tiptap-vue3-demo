const fs = require('fs')
const path = require('path')
const { defineConfig } = require('@vue/cli-service')

const SHARED_DIR = path.resolve(__dirname, '.shared-data')
const SHARED_MEDIA_DIR = path.join(SHARED_DIR, 'media')
const SHARED_DOC_FILE = path.join(SHARED_DIR, 'document.json')
const SHARED_MEDIA_INDEX_FILE = path.join(SHARED_DIR, 'media-index.json')
const SHARED_AGENT_COMMAND_FILE = path.join(SHARED_DIR, 'agent-command-queue.json')
const AGENT_DISPATCH_TIMEOUT_MS = 30 * 1000
const AGENT_QUEUE_LIMIT = 500
const AGENT_HISTORY_DEFAULT_LIMIT = 20
const AGENT_HISTORY_MAX_LIMIT = 200
const SAFE_CLIENT_ID_PATTERN = /^[A-Za-z0-9._:-]{1,80}$/
const AGENT_STATUSES = new Set(['pending', 'dispatched', 'completed', 'failed'])
const ALLOWED_AGENT_COMMAND_TYPES = new Set([
  'select_range',
  'scroll_to_selection',
  'scroll_to_position',
  'jump_heading',
  'jump_text',
  'get_visible_range',
  'get_visible_content',
  'inspect_text_nodes',
  'focus_comment'
])

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true })
  }
}

const readJsonFile = (filePath, fallbackValue) => {
  try {
    if (!fs.existsSync(filePath)) {
      return fallbackValue
    }
    const raw = fs.readFileSync(filePath, 'utf-8')
    return JSON.parse(raw)
  } catch (error) {
    return fallbackValue
  }
}

const writeJsonFile = (filePath, value) => {
  ensureDir(path.dirname(filePath))
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2), 'utf-8')
}

const safeIdPattern = /^[A-Za-z0-9_-]+$/

const collectRequestBuffer = (req, maxBytes) =>
  new Promise((resolve, reject) => {
    const chunks = []
    let totalBytes = 0

    req.on('data', (chunk) => {
      totalBytes += chunk.length
      if (totalBytes > maxBytes) {
        reject(new Error('payload-too-large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })

    req.on('end', () => {
      resolve(Buffer.concat(chunks))
    })

    req.on('error', (error) => {
      reject(error)
    })
  })

const collectJsonBody = async (req, maxBytes) => {
  const payload = await collectRequestBuffer(req, maxBytes)
  if (!payload.length) {
    return {}
  }
  return JSON.parse(payload.toString('utf-8'))
}

const inferExtensionByMime = (mime) => {
  if (mime === 'video/mp4') return '.mp4'
  if (mime === 'video/webm') return '.webm'
  if (mime === 'video/ogg') return '.ogv'
  if (mime === 'image/png') return '.png'
  if (mime === 'image/jpeg') return '.jpg'
  if (mime === 'image/webp') return '.webp'
  if (mime === 'image/gif') return '.gif'
  if (mime === 'image/svg+xml') return '.svg'
  return ''
}

const createAgentCommandId = () => `cmd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`

const sanitizeClientId = (value) => {
  const raw = String(value || '').trim()
  if (!raw || !SAFE_CLIENT_ID_PATTERN.test(raw)) {
    return 'web_client'
  }
  return raw
}

const normalizeAgentType = (value) => String(value || '').trim().toLowerCase()

const readAgentCommandStore = () => {
  const fallback = { commands: [] }
  const raw = readJsonFile(SHARED_AGENT_COMMAND_FILE, fallback)
  if (!raw || !Array.isArray(raw.commands)) {
    return fallback
  }
  return {
    commands: raw.commands.filter((item) => item && typeof item.id === 'string')
  }
}

const writeAgentCommandStore = (store) => {
  const commands = Array.isArray(store?.commands) ? store.commands : []
  const normalized = commands
    .slice(-AGENT_QUEUE_LIMIT)
    .map((command) => ({
      id: String(command.id || ''),
      type: normalizeAgentType(command.type),
      payload: command?.payload && typeof command.payload === 'object' ? command.payload : {},
      status: String(command.status || 'pending'),
      createdAt: Number(command.createdAt) || Date.now(),
      claimedAt: command.claimedAt ? Number(command.claimedAt) : null,
      claimedBy: command.claimedBy ? String(command.claimedBy) : null,
      completedAt: command.completedAt ? Number(command.completedAt) : null,
      completedBy: command.completedBy ? String(command.completedBy) : null,
      dispatchLatencyMs:
        Number.isFinite(Number(command.dispatchLatencyMs)) && Number(command.dispatchLatencyMs) >= 0
          ? Number(command.dispatchLatencyMs)
          : null,
      executionLatencyMs:
        Number.isFinite(Number(command.executionLatencyMs)) && Number(command.executionLatencyMs) >= 0
          ? Number(command.executionLatencyMs)
          : null,
      result:
        command.result && typeof command.result === 'object'
          ? {
              ok: command.result.ok === true,
              code:
                typeof command.result.code === 'string' && command.result.code.trim()
                  ? command.result.code.trim().slice(0, 80)
                  : command.result.ok === true
                    ? 'OK'
                    : 'COMMAND_FAILED',
              message:
                typeof command.result.message === 'string'
                  ? command.result.message.slice(0, 500)
                  : '',
              data: command.result.data ?? null
            }
          : null
    }))
    .filter((command) => command.id && command.type)

  writeJsonFile(SHARED_AGENT_COMMAND_FILE, { commands: normalized })
}

const recycleExpiredDispatchedCommands = (store) => {
  const now = Date.now()
  const commands = Array.isArray(store?.commands) ? store.commands : []
  let changed = false

  const nextCommands = commands.map((command) => {
    if (
      command.status === 'dispatched' &&
      Number(command.claimedAt) > 0 &&
      now - Number(command.claimedAt) > AGENT_DISPATCH_TIMEOUT_MS
    ) {
      changed = true
      return {
        ...command,
        status: 'pending',
        claimedAt: null,
        claimedBy: null
      }
    }
    return command
  })

  if (changed) {
    return { changed: true, store: { commands: nextCommands } }
  }
  return { changed: false, store }
}

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(String(value ?? ''), 10)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback
  }
  return parsed
}

const normalizeHistoryLimit = (value) => {
  const limit = parsePositiveInt(value, AGENT_HISTORY_DEFAULT_LIMIT)
  return Math.min(limit, AGENT_HISTORY_MAX_LIMIT)
}

const normalizeBooleanQuery = (value) => {
  const raw = String(value ?? '').trim().toLowerCase()
  return raw === '1' || raw === 'true' || raw === 'yes'
}

const buildCommandHistory = (store, { limit, status, type, includeStats }) => {
  const commands = Array.isArray(store?.commands) ? store.commands : []

  const filtered = commands
    .filter((command) => {
      if (status && command.status !== status) {
        return false
      }
      if (type && command.type !== type) {
        return false
      }
      return true
    })
    .sort((left, right) => Number(right.createdAt || 0) - Number(left.createdAt || 0))

  const items = filtered.slice(0, limit).map((command) => ({
    id: command.id,
    type: command.type,
    status: command.status,
    createdAt: command.createdAt,
    claimedAt: command.claimedAt || null,
    claimedBy: command.claimedBy || null,
    completedAt: command.completedAt || null,
    completedBy: command.completedBy || null,
    dispatchLatencyMs: command.dispatchLatencyMs ?? null,
    executionLatencyMs: command.executionLatencyMs ?? null,
    result: command.result || null
  }))

  if (!includeStats) {
    return { items, summary: null }
  }

  const byStatus = {
    pending: 0,
    dispatched: 0,
    completed: 0,
    failed: 0
  }
  const failedByMessage = {}
  const failedByCode = {}
  filtered.forEach((command) => {
    if (AGENT_STATUSES.has(command.status)) {
      byStatus[command.status] += 1
    }
    if (command.status === 'failed') {
      const reason =
        typeof command?.result?.message === 'string' && command.result.message.trim()
          ? command.result.message.trim().slice(0, 120)
          : 'unknown'
      failedByMessage[reason] = (failedByMessage[reason] || 0) + 1
      const code =
        typeof command?.result?.code === 'string' && command.result.code.trim()
          ? command.result.code.trim().slice(0, 80)
          : 'COMMAND_FAILED'
      failedByCode[code] = (failedByCode[code] || 0) + 1
    }
  })

  return {
    items,
    summary: {
      total: filtered.length,
      byStatus,
      failedByMessage,
      failedByCode
    }
  }
}

module.exports = defineConfig({
  transpileDependencies: true,
  devServer: {
    host: '0.0.0.0',
    allowedHosts: 'all',
    setupMiddlewares(middlewares, devServer) {
      if (!devServer) {
        return middlewares
      }

      ensureDir(SHARED_DIR)
      ensureDir(SHARED_MEDIA_DIR)

      const app = devServer.app

      app.get('/__shared-api/document', (req, res) => {
        const fallback = {
          title: 'Markdown Editor Demo',
          content: null,
          updatedAt: null
        }
        const payload = readJsonFile(SHARED_DOC_FILE, fallback)
        res.json(payload)
      })

      app.put('/__shared-api/document', async (req, res) => {
        try {
          const body = await collectJsonBody(req, 24 * 1024 * 1024)
          const normalizedPayload = {
            title:
              typeof body?.title === 'string' && body.title.trim()
                ? body.title.trim().slice(0, 100)
                : 'Markdown Editor Demo',
            content: body?.content && body.content.type === 'doc' ? body.content : null,
            updatedAt: Date.now()
          }
          writeJsonFile(SHARED_DOC_FILE, normalizedPayload)
          res.json({ ok: true, updatedAt: normalizedPayload.updatedAt })
        } catch (error) {
          if (error?.message === 'payload-too-large') {
            res.status(413).json({ ok: false, message: 'Document payload too large' })
            return
          }
          res.status(400).json({ ok: false, message: 'Invalid document payload' })
        }
      })

      app.post('/__shared-api/media', async (req, res) => {
        try {
          const buffer = await collectRequestBuffer(req, 120 * 1024 * 1024)
          if (!buffer.length) {
            res.status(400).json({ ok: false, message: 'Empty file payload' })
            return
          }

          const rawName = String(req.headers['x-file-name'] || '')
          let fileName = rawName
          try {
            fileName = decodeURIComponent(rawName)
          } catch (error) {
            fileName = rawName
          }

          const mime = String(req.headers['content-type'] || 'application/octet-stream')
          const mediaType = String(req.headers['x-media-type'] || 'asset')
          const id = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
          const extensionFromName = path.extname(fileName || '').slice(0, 12)
          const extension = extensionFromName || inferExtensionByMime(mime)
          const diskFileName = `${id}${extension}`
          const diskPath = path.join(SHARED_MEDIA_DIR, diskFileName)

          fs.writeFileSync(diskPath, buffer)

          const mediaIndex = readJsonFile(SHARED_MEDIA_INDEX_FILE, {})
          mediaIndex[id] = {
            fileName: diskFileName,
            originalName: fileName || 'asset',
            mime,
            mediaType,
            size: buffer.length,
            createdAt: Date.now()
          }
          writeJsonFile(SHARED_MEDIA_INDEX_FILE, mediaIndex)

          res.json({ ok: true, id, size: buffer.length })
        } catch (error) {
          if (error?.message === 'payload-too-large') {
            res.status(413).json({ ok: false, message: 'Media exceeds 120MB server limit' })
            return
          }
          res.status(500).json({ ok: false, message: 'Media upload failed' })
        }
      })

      app.get('/__shared-api/media/:id', (req, res) => {
        const mediaId = String(req.params.id || '')
        if (!safeIdPattern.test(mediaId)) {
          res.status(400).json({ ok: false, message: 'Invalid media id' })
          return
        }

        const mediaIndex = readJsonFile(SHARED_MEDIA_INDEX_FILE, {})
        const mediaRecord = mediaIndex[mediaId]
        if (!mediaRecord?.fileName) {
          res.status(404).json({ ok: false, message: 'Media not found' })
          return
        }

        const diskPath = path.join(SHARED_MEDIA_DIR, mediaRecord.fileName)
        if (!fs.existsSync(diskPath)) {
          res.status(404).json({ ok: false, message: 'Media file missing' })
          return
        }

        res.setHeader('content-type', mediaRecord.mime || 'application/octet-stream')
        res.setHeader('cache-control', 'public, max-age=31536000, immutable')
        fs.createReadStream(diskPath).pipe(res)
      })

      app.post('/__shared-api/agent/command', async (req, res) => {
        try {
          const body = await collectJsonBody(req, 256 * 1024)
          const type = normalizeAgentType(body?.type)
          if (!ALLOWED_AGENT_COMMAND_TYPES.has(type)) {
            res.status(400).json({
              ok: false,
              message: 'Unsupported command type',
              allowedTypes: [...ALLOWED_AGENT_COMMAND_TYPES]
            })
            return
          }

          const payload =
            body?.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
              ? body.payload
              : {}
          const command = {
            id: createAgentCommandId(),
            type,
            payload,
            status: 'pending',
            createdAt: Date.now(),
            claimedAt: null,
            claimedBy: null,
            completedAt: null,
            result: null
          }

          const store = readAgentCommandStore()
          store.commands.push(command)
          writeAgentCommandStore(store)

          res.json({
            ok: true,
            id: command.id,
            status: command.status,
            createdAt: command.createdAt
          })
        } catch (error) {
          if (error?.message === 'payload-too-large') {
            res.status(413).json({ ok: false, message: 'Command payload too large' })
            return
          }
          res.status(400).json({ ok: false, message: 'Invalid command payload' })
        }
      })

      app.get('/__shared-api/agent/command/poll', (req, res) => {
        const clientId = sanitizeClientId(req.query?.clientId)
        const recycled = recycleExpiredDispatchedCommands(readAgentCommandStore())
        const store = recycled.store
        if (recycled.changed) {
          writeAgentCommandStore(store)
        }

        const nextIndex = store.commands.findIndex((command) => command.status === 'pending')
        if (nextIndex === -1) {
          res.json({ ok: true, command: null, clientId })
          return
        }

        const nextCommand = {
          ...store.commands[nextIndex],
          status: 'dispatched',
          claimedBy: clientId,
          claimedAt: Date.now()
        }
        store.commands[nextIndex] = nextCommand
        writeAgentCommandStore(store)

        res.json({
          ok: true,
          clientId,
          command: {
            id: nextCommand.id,
            type: nextCommand.type,
            payload: nextCommand.payload,
            createdAt: nextCommand.createdAt,
            claimedAt: nextCommand.claimedAt
          }
        })
      })

      app.post('/__shared-api/agent/command/result', async (req, res) => {
        try {
          const body = await collectJsonBody(req, 512 * 1024)
          const commandId = String(body?.id || '').trim()
          if (!safeIdPattern.test(commandId)) {
            res.status(400).json({ ok: false, message: 'Invalid command id' })
            return
          }

          const result =
            body?.result && typeof body.result === 'object' && !Array.isArray(body.result)
              ? body.result
              : { ok: false, message: 'Missing command result' }
          const clientId = sanitizeClientId(body?.clientId)
          const store = readAgentCommandStore()
          const commandIndex = store.commands.findIndex((command) => command.id === commandId)
          if (commandIndex === -1) {
            res.status(404).json({ ok: false, message: 'Command not found' })
            return
          }

          const previous = store.commands[commandIndex]
          const completedAt = Date.now()
          const claimedAt = Number(previous.claimedAt) > 0 ? Number(previous.claimedAt) : null
          const normalizedResult = {
            ok: result.ok === true,
            code:
              typeof result?.code === 'string' && result.code.trim()
                ? result.code.trim().slice(0, 80)
                : result.ok === true
                  ? 'OK'
                  : 'COMMAND_FAILED',
            message: result?.message ? String(result.message).slice(0, 500) : '',
            data: result?.data ?? null
          }
          store.commands[commandIndex] = {
            ...previous,
            status: normalizedResult.ok ? 'completed' : 'failed',
            completedAt,
            completedBy: clientId,
            dispatchLatencyMs:
              claimedAt && Number(previous.createdAt) > 0
                ? Math.max(0, claimedAt - Number(previous.createdAt))
                : null,
            executionLatencyMs: claimedAt ? Math.max(0, completedAt - claimedAt) : null,
            claimedBy: previous.claimedBy || clientId,
            result: normalizedResult
          }
          writeAgentCommandStore(store)

          res.json({
            ok: true,
            id: commandId,
            status: store.commands[commandIndex].status,
            completedAt
          })
        } catch (error) {
          if (error?.message === 'payload-too-large') {
            res.status(413).json({ ok: false, message: 'Result payload too large' })
            return
          }
          res.status(400).json({ ok: false, message: 'Invalid result payload' })
        }
      })

      app.get('/__shared-api/agent/command/history', (req, res) => {
        const status = String(req.query?.status || '')
          .trim()
          .toLowerCase()
        if (status && !AGENT_STATUSES.has(status)) {
          res.status(400).json({ ok: false, message: 'Invalid status query' })
          return
        }

        const type = normalizeAgentType(req.query?.type)
        if (type && !ALLOWED_AGENT_COMMAND_TYPES.has(type)) {
          res.status(400).json({ ok: false, message: 'Invalid type query' })
          return
        }

        const limit = normalizeHistoryLimit(req.query?.limit)
        const includeStats = normalizeBooleanQuery(req.query?.includeStats)
        const store = readAgentCommandStore()
        const history = buildCommandHistory(store, { limit, status, type, includeStats })

        res.json({
          ok: true,
          items: history.items,
          summary: history.summary,
          query: {
            limit,
            status: status || null,
            type: type || null,
            includeStats
          }
        })
      })

      return middlewares
    }
  }
})
