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
    expect(data.calculators.loan.view).toBe('budget')
    expect(data.calculators.loan.budgetExtraPrincipal).toBeNull()
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('amount')
    expect(data.calculators.loan.inputs.principal).toBe(10000)
    expect(data.calculators.mortgage.view).toBe('budget')
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('amount')
    expect(data.calculators.savingsGoal.useRemainingIncome).toBe(true)
    expect(data.calculators.savingsGoal.monthlyContribution).toBe(0)
    expect(data.calculators.savingsGoal.monthlyContributionPercent).toBe(100)
    expect(data.calculators.savingsGoal.contributionMode).toBe('amount')
  })

  it('preserves calculator inputs and view selections across normalization', () => {
    const original = createDefaultData()
    original.calculators.loan.view = 'manual'
    original.calculators.loan.budgetExtraPrincipal = 123.45
    original.calculators.loan.budgetExtraPrincipalMode = 'percent'
    original.calculators.mortgage.view = 'manual'
    original.calculators.mortgage.budgetExtraPrincipal = 40
    original.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    original.calculators.savingsGoal = {
      goalName: 'Vacation',
      targetAmount: 8000,
      currentSavings: 1500,
      monthlyContribution: 250,
      monthlyContributionPercent: 35,
      contributionMode: 'percent',
      useRemainingIncome: false,
      annualReturn: 4,
      targetDate: '2027-12-01',
    }

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.loan.view).toBe('manual')
    expect(data.calculators.loan.budgetExtraPrincipal).toBe(123.45)
    expect(data.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.mortgage.view).toBe('manual')
    expect(data.calculators.mortgage.budgetExtraPrincipal).toBe(40)
    expect(data.calculators.mortgage.budgetExtraPrincipalMode).toBe('percent')
    expect(data.calculators.savingsGoal).toEqual(original.calculators.savingsGoal)
  })

  it('preserves explicit zero values instead of replacing them with defaults', () => {
    const original = createDefaultData()
    original.calculators.loan.inputs.principal = 0
    original.calculators.hourlyIncome.hourlyRate = 0
    original.calculators.savingsGoal.targetAmount = 0

    const data = normalizeData(JSON.parse(JSON.stringify(original)))

    expect(data.calculators.loan.inputs.principal).toBe(0)
    expect(data.calculators.hourlyIncome.hourlyRate).toBe(0)
    expect(data.calculators.savingsGoal.targetAmount).toBe(0)
  })
})
