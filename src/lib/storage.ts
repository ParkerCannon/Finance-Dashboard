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
import { DEFAULT_CALCULATOR_ORDER, normalizeCalculatorOrder } from './calculatorOrder'
import {
  calculateMonthlyBudget,
  EMERGENCY_FUND_GOAL_ID,
  roundCurrency,
  savingsAllocationId,
  surplusPercentFromAmount,
} from './calculations'
import { DEFAULT_PRIMARY_CURRENCY, id, normalizeCurrencyCode } from './formatters'

export const STORAGE_KEY = 'finance-thinkdash-data-v1'
export const DATA_VERSION = 9
const ALLOCATION_MIGRATION_VERSION = 5
const SURPLUS_MODE_MIGRATION_VERSION = 8

const LOAN_ALLOCATION_ID = 'loan'
const MORTGAGE_ALLOCATION_ID = 'mortgage'
const LEGACY_ALLOCATION_PRIORITY = {
  loan: 3,
  mortgage: 2,
  savings: 0,
}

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
    goalName: `Savings goal ${index + 1}`,
    targetAmount: 5000,
    currentSavings: 0,
    monthlyContribution: 0,
    monthlyContributionPercent: 100,
    contributionMode: 'percent',
    useRemainingIncome: true,
    annualReturn: 0,
    targetDate: '',
    ...overrides,
  }
}

