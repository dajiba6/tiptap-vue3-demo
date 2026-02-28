const fs = require('fs')
const path = require('path')
const { defineConfig } = require('@vue/cli-service')

const SHARED_DIR = path.resolve(__dirname, '.shared-data')
const SHARED_MEDIA_DIR = path.join(SHARED_DIR, 'media')
const SHARED_DOC_FILE = path.join(SHARED_DIR, 'document.json')
const SHARED_MEDIA_INDEX_FILE = path.join(SHARED_DIR, 'media-index.json')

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

      return middlewares
    }
  }
})
