import { spawn, type ChildProcessByStdio } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { Readable } from 'node:stream'
import { projectRoot, getLocalCommit, getRemoteCommit } from './version.js'

export interface CommandResult {
  ok: boolean
  output: string[]
}

interface UpdateCheckResult {
  upToDate: boolean
  localCommit: string
  remoteCommit: string
}

function runCommand(command: string, args: string[], label = [command, ...args].join(' ')): Promise<CommandResult> {
  return new Promise((resolvePromise) => {
    const output: string[] = [`$ ${label}`.trim()]
    let child: ChildProcessByStdio<null, Readable, Readable>

    try {
      child = spawn(command, args, {
        cwd: projectRoot,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      output.push(`Command failed to start: ${error instanceof Error ? error.message : String(error)}`)
      resolvePromise({ ok: false, output })
      return
    }

    const append = (chunk: Buffer | string) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.length > 0) output.push(line)
      }
    }

    child.stdout.on('data', append)
    child.stderr.on('data', append)
    child.on('error', (error) => {
      output.push(`Command failed to start: ${error.message}`)
      resolvePromise({ ok: false, output })
    })
    child.on('close', (code) => {
      output.push(code === 0 ? '✓ Step complete' : `✗ Step failed with exit code ${code}`)
      resolvePromise({ ok: code === 0, output })
    })
  })
}

interface CommandInvocation {
  command: string
  args: string[]
  label: string
}

function npmInvocation(args: string[]): CommandInvocation {
  const label = ['npm', ...args].join(' ')
  const fromEnvironment = process.env.npm_execpath
  if (fromEnvironment && existsSync(fromEnvironment)) {
    return { command: process.execPath, args: [fromEnvironment, ...args], label }
  }

  const alongsideNode = resolve(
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

function lockfileHash(): string {
  try {
    return createHash('sha256')
      .update(readFileSync(resolve(projectRoot, 'package-lock.json')))
      .digest('hex')
  } catch {
    return ''
  }
}

function failedUpdate(output: string[]) {
  output.push('Update stopped. Your browser-stored financial data was not changed.')
  return { ok: false, message: 'Update failed. Review the output below.', output }
}

export async function checkForUpdate(): Promise<UpdateCheckResult> {
  const localCommit = getLocalCommit()
  const remoteCommit = getRemoteCommit()
  return {
    upToDate: Boolean(remoteCommit) && localCommit === remoteCommit,
    localCommit,
    remoteCommit: remoteCommit ?? 'unavailable',
  }
}

export async function runUpdate(): Promise<{ ok: boolean; message: string; output: string[] }> {
  const output: string[] = []
  const lockBefore = lockfileHash()

  if (!existsSync(resolve(projectRoot, '.git'))) {
    output.push('This install folder is not a Git checkout, so it cannot pull updates from GitHub.')
    output.push('To enable in-app updates, clone the repository from GitHub and run it from that folder.')
    return { ok: false, message: 'Updates require a Git checkout.', output }
  }

  const pull = await runCommand('git', ['pull', '--ff-only', 'origin', 'main'])
  output.push(...pull.output)
  if (!pull.ok) return failedUpdate(output)

  if (lockfileHash() === lockBefore) {
    output.push('$ npm install skipped (dependencies unchanged)')
    output.push('✓ Step complete')
  } else {
    const installCommand = npmInvocation([
      'install',
      '--no-save',
      '--no-audit',
      '--no-fund',
    ])
    const install = await runCommand(
      installCommand.command,
      installCommand.args,
      installCommand.label,
    )
    output.push(...install.output)
    if (!install.ok) return failedUpdate(output)
  }

  const buildCommand = npmInvocation(['run', 'build'])
  const build = await runCommand(buildCommand.command, buildCommand.args, buildCommand.label)
  output.push(...build.output)
  if (!build.ok) return failedUpdate(output)

  output.push('Update complete. The app will reload.')
  return { ok: true, message: 'Update complete. Reloading…', output }
}
