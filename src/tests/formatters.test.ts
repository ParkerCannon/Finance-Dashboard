import { afterEach, describe, expect, it } from 'vitest'
import {
  activeCurrencyPrefix,
  formatCurrency,
  formatCurrencyIn,
  formatWholeCurrency,
  setDisplayCurrency,
} from '../lib/formatters'

afterEach(() => {
  setDisplayCurrency('USD')
})

describe('currency formatting', () => {
  it('defaults to USD', () => {
    expect(formatCurrency(1234.5)).toBe('$1,234.50')
    expect(formatWholeCurrency(1234.5)).toBe('$1,235')
    expect(activeCurrencyPrefix()).toBe('$')
  })

  it('uses the active display currency for app-wide labels', () => {
    setDisplayCurrency('eur')

    expect(formatCurrency(1234.5)).toBe('€1,234.50')
    expect(formatWholeCurrency(1234.5)).toBe('€1,235')
    expect(activeCurrencyPrefix()).toBe('€')
  })

  it('formats a specific currency without changing the active one', () => {
    expect(formatCurrencyIn(100, 'GBP')).toBe('£100.00')
    expect(formatCurrency(100)).toBe('$100.00')
  })

  it('falls back for invalid codes', () => {
    setDisplayCurrency('bad-code')

    expect(formatCurrency(100)).toBe('$100.00')
    expect(formatCurrencyIn(100, 'bad-code')).toBe('$100.00')
  })
})
