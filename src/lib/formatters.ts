export const DEFAULT_PRIMARY_CURRENCY = 'USD'

const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
})

const currencyFormatterCache = new Map<string, Intl.NumberFormat>()
let activeCurrency = DEFAULT_PRIMARY_CURRENCY

export function normalizeCurrencyCode(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_PRIMARY_CURRENCY
  const code = value.trim().toUpperCase()
  return /^[A-Z]{3}$/.test(code) ? code : DEFAULT_PRIMARY_CURRENCY
}

export function setDisplayCurrency(value: unknown): void {
  activeCurrency = normalizeCurrencyCode(value)
}

function formatWithCurrency(value: number, currency: string, maximumFractionDigits: number): string {
  const safeValue = Number.isFinite(value) ? value : 0
  const code = normalizeCurrencyCode(currency)
  const key = `${code}:${maximumFractionDigits}`
  let formatter = currencyFormatterCache.get(key)

  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
        maximumFractionDigits,
      })
      currencyFormatterCache.set(key, formatter)
    } catch {
      return `${code} ${numberFormatter.format(safeValue)}`
    }
  }

  return formatter.format(safeValue)
}

export function formatCurrency(value: number): string {
  return formatWithCurrency(value, activeCurrency, 2)
}

export function formatWholeCurrency(value: number): string {
  return formatWithCurrency(value, activeCurrency, 0)
}

export function formatCurrencyIn(value: number, currency: string): string {
  return formatWithCurrency(value, currency, 2)
}

export function activeCurrencyPrefix(): string {
  const formatted = formatWithCurrency(1, activeCurrency, 0)
  const symbol = formatted.replace(/[\d.,\s\u00a0]+/g, '').trim()
  return symbol || activeCurrency
}

export function formatNumber(value: number): string {
  return numberFormatter.format(Number.isFinite(value) ? value : 0)
}

export function formatPercent(value: number, maximumFractionDigits = 1): string {
  return `${new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value)}%`
}

export function formatDate(value: string): string {
  if (!value) return '—'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function id(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}
