import { useEffect, useMemo, useReducer, type ReactNode } from 'react'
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
  SavingsGoal,
  SavingsGoalInputs,
} from '../types/finance'
import {
  applyAllocationRequestUpdate,
  normalizeAllocationShares,
  reorderAllocationOrder,
} from '../lib/allocationSettings'
import { EMERGENCY_FUND_GOAL_ID, savingsAllocationId } from '../lib/calculations'
import { convertFinanceData } from '../lib/currencyConversion'
import { fetchRate } from '../lib/frankfurter'
import { reorderIds, reorderSubsetOrder } from '../lib/reorder'
import { id, normalizeCurrencyCode, setDisplayCurrency } from '../lib/formatters'
import {
  clearStoredData,
  createDefaultData,
  createSavingsGoal,
  loadData,
  normalizeData,
  saveData,
} from '../lib/storage'
import { FinanceContext, type FinanceContextValue } from './financeContext'

type Action =
  | { type: 'convert-currency'; rate: number; currency: string }
  | { type: 'set-income'; value: Partial<IncomeData> }
  | { type: 'set-emergency-fund'; value: Partial<EmergencyFundSettings> }
  | { type: 'add-fixed-emergency-expense'; value: FixedEmergencyExpense }
  | { type: 'update-fixed-emergency-expense'; id: string; value: Partial<FixedEmergencyExpense> }
  | { type: 'delete-fixed-emergency-expense'; id: string }
  | { type: 'add-category'; value: Category }
  | { type: 'update-category'; id: string; value: Partial<Category> }
  | {
      type: 'delete-category'
      id: string
      mode: 'delete-expenses' | 'reassign'
      reassignToId?: string
    }
  | { type: 'move-category'; id: string; direction: -1 | 1 }
  | { type: 'reorder-category'; id: string; targetIndex: number }
  | { type: 'add-expense'; value: Expense }
  | { type: 'update-expense'; id: string; value: Partial<Expense> }
  | { type: 'delete-expense'; id: string }
  | { type: 'replace-all'; value: FinanceData }
  | { type: 'reset' }
  | { type: 'apply-hourly-income'; annualIncome: number; monthlyTakeHome: number }
  | { type: 'set-loan-calculator'; value: Partial<FinanceData['calculators']['loan']> }
  | { type: 'set-mortgage-calculator'; value: Partial<FinanceData['calculators']['mortgage']> }
  | { type: 'set-compound-interest-inputs'; value: Partial<CompoundInterestInputs> }
  | { type: 'set-hourly-income-inputs'; value: Partial<HourlyIncomeInputs> }
  | { type: 'set-budget-constraints'; value: Partial<BudgetConstraintsSettings> }
  | { type: 'reorder-calculator'; id: string; targetIndex: number }
  | { type: 'set-allocation-request'; value: AllocationRequestUpdate }
  | { type: 'set-allocation-color'; allocationId: string; color: string | null }
  | { type: 'move-allocation-priority'; id: string; direction: -1 | 1 }
  | { type: 'reorder-allocation-priority'; id: string; targetIndex: number }
  | { type: 'reorder-savings-allocation'; id: string; targetIndex: number }
  | { type: 'reorder-dashboard-goals'; id: string; targetIndex: number }
  | { type: 'normalize-allocations' }
  | { type: 'update-savings-goal'; id: string; value: Partial<SavingsGoalInputs> }
  | { type: 'add-savings-goal'; value: SavingsGoal }
  | { type: 'delete-savings-goal'; id: string }
  | { type: 'move-savings-goal'; id: string; direction: -1 | 1 }

