import { describe, expect, it } from 'vitest'
import {
  createDefaultData,
  createSavingsGoal,
  DATA_VERSION,
  normalizeData,
} from '../lib/storage'
import { DEFAULT_CALCULATOR_ORDER } from '../lib/calculatorOrder'
import { EMERGENCY_FUND_GOAL_ID, savingsAllocationId } from '../lib/calculations'

describe('stored calculator settings', () => {
  it('migrates saved data without calculator settings', () => {
    const legacy = {
      version: 1,
      income: { monthlyTakeHome: 4000, annualIncome: 48000, otherMonthlyIncome: 0 },
      categories: [],
      expenses: [],
      emergencyFund: {
        targetMonths: 3,
        incomeLowPercent: 5,
        incomeHighPercent: 15,
        currentSavings: 1000,
        fixedExpenses: [],
      },
    }

    const data = normalizeData(legacy)
    const goal = data.calculators.savingsGoals[0]

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.budgetConstraints.enabled).toBe(true)
    expect(data.calculators.loan.view).toBe('budget')
    expect(data.calculators.loan.budgetExtraPrincipal).toBeNull()
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.loan.inputs.principal).toBe(10000)
    expect(data.calculators.mortgage.view).toBe('budget')
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.savingsGoals).toHaveLength(1)
    expect(goal.useRemainingIncome).toBe(true)
    expect(goal.monthlyContribution).toBe(0)
    expect(goal.monthlyContributionPercent).toBe(100)
    expect(goal.contributionMode).toBe('percent')
    expect(goal.id).toBeTruthy()
    expect(goal.sortOrder).toBe(0)
    expect(data.calculators.allocationOrder).toEqual([
      'loan',
      'mortgage',
      savingsAllocationId(goal.id),
    ])
    expect(data.calculators.calculatorOrder).toEqual(DEFAULT_CALCULATOR_ORDER)
    expect(goal).not.toHaveProperty('allocationEditedAt')
  })

  it('migrates saved dollar allocations to percent while preserving the effective amounts', () => {
    const legacy = createDefaultData()
    legacy.version = 6
    legacy.income.monthlyTakeHome = 4000
    legacy.expenses = []
    legacy.calculators.loan.budgetExtraPrincipalMode = 'amount'
    legacy.calculators.loan.budgetExtraPrincipal = 1000
    legacy.calculators.mortgage.budgetExtraPrincipalMode = 'amount'
    legacy.calculators.mortgage.budgetExtraPrincipal = 500
    legacy.calculators.savingsGoals[0].contributionMode = 'amount'
    legacy.calculators.savingsGoals[0].useRemainingIncome = false
    legacy.calculators.savingsGoals[0].monthlyContribution = 2000

    const data = normalizeData(JSON.parse(JSON.stringify(legacy)))

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.loan.budgetExtraPrincipal).toBe(25)
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.mortgage.budgetExtraPrincipal).toBe(12.5)
    expect(data.calculators.savingsGoals[0].contributionMode).toBe('percent')
    expect(data.calculators.savingsGoals[0].monthlyContributionPercent).toBe(50)
    expect(data.calculators.savingsGoals[0].useRemainingIncome).toBe(true)
  })

  it('keeps explicit dollar modes on data that is already current', () => {
    const current = createDefaultData()
    current.calculators.loan.budgetExtraPrincipalMode = 'amount'
    current.calculators.loan.budgetExtraPrincipal = 1000

    const data = normalizeData(JSON.parse(JSON.stringify(current)))

    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('amount')
    expect(data.calculators.loan.budgetExtraPrincipal).toBe(1000)
  })

  it('defaults dashboard goal order to savings goals then the emergency fund', () => {
    const data = createDefaultData()

    expect(data.dashboardGoalOrder).toEqual([
      savingsAllocationId(data.calculators.savingsGoals[0].id),
      EMERGENCY_FUND_GOAL_ID,
    ])
  })

  it('seeds dashboard goal order from allocation order for older saved data', () => {
    const legacy = JSON.parse(JSON.stringify(createDefaultData()))
    legacy.version = 8
    delete legacy.dashboardGoalOrder
    legacy.calculators.allocationOrder = [
      'loan',
      savingsAllocationId(legacy.calculators.savingsGoals[0].id),
      'mortgage',
    ]

    const data = normalizeData(legacy)

    expect(data.dashboardGoalOrder).toEqual([
      savingsAllocationId(data.calculators.savingsGoals[0].id),
      EMERGENCY_FUND_GOAL_ID,
    ])
  })

  it('repairs a saved dashboard goal order with unknown ids and missing goals', () => {
    const original = createDefaultData()
    const newGoal = createSavingsGoal(1, { id: 'goal-new' })
    original.calculators.savingsGoals.push(newGoal)
    ;(original as { dashboardGoalOrder: string[] }).dashboardGoalOrder = [
      'unknown',
      EMERGENCY_FUND_GOAL_ID,
      savingsAllocationId(newGoal.id),
    ]

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.dashboardGoalOrder).toEqual([
      EMERGENCY_FUND_GOAL_ID,
      savingsAllocationId(newGoal.id),
      savingsAllocationId(original.calculators.savingsGoals[0].id),
    ])
  })

  it('creates defaults in the requested primary currency', () => {
    expect(createDefaultData().primaryCurrency).toBe('USD')
    expect(createDefaultData('eur').primaryCurrency).toBe('EUR')
    expect(createDefaultData('not-a-code').primaryCurrency).toBe('USD')
  })

  it('defaults the emergency fund income range to 60% and 100%', () => {
    const legacy = {
      version: 1,
      income: { monthlyTakeHome: 4000, annualIncome: 48000, otherMonthlyIncome: 0 },
      categories: [],
      expenses: [],
      emergencyFund: { targetMonths: 3, currentSavings: 0, fixedExpenses: [] },
    }

    const data = normalizeData(legacy)

    expect(createDefaultData().emergencyFund.incomeLowPercent).toBe(60)
    expect(createDefaultData().emergencyFund.incomeHighPercent).toBe(100)
    expect(data.emergencyFund.incomeLowPercent).toBe(60)
    expect(data.emergencyFund.incomeHighPercent).toBe(100)
  })

  it('defaults emergency fund target months to 12 while preserving saved values', () => {
    const legacy = {
      version: 1,
      income: { monthlyTakeHome: 4000, annualIncome: 48000, otherMonthlyIncome: 0 },
      categories: [],
      expenses: [],
      emergencyFund: { currentSavings: 0, fixedExpenses: [] },
    }

    const defaulted = createDefaultData()
    const seeded = normalizeData(legacy)
    const legacyWithTarget = { ...legacy, emergencyFund: { ...legacy.emergencyFund, targetMonths: 6 } }
    const preserved = normalizeData(legacyWithTarget)

    expect(defaulted.emergencyFund.targetMonths).toBe(12)
    expect(seeded.emergencyFund.targetMonths).toBe(12)
    expect(preserved.emergencyFund.targetMonths).toBe(6)
  })

  it('seeds default categories when saved categories are empty', () => {
    const original = createDefaultData()
    original.categories = []

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.categories.map((category) => category.name)).toEqual(
      createDefaultData().categories.map((category) => category.name),
    )
    expect(data.categories.filter((category) => category.isEssential).length).toBeGreaterThan(0)
  })

  it('preserves calculator inputs, view selections, and global allocation order', () => {
    const original = createDefaultData()
    original.calculators.budgetConstraints.enabled = false
    original.calculators.loan.view = 'manual'
    original.calculators.loan.budgetExtraPrincipal = 123.45
    original.calculators.loan.budgetExtraPrincipalMode = 'percent'
    original.calculators.mortgage.view = 'manual'
    original.calculators.mortgage.budgetExtraPrincipal = 40
    original.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    original.calculators.savingsGoals = [
      {
        id: 'goal-vacation',
        sortOrder: 0,
        goalName: 'Vacation',
        targetAmount: 8000,
        currentSavings: 1500,
        monthlyContribution: 250,
        monthlyContributionPercent: 35,
        contributionMode: 'percent',
        useRemainingIncome: false,
        annualReturn: 4,
        targetDate: '2027-12-01',
      },
      {
        ...original.calculators.savingsGoals[0],
        id: 'goal-roof',
        sortOrder: 1,
        goalName: 'New roof',
        monthlyContribution: 500,
      },
    ]
    original.calculators.allocationOrder = [
      savingsAllocationId('goal-roof'),
      'mortgage',
      savingsAllocationId('goal-vacation'),
      'loan',
    ]

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.budgetConstraints.enabled).toBe(false)
    expect(data.calculators.loan.view).toBe('manual')
    expect(data.calculators.loan.budgetExtraPrincipal).toBe(123.45)
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.mortgage.view).toBe('manual')
    expect(data.calculators.mortgage.budgetExtraPrincipal).toBe(40)
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.savingsGoals).toHaveLength(2)
    expect(data.calculators.savingsGoals[0]).toEqual(original.calculators.savingsGoals[0])
    expect(data.calculators.savingsGoals[1].goalName).toBe('New roof')
    expect(data.calculators.savingsGoals[1].monthlyContribution).toBe(500)
    expect(data.calculators.allocationOrder).toEqual([
      savingsAllocationId('goal-roof'),
      'mortgage',
      savingsAllocationId('goal-vacation'),
      'loan',
    ])
  })

  it('preserves a saved calculator card order', () => {
    const original = createDefaultData()
    original.calculators.calculatorOrder = ['loan', 'compound-interest', 'mortgage']

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.calculatorOrder).toEqual([
      'loan',
      'compound-interest',
      'mortgage',
      'discretionary-savings',
    ])
  })

  it('migrates a legacy single savings goal into the goals array', () => {
    const legacy = createDefaultData() as ReturnType<typeof createDefaultData> & {
      calculators: { savingsGoal: Record<string, unknown> }
    }
    delete (legacy.calculators as { savingsGoals?: unknown }).savingsGoals
    legacy.calculators.savingsGoal = {
      goalName: 'Legacy goal',
      targetAmount: 3000,
      currentSavings: 400,
      monthlyContribution: 175,
      monthlyContributionPercent: 20,
      contributionMode: 'percent',
      useRemainingIncome: false,
      annualReturn: 2,
      targetDate: '2028-06-01',
    }

    const data = normalizeData(JSON.parse(JSON.stringify(legacy)))

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.savingsGoals).toHaveLength(1)
    expect(data.calculators.savingsGoals[0].goalName).toBe('Legacy goal')
    expect(data.calculators.savingsGoals[0].monthlyContribution).toBe(175)
    expect(data.calculators.savingsGoals[0].monthlyContributionPercent).toBe(20)
    expect(data.calculators.savingsGoals[0].contributionMode).toBe('percent')
    expect(data.calculators.savingsGoals[0].id).toBeTruthy()
    expect(data.calculators.allocationOrder).toEqual([
      'loan',
      'mortgage',
      savingsAllocationId(data.calculators.savingsGoals[0].id),
    ])
  })

  it('preserves explicit zero values and an empty goals array instead of replacing them', () => {
    const original = createDefaultData()
    original.calculators.loan.inputs.principal = 0
    original.calculators.hourlyIncome.hourlyRate = 0
    original.calculators.savingsGoals[0].targetAmount = 0
    original.calculators.savingsGoals[0].monthlyContributionPercent = 0
    original.calculators.savingsGoals = []

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.loan.inputs.principal).toBe(0)
    expect(data.calculators.hourlyIncome.hourlyRate).toBe(0)
    expect(data.calculators.savingsGoals).toHaveLength(0)
    expect(data.calculators.allocationOrder).toEqual(['loan', 'mortgage'])
  })

  it('appends new savings goals to the global allocation order', () => {
    const original = createDefaultData()
    const newGoal = createSavingsGoal(1, { id: 'goal-new' })
    original.calculators.savingsGoals.push(newGoal)

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.allocationOrder.at(-1)).toBe(savingsAllocationId('goal-new'))
  })

  it('migrates v4 allocation priority stamps once and clamps stored work weeks to 52', () => {
    const legacy = JSON.parse(JSON.stringify(createDefaultData()))
    legacy.version = 4
    legacy.calculators.loan.allocationEditedAt = 0
    delete legacy.calculators.mortgage.allocationEditedAt
    legacy.calculators.savingsGoals[0].allocationEditedAt = 7
    legacy.calculators.hourlyIncome.weeksWorked = 60
    const goalId = legacy.calculators.savingsGoals[0].id as string

    const data = normalizeData(legacy)

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.allocationOrder).toEqual([
      savingsAllocationId(goalId),
      'mortgage',
      'loan',
    ])
    expect(data.calculators.loan).not.toHaveProperty('allocationEditedAt')
    expect(data.calculators.mortgage).not.toHaveProperty('allocationEditedAt')
    expect(data.calculators.savingsGoals[0]).not.toHaveProperty('allocationEditedAt')
    expect(data.calculators.hourlyIncome.weeksWorked).toBe(52)

    const migratedAgain = normalizeData(JSON.parse(JSON.stringify(data)))
    expect(migratedAgain.calculators.allocationOrder).toEqual(data.calculators.allocationOrder)
  })

  it('does not reorder a v5 global order when contribution values change', () => {
    const original = createDefaultData()
    const order = [...original.calculators.allocationOrder]
    original.calculators.loan.budgetExtraPrincipal = 999
    original.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    original.calculators.savingsGoals[0].monthlyContribution = 500
    original.calculators.savingsGoals[0].contributionMode = 'percent'

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.allocationOrder).toEqual(order)
  })

  it('migrates a saved primary currency without reordering v5 allocations', () => {
    const legacy = createDefaultData()
    legacy.version = 5
    legacy.primaryCurrency = 'eur'
    legacy.calculators.allocationOrder = ['mortgage', 'loan']

    const data = normalizeData(JSON.parse(JSON.stringify(legacy)))

    expect(data.version).toBe(DATA_VERSION)
    expect(data.primaryCurrency).toBe('EUR')
    expect(data.calculators.allocationOrder).toEqual([
      'mortgage',
      'loan',
      savingsAllocationId(legacy.calculators.savingsGoals[0].id),
    ])
  })

  it('falls back to USD for an invalid primary currency', () => {
    const original = createDefaultData()
    original.primaryCurrency = 'not-a-currency'

    expect(normalizeData(JSON.parse(JSON.stringify(original))).primaryCurrency).toBe('USD')
  })
})
