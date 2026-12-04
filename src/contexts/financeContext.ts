import { createContext } from 'react'
import type { FrankfurterRate } from '../lib/frankfurter'
import type {
  AllocationRequestUpdate,
  BudgetConstraintsSettings,
  Category,
  CompoundInterestInputs,
  EmergencyFundSettings,
  Expense,
  FinanceData,
  FixedEmergencyExpense,
  HourlyIncomeInputs,
  IncomeData,
  SavingsGoalInputs,
} from '../types/finance'

export interface FinanceContextValue {
  data: FinanceData
  changePrimaryCurrency: (value: string) => Promise<FrankfurterRate | null>
  setIncome: (value: Partial<IncomeData>) => void
  setEmergencyFund: (value: Partial<EmergencyFundSettings>) => void
  addFixedEmergencyExpense: (value: Omit<FixedEmergencyExpense, 'id'>) => void
  updateFixedEmergencyExpense: (id: string, value: Partial<FixedEmergencyExpense>) => void
  deleteFixedEmergencyExpense: (id: string) => void
  addCategory: (value: Omit<Category, 'id' | 'sortOrder'>) => void
  updateCategory: (id: string, value: Partial<Category>) => void
  deleteCategory: (
    id: string,
    mode: 'delete-expenses' | 'reassign',
    reassignToId?: string,
  ) => void
  moveCategory: (id: string, direction: -1 | 1) => void
  reorderCategory: (id: string, targetIndex: number) => void
  addExpense: (value: Omit<Expense, 'id'>) => void
  updateExpense: (id: string, value: Partial<Expense>) => void
  deleteExpense: (id: string) => void
  replaceAll: (value: FinanceData) => void
  resetAll: () => void
  applyHourlyIncome: (annualIncome: number, monthlyTakeHome: number) => void
  setLoanCalculator: (value: Partial<FinanceData['calculators']['loan']>) => void
  setMortgageCalculator: (value: Partial<FinanceData['calculators']['mortgage']>) => void
  setCompoundInterestInputs: (value: Partial<CompoundInterestInputs>) => void
  setHourlyIncomeInputs: (value: Partial<HourlyIncomeInputs>) => void
  setBudgetConstraints: (value: Partial<BudgetConstraintsSettings>) => void
  reorderCalculator: (id: string, targetIndex: number) => void
  setAllocationRequest: (update: AllocationRequestUpdate) => void
  setAllocationColor: (allocationId: string, color: string | null) => void
  moveAllocationPriority: (id: string, direction: -1 | 1) => void
  reorderAllocationPriority: (id: string, targetIndex: number) => void
  reorderSavingsAllocation: (id: string, targetIndex: number) => void
  reorderDashboardGoals: (id: string, targetIndex: number) => void
  normalizeAllocations: () => void
  updateSavingsGoal: (id: string, value: Partial<SavingsGoalInputs>) => void
  addSavingsGoal: () => void
  deleteSavingsGoal: (id: string) => void
  moveSavingsGoal: (id: string, direction: -1 | 1) => void
}

export const FinanceContext = createContext<FinanceContextValue | null>(null)
