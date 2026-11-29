import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, {
      cwd: projectRoot,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch {
    return null
  }
}

export function formatAppVersion(packageVersion: string, commit: string): string {
  const safeVersion = packageVersion || 'unknown'
  const shortCommit = commit === 'unavailable' ? '' : commit.slice(0, 7)
  return shortCommit ? `${safeVersion} (${shortCommit})` : safeVersion
}

export function getPackageVersion(): string {
  try {
    const packageJson = JSON.parse(readFileSync(resolve(projectRoot, 'package.json'), 'utf8')) as {
      version?: string
    }
    return packageJson.version ?? 'unknown'
  } catch {
    return 'unknown'
  }
}

export function getLocalCommit(): string {
  return git(['rev-parse', 'HEAD']) ?? 'unavailable'
}

export function getCommitDate(): string {
  return git(['show', '-s', '--format=%cI', 'HEAD']) ?? 'unavailable'
}

export function hasLocalChanges(): boolean {
  return (git(['status', '--porcelain']) ?? '').length > 0
}

export function getRemoteCommit(): string | null {
  const output = git(['ls-remote', 'origin', 'refs/heads/main'])
  if (!output) return null
  return output.split('\n')[0]?.split('\t')[0] ?? null
}
