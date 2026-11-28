import { useMemo } from 'react'
import { useFinance } from './useFinance'
import { useMonthlyBudget } from './useMonthlyBudget'
import { buildBudgetAllocationRequests, resolveBudgetAllocations } from '../lib/calculations'

export function useBudgetAllocation() {
  const { data } = useFinance()
  const budget = useMonthlyBudget()

  return useMemo(() => {
    const requests = buildBudgetAllocationRequests(data, budget)
    return resolveBudgetAllocations(
      requests,
      budget.remainingIncome,
      data.calculators.budgetConstraints.enabled,
    )
  }, [data, budget])
}
