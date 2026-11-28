import type {
  CalculatorSettings,
  Category,
  CompoundingFrequency,
  EmploymentType,
  Expense,
  ExpenseFrequency,
  FinanceData,
  FixedEmergencyExpense,
  PayoffView,
  SavingsGoal,
  SurplusInputMode,
} from '../types/finance'
import { id } from './formatters'

export const STORAGE_KEY = 'finance-thinkdash-data-v1'
export const DATA_VERSION = 4

function todayInputValue(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const VALID_FREQUENCIES: ExpenseFrequency[] = [
  'weekly',
  'biweekly',
  'semimonthly',
  'monthly',
  'quarterly',
  'yearly',
  'one-time',
]

export function createSavingsGoal(index: number, overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: id(),
    sortOrder: index,
    allocationEditedAt: index,
    goalName: `Savings goal ${index + 1}`,
    targetAmount: 5000,
    currentSavings: 0,
    monthlyContribution: 0,
    monthlyContributionPercent: 100,
    contributionMode: 'amount',
    useRemainingIncome: true,
    annualReturn: 0,
    targetDate: '',
    ...overrides,
  }
}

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
    calculators: {
      budgetConstraints: {
        enabled: true,
      },
      loan: {
        view: 'budget',
        inputs: {
          principal: 10000,
          annualRate: 12,
          years: 2,
          extraPrincipal: 0,
          startDate: todayInputValue(),
        },
        budgetExtraPrincipal: null,
        budgetExtraPrincipalMode: 'amount',
        allocationEditedAt: 3,
      },
      mortgage: {
        view: 'budget',
        inputs: {
          homePrice: 350000,
          downPayment: 70000,
          annualRate: 6.5,
          years: 30,
          extraPrincipal: 0,
          propertyTax: 300,
          homeInsurance: 150,
          hoa: 0,
          pmi: 0,
        },
        budgetExtraPrincipal: null,
        budgetExtraPrincipalMode: 'amount',
        allocationEditedAt: 2,
      },
      compoundInterest: {
        initialDeposit: 1000,
        periodicContribution: 100,
        annualRate: 6,
        compounding: 'monthly',
        years: 10,
        contributionAtBeginning: false,
      },
      hourlyIncome: {
        hourlyRate: 25,
        employmentType: 'full-time',
        hoursPerWeek: 40,
        weeksWorked: 52,
        overtimeHoursPerWeek: 0,
        overtimeMultiplier: 1.5,
        bonus: 0,
        taxPercent: 0,
      },
      savingsGoals: [createSavingsGoal(0, { goalName: 'Savings goal' })],
    },
  }
}

function numberOrZero(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberOrDefault(value: unknown, fallback: number): number {
  if (value === undefined || value === null) return fallback
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.length > 0 ? value : fallback
}

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined) return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function payoffViewOr(value: unknown): PayoffView {
  return value === 'manual' ? 'manual' : 'budget'
}

function surplusInputModeOr(value: unknown): SurplusInputMode {
  return value === 'percent' ? 'percent' : 'amount'
}

function compoundingOr(value: unknown): CompoundingFrequency {
  const allowed: CompoundingFrequency[] = ['annually', 'semiannually', 'quarterly', 'monthly']
  return allowed.includes(value as CompoundingFrequency) ? (value as CompoundingFrequency) : 'monthly'
}

function employmentTypeOr(value: unknown): EmploymentType {
  return value === 'part-time' ? 'part-time' : 'full-time'
}

function allocationPriorityOr(value: unknown, fallback: number): number {
  return Math.max(0, Math.floor(numberOrDefault(value, fallback)))
}

function weeksWorkedOr(value: unknown, fallback: number): number {
  return Math.min(52, Math.max(0, numberOrDefault(value, fallback)))
}

function normalizeSavingsGoal(value: unknown, fallback: SavingsGoal, index: number): SavingsGoal {
  const raw = (value ?? {}) as Partial<SavingsGoal>
  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : id(),
    sortOrder: numberOrDefault(raw.sortOrder, index),
    allocationEditedAt: allocationPriorityOr(raw.allocationEditedAt, fallback.allocationEditedAt),
    goalName: stringOr(raw.goalName, fallback.goalName),
    targetAmount: numberOrDefault(raw.targetAmount, fallback.targetAmount),
    currentSavings: numberOrZero(raw.currentSavings),
    monthlyContribution: numberOrZero(raw.monthlyContribution),
    monthlyContributionPercent: numberOrDefault(
      raw.monthlyContributionPercent,
      fallback.monthlyContributionPercent,
    ),
    contributionMode: surplusInputModeOr(raw.contributionMode),
    useRemainingIncome:
      raw.useRemainingIncome === undefined
        ? fallback.useRemainingIncome
        : Boolean(raw.useRemainingIncome),
    annualReturn: numberOrZero(raw.annualReturn),
    targetDate: typeof raw.targetDate === 'string' ? raw.targetDate : '',
  }
}

