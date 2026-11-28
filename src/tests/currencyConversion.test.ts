import { describe, expect, it } from 'vitest'
import { convertFinanceData } from '../lib/currencyConversion'
import { createDefaultData, createSavingsGoal } from '../lib/storage'
import type { FinanceData } from '../types/finance'

function withKnownValues(): FinanceData {
  const data = createDefaultData()

  data.income = { monthlyTakeHome: 1000, annualIncome: 12000, otherMonthlyIncome: 100 }
  data.expenses = [
    {
      id: 'expense-1',
      name: 'Rent',
      amount: 500,
      frequency: 'monthly',
      categoryId: 'housing',
      isEssentialOverride: true,
      notes: 'Monthly rent',
    },
  ]
  data.emergencyFund = {
    targetMonths: 6,
    incomeLowPercent: 60,
    incomeHighPercent: 100,
    currentSavings: 2000,
    fixedExpenses: [{ id: 'fixed-1', name: 'Insurance', amount: 100, notes: 'Annual' }],
  }
  data.calculators.loan = {
    view: 'budget',
    inputs: {
      principal: 10000,
      annualRate: 5,
      years: 2,
      extraPrincipal: 50,
      startDate: '2026-01-01',
    },
    budgetExtraPrincipal: 25,
    budgetExtraPrincipalMode: 'amount',
  }
  data.calculators.mortgage = {
    view: 'budget',
    inputs: {
      homePrice: 200000,
      downPayment: 40000,
      annualRate: 6,
      years: 30,
      extraPrincipal: 10,
      propertyTax: 100,
      homeInsurance: 50,
      hoa: 5,
      pmi: 20,
    },
    budgetExtraPrincipal: null,
    budgetExtraPrincipalMode: 'percent',
  }
  data.calculators.compoundInterest = {
    initialDeposit: 500,
    periodicContribution: 100,
    annualRate: 6,
    compounding: 'monthly',
    years: 10,
    contributionAtBeginning: false,
  }
  data.calculators.hourlyIncome = {
    hourlyRate: 50,
    employmentType: 'full-time',
    hoursPerWeek: 40,
    weeksWorked: 52,
    overtimeHoursPerWeek: 2,
    overtimeMultiplier: 1.5,
    bonus: 200,
    taxPercent: 20,
  }
  data.calculators.savingsGoals = [
    createSavingsGoal(0, {
      id: 'goal-1',
      goalName: 'Trip',
      targetAmount: 5000,
      currentSavings: 1000,
      monthlyContribution: 200,
      monthlyContributionPercent: 75,
      contributionMode: 'amount',
      useRemainingIncome: true,
      annualReturn: 5,
      targetDate: '2027-01-01',
    }),
  ]

  return data
}

