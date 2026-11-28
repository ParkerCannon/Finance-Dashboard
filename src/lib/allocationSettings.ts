import type {
  AllocationRequestUpdate,
  BudgetAllocation,
  FinanceData,
  SavingsGoalInputs,
  SurplusInputMode,
} from '../types/finance'
import {
  calculateMonthlyBudget,
  percentOfBase,
  resolveMonthlyContribution,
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

export type SavingsAllocationUnit = 'amount' | 'percent'

export interface SavingsAllocationPair {
  goalId: string
  mode: SurplusInputMode
  amount: number
  percent: number
}

export interface SavingsPairUpdate {
  goalId: string
  patch: Partial<SavingsGoalInputs>
}

export function getSavingsAllocationPair(
  data: FinanceData,
  allocationId: string,
): SavingsAllocationPair | null {
  const goalId = findSavingsGoalId(data, allocationId)
  const goal = goalId
    ? data.calculators.savingsGoals.find((entry) => entry.id === goalId)
    : undefined
  if (!goal) return null

  return {
    goalId: goal.id,
    mode: goal.contributionMode,
    amount: cleanRequestValue(goal.monthlyContribution),
    percent: cleanRequestValue(goal.monthlyContributionPercent),
  }
}

export function createSavingsPairUpdate(
  data: FinanceData,
  allocationId: string,
  unit: SavingsAllocationUnit,
  value: number,
  remainingIncome: number,
): SavingsPairUpdate | null {
  const goalId = findSavingsGoalId(data, allocationId)
  const goal = goalId
    ? data.calculators.savingsGoals.find((entry) => entry.id === goalId)
    : undefined
  if (!goalId || !goal) return null

  const cleanValue = cleanRequestValue(value)
  const amount =
    unit === 'amount' ? cleanValue : roundCurrency(Math.max(0, remainingIncome) * (cleanValue / 100))
  const percent = unit === 'percent' ? cleanValue : cleanRequestValue(percentOfBase(cleanValue, remainingIncome))

  return {
    goalId,
    patch: {
      contributionMode: goal.contributionMode,
      useRemainingIncome: goal.contributionMode === 'percent',
      monthlyContribution: amount,
      monthlyContributionPercent: percent,
    },
  }
}

export function normalizeSavingsAllocations(data: FinanceData): FinanceData {
  const remainingIncome = calculateMonthlyBudget(data).remainingIncome
  return {
    ...data,
    calculators: {
      ...data.calculators,
      savingsGoals: data.calculators.savingsGoals.map((goal) => {
        const contribution = resolveMonthlyContribution(goal, remainingIncome)
        const percent =
          goal.contributionMode === 'percent'
            ? goal.monthlyContributionPercent
            : percentOfBase(contribution, remainingIncome)
        return {
          ...goal,
          monthlyContribution: roundCurrency(contribution),
          monthlyContributionPercent: roundCurrency(Math.max(0, percent)),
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
