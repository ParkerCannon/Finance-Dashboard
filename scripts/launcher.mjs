import { execFileSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'

const scriptDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(scriptDir, '..')
const distIndexPath = join(projectRoot, 'dist', 'index.html')
const flags = new Set(process.argv.slice(2))
const forceRebuild = flags.has('--rebuild') || flags.has('-r')
const noBrowser = flags.has('--no-browser')

let server = null
let stopping = false

function readPort(name, rawValue, fallback) {
  if (rawValue === undefined || rawValue === '') return fallback
  if (!/^\d+$/.test(rawValue)) {
    throw new Error(`${name} must be an integer between 1 and 65535.`)
  }

  const port = Number(rawValue)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535.`)
  }
  return port
}

function readHost(rawValue) {
  return rawValue?.trim() || '127.0.0.1'
}

const host = readHost(process.env.HOST)
const apiPort = readPort('API_PORT', process.env.API_PORT ?? process.env.PORT, 4173)
const browserHost = host === '0.0.0.0' || host === '::' ? '127.0.0.1' : host
const url = `http://${browserHost}:${apiPort}`

function npmInvocation(args) {
  const label = ['npm', ...args].join(' ')
  const fromEnvironment = process.env.npm_execpath
  if (fromEnvironment && existsSync(fromEnvironment)) {
    return { command: process.execPath, args: [fromEnvironment, ...args], label }
  }

  const alongsideNode = join(
    dirname(process.execPath),
    'node_modules',
    'npm',
    'bin',
    'npm-cli.js',
  )
  if (existsSync(alongsideNode)) {
    return { command: process.execPath, args: [alongsideNode, ...args], label }
  }

  if (process.platform === 'win32') {
    const commandLine = ['npm.cmd', ...args].join(' ')
    return {
      command: process.env.ComSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', commandLine],
      label: commandLine,
    }
  }

  return { command: 'npm', args, label }
}

function runCommand(command, args, label) {
  console.log(`$ ${label}`)
  return new Promise((resolveCommand, rejectCommand) => {
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: 'inherit',
    })

    child.on('error', (error) => rejectCommand(error))
    child.on('close', (code) => {
      if (code === 0) {
        resolveCommand()
      } else {
        rejectCommand(new Error(`Command exited with code ${code}.`))
      }
    })
  })
}

function normalizePath(value) {
  const normalized = resolve(String(value))
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized
}

