import { describe, expect, it } from 'vitest'
import {
  evaluateDateMathExpression,
  evaluateMathExpression,
  looksLikeMathExpression,
} from '../lib/mathExpression'

describe('evaluateMathExpression', () => {
  it('evaluates basic expressions with keyboard-friendly operators', () => {
    expect(evaluateMathExpression('100+50')).toBe(150)
    expect(evaluateMathExpression('100-50')).toBe(50)
    expect(evaluateMathExpression('6*7')).toBe(42)
    expect(evaluateMathExpression('9/2')).toBe(4.5)
    expect(evaluateMathExpression('-5+10')).toBe(5)
  })

  it('supports parentheses, commas, currency, percent, and exponents', () => {
    expect(evaluateMathExpression('(100+50)*2')).toBe(300)
    expect(evaluateMathExpression('1,200/2')).toBe(600)
    expect(evaluateMathExpression('$100+$50')).toBe(150)
    expect(evaluateMathExpression('50%')).toBe(0.5)
    expect(evaluateMathExpression('2^3')).toBe(8)
  })

  it('leaves non-math and incomplete input unchanged', () => {
    expect(evaluateMathExpression('')).toBeNull()
    expect(evaluateMathExpression('Car repair')).toBeNull()
    expect(evaluateMathExpression('100+')).toBeNull()
    expect(evaluateMathExpression('(100+50')).toBeNull()
    expect(evaluateMathExpression('1/0')).toBeNull()
    expect(evaluateMathExpression('2 apples + 3')).toBeNull()
  })

  it('does not treat dates as subtraction', () => {
    expect(evaluateMathExpression('2026-11-28')).toBeNull()
    expect(evaluateMathExpression('11/28/2026')).toBeNull()
  })
})

describe('looksLikeMathExpression', () => {
  it('recognizes complete and incomplete expressions', () => {
    expect(looksLikeMathExpression('100+50')).toBe(true)
    expect(looksLikeMathExpression('100+')).toBe(true)
    expect(looksLikeMathExpression('(100+50')).toBe(true)
  })

  it('ignores names, notes, and plain numbers', () => {
    expect(looksLikeMathExpression('Car repair')).toBe(false)
    expect(looksLikeMathExpression('Call 555-1234')).toBe(false)
    expect(looksLikeMathExpression('150')).toBe(false)
  })
})

describe('evaluateDateMathExpression', () => {
  it('normalizes valid dates without evaluating them as math', () => {
    expect(evaluateDateMathExpression('2026-1-2', '2026-11-27')).toBe('2026-01-02')
    expect(evaluateDateMathExpression('11/28/2026', '2026-11-27')).toBe('2026-11-28')
  })

  it('applies day offsets from a typed date', () => {
    expect(evaluateDateMathExpression('2026-11-28+7', '2026-01-01')).toBe('2026-12-05')
    expect(evaluateDateMathExpression('11/28/2026-30', '2026-01-01')).toBe('2026-10-29')
  })

  it('applies expression results as offsets from the current date', () => {
    expect(evaluateDateMathExpression('2*3', '2026-11-27')).toBe('2026-12-03')
    expect(evaluateDateMathExpression('-2', '2026-11-27')).toBe('2026-11-25')
  })

  it('rejects invalid dates and non-integer offsets', () => {
    expect(evaluateDateMathExpression('2026-13-01+5', '2026-11-27')).toBeNull()
    expect(evaluateDateMathExpression('50%', '2026-11-27')).toBeNull()
  })
})