describe('currency conversion', () => {
  it('scales saved money amounts and preserves non-money settings', () => {
    const original = withKnownValues()
    const converted = convertFinanceData(original, 1.1, 'eur')

    expect(converted.primaryCurrency).toBe('EUR')
    expect(converted.version).toBe(original.version)
    expect(converted.categories).toEqual(original.categories)
    expect(converted.calculators.allocationOrder).toEqual(original.calculators.allocationOrder)

    expect(converted.income.monthlyTakeHome).toBeCloseTo(1100, 6)
    expect(converted.income.annualIncome).toBeCloseTo(13200, 6)
    expect(converted.income.otherMonthlyIncome).toBeCloseTo(110, 6)

    expect(converted.expenses[0].amount).toBeCloseTo(550, 6)
    expect(converted.expenses[0].name).toBe('Rent')
    expect(converted.expenses[0].frequency).toBe('monthly')
    expect(converted.expenses[0].categoryId).toBe('housing')

    expect(converted.emergencyFund.currentSavings).toBeCloseTo(2200, 6)
    expect(converted.emergencyFund.fixedExpenses[0].amount).toBeCloseTo(110, 6)
    expect(converted.emergencyFund.targetMonths).toBe(6)
    expect(converted.emergencyFund.incomeLowPercent).toBe(60)
    expect(converted.emergencyFund.incomeHighPercent).toBe(100)

    const loan = converted.calculators.loan
    expect(loan.inputs.principal).toBeCloseTo(11000, 6)
    expect(loan.inputs.extraPrincipal).toBeCloseTo(55, 6)
    expect(loan.budgetExtraPrincipal).toBeCloseTo(27.5, 6)
    expect(loan.inputs.annualRate).toBe(5)
    expect(loan.inputs.years).toBe(2)
    expect(loan.inputs.startDate).toBe('2026-01-01')
    expect(loan.budgetExtraPrincipalMode).toBe('amount')

    const mortgage = converted.calculators.mortgage
    expect(mortgage.inputs.homePrice).toBeCloseTo(220000, 6)
    expect(mortgage.inputs.downPayment).toBeCloseTo(44000, 6)
    expect(mortgage.inputs.extraPrincipal).toBeCloseTo(11, 6)
    expect(mortgage.inputs.propertyTax).toBeCloseTo(110, 6)
    expect(mortgage.inputs.homeInsurance).toBeCloseTo(55, 6)
    expect(mortgage.inputs.hoa).toBeCloseTo(5.5, 6)
    expect(mortgage.inputs.pmi).toBeCloseTo(22, 6)
    expect(mortgage.budgetExtraPrincipal).toBeNull()
    expect(mortgage.inputs.annualRate).toBe(6)
    expect(mortgage.inputs.years).toBe(30)

    const compound = converted.calculators.compoundInterest
    expect(compound.initialDeposit).toBeCloseTo(550, 6)
    expect(compound.periodicContribution).toBeCloseTo(110, 6)
    expect(compound.annualRate).toBe(6)
    expect(compound.compounding).toBe('monthly')
    expect(compound.years).toBe(10)
    expect(compound.contributionAtBeginning).toBe(false)

    const hourly = converted.calculators.hourlyIncome
    expect(hourly.hourlyRate).toBeCloseTo(55, 6)
    expect(hourly.bonus).toBeCloseTo(220, 6)
    expect(hourly.hoursPerWeek).toBe(40)
    expect(hourly.weeksWorked).toBe(52)
    expect(hourly.overtimeHoursPerWeek).toBe(2)
    expect(hourly.overtimeMultiplier).toBe(1.5)
    expect(hourly.taxPercent).toBe(20)

    const goal = converted.calculators.savingsGoals[0]
    expect(goal.targetAmount).toBeCloseTo(5500, 6)
    expect(goal.currentSavings).toBeCloseTo(1100, 6)
    expect(goal.monthlyContribution).toBeCloseTo(220, 6)
    expect(goal.monthlyContributionPercent).toBe(75)
    expect(goal.contributionMode).toBe('amount')
    expect(goal.annualReturn).toBe(5)
    expect(goal.targetDate).toBe('2027-01-01')
  })

  it('returns close to the original values on a round trip', () => {
    const original = withKnownValues()
    const converted = convertFinanceData(original, 1.1, 'EUR')
    const restored = convertFinanceData(converted, 1 / 1.1, 'USD')

    expect(restored.primaryCurrency).toBe('USD')
    expect(restored.income.monthlyTakeHome).toBeCloseTo(1000, 6)
    expect(restored.expenses[0].amount).toBeCloseTo(500, 6)
    expect(restored.calculators.loan.inputs.principal).toBeCloseTo(10000, 6)
    expect(restored.calculators.savingsGoals[0].targetAmount).toBeCloseTo(5000, 6)
  })

  it('ignores invalid rates and non-finite saved amounts', () => {
    const original = withKnownValues()

    const invalidRate = convertFinanceData(original, Number.NaN, 'EUR')
    expect(invalidRate.primaryCurrency).toBe('EUR')
    expect(invalidRate.income.monthlyTakeHome).toBe(1000)

    original.income.monthlyTakeHome = Number.NaN
    expect(convertFinanceData(original, 2, 'EUR').income.monthlyTakeHome).toBe(0)
  })
})
