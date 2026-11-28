import { describe, expect, it } from 'vitest'
import { allocationNavigationHref, getParentPath } from '../lib/navigation'

describe('hierarchy navigation', () => {
  it('keeps the dashboard at the root', () => {
    expect(getParentPath('/')).toBe('/')
  })

  it('returns the dashboard for top-level pages', () => {
    expect(getParentPath('/income')).toBe('/')
    expect(getParentPath('/expenses')).toBe('/')
    expect(getParentPath('/emergency-fund')).toBe('/')
    expect(getParentPath('/settings')).toBe('/')
    expect(getParentPath('/fx')).toBe('/')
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

describe('allocation row navigation', () => {
  it('routes payoff claims to their calculators', () => {
    expect(allocationNavigationHref('loan')).toBe('/calculators/loan')
    expect(allocationNavigationHref('mortgage')).toBe('/calculators/mortgage')
  })

  it('routes savings claims to their specific goal', () => {
    expect(allocationNavigationHref('savings:goal-42')).toBe(
      '/calculators/discretionary-savings?goal=goal-42',
    )
  })

  it('encodes goal ids and rejects unknown claims', () => {
    expect(allocationNavigationHref('savings:a b&c')).toBe(
      '/calculators/discretionary-savings?goal=a%20b%26c',
    )
    expect(allocationNavigationHref('savings:')).toBeNull()
    expect(allocationNavigationHref('unknown')).toBeNull()
  })
})
