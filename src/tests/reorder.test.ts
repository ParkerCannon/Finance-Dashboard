import { describe, expect, it } from 'vitest'
import { normalizeCalculatorOrder } from '../lib/calculatorOrder'
import { replaceSubsetOrder, reorderIds, reorderSubsetOrder } from '../lib/reorder'

describe('generic order helpers', () => {
  it('moves an id to a final index', () => {
    expect(reorderIds(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a'])
    expect(reorderIds(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
  })

  it('ignores invalid moves', () => {
    expect(reorderIds(['a', 'b'], 'a', -1)).toEqual(['a', 'b'])
    expect(reorderIds(['a', 'b'], 'a', 2)).toEqual(['a', 'b'])
    expect(reorderIds(['a', 'b'], 'missing', 0)).toEqual(['a', 'b'])
  })

  it('replaces a subset while leaving other ids in place', () => {
    const order = ['loan', 'savings:a', 'mortgage', 'savings:b']

    expect(
      replaceSubsetOrder(order, ['savings:a', 'savings:b'], ['savings:b', 'savings:a']),
    ).toEqual(['loan', 'savings:b', 'mortgage', 'savings:a'])
  })

  it('reorders only the selected subset of a larger order', () => {
    const order = ['loan', 'savings:a', 'mortgage', 'savings:b']
    const subset = ['savings:a', 'savings:b']

    expect(reorderSubsetOrder(order, subset, 'savings:b', 0)).toEqual([
      'loan',
      'savings:b',
      'mortgage',
      'savings:a',
    ])
    expect(reorderSubsetOrder(order, subset, 'savings:a', 1)).toEqual([
      'loan',
      'savings:b',
      'mortgage',
      'savings:a',
    ])
  })
})

describe('calculator card order', () => {
  it('keeps known ids in saved order and appends missing defaults', () => {
    expect(normalizeCalculatorOrder(['loan', 'hourly-income'])).toEqual([
      'loan',
      'hourly-income',
      'mortgage',
      'discretionary-savings',
      'compound-interest',
    ])
  })

  it('drops unknown ids and duplicates', () => {
    expect(normalizeCalculatorOrder(['loan', 'loan', 'unknown'])).toEqual([
      'loan',
      'mortgage',
      'discretionary-savings',
      'compound-interest',
      'hourly-income',
    ])
  })
})
