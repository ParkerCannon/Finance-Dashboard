export const CALCULATOR_IDS = [
  'mortgage',
  'loan',
  'discretionary-savings',
  'compound-interest',
  'hourly-income',
] as const

export type CalculatorId = (typeof CALCULATOR_IDS)[number]

export const CALCULATOR_ROUTES: Record<CalculatorId, string> = {
  mortgage: '/calculators/mortgage',
  loan: '/calculators/loan',
  'discretionary-savings': '/calculators/discretionary-savings',
  'compound-interest': '/calculators/compound-interest',
  'hourly-income': '/calculators/hourly-income',
}

export const DEFAULT_CALCULATOR_ORDER: string[] = [...CALCULATOR_IDS]

export function normalizeCalculatorOrder(value: unknown): string[] {
  const seen = new Set<string>()
  const normalized: string[] = []

  if (Array.isArray(value)) {
    for (const entry of value) {
      if (
        typeof entry === 'string' &&
        (CALCULATOR_IDS as readonly string[]).includes(entry) &&
        !seen.has(entry)
      ) {
        seen.add(entry)
        normalized.push(entry)
      }
    }
  }

  for (const entry of DEFAULT_CALCULATOR_ORDER) {
    if (!seen.has(entry)) normalized.push(entry)
  }
  return normalized
}
