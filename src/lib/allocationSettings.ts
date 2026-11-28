import type {
  AllocationRequestUpdate,
  BudgetAllocation,
  FinanceData,
  SurplusInputMode,
} from '../types/finance'
import {
  buildBudgetAllocationRequests,
  calculateMonthlyBudget,
  percentOfBase,
  roundCurrency,
  savingsAllocationId,
  surplusPercentFromAmount,
} from './calculations'
import { formatCurrency, formatPercent } from './formatters'

export interface AllocationEditorValue {
  mode: SurplusInputMode
  value: number
}

export function formatAllocationDetail(item: BudgetAllocation, mode: SurplusInputMode): string {
  if (mode === 'percent') {
    const requestedPercent = formatPercent(item.requestedPercent ?? 0, 2)
    const allocatedPercent = formatPercent(item.effectivePercent ?? 0, 2)
    return `Requested ${requestedPercent} (${formatCurrency(item.requested)}); allocated ${allocatedPercent} (${formatCurrency(item.effective)})`
  }

  return `Requested ${formatCurrency(item.requested)}; allocated ${formatCurrency(item.effective)}`
}

function cleanRequestValue(value: number): number {
  return roundCurrency(Math.max(0, value))
}

function findSavingsGoalId(data: FinanceData, allocationId: string): string | null {
  return (
    data.calculators.savingsGoals.find((goal) => savingsAllocationId(goal.id) === allocationId)?.id ??
    null
  )
}

export function getAllocationEditorValue(
  data: FinanceData,
  item: BudgetAllocation,
  remainingIncome: number,
): AllocationEditorValue {
  if (item.id === 'loan' || item.id === 'mortgage') {
    const calculator =
      item.id === 'loan' ? data.calculators.loan : data.calculators.mortgage
    const mode = calculator.budgetExtraPrincipalMode
    const value =
      calculator.budgetExtraPrincipal ??
      (mode === 'percent'
        ? (item.requestedPercent ?? percentOfBase(item.requested, remainingIncome))
        : item.requested)
    return { mode, value: cleanRequestValue(value) }
  }

  const goalId = findSavingsGoalId(data, item.id)
  const goal = goalId
    ? data.calculators.savingsGoals.find((entry) => entry.id === goalId)
    : undefined
  if (!goal) return { mode: item.kind, value: cleanRequestValue(item.requested) }

  return {
    mode: goal.contributionMode,
    value: cleanRequestValue(
      goal.contributionMode === 'percent' ? goal.monthlyContributionPercent : item.requested,
    ),
  }
}

function normalizePercentShares(shares: number[]): number[] {
  if (shares.length === 0) return []

  const values = shares.map((share) => Math.max(0, share))
  const total = values.reduce((sum, value) => sum + value, 0)
  const next =
    total > 0
      ? values.map((value) => roundCurrency((value / total) * 100))
      : values.map(() => roundCurrency(100 / values.length))

  const residual = roundCurrency(100 - next.reduce((sum, value) => sum + value, 0))
  if (residual !== 0) {
    const largestIndex = next.reduce(
      (largest, value, index) => (value > next[largest] ? index : largest),
      0,
    )
    next[largestIndex] = roundCurrency(next[largestIndex] + residual)
  }
  return next
}

function allocationValueForMode(
  mode: SurplusInputMode,
  percent: number,
  remainingIncome: number,
): number {
  return mode === 'percent' ? percent : roundCurrency(remainingIncome * (percent / 100))
}