function reducer(state: FinanceData, action: Action): FinanceData {
  switch (action.type) {
    case 'convert-currency':
      return convertFinanceData(state, action.rate, action.currency)
    case 'set-income':
      return { ...state, income: { ...state.income, ...action.value } }
    case 'set-emergency-fund':
      return { ...state, emergencyFund: { ...state.emergencyFund, ...action.value } }
    case 'add-fixed-emergency-expense':
      return {
        ...state,
        emergencyFund: {
          ...state.emergencyFund,
          fixedExpenses: [...state.emergencyFund.fixedExpenses, action.value],
        },
      }
    case 'update-fixed-emergency-expense':
      return {
        ...state,
        emergencyFund: {
          ...state.emergencyFund,
          fixedExpenses: state.emergencyFund.fixedExpenses.map((expense) =>
            expense.id === action.id ? { ...expense, ...action.value } : expense,
          ),
        },
      }
    case 'delete-fixed-emergency-expense':
      return {
        ...state,
        emergencyFund: {
          ...state.emergencyFund,
          fixedExpenses: state.emergencyFund.fixedExpenses.filter(
            (expense) => expense.id !== action.id,
          ),
        },
      }
    case 'add-category':
      return { ...state, categories: [...state.categories, action.value] }
    case 'update-category':
      return {
        ...state,
        categories: state.categories.map((category) =>
          category.id === action.id ? { ...category, ...action.value } : category,
        ),
      }
    case 'delete-category': {
      const remaining = state.categories.filter((category) => category.id !== action.id)
      const fallbackCategoryId = action.reassignToId ?? remaining[0]?.id
      const expenses =
        action.mode === 'delete-expenses'
          ? state.expenses.filter((expense) => expense.categoryId !== action.id)
          : state.expenses.map((expense) =>
              expense.categoryId === action.id && fallbackCategoryId
                ? { ...expense, categoryId: fallbackCategoryId }
                : expense,
            )
      return {
        ...state,
        categories: remaining.map((category, index) => ({ ...category, sortOrder: index })),
        expenses,
      }
    }
    case 'move-category': {
      const sorted = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder)
      const currentIndex = sorted.findIndex((category) => category.id === action.id)
      const nextIndex = currentIndex + action.direction
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= sorted.length) return state
      const moved = sorted[currentIndex]
      sorted[currentIndex] = sorted[nextIndex]
      sorted[nextIndex] = moved
      return {
        ...state,
        categories: sorted.map((category, index) => ({ ...category, sortOrder: index })),
      }
    }
    case 'reorder-category': {
      const sorted = [...state.categories].sort((a, b) => a.sortOrder - b.sortOrder)
      const nextIds = reorderIds(
        sorted.map((category) => category.id),
        action.id,
        action.targetIndex,
      )
      const sortOrderById = new Map(nextIds.map((categoryId, index) => [categoryId, index]))
      return {
        ...state,
        categories: state.categories.map((category) => ({
          ...category,
          sortOrder: sortOrderById.get(category.id) ?? category.sortOrder,
        })),
      }
    }
    case 'add-expense':
      return { ...state, expenses: [...state.expenses, action.value] }
    case 'update-expense':
      return {
        ...state,
        expenses: state.expenses.map((expense) =>
          expense.id === action.id ? { ...expense, ...action.value } : expense,
        ),
      }
    case 'delete-expense':
      return { ...state, expenses: state.expenses.filter((expense) => expense.id !== action.id) }
    case 'replace-all':
      return normalizeData(action.value)
    case 'reset':
      return createDefaultData(state.primaryCurrency)
    case 'apply-hourly-income':
      return {
        ...state,
        income: {
          ...state.income,
          annualIncome: action.annualIncome,
          monthlyTakeHome: action.monthlyTakeHome,
        },
      }
    case 'set-loan-calculator':
      return {
        ...state,
        calculators: {
          ...state.calculators,
          loan: { ...state.calculators.loan, ...action.value },
        },
      }
    case 'set-mortgage-calculator':
      return {
        ...state,
        calculators: {
          ...state.calculators,
          mortgage: { ...state.calculators.mortgage, ...action.value },
        },
      }
    case 'set-compound-interest-inputs':
      return {
        ...state,
        calculators: {
          ...state.calculators,
          compoundInterest: { ...state.calculators.compoundInterest, ...action.value },
        },
      }
    case 'set-hourly-income-inputs': {
      const inputs = { ...state.calculators.hourlyIncome, ...action.value }
      if ('weeksWorked' in action.value) {
        const weeks = inputs.weeksWorked
        inputs.weeksWorked = Math.min(52, Math.max(0, Number.isFinite(weeks) ? weeks : 0))
      }
      return {
        ...state,
        calculators: {
          ...state.calculators,
          hourlyIncome: inputs,
        },
      }
    }
    case 'set-budget-constraints':
      return {
        ...state,
        calculators: {
          ...state.calculators,
          budgetConstraints: {
            ...state.calculators.budgetConstraints,
            ...action.value,
          },
        },
      }
    case 'reorder-calculator': {
      const nextOrder = reorderIds(
        state.calculators.calculatorOrder,
        action.id,
        action.targetIndex,
      )
      if (nextOrder === state.calculators.calculatorOrder) return state
      return {
        ...state,
        calculators: { ...state.calculators, calculatorOrder: nextOrder },
      }
    }
    case 'set-allocation-request':
      return applyAllocationRequestUpdate(state, action.value)
    case 'set-allocation-color': {
      const nextColors = { ...state.calculators.allocationColors }
      if (action.color && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(action.color)) {
        nextColors[action.allocationId] = action.color
      } else {
        delete nextColors[action.allocationId]
      }
      return {
        ...state,
        calculators: {
          ...state.calculators,
          allocationColors: nextColors,
        },
      }
    }
    case 'move-allocation-priority': {
      const order = state.calculators.allocationOrder
      const currentIndex = order.indexOf(action.id)
      const nextIndex = currentIndex + action.direction
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= order.length) return state
      return {
        ...state,
        calculators: {
          ...state.calculators,
          allocationOrder: reorderAllocationOrder(order, action.id, nextIndex),
        },
      }
    }
    case 'reorder-allocation-priority': {
      const nextOrder = reorderAllocationOrder(
        state.calculators.allocationOrder,
        action.id,
        action.targetIndex,
      )
      if (nextOrder === state.calculators.allocationOrder) return state
      return {
        ...state,
        calculators: { ...state.calculators, allocationOrder: nextOrder },
      }
    }
    case 'reorder-savings-allocation': {
      const savingsIds = state.calculators.savingsGoals
        .map((goal) => savingsAllocationId(goal.id))
        .filter((allocationId) => state.calculators.allocationOrder.includes(allocationId))
      const allocationOrder = reorderSubsetOrder(
        state.calculators.allocationOrder,
        savingsIds,
        action.id,
        action.targetIndex,
      )
      if (allocationOrder === state.calculators.allocationOrder) return state

      const nextDisplayIds = [...savingsIds].sort(
        (a, b) => allocationOrder.indexOf(a) - allocationOrder.indexOf(b),
      )
      const sortOrderById = new Map(nextDisplayIds.map((allocationId, index) => [allocationId, index]))
      return {
        ...state,
        calculators: {
          ...state.calculators,
          allocationOrder,
          savingsGoals: state.calculators.savingsGoals.map((goal) => ({
            ...goal,
            sortOrder:
              sortOrderById.get(savingsAllocationId(goal.id)) ?? goal.sortOrder,
          })),
        },
      }
    }
    case 'reorder-dashboard-goals': {
      const dashboardGoalOrder = reorderIds(
        state.dashboardGoalOrder,
        action.id,
        action.targetIndex,
      )
      if (dashboardGoalOrder === state.dashboardGoalOrder) return state

      const savingsIds = state.calculators.savingsGoals
        .map((goal) => savingsAllocationId(goal.id))
        .filter((id) => state.calculators.allocationOrder.includes(id))
      const nextSavingsIds = dashboardGoalOrder.filter((id) => savingsIds.includes(id))
      const allocationOrder = reorderSubsetOrder(
        state.calculators.allocationOrder,
        savingsIds,
        action.id,
        nextSavingsIds.indexOf(action.id),
      )
      const sortOrderById = new Map(nextSavingsIds.map((id, index) => [id, index]))
      return {
        ...state,
        dashboardGoalOrder,
        calculators: {
          ...state.calculators,
          allocationOrder,
          savingsGoals: state.calculators.savingsGoals.map((goal) => ({
            ...goal,
            sortOrder: sortOrderById.get(savingsAllocationId(goal.id)) ?? goal.sortOrder,
          })),
        },
      }
    }
    case 'normalize-allocations':
      return normalizeAllocationShares(state)
    case 'update-savings-goal':
      return {
        ...state,
        calculators: {
          ...state.calculators,
          savingsGoals: state.calculators.savingsGoals.map((goal) =>
            goal.id === action.id ? { ...goal, ...action.value } : goal,
          ),
        },
      }
    case 'add-savings-goal': {
      const allocationId = savingsAllocationId(action.value.id)
      const dashboardGoalOrder = state.dashboardGoalOrder.includes(allocationId)
        ? state.dashboardGoalOrder
        : [
            ...state.dashboardGoalOrder.filter((id) => id !== EMERGENCY_FUND_GOAL_ID),
            allocationId,
            EMERGENCY_FUND_GOAL_ID,
          ]
      return {
        ...state,
        dashboardGoalOrder,
        calculators: {
          ...state.calculators,
          allocationOrder: [...state.calculators.allocationOrder, allocationId],
          savingsGoals: [...state.calculators.savingsGoals, action.value],
        },
      }
    }
    case 'delete-savings-goal': {
      const allocationId = savingsAllocationId(action.id)
      return {
        ...state,
        dashboardGoalOrder: state.dashboardGoalOrder.filter((id) => id !== allocationId),
        calculators: {
          ...state.calculators,
          allocationOrder: state.calculators.allocationOrder.filter(
            (id) => id !== allocationId,
          ),
          savingsGoals: state.calculators.savingsGoals
            .filter((goal) => goal.id !== action.id)
            .map((goal, index) => ({ ...goal, sortOrder: index })),
        },
      }
    }
    case 'move-savings-goal': {
      const sorted = [...state.calculators.savingsGoals].sort((a, b) => a.sortOrder - b.sortOrder)
      const currentIndex = sorted.findIndex((goal) => goal.id === action.id)
      const nextIndex = currentIndex + action.direction
      if (currentIndex < 0 || nextIndex < 0 || nextIndex >= sorted.length) return state
      const moved = sorted[currentIndex]
      sorted[currentIndex] = sorted[nextIndex]
      sorted[nextIndex] = moved
      return {
        ...state,
        calculators: {
          ...state.calculators,
          savingsGoals: sorted.map((goal, index) => ({ ...goal, sortOrder: index })),
        },
      }
    }
    default:
      return state
  }
}

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, loadData)

  useEffect(() => {
    saveData(data)
  }, [data])

  setDisplayCurrency(data.primaryCurrency)

  const value = useMemo<FinanceContextValue>(
    () => ({
      data,
      changePrimaryCurrency: async (value) => {
        const from = normalizeCurrencyCode(data.primaryCurrency)
        const to = normalizeCurrencyCode(value)
        if (from === to) return null
        const rate = await fetchRate(from, to)
        dispatch({ type: 'convert-currency', rate: rate.rate, currency: to })
        return rate
      },
      setIncome: (income) => dispatch({ type: 'set-income', value: income }),
      setEmergencyFund: (emergencyFund) =>
        dispatch({ type: 'set-emergency-fund', value: emergencyFund }),
      addFixedEmergencyExpense: (expense) =>
        dispatch({ type: 'add-fixed-emergency-expense', value: { ...expense, id: id() } }),
      updateFixedEmergencyExpense: (expenseId, expense) =>
        dispatch({ type: 'update-fixed-emergency-expense', id: expenseId, value: expense }),
      deleteFixedEmergencyExpense: (expenseId) =>
        dispatch({ type: 'delete-fixed-emergency-expense', id: expenseId }),
      addCategory: (category) =>
        dispatch({
          type: 'add-category',
          value: { ...category, id: id(), sortOrder: data.categories.length },
        }),
      updateCategory: (categoryId, category) =>
        dispatch({ type: 'update-category', id: categoryId, value: category }),
      deleteCategory: (categoryId, mode, reassignToId) =>
        dispatch({ type: 'delete-category', id: categoryId, mode, reassignToId }),
      moveCategory: (categoryId, direction) =>
        dispatch({ type: 'move-category', id: categoryId, direction }),
      reorderCategory: (categoryId, targetIndex) =>
        dispatch({ type: 'reorder-category', id: categoryId, targetIndex }),
      addExpense: (expense) => dispatch({ type: 'add-expense', value: { ...expense, id: id() } }),
      updateExpense: (expenseId, expense) =>
        dispatch({ type: 'update-expense', id: expenseId, value: expense }),
      deleteExpense: (expenseId) => dispatch({ type: 'delete-expense', id: expenseId }),
      replaceAll: (nextData) => dispatch({ type: 'replace-all', value: nextData }),
      resetAll: () => {
        clearStoredData()
        dispatch({ type: 'reset' })
      },
      applyHourlyIncome: (annualIncome, monthlyTakeHome) =>
        dispatch({ type: 'apply-hourly-income', annualIncome, monthlyTakeHome }),
      setLoanCalculator: (value) => dispatch({ type: 'set-loan-calculator', value }),
      setMortgageCalculator: (value) => dispatch({ type: 'set-mortgage-calculator', value }),
      setCompoundInterestInputs: (value) =>
        dispatch({ type: 'set-compound-interest-inputs', value }),
      setHourlyIncomeInputs: (value) => dispatch({ type: 'set-hourly-income-inputs', value }),
      setBudgetConstraints: (value) => dispatch({ type: 'set-budget-constraints', value }),
      reorderCalculator: (calculatorId, targetIndex) =>
        dispatch({ type: 'reorder-calculator', id: calculatorId, targetIndex }),
      setAllocationRequest: (update) => dispatch({ type: 'set-allocation-request', value: update }),
      setAllocationColor: (allocationId, color) =>
        dispatch({ type: 'set-allocation-color', allocationId, color }),
      moveAllocationPriority: (allocationId, direction) =>
        dispatch({ type: 'move-allocation-priority', id: allocationId, direction }),
      reorderAllocationPriority: (allocationId, targetIndex) =>
        dispatch({ type: 'reorder-allocation-priority', id: allocationId, targetIndex }),
      reorderSavingsAllocation: (allocationId, targetIndex) =>
        dispatch({ type: 'reorder-savings-allocation', id: allocationId, targetIndex }),
      reorderDashboardGoals: (goalId, targetIndex) =>
        dispatch({ type: 'reorder-dashboard-goals', id: goalId, targetIndex }),
      normalizeAllocations: () => dispatch({ type: 'normalize-allocations' }),
      updateSavingsGoal: (goalId, value) =>
        dispatch({ type: 'update-savings-goal', id: goalId, value }),
      addSavingsGoal: () =>
        dispatch({
          type: 'add-savings-goal',
          value: createSavingsGoal(data.calculators.savingsGoals.length),
        }),
      deleteSavingsGoal: (goalId) => dispatch({ type: 'delete-savings-goal', id: goalId }),
      moveSavingsGoal: (goalId, direction) =>
        dispatch({ type: 'move-savings-goal', id: goalId, direction }),
    }),
    [data],
  )

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
}

