import { useMemo } from 'react'
import { useFinance } from './useFinance'
import { calculateMonthlyBudget } from '../lib/calculations'

export function useMonthlyBudget() {
  const { data } = useFinance()
  return useMemo(() => calculateMonthlyBudget(data), [data])
}