export function normalizeAllocationShares(data: FinanceData): FinanceData {
  const budget = calculateMonthlyBudget(data)
  const remainingIncome = budget.remainingIncome
  const requests = buildBudgetAllocationRequests(data, budget)
  if (requests.length === 0) return data

  const normalized = normalizePercentShares(
    requests.map(
      (request) => request.requestedPercent ?? percentOfBase(request.requested, remainingIncome),
    ),
  )
  const percentById = new Map(requests.map((request, index) => [request.id, normalized[index]]))
  const loanPercent = percentById.get('loan')
  const mortgagePercent = percentById.get('mortgage')

  return {
    ...data,
    calculators: {
      ...data.calculators,
      loan:
        loanPercent === undefined
          ? data.calculators.loan
          : {
              ...data.calculators.loan,
              budgetExtraPrincipal: allocationValueForMode(
                data.calculators.loan.budgetExtraPrincipalMode,
                loanPercent,
                remainingIncome,
              ),
            },
      mortgage:
        mortgagePercent === undefined
          ? data.calculators.mortgage
          : {
              ...data.calculators.mortgage,
              budgetExtraPrincipal: allocationValueForMode(
                data.calculators.mortgage.budgetExtraPrincipalMode,
                mortgagePercent,
                remainingIncome,
              ),
            },
      savingsGoals: data.calculators.savingsGoals.map((goal) => {
        const percent = percentById.get(savingsAllocationId(goal.id))
        if (percent === undefined) return goal
        const amount = roundCurrency(remainingIncome * (percent / 100))
        return goal.contributionMode === 'percent'
          ? {
              ...goal,
              monthlyContributionPercent: percent,
              monthlyContribution: amount,
              useRemainingIncome: true,
            }
          : {
              ...goal,
              monthlyContribution: amount,
              monthlyContributionPercent: percent,
              useRemainingIncome: false,
            }
      }),
    },
  }
}

export function createAllocationValueUpdate(
  item: BudgetAllocation,
  mode: SurplusInputMode,
  value: number,
): AllocationRequestUpdate {
  return { allocationId: item.id, mode, value: cleanRequestValue(value) }
}

export function createAllocationModeUpdate(
  data: FinanceData,
  item: BudgetAllocation,
  mode: SurplusInputMode,
  remainingIncome: number,
): AllocationRequestUpdate {
  const hasSuggestedRequest =
    item.id === 'loan'
      ? data.calculators.loan.budgetExtraPrincipal === null
      : item.id === 'mortgage'
        ? data.calculators.mortgage.budgetExtraPrincipal === null
        : false
  if (hasSuggestedRequest) {
    return { allocationId: item.id, mode, value: null }
  }

  return {
    allocationId: item.id,
    mode,
    value:
      mode === 'percent'
        ? surplusPercentFromAmount(remainingIncome, item.requested)
        : cleanRequestValue(item.requested),
  }
}

export function reorderAllocationOrder(
  order: string[],
  allocationId: string,
  targetIndex: number,
): string[] {
  const fromIndex = order.indexOf(allocationId)
  if (fromIndex < 0 || targetIndex < 0 || targetIndex >= order.length) return order
  if (fromIndex === targetIndex) return order

  const next = [...order]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(targetIndex, 0, moved)
  return next
}

export function applyAllocationRequestUpdate(
  data: FinanceData,
  update: AllocationRequestUpdate,
): FinanceData {
  const calculators = data.calculators
  const explicitValue = update.value === null ? undefined : cleanRequestValue(update.value)

  if (update.allocationId === 'loan') {
    return {
      ...data,
      calculators: {
        ...calculators,
        loan: {
          ...calculators.loan,
          budgetExtraPrincipalMode: update.mode,
          ...(explicitValue === undefined ? {} : { budgetExtraPrincipal: explicitValue }),
        },
      },
    }
  }

  if (update.allocationId === 'mortgage') {
    return {
      ...data,
      calculators: {
        ...calculators,
        mortgage: {
          ...calculators.mortgage,
          budgetExtraPrincipalMode: update.mode,
          ...(explicitValue === undefined ? {} : { budgetExtraPrincipal: explicitValue }),
        },
      },
    }
  }

  const goalId = findSavingsGoalId(data, update.allocationId)
  if (!goalId) return data
  const value = explicitValue ?? 0
  const goalPatch =
    update.mode === 'percent'
      ? {
          contributionMode: 'percent' as const,
          useRemainingIncome: true,
          monthlyContributionPercent: value,
        }
      : {
          contributionMode: 'amount' as const,
          useRemainingIncome: false,
          monthlyContribution: value,
        }

  return {
    ...data,
    calculators: {
      ...calculators,
      savingsGoals: calculators.savingsGoals.map((goal) =>
        goal.id === goalId ? { ...goal, ...goalPatch } : goal,
      ),
    },
  }
}