export function createDefaultData(
  primaryCurrency: string = DEFAULT_PRIMARY_CURRENCY,
): FinanceData {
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

  const defaultSavingsGoal = createSavingsGoal(0, { goalName: 'Savings goal' })

  return {
    version: DATA_VERSION,
    primaryCurrency: normalizeCurrencyCode(primaryCurrency),
    income: {
      monthlyTakeHome: 0,
      annualIncome: 0,
      otherMonthlyIncome: 0,
    },
    categories,
    expenses: [],
    emergencyFund: {
      targetMonths: 12,
      incomeLowPercent: 60,
      incomeHighPercent: 100,
      currentSavings: 0,
      fixedExpenses: [],
    },
    dashboardGoalOrder: [savingsAllocationId(defaultSavingsGoal.id), EMERGENCY_FUND_GOAL_ID],
    calculators: {
      budgetConstraints: {
        enabled: true,
      },
      allocationOrder: [
        LOAN_ALLOCATION_ID,
        MORTGAGE_ALLOCATION_ID,
        savingsAllocationId(defaultSavingsGoal.id),
      ],
      allocationColors: {},
      calculatorOrder: [...DEFAULT_CALCULATOR_ORDER],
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
        budgetExtraPrincipalMode: 'percent',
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
        budgetExtraPrincipalMode: 'percent',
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
      savingsGoals: [defaultSavingsGoal],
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
  return value === 'amount' ? 'amount' : 'percent'
}

function compoundingOr(value: unknown): CompoundingFrequency {
  const allowed: CompoundingFrequency[] = ['annually', 'semiannually', 'quarterly', 'monthly']
  return allowed.includes(value as CompoundingFrequency) ? (value as CompoundingFrequency) : 'monthly'
}

function employmentTypeOr(value: unknown): EmploymentType {
  return value === 'part-time' ? 'part-time' : 'full-time'
}

function legacyAllocationPriorityOr(value: unknown, fallback: number): number {
  return Math.max(0, Math.floor(numberOrDefault(value, fallback)))
}

function weeksWorkedOr(value: unknown, fallback: number): number {
  return Math.min(52, Math.max(0, numberOrDefault(value, fallback)))
}

function recordOrEmpty(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function sortedSavingsGoals(goals: SavingsGoal[]): SavingsGoal[] {
  return [...goals].sort((a, b) => a.sortOrder - b.sortOrder)
}

function defaultAllocationIds(goals: SavingsGoal[]): string[] {
  return [
    LOAN_ALLOCATION_ID,
    MORTGAGE_ALLOCATION_ID,
    ...sortedSavingsGoals(goals).map((goal) => savingsAllocationId(goal.id)),
  ]
}

function normalizeAllocationColors(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const entries = Object.entries(value as Record<string, unknown>)
  const colors: Record<string, string> = {}
  for (const [key, rawColor] of entries) {
    if (typeof key !== 'string' || typeof rawColor !== 'string') continue
    const color = rawColor.trim()
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) {
      colors[key] = color
    }
  }
  return colors
}

function normalizeAllocationOrder(
  value: unknown,
  goals: SavingsGoal[],
  fallbacks: string[],
): string[] {
  const validIds = new Set(defaultAllocationIds(goals))
  const order: string[] = []
  const add = (candidate: unknown) => {
    if (
      typeof candidate === 'string' &&
      validIds.has(candidate) &&
      !order.includes(candidate)
    ) {
      order.push(candidate)
    }
  }
  if (Array.isArray(value)) value.forEach(add)
  fallbacks.forEach(add)
  defaultAllocationIds(goals).forEach(add)
  return order
}

function migrateAllocationOrder(value: unknown, goals: SavingsGoal[]): string[] {
  const raw = recordOrEmpty(value)
  const loan = recordOrEmpty(raw.loan)
  const mortgage = recordOrEmpty(raw.mortgage)
  const legacyGoals = Array.isArray(raw.savingsGoals)
    ? raw.savingsGoals
    : raw.savingsGoal
      ? [raw.savingsGoal]
      : []
  const defaults = defaultAllocationIds(goals)
  const entries = [
    {
      id: LOAN_ALLOCATION_ID,
      priority: legacyAllocationPriorityOr(
        loan.allocationEditedAt,
        LEGACY_ALLOCATION_PRIORITY.loan,
      ),
    },
    {
      id: MORTGAGE_ALLOCATION_ID,
      priority: legacyAllocationPriorityOr(
        mortgage.allocationEditedAt,
        LEGACY_ALLOCATION_PRIORITY.mortgage,
      ),
    },
    ...goals.map((goal, index) => ({
      id: savingsAllocationId(goal.id),
      priority: legacyAllocationPriorityOr(
        recordOrEmpty(legacyGoals[index]).allocationEditedAt,
        LEGACY_ALLOCATION_PRIORITY.savings,
      ),
    })),
  ]

  return entries
    .sort(
      (a, b) =>
        b.priority - a.priority || defaults.indexOf(a.id) - defaults.indexOf(b.id),
    )
    .map((entry) => entry.id)
}

function normalizeSavingsGoal(value: unknown, fallback: SavingsGoal, index: number): SavingsGoal {
  const raw = (value ?? {}) as Partial<SavingsGoal>
  return {
    id: typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : id(),
    sortOrder: numberOrDefault(raw.sortOrder, index),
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
    allocationOrder: defaults.allocationOrder,
    allocationColors: normalizeAllocationColors(raw.allocationColors),
    calculatorOrder: normalizeCalculatorOrder(raw.calculatorOrder),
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

function normalizeDashboardGoalOrder(
  value: unknown,
  allocationOrder: string[],
  savingsGoals: SavingsGoal[],
): string[] {
  const validIds = new Set([
    ...savingsGoals.map((goal) => savingsAllocationId(goal.id)),
    EMERGENCY_FUND_GOAL_ID,
  ])
  const source = Array.isArray(value) ? value : allocationOrder
  const order = source.filter(
    (id): id is string => typeof id === 'string' && validIds.has(id),
  )
  const seen = new Set(order)
  for (const id of validIds) {
    if (!seen.has(id)) {
      order.push(id)
      seen.add(id)
    }
  }
  return order
}

function migrateSurplusInputModes(data: FinanceData): FinanceData {
  const remainingIncome = calculateMonthlyBudget(data).remainingIncome
  const { loan, mortgage, savingsGoals } = data.calculators

  const migrateExtraPrincipal = (
    mode: SurplusInputMode,
    amount: number | null,
  ): { mode: SurplusInputMode; amount: number | null } => {
    if (mode !== 'amount') return { mode, amount }
    return {
      mode: 'percent',
      amount: amount === null ? null : surplusPercentFromAmount(remainingIncome, amount),
    }
  }

  const migratedLoan = migrateExtraPrincipal(
    loan.budgetExtraPrincipalMode,
    loan.budgetExtraPrincipal,
  )
  const migratedMortgage = migrateExtraPrincipal(
    mortgage.budgetExtraPrincipalMode,
    mortgage.budgetExtraPrincipal,
  )

  return {
    ...data,
    calculators: {
      ...data.calculators,
      loan: {
        ...loan,
        budgetExtraPrincipalMode: migratedLoan.mode,
        budgetExtraPrincipal: migratedLoan.amount,
      },
      mortgage: {
        ...mortgage,
        budgetExtraPrincipalMode: migratedMortgage.mode,
        budgetExtraPrincipal: migratedMortgage.amount,
      },
      savingsGoals: savingsGoals.map((goal) => {
        if (goal.contributionMode !== 'amount') return goal
        const percent =
          remainingIncome > 0
            ? roundCurrency((Math.max(0, goal.monthlyContribution) / remainingIncome) * 100)
            : goal.monthlyContributionPercent
        return {
          ...goal,
          contributionMode: 'percent' as const,
          monthlyContributionPercent: percent,
          useRemainingIncome: true,
        }
      }),
    },
  }
}

export function normalizeData(value: unknown): FinanceData {
  const defaults = createDefaultData()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Partial<FinanceData>

  const rawCategories = Array.isArray(raw.categories) ? raw.categories : defaults.categories
  const normalizedCategories: Category[] = rawCategories
    .filter((category): category is Category => Boolean(category) && typeof category.id === 'string')
    .map((category, index) => ({
      id: category.id,
      name: stringOr(category.name, `Category ${index + 1}`),
      color: stringOr(category.color, '#64748b'),
      isEssential: Boolean(category.isEssential),
      sortOrder: numberOrZero(category.sortOrder ?? index),
    }))
  const categories = normalizedCategories.length > 0 ? normalizedCategories : defaults.categories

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

  const calculators = normalizeCalculators(raw.calculators, defaults.calculators)
  const rawCalculators = recordOrEmpty(raw.calculators)
  const allocationOrder =
    numberOrZero(raw.version) < ALLOCATION_MIGRATION_VERSION
      ? migrateAllocationOrder(rawCalculators, calculators.savingsGoals)
      : normalizeAllocationOrder(
          rawCalculators.allocationOrder,
          calculators.savingsGoals,
          calculators.allocationOrder,
        )

  const dashboardGoalOrder = normalizeDashboardGoalOrder(
    raw.dashboardGoalOrder,
    allocationOrder,
    calculators.savingsGoals,
  )

  const normalized: FinanceData = {
    version: DATA_VERSION,
    primaryCurrency: normalizeCurrencyCode(raw.primaryCurrency),
    income: {
      monthlyTakeHome: numberOrZero(raw.income?.monthlyTakeHome),
      annualIncome: numberOrZero(raw.income?.annualIncome),
      otherMonthlyIncome: numberOrZero(raw.income?.otherMonthlyIncome),
    },
    categories,
    expenses,
    emergencyFund: {
      targetMonths: numberOrZero(raw.emergencyFund?.targetMonths) || 12,
      incomeLowPercent: numberOrZero(raw.emergencyFund?.incomeLowPercent) || 60,
      incomeHighPercent: numberOrZero(raw.emergencyFund?.incomeHighPercent) || 100,
      currentSavings: numberOrZero(raw.emergencyFund?.currentSavings),
      fixedExpenses,
    },
    dashboardGoalOrder,
    calculators: { ...calculators, allocationOrder },
  }

  if (numberOrZero(raw.version) < SURPLUS_MODE_MIGRATION_VERSION) {
    return migrateSurplusInputModes(normalized)
  }
  return normalized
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
