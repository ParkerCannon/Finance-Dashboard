import express, { type NextFunction, type Request, type Response } from 'express'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { getApiProxyTarget, getRuntimePorts } from '../config/ports.js'
import { checkForUpdate, runUpdate } from './update.js'
import {
  formatAppVersion,
  getCommitDate,
  getLocalCommit,
  getPackageVersion,
  hasLocalChanges,
} from './version.js'

const serverRoot = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(serverRoot, '..')
const distPath = resolve(projectRoot, 'dist')
const { host, apiPort: port } = getRuntimePorts(process.env)
const displayUrl = getApiProxyTarget(process.env)

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '16kb' }))

function originIsLocal(request: Request): boolean {
  const origin = request.header('origin')
  if (!origin) return true
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
}

app.use('/api', (request: Request, response: Response, next: NextFunction) => {
  if (!originIsLocal(request)) {
    response.status(403).json({ error: 'Only local requests are allowed.' })
    return
  }
  if (request.method !== 'GET' && request.header('x-finance-dashboard') !== '1') {
    response.status(403).json({ error: 'Missing app update header.' })
    return
  }
  next()
})

app.get('/api/version', (_request: Request, response: Response) => {
  response.json({
    version: formatAppVersion(getPackageVersion(), getLocalCommit()),
    commit: getLocalCommit().slice(0, 12),
    commitDate: getCommitDate(),
    dirty: hasLocalChanges(),
    projectRoot,
  })
})

app.get('/api/update-check', async (_request: Request, response: Response) => {
  try {
    response.json(await checkForUpdate())
  } catch (error) {
    response.status(500).json({
      error: error instanceof Error ? error.message : 'Could not check for updates.',
    })
  }
})

let updateRunning = false

app.post('/api/update', async (_request: Request, response: Response) => {
  if (updateRunning) {
    response.status(409).json({ error: 'An update is already running.' })
    return
  }

  updateRunning = true
  try {
    response.json(await runUpdate())
  } catch (error) {
    response.status(500).json({
      ok: false,
      message: error instanceof Error ? error.message : 'Update failed.',
      output: [],
    })
  } finally {
    updateRunning = false
  }
})

app.use(express.static(distPath))

app.use((request: Request, response: Response, next: NextFunction) => {
  if (request.method !== 'GET' || request.path.startsWith('/api')) {
    next()
    return
  }

  const indexPath = resolve(distPath, 'index.html')
  if (!existsSync(indexPath)) {
    response
      .status(404)
      .type('text/plain')
      .send('Build not found. Run `npm run build`, or use `npm run dev` during development.')
    return
  }

  response.sendFile(indexPath)
})

app.listen(port, host, () => {
  console.log(`Finance ThinkDash update server running at ${displayUrl}`)
})
