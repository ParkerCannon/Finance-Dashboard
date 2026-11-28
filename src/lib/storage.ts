import type {
  Category,
  Expense,
  ExpenseFrequency,
  FinanceData,
  FixedEmergencyExpense,
} from '../types/finance'
import { id } from './formatters'

export const STORAGE_KEY = 'finance-thinkdash-data-v1'
export const DATA_VERSION = 1

const VALID_FREQUENCIES: ExpenseFrequency[] = [
  'weekly',
  'biweekly',
  'semimonthly',
  'monthly',
  'quarterly',
  'yearly',
  'one-time',
]

export function createDefaultData(): FinanceData {
  const categoryNames: Array<[string, boolean, string]> = [
    ['Housing', true, '#6366f1'],
    ['Utilities', true, '#0ea5e9'],
    ['Groceries', true, '#22c55e'],
    ['Transportation', true, '#f59e0b'],
    ['Insurance', true, '#8b5cf6'],
    ['Healthcare', true, '#ec4899'],
    ['Dining Out', false, '#ef4444'],
    ['Entertainment', false, '#14b8a6'],
    ['Shopping', false, '#f97316'],
    ['Subscriptions', false, '#64748b'],
  ]

  const categories: Category[] = categoryNames.map(([name, isEssential, color], index) => ({
    id: id(),
    name,
    color,
    isEssential,
    sortOrder: index,
  }))

  return {
    version: DATA_VERSION,
    income: {
      monthlyTakeHome: 0,
      annualIncome: 0,
      otherMonthlyIncome: 0,
    },
    categories,
    expenses: [],
    emergencyFund: {
      targetMonths: 6,
      incomeLowPercent: 10,
      incomeHighPercent: 30,
      currentSavings: 0,
      fixedExpenses: [],
    },
  }
}

function numberOrZero(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

export function normalizeData(value: unknown): FinanceData {
  const defaults = createDefaultData()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Partial<FinanceData>

  const rawCategories = Array.isArray(raw.categories) ? raw.categories : defaults.categories
  const categories: Category[] = rawCategories
    .filter((category): category is Category => Boolean(category) && typeof category.id === 'string')
    .map((category, index) => ({
      id: category.id,
      name: stringOr(category.name, `Category ${index + 1}`),
      color: stringOr(category.color, '#64748b'),
      isEssential: Boolean(category.isEssential),
      sortOrder: numberOrZero(category.sortOrder ?? index),
    }))

  const categoryIds = new Set(categories.map((category) => category.id))
  const rawExpenses = Array.isArray(raw.expenses) ? raw.expenses : []
  const expenses: Expense[] = rawExpenses
    .filter((expense): expense is Expense => Boolean(expense) && typeof expense.id === 'string')
    .map((expense) => {
      const categoryId = categoryIds.has(expense.categoryId) ? expense.categoryId : categories[0]?.id
      return {
        id: expense.id,
        name: stringOr(expense.name, 'Expense'),
        amount: numberOrZero(expense.amount),
        frequency: VALID_FREQUENCIES.includes(expense.frequency) ? expense.frequency : 'monthly',
        categoryId: categoryId ?? id(),
        isEssentialOverride:
          typeof expense.isEssentialOverride === 'boolean' ? expense.isEssentialOverride : undefined,
        notes: typeof expense.notes === 'string' ? expense.notes : undefined,
      }
    })

  const rawFixedExpenses = Array.isArray(raw.emergencyFund?.fixedExpenses)
    ? raw.emergencyFund.fixedExpenses
    : []
  const fixedExpenses: FixedEmergencyExpense[] = rawFixedExpenses
    .filter(
      (expense): expense is FixedEmergencyExpense =>
        Boolean(expense) && typeof expense.id === 'string',
    )
    .map((expense) => ({
      id: expense.id,
      name: stringOr(expense.name, 'Emergency expense'),
      amount: numberOrZero(expense.amount),
      notes: typeof expense.notes === 'string' ? expense.notes : undefined,
    }))

  return {
    version: DATA_VERSION,
    income: {
      monthlyTakeHome: numberOrZero(raw.income?.monthlyTakeHome),
      annualIncome: numberOrZero(raw.income?.annualIncome),
      otherMonthlyIncome: numberOrZero(raw.income?.otherMonthlyIncome),
    },
    categories,
    expenses,
    emergencyFund: {
      targetMonths: numberOrZero(raw.emergencyFund?.targetMonths) || 6,
      incomeLowPercent: numberOrZero(raw.emergencyFund?.incomeLowPercent) || 10,
      incomeHighPercent: numberOrZero(raw.emergencyFund?.incomeHighPercent) || 30,
      currentSavings: numberOrZero(raw.emergencyFund?.currentSavings),
      fixedExpenses,
    },
  }
}

const memoryFallback = new Map<string, string>()

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return memoryFallback.get(STORAGE_KEY) ?? null
  }
}

export function loadData(): FinanceData {
  const raw = readRaw()
  if (!raw) return createDefaultData()
  try {
    return normalizeData(JSON.parse(raw))
  } catch {
    return createDefaultData()
  }
}

export function saveData(data: FinanceData): void {
  const serialized = JSON.stringify(data)
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized)
  } catch {
    memoryFallback.set(STORAGE_KEY, serialized)
  }
}

export function clearStoredData(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    memoryFallback.delete(STORAGE_KEY)
  }
}
