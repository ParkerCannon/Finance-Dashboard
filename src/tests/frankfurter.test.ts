import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  fetchCurrencies,
  fetchRate,
  filterFiatCurrencies,
  FRANKFURTER_BASE_URL,
} from '../lib/frankfurter'

function jsonResponse(payload: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Frankfurter client', () => {
  it('filters to active fiat currencies', () => {
    const values = [
      { iso_code: 'USD', name: 'US Dollar', symbol: '$', type: 'currency' },
      { iso_code: 'EUR', name: 'Euro', symbol: '€', type: 'currency', end_date: null },
      { iso_code: 'BTC', name: 'Bitcoin', symbol: 'BTC', type: 'crypto' },
      { iso_code: 'ZZZ', name: 'Retired', symbol: '', type: 'currency', end_date: '2020-01-01' },
    ]

    expect(filterFiatCurrencies(values).map((currency) => currency.iso_code)).toEqual([
      'USD',
      'EUR',
    ])
  })

  it('fetches currencies from the v2 endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse([
        { iso_code: 'USD', name: 'US Dollar', symbol: '$', type: 'currency' },
        { iso_code: 'EUR', name: 'Euro', symbol: '€', type: 'currency' },
      ]),
    )
    vi.stubGlobal('fetch', fetchMock)

    const currencies = await fetchCurrencies()

    expect(currencies.map((currency) => currency.iso_code)).toEqual(['USD', 'EUR'])
    expect(fetchMock).toHaveBeenCalledWith(
      `${FRANKFURTER_BASE_URL}/currencies`,
      expect.anything(),
    )
  })

  it('fetches and validates a rate', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ date: '2026-11-28', base: 'EUR', quote: 'USD', rate: 1.0969 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const rate = await fetchRate('eur', 'usd')

    expect(rate).toEqual({ date: '2026-11-28', base: 'EUR', quote: 'USD', rate: 1.0969 })
    expect(fetchMock).toHaveBeenCalledWith(
      `${FRANKFURTER_BASE_URL}/rate/eur/usd`,
      expect.anything(),
    )
  })

  it('uses a local rate of one for the same currency', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const rate = await fetchRate('USD', 'usd')

    expect(rate.base).toBe('USD')
    expect(rate.quote).toBe('USD')
    expect(rate.rate).toBe(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects invalid rate payloads', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ rate: 'not-a-rate' })))

    await expect(fetchRate('USD', 'EUR')).rejects.toThrow('invalid rate response')
  })
})
