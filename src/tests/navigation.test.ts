import { describe, expect, it } from 'vitest'
import { getParentPath } from '../lib/navigation'

describe('hierarchy navigation', () => {
  it('keeps the dashboard at the root', () => {
    expect(getParentPath('/')).toBe('/')
  })

  it('returns the dashboard for top-level pages', () => {
    expect(getParentPath('/income')).toBe('/')
    expect(getParentPath('/expenses')).toBe('/')
    expect(getParentPath('/emergency-fund')).toBe('/')
    expect(getParentPath('/settings')).toBe('/')
    expect(getParentPath('/calculators')).toBe('/')
  })

  it('returns the calculators page for nested calculator pages', () => {
    expect(getParentPath('/calculators/mortgage')).toBe('/calculators')
    expect(getParentPath('/calculators/discretionary-savings?goal=1')).toBe('/calculators')
  })

  it('normalizes trailing slashes', () => {
    expect(getParentPath('/calculators/loan/')).toBe('/calculators')
    expect(getParentPath('/income/')).toBe('/')
  })
})
