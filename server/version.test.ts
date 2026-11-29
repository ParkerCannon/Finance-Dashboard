import { describe, expect, it } from 'vitest'
import { formatAppVersion } from './version.js'

describe('formatAppVersion', () => {
  it('adds the short commit to the package version', () => {
    expect(formatAppVersion('1.0.0', '0123456789abcdef')).toBe('1.0.0 (0123456)')
  })

  it('falls back to the package version when the commit is unavailable', () => {
    expect(formatAppVersion('1.0.0', 'unavailable')).toBe('1.0.0')
  })

  it('falls back to unknown when the package version is empty', () => {
    expect(formatAppVersion('', 'unavailable')).toBe('unknown')
  })
})
