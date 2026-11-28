import { describe, expect, it } from 'vitest'
import { createDefaultData, DATA_VERSION, normalizeData } from '../lib/storage'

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

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.budgetConstraints.enabled).toBe(true)
    expect(data.calculators.loan.view).toBe('budget')
    expect(data.calculators.loan.budgetExtraPrincipal).toBeNull()
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('amount')
    expect(data.calculators.loan.allocationEditedAt).toBe(3)
    expect(data.calculators.loan.inputs.principal).toBe(10000)
    expect(data.calculators.mortgage.view).toBe('budget')
    expect(data.calculators.mortgage.allocationEditedAt).toBe(2)
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('amount')
    expect(data.calculators.savingsGoals).toHaveLength(1)
    expect(data.calculators.savingsGoals[0].useRemainingIncome).toBe(true)
    expect(data.calculators.savingsGoals[0].monthlyContribution).toBe(0)
    expect(data.calculators.savingsGoals[0].monthlyContributionPercent).toBe(100)
    expect(data.calculators.savingsGoals[0].contributionMode).toBe('amount')
    expect(data.calculators.savingsGoals[0].id).toBeTruthy()
    expect(data.calculators.savingsGoals[0].sortOrder).toBe(0)
    expect(data.calculators.savingsGoals[0].allocationEditedAt).toBe(0)
  })

  it('preserves calculator inputs and view selections across normalization', () => {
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
        allocationEditedAt: 9,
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
  })

  it('migrates v3 allocation priorities and clamps stored work weeks to 52', () => {
    const legacy = JSON.parse(JSON.stringify(createDefaultData()))
    legacy.version = 3
    legacy.calculators.loan.allocationEditedAt = 0
    delete legacy.calculators.mortgage.allocationEditedAt
    delete legacy.calculators.savingsGoals[0].allocationEditedAt
    legacy.calculators.hourlyIncome.weeksWorked = 60

    const data = normalizeData(legacy)

    expect(data.version).toBe(DATA_VERSION)
    expect(data.calculators.loan.allocationEditedAt).toBe(0)
    expect(data.calculators.mortgage.allocationEditedAt).toBe(2)
    expect(data.calculators.savingsGoals[0].allocationEditedAt).toBe(0)
    expect(data.calculators.hourlyIncome.weeksWorked).toBe(52)
  })
})
