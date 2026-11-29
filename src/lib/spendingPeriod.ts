export type SpendingPeriod = 'monthly' | 'annual'

export const MONTHS_PER_YEAR = 12

export function scaleToPeriod(monthlyValue: number, period: SpendingPeriod): number {
  return period === 'annual' ? monthlyValue * MONTHS_PER_YEAR : monthlyValue
}

export function periodUnitLabel(period: SpendingPeriod): string {
  return period === 'annual' ? '/yr' : '/mo'
}

export function periodWord(period: SpendingPeriod): string {
  return period === 'annual' ? 'year' : 'month'
}

export function periodLabel(period: SpendingPeriod): string {
  return period === 'annual' ? 'Annual' : 'Monthly'
}
