import { describe, expect, it } from 'vitest'
import {
  MONTHS_PER_YEAR,
  periodUnitLabel,
  periodWord,
  scaleToPeriod,
} from '../lib/spendingPeriod'

describe('spending periods', () => {
  it('leaves monthly amounts unchanged', () => {
    expect(scaleToPeriod(123.45, 'monthly')).toBe(123.45)
    expect(periodUnitLabel('monthly')).toBe('/mo')
    expect(periodWord('monthly')).toBe('month')
  })

  it('annualizes monthly amounts by twelve', () => {
    expect(scaleToPeriod(100, 'annual')).toBe(100 * MONTHS_PER_YEAR)
    expect(scaleToPeriod(123.45, 'annual')).toBeCloseTo(1481.4, 2)
    expect(periodUnitLabel('annual')).toBe('/yr')
    expect(periodWord('annual')).toBe('year')
  })
})
