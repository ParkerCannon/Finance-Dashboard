import { describe, expect, it } from 'vitest'
import {
  formatNumericValue,
  normalizeNumericInput,
  parseDateInput,
  parseNumericInput,
  stripTypedAffixes,
} from '../lib/inputParsing'

describe('numeric input parsing', () => {
  it('allows empty and intermediate typing states', () => {
    expect(parseNumericInput('')).toBeNull()
    expect(parseNumericInput('-')).toBeNull()
    expect(parseNumericInput('.')).toBeNull()
    expect(parseNumericInput('-.')).toBeNull()
    expect(parseNumericInput('1.')).toBe(1)
    expect(parseNumericInput('0.')).toBe(0)
  })

  it('parses whole numbers, decimals, and comma-separated values', () => {
    expect(parseNumericInput('1200')).toBe(1200)
    expect(parseNumericInput('1200.50')).toBe(1200.5)
    expect(parseNumericInput('1,200.50')).toBe(1200.5)
    expect(parseNumericInput('-42')).toBe(-42)
    expect(parseNumericInput('abc')).toBeNull()
  })

  it('normalizes empty, invalid, and out-of-range values', () => {
    expect(normalizeNumericInput('')).toBe(0)
    expect(normalizeNumericInput('1.')).toBe(1)
    expect(normalizeNumericInput('12.5', { min: 0, max: 10 })).toBe(10)
    expect(normalizeNumericInput('-5', { min: 0 })).toBe(0)
    expect(normalizeNumericInput('abc', { fallback: 6 })).toBe(6)
  })

  it('formats numeric values without trailing zeros', () => {
    expect(formatNumericValue(0)).toBe('0')
    expect(formatNumericValue(12.5)).toBe('12.5')
    expect(formatNumericValue(1199.1)).toBe('1199.1')
  })

  it('strips typed prefix and suffix symbols from plain values', () => {
    expect(stripTypedAffixes('$1,200.50', '$')).toBe('1,200.50')
    expect(stripTypedAffixes('50%', undefined, '%')).toBe('50')
    expect(stripTypedAffixes(' $50 ', '$')).toBe('50')
    expect(stripTypedAffixes('12%+5%', undefined, '%')).toBe('12%+5%')
    expect(stripTypedAffixes('abc%', undefined, '%')).toBe('abc%')
  })
})

describe('date input parsing', () => {
  it('accepts ISO dates with one- or two-digit month and day', () => {
    expect(parseDateInput('2026-11-27')).toBe('2026-11-27')
    expect(parseDateInput('2026-1-2')).toBe('2026-01-02')
  })

  it('accepts US-style dates', () => {
    expect(parseDateInput('11/27/2026')).toBe('2026-11-27')
    expect(parseDateInput('1/2/2026')).toBe('2026-01-02')
  })

  it('rejects invalid calendar dates and formats', () => {
    expect(parseDateInput('2/30/2026')).toBeNull()
    expect(parseDateInput('2026-13-01')).toBeNull()
    expect(parseDateInput('2026-00-10')).toBeNull()
    expect(parseDateInput('11-27-2026')).toBeNull()
    expect(parseDateInput('')).toBeNull()
  })
})
