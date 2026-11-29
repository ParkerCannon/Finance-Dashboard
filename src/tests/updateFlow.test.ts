import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

function readSource(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), 'utf8')
}

describe('update flow guardrails', () => {
  it('keeps update controls in Settings', () => {
    const settings = readSource('src/pages/Settings.tsx')

    expect(settings).toContain('Check for updates')
    expect(settings).toContain('Update from GitHub')
    expect(settings).toContain('/api/update-check')
    expect(settings).toContain('/api/update')
    expect(settings).toContain('fetchVersion')
  })

  it('keeps update endpoints in the local server', () => {
    const server = readSource('server/index.ts')

    expect(server).toContain("/api/version")
    expect(server).toContain("/api/update-check")
    expect(server).toContain("/api/update")
    expect(server).toContain('checkForUpdate')
    expect(server).toContain('runUpdate')
  })

  it('keeps updater safety checks', () => {
    const update = readSource('server/update.ts')

    expect(update).toContain("'pull', '--ff-only', 'origin', 'main'")
    expect(update).toContain(".git")
    expect(update).toContain('Updates require a Git checkout.')
  })
})
