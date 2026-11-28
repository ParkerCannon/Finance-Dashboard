import { spawn } from 'node:child_process'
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

function runCommand(command: string, args: string[]): Promise<CommandResult> {
  return new Promise((resolve) => {
    const output: string[] = [`$ ${command} ${args.join(' ')}`.trim()]
    const child = spawn(command, args, {
      cwd: projectRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    })

    const append = (chunk: Buffer | string) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (line.length > 0) output.push(line)
      }
    }

    child.stdout.on('data', append)
    child.stderr.on('data', append)
    child.on('error', (error) => {
      output.push(`Command failed to start: ${error.message}`)
      resolve({ ok: false, output })
    })
    child.on('close', (code) => {
      output.push(code === 0 ? '✓ Step complete' : `✗ Step failed with exit code ${code}`)
      resolve({ ok: code === 0, output })
    })
  })
}

function npmCommand(): string {
  return process.platform === 'win32' ? 'npm.cmd' : 'npm'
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
  const steps: Array<[string, string[]]> = [
    ['git', ['pull', '--ff-only', 'origin', 'main']],
    [npmCommand(), ['ci']],
    [npmCommand(), ['run', 'build']],
  ]

  for (const [command, args] of steps) {
    const result = await runCommand(command, args)
    output.push(...result.output)
    if (!result.ok) {
      output.push('Update stopped. Your browser-stored financial data was not changed.')
      return { ok: false, message: 'Update failed. Review the output below.', output }
    }
  }

  output.push('Update complete. The app will reload.')
  return { ok: true, message: 'Update complete. Reloading…', output }
}
