import { normalizeCurrencyCode } from './formatters'

export const FRANKFURTER_BASE_URL = 'https://api.frankfurter.dev/v2'

export interface FrankfurterCurrency {
  iso_code: string
  name: string
  symbol: string
  type: string
  end_date?: string | null
}

export interface FrankfurterRate {
  date: string
  base: string
  quote: string
  rate: number
}

export const FALLBACK_FIAT_CURRENCIES: FrankfurterCurrency[] = [
  { iso_code: 'USD', name: 'US Dollar', symbol: '$', type: 'currency' },
  { iso_code: 'EUR', name: 'Euro', symbol: '€', type: 'currency' },
  { iso_code: 'GBP', name: 'British Pound', symbol: '£', type: 'currency' },
  { iso_code: 'JPY', name: 'Japanese Yen', symbol: '¥', type: 'currency' },
  { iso_code: 'CAD', name: 'Canadian Dollar', symbol: 'CA$', type: 'currency' },
  { iso_code: 'AUD', name: 'Australian Dollar', symbol: 'A$', type: 'currency' },
  { iso_code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', type: 'currency' },
  { iso_code: 'CNY', name: 'Chinese Yuan', symbol: 'CN¥', type: 'currency' },
  { iso_code: 'INR', name: 'Indian Rupee', symbol: '₹', type: 'currency' },
  { iso_code: 'MXN', name: 'Mexican Peso', symbol: 'Mex$', type: 'currency' },
  { iso_code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', type: 'currency' },
  { iso_code: 'SEK', name: 'Swedish Krona', symbol: 'kr', type: 'currency' },
]

let cachedCurrencies: FrankfurterCurrency[] | null = null

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Frankfurter request failed with status ${response.status}.`)
  }
  return (await response.json()) as T
}

function isActiveFiatCurrency(value: unknown): value is FrankfurterCurrency {
  if (!value || typeof value !== 'object') return false
  const currency = value as Partial<FrankfurterCurrency>
  return (
    typeof currency.iso_code === 'string' &&
    /^[A-Z]{3}$/.test(currency.iso_code) &&
    currency.type === 'currency' &&
    !currency.end_date &&
    typeof currency.name === 'string'
  )
}

export function filterFiatCurrencies(values: unknown): FrankfurterCurrency[] {
  if (!Array.isArray(values)) return []
  return values.filter(isActiveFiatCurrency)
}

export async function fetchCurrencies(signal?: AbortSignal): Promise<FrankfurterCurrency[]> {
  if (cachedCurrencies) return cachedCurrencies

  const values = await fetchJson<unknown>(`${FRANKFURTER_BASE_URL}/currencies`, signal)
  const currencies = filterFiatCurrencies(values)
  if (currencies.length === 0) {
    throw new Error('Frankfurter returned no fiat currencies.')
  }

  cachedCurrencies = currencies
  return currencies
}

function today(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export async function fetchRate(
  base: string,
  quote: string,
  signal?: AbortSignal,
): Promise<FrankfurterRate> {
  const from = normalizeCurrencyCode(base)
  const to = normalizeCurrencyCode(quote)

  if (from === to) {
    return { date: today(), base: from, quote: to, rate: 1 }
  }

  const payload = await fetchJson<unknown>(
    `${FRANKFURTER_BASE_URL}/rate/${encodeURIComponent(from.toLowerCase())}/${encodeURIComponent(to.toLowerCase())}`,
    signal,
  )

  if (!payload || typeof payload !== 'object') {
    throw new Error('Frankfurter returned an invalid rate response.')
  }

  const raw = payload as Partial<FrankfurterRate>
  const rate = typeof raw.rate === 'number' ? raw.rate : Number(raw.rate)
  if (
    typeof raw.date !== 'string' ||
    !Number.isFinite(rate) ||
    rate <= 0 ||
    normalizeCurrencyCode(raw.base) !== from ||
    normalizeCurrencyCode(raw.quote) !== to
  ) {
    throw new Error('Frankfurter returned an invalid rate response.')
  }

  return { date: raw.date, base: from, quote: to, rate }
}
