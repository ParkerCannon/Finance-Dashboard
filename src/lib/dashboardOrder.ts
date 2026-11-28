import type { SavingsGoal } from '../types/finance'
import { savingsAllocationId } from './calculations'

export const EMERGENCY_FUND_GOAL_ID = 'emergency-fund'

export function orderedSavingsIds(
  savingsGoals: SavingsGoal[],
  allocationOrder: string[],
): string[] {
  return [...savingsGoals].sort((a, b) => {
    const aIndex = allocationOrder.indexOf(savingsAllocationId(a.id))
    const bIndex = allocationOrder.indexOf(savingsAllocationId(b.id))
    return (
      (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) -
        (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex) ||
      a.sortOrder - b.sortOrder ||
      a.id.localeCompare(b.id)
    )
  }).map((goal) => savingsAllocationId(goal.id))
}

export function normalizeDashboardGoalOrder(
  value: unknown,
  savingsGoals: SavingsGoal[],
  allocationOrder: string[],
): string[] {
  const validIds = new Set([
    ...orderedSavingsIds(savingsGoals, allocationOrder),
    EMERGENCY_FUND_GOAL_ID,
  ])
  const seen = new Set<string>()
  const normalized: string[] = []

  if (Array.isArray(value)) {
    for (const entry of value) {
      if (typeof entry === 'string' && validIds.has(entry) && !seen.has(entry)) {
        seen.add(entry)
        normalized.push(entry)
      }
    }
  }

  for (const entry of validIds) {
    if (!seen.has(entry)) normalized.push(entry)
  }
  return normalized
}

export function dashboardOrderForSavings(
  currentOrder: string[],
  savingsIds: string[],
): string[] {
  const emergencyIndex = currentOrder.indexOf(EMERGENCY_FUND_GOAL_ID)
  const next = savingsIds.filter((id) => id !== EMERGENCY_FUND_GOAL_ID)
  const insertAt =
    emergencyIndex < 0 ? next.length : Math.min(emergencyIndex, next.length)
  next.splice(insertAt, 0, EMERGENCY_FUND_GOAL_ID)
  return next
}