async function getRunningServerInfo() {
  try {
    const response = await fetch(`${url}/api/version`, {
      signal: AbortSignal.timeout(1500),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

async function isServerReady() {
  return Boolean(await getRunningServerInfo())
}

function getListeningPids(port) {
  try {
    if (process.platform === 'win32') {
      const output = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess`,
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
      )
      return [...new Set(output.split(/\r?\n/).map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0))]
    }

    const output = execFileSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return [...new Set(output.split(/\r?\n/).map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value > 0))]
  } catch {
    return []
  }
}

function stopListeningPid(pid) {
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      process.kill(pid, 'SIGTERM')
    }
    return true
  } catch {
    return false
  }
}

async function confirmStopOtherServer({ port, pids, runningRoot }) {
  const detail = [
    `A Finance ThinkDash server from another folder is already using port ${port}.`,
    runningRoot ? `Running server folder: ${runningRoot}` : 'Running server folder: unavailable (older server version)',
    `This launcher folder: ${projectRoot}`,
    '',
    `Stop process(es) ${pids.join(', ')} on port ${port} and continue?`,
  ].join('\n')

  if (process.platform === 'win32') {
    try {
      const text = detail.replace(/'/g, "''")
      const output = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `Add-Type -AssemblyName System.Windows.Forms; $r = [System.Windows.Forms.MessageBox]::Show('${text}', 'Finance ThinkDash', 'YesNo', 'Warning'); Write-Output $r`,
        ],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
      )
      return output.trim() === 'Yes'
    } catch {
      // Fall back to console prompt below.
    }
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) return false
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const answer = (await rl.question(`Stop process(es) ${pids.join(', ')} on port ${port} and continue? [y/N] `))
      .trim()
      .toLowerCase()
    return answer === 'y' || answer === 'yes'
  } finally {
    rl.close()
  }
}

function openDetached(command, args, onError) {
  const child = spawn(command, args, {
    cwd: projectRoot,
    detached: true,
    stdio: 'ignore',
  })
  child.once('error', (error) => {
    if (onError) onError(error)
  })
  child.unref()
}

function openBrowser() {
  const printUrl = () => console.log(`If the browser did not open, visit ${url}`)

  if (noBrowser) {
    console.log(`Browser opening skipped. Visit ${url}`)
    return
  }

  if (process.env.BROWSER) {
    openDetached(process.env.BROWSER, [url], printUrl)
    return
  }

  if (process.platform === 'win32') {
    openDetached('explorer.exe', [url], () => {
      console.log('explorer.exe could not open the browser; trying rundll32...')
      openDetached('rundll32.exe', ['url.dll,FileProtocolHandler', url], printUrl)
    })
    return
  }

  if (process.platform === 'darwin') {
    openDetached('open', [url], printUrl)
    return
  }

  openDetached('xdg-open', [url], printUrl)
}

function startServer() {
  console.log('$ node --import tsx server/index.ts')
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    cwd: projectRoot,
    stdio: 'inherit',
  })

  child.on('error', (error) => {
    console.error(`Server failed to start: ${error.message}`)
  })
  return child
}

async function waitForServer() {
  const deadline = Date.now() + 30000

  while (Date.now() < deadline) {
    if (server && server.exitCode !== null) {
      throw new Error(`Server exited before becoming ready with code ${server.exitCode}.`)
    }
    if (await isServerReady()) return
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 250))
  }

  throw new Error(`Timed out waiting for ${url}.`)
}

function stopServer() {
  if (stopping) return
  stopping = true
  console.log('\nStopping Finance ThinkDash...')

  if (server && server.exitCode === null) {
    server.kill()
  } else {
    process.exit(0)
  }
}

process.on('SIGINT', stopServer)
process.on('SIGTERM', stopServer)

async function main() {
  console.log('Finance ThinkDash launcher')

  const running = await getRunningServerInfo()
  if (running) {
    const runningRoot = typeof running.projectRoot === 'string' ? running.projectRoot : ''
    if (runningRoot && normalizePath(runningRoot) === normalizePath(projectRoot)) {
      console.log(`Server already running at ${url}`)
      openBrowser()
      return
    }

    console.error(`A Finance ThinkDash server is already running at ${url}, but it belongs to a different folder.`)
    if (runningRoot) {
      console.error(`Running server folder: ${runningRoot}`)
    } else {
      console.error('Running server folder: unavailable (older server version)')
    }
    console.error(`This launcher folder:   ${projectRoot}`)

    const pids = getListeningPids(apiPort)
    let stopped = false
    if (pids.length > 0) {
      console.error(`Listening process(es) on port ${apiPort}: ${pids.join(', ')}`)
      const confirmed = await confirmStopOtherServer({ port: apiPort, pids, runningRoot })
      if (confirmed) {
        const results = pids.map((pid) => ({ pid, ok: stopListeningPid(pid) }))
        const failed = results.filter((result) => !result.ok)
        if (failed.length > 0) {
          console.error(`Could not stop process(es): ${failed.map((result) => result.pid).join(', ')}`)
        } else {
          const deadline = Date.now() + 5000
          while (Date.now() < deadline) {
            if (!(await getRunningServerInfo())) {
              stopped = true
              break
            }
            await new Promise((resolveDelay) => setTimeout(resolveDelay, 250))
          }
          if (!stopped) console.error('The server is still responding after the stop request.')
        }
      }
    } else {
      console.error(`Could not identify a listening process on port ${apiPort}.`)
    }

    if (!stopped) {
      console.error('Stop the other Finance ThinkDash server and run this launcher again.')
      console.error('If needed, close the old terminal/window serving that folder or change API_PORT/HOST.')
      throw new Error('Port is already in use by another Finance ThinkDash server.')
    }

    console.log('Stopped the other server. Continuing startup...')
  }

  const nodeModulesPath = join(projectRoot, 'node_modules')
  const tscBin = join(nodeModulesPath, '.bin', process.platform === 'win32' ? 'tsc.cmd' : 'tsc')
  if (!existsSync(nodeModulesPath) || !existsSync(tscBin)) {
    console.log('Dependencies not found. Installing...')
    const hasLockfile = existsSync(join(projectRoot, 'package-lock.json'))
    const install = npmInvocation(
      hasLockfile ? ['ci', '--no-audit', '--no-fund'] : ['install', '--no-audit', '--no-fund'],
    )
    await runCommand(install.command, install.args, install.label)
  }

  if (forceRebuild || !existsSync(distIndexPath)) {
    console.log(forceRebuild ? 'Rebuilding the app...' : 'Build not found. Building the app...')
    const build = npmInvocation(['run', 'build'])
    await runCommand(build.command, build.args, build.label)
  }

  server = startServer()
  await waitForServer()

  console.log(`Finance ThinkDash is running at ${url}`)
  openBrowser()

  await new Promise((resolveExit) => {
    if (server.exitCode !== null) {
      resolveExit(server.exitCode)
      return
    }
    server.on('exit', (code) => {
      if (!stopping) {
        console.log(`Server stopped${code ? ` with code ${code}` : ''}.`)
      }
      resolveExit(code ?? 0)
    })
  })
}

main().catch((error) => {
  console.error(`Launcher failed: ${error instanceof Error ? error.message : String(error)}`)
  if (server && server.exitCode === null) server.kill()
  process.exitCode = 1
})
