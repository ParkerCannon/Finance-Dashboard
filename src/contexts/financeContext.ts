import { createContext } from 'react'
import type {
  Category,
  EmergencyFundSettings,
  Expense,
  FinanceData,
  FixedEmergencyExpense,
  IncomeData,
} from '../types/finance'

export interface FinanceContextValue {
  data: FinanceData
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
  addExpense: (value: Omit<Expense, 'id'>) => void
  updateExpense: (id: string, value: Partial<Expense>) => void
  deleteExpense: (id: string) => void
  replaceAll: (value: FinanceData) => void
  resetAll: () => void
  applyHourlyIncome: (annualIncome: number, monthlyTakeHome: number) => void
}

export const FinanceContext = createContext<FinanceContextValue | null>(null)