function normalizeSavingsGoals(
  goalsValue: unknown,
  legacyGoal: unknown,
  defaults: SavingsGoal[],
): SavingsGoal[] {
  const fallback = defaults[0] ?? createSavingsGoal(0)
  const source = Array.isArray(goalsValue)
    ? goalsValue
    : legacyGoal
      ? [legacyGoal]
      : defaults
  return source.map((goal, index) =>
    normalizeSavingsGoal(goal, defaults[index] ?? fallback, index),
  )
}

function normalizeCalculators(value: unknown, defaults: CalculatorSettings): CalculatorSettings {
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Partial<CalculatorSettings> & { savingsGoal?: unknown }
  const loan = raw.loan
  const mortgage = raw.mortgage
  const compound = raw.compoundInterest
  const hourly = raw.hourlyIncome

  return {
    budgetConstraints: {
      enabled:
        raw.budgetConstraints?.enabled === undefined
          ? defaults.budgetConstraints.enabled
          : Boolean(raw.budgetConstraints.enabled),
    },
    loan: {
      view: payoffViewOr(loan?.view),
      inputs: {
        principal: numberOrDefault(loan?.inputs?.principal, defaults.loan.inputs.principal),
        annualRate: numberOrZero(loan?.inputs?.annualRate),
        years: numberOrDefault(loan?.inputs?.years, defaults.loan.inputs.years),
        extraPrincipal: numberOrZero(loan?.inputs?.extraPrincipal),
        startDate: stringOr(loan?.inputs?.startDate, defaults.loan.inputs.startDate),
      },
      budgetExtraPrincipal: loan ? numberOrNull(loan.budgetExtraPrincipal) : null,
      budgetExtraPrincipalMode: surplusInputModeOr(loan?.budgetExtraPrincipalMode),
      allocationEditedAt: allocationPriorityOr(
        loan?.allocationEditedAt,
        defaults.loan.allocationEditedAt,
      ),
    },
    mortgage: {
      view: payoffViewOr(mortgage?.view),
      inputs: {
        homePrice: numberOrDefault(mortgage?.inputs?.homePrice, defaults.mortgage.inputs.homePrice),
        downPayment: numberOrZero(mortgage?.inputs?.downPayment),
        annualRate: numberOrZero(mortgage?.inputs?.annualRate),
        years: numberOrDefault(mortgage?.inputs?.years, defaults.mortgage.inputs.years),
        extraPrincipal: numberOrZero(mortgage?.inputs?.extraPrincipal),
        propertyTax: numberOrZero(mortgage?.inputs?.propertyTax),
        homeInsurance: numberOrZero(mortgage?.inputs?.homeInsurance),
        hoa: numberOrZero(mortgage?.inputs?.hoa),
        pmi: numberOrZero(mortgage?.inputs?.pmi),
      },
      budgetExtraPrincipal: mortgage ? numberOrNull(mortgage.budgetExtraPrincipal) : null,
      budgetExtraPrincipalMode: surplusInputModeOr(mortgage?.budgetExtraPrincipalMode),
      allocationEditedAt: allocationPriorityOr(
        mortgage?.allocationEditedAt,
        defaults.mortgage.allocationEditedAt,
      ),
    },
    compoundInterest: {
      initialDeposit: numberOrZero(compound?.initialDeposit),
      periodicContribution: numberOrZero(compound?.periodicContribution),
      annualRate: numberOrZero(compound?.annualRate),
      compounding: compoundingOr(compound?.compounding),
      years: numberOrDefault(compound?.years, defaults.compoundInterest.years),
      contributionAtBeginning: Boolean(compound?.contributionAtBeginning),
    },
    hourlyIncome: {
      hourlyRate: numberOrDefault(hourly?.hourlyRate, defaults.hourlyIncome.hourlyRate),
      employmentType: employmentTypeOr(hourly?.employmentType),
      hoursPerWeek: numberOrDefault(hourly?.hoursPerWeek, defaults.hourlyIncome.hoursPerWeek),
      weeksWorked: weeksWorkedOr(hourly?.weeksWorked, defaults.hourlyIncome.weeksWorked),
      overtimeHoursPerWeek: numberOrZero(hourly?.overtimeHoursPerWeek),
      overtimeMultiplier: numberOrDefault(
        hourly?.overtimeMultiplier,
        defaults.hourlyIncome.overtimeMultiplier,
      ),
      bonus: numberOrZero(hourly?.bonus),
      taxPercent: numberOrZero(hourly?.taxPercent),
    },
    savingsGoals: normalizeSavingsGoals(raw.savingsGoals, raw.savingsGoal, defaults.savingsGoals),
  }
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
    calculators: normalizeCalculators(raw.calculators, defaults.calculators),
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
