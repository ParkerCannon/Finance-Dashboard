export interface NumericInputOptions {
  min?: number
  max?: number
  fallback?: number
}

export function parseNumericInput(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, '')
  if (trimmed === '' || trimmed === '-' || trimmed === '.' || trimmed === '-.') return null
  if (!/^-?\d*\.?\d*$/.test(trimmed)) return null

  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

export function stripTypedAffixes(raw: string, prefix?: string, suffix?: string): string {
  let value = raw.trim()

  if (prefix && value.startsWith(prefix)) {
    const withoutPrefix = value.slice(prefix.length).trim()
    if (parseNumericInput(withoutPrefix) !== null) value = withoutPrefix
  }

  if (suffix && value.endsWith(suffix)) {
    const withoutSuffix = value.slice(0, -suffix.length).trim()
    if (parseNumericInput(withoutSuffix) !== null) value = withoutSuffix
  }

  return value
}

export function formatNumericValue(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return String(Number(value.toFixed(6)))
}

export function normalizeNumericInput(raw: string, options: NumericInputOptions = {}): number {
  const { min, max, fallback = 0 } = options
  const parsed = parseNumericInput(raw)
  let value = parsed ?? fallback

  if (min !== undefined && value < min) value = min
  if (max !== undefined && value > max) value = max

  return value
}

function isoFromParts(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function parseDateInput(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed)
  if (isoMatch) {
    return isoFromParts(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]))
  }

  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed)
  if (usMatch) {
    return isoFromParts(Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2]))
  }

  return null
}

export function addDaysToDateInput(raw: string, days: number): string | null {
  if (!Number.isInteger(days)) return null
  const parsed = parseDateInput(raw)
  if (!parsed) return null

  const date = new Date(`${parsed}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return null
  date.setUTCDate(date.getUTCDate() + days)

  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
