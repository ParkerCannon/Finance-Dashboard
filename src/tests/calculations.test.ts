import { describe, expect, it } from 'vitest'
import {
  calculateCompoundInterest,
  calculateEmergencyFund,
  calculateHourlyIncome,
  calculateLoan,
  calculateMortgage,
  normalizeToMonthly,
} from '../lib/calculations'
import { createDefaultData } from '../lib/storage'
import type { FinanceData } from '../types/finance'

describe('frequency normalization', () => {
  it('converts common expense frequencies to monthly amounts', () => {
    expect(normalizeToMonthly(1200, 'monthly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(600, 'semimonthly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(300, 'weekly')).toBeCloseTo(1300, 6)
    expect(normalizeToMonthly(600, 'biweekly')).toBeCloseTo(1300, 6)
    expect(normalizeToMonthly(3600, 'quarterly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(12000, 'yearly')).toBeCloseTo(1000, 6)
    expect(normalizeToMonthly(500, 'one-time')).toBe(0)
  })
})

describe('mortgage calculator', () => {
  it('matches the standard amortization formula reference case', () => {
    const result = calculateMortgage({
      homePrice: 200000,
      downPayment: 0,
      annualRate: 6,
      years: 30,
      extraPrincipal: 0,
      propertyTax: 0,
      homeInsurance: 0,
      hoa: 0,
      pmi: 0,
    })

    expect(result.principalAndInterest).toBeCloseTo(1199.10, 2)
    expect(result.totalInterest).toBeCloseTo(231676.38, 1)
    expect(result.schedule).toHaveLength(360)
  })

  it('adds recurring ownership costs to the total monthly payment', () => {
    const result = calculateMortgage({
      homePrice: 200000,
      downPayment: 0,
      annualRate: 6,
      years: 30,
      extraPrincipal: 0,
      propertyTax: 300,
      homeInsurance: 150,
      hoa: 75,
      pmi: 100,
    })

    expect(result.totalMonthlyPayment).toBeCloseTo(1824.10, 2)
  })

  it('applies monthly extra principal and shortens the payoff schedule', () => {
    const base = calculateMortgage({
      homePrice: 200000,
      downPayment: 0,
      annualRate: 6,
      years: 30,
      extraPrincipal: 0,
      propertyTax: 300,
      homeInsurance: 150,
      hoa: 75,
      pmi: 100,
    })
    const result = calculateMortgage({
      homePrice: 200000,
      downPayment: 0,
      annualRate: 6,
      years: 30,
      extraPrincipal: 500,
      propertyTax: 300,
      homeInsurance: 150,
      hoa: 75,
      pmi: 100,
    })

    expect(result.principalAndInterestWithExtra).toBeCloseTo(result.principalAndInterest + 500, 6)
    expect(result.totalMonthlyPayment).toBeCloseTo(result.principalAndInterest + 1125, 6)
    expect(result.schedule[0].extraPrincipal).toBeCloseTo(500, 2)
    expect(result.schedule.length).toBeLessThan(base.schedule.length)
    expect(result.schedule[result.schedule.length - 1].balance).toBe(0)
    expect(result.totalInterest).toBeLessThan(base.totalInterest)
    expect(result.interestSaved).toBeCloseTo(base.totalInterest - result.totalInterest, 6)
  })
})

describe('loan calculator', () => {
  it('matches the standard loan payment reference case', () => {
    const result = calculateLoan({
      principal: 10000,
      annualRate: 12,
      years: 2,
      extraPrincipal: 0,
      startDate: '2026-01-01',
    })

    expect(result.monthlyPayment).toBeCloseTo(470.73, 2)
    expect(result.totalInterest).toBeCloseTo(1297.63, 2)
    expect(result.totalRepayment).toBeCloseTo(11297.63, 2)
  })

  it('handles zero-interest loans', () => {
    const result = calculateLoan({
      principal: 12000,
      annualRate: 0,
      years: 1,
      extraPrincipal: 0,
      startDate: '2026-01-01',
    })

    expect(result.monthlyPayment).toBeCloseTo(1000, 6)
    expect(result.totalInterest).toBe(0)
  })

  it('applies monthly extra principal and shortens the payoff schedule', () => {
    const base = calculateLoan({
      principal: 10000,
      annualRate: 12,
      years: 2,
      extraPrincipal: 0,
      startDate: '2026-01-01',
    })
    const result = calculateLoan({
      principal: 10000,
      annualRate: 12,
      years: 2,
      extraPrincipal: 100,
      startDate: '2026-01-01',
    })

    expect(result.monthlyPayment).toBeCloseTo(470.73, 2)
    expect(result.monthlyPaymentWithExtra).toBeCloseTo(570.73, 2)
    expect(result.schedule[0].interest).toBeCloseTo(100, 2)
    expect(result.schedule[0].principal).toBeCloseTo(470.73, 2)
    expect(result.schedule[0].extraPrincipal).toBeCloseTo(100, 2)
    expect(result.schedule[0].payment).toBeCloseTo(570.73, 2)
    expect(result.schedule.length).toBeLessThan(base.schedule.length)
    expect(result.schedule[result.schedule.length - 1].balance).toBe(0)
    expect(result.totalInterest).toBeLessThan(base.totalInterest)
    expect(result.interestSaved).toBeCloseTo(base.totalInterest - result.totalInterest, 6)
  })

  it('caps extra principal at the remaining balance', () => {
    const result = calculateLoan({
      principal: 100,
      annualRate: 0,
      years: 1,
      extraPrincipal: 1000,
      startDate: '2026-01-01',
    })

    expect(result.schedule).toHaveLength(1)
    expect(result.schedule[0].principal).toBeCloseTo(100, 6)
    expect(result.schedule[0].extraPrincipal).toBeCloseTo(100 - 100 / 12, 2)
    expect(result.schedule[0].payment).toBeCloseTo(100, 6)
    expect(result.totalRepayment).toBeCloseTo(100, 6)
  })
})

describe('compound interest calculator', () => {
  it('matches the future value reference case', () => {
    const result = calculateCompoundInterest({
      initialDeposit: 1000,
      periodicContribution: 100,
      annualRate: 6,
      compounding: 'monthly',
      years: 10,
      contributionAtBeginning: false,
    })

    expect(result.futureValue).toBeCloseTo(18207.33, 2)
    expect(result.totalContributions).toBeCloseTo(12000, 6)
    expect(result.totalInterest).toBeCloseTo(5207.33, 2)
    expect(result.yearly).toHaveLength(10)
  })

  it('produces a higher value for beginning-of-period contributions', () => {
    const end = calculateCompoundInterest({
      initialDeposit: 1000,
      periodicContribution: 100,
      annualRate: 6,
      compounding: 'monthly',
      years: 10,
      contributionAtBeginning: false,
    })
    const beginning = calculateCompoundInterest({
      initialDeposit: 1000,
      periodicContribution: 100,
      annualRate: 6,
      compounding: 'monthly',
      years: 10,
      contributionAtBeginning: true,
    })

    expect(beginning.futureValue).toBeGreaterThan(end.futureValue)
  })
})

describe('hourly income calculator', () => {
  it('matches the hourly-to-annual reference case', () => {
    const result = calculateHourlyIncome({
      hourlyRate: 25,
      employmentType: 'full-time',
      hoursPerWeek: 40,
      weeksWorked: 52,
      overtimeHoursPerWeek: 5,
      overtimeMultiplier: 1.5,
      bonus: 1000,
      taxPercent: 20,
    })

    expect(result.regularPay).toBe(52000)
    expect(result.overtimePay).toBe(9750)
    expect(result.grossAnnual).toBe(62750)
    expect(result.estimatedTaxes).toBe(12550)
    expect(result.netAnnual).toBe(50200)
    expect(result.netMonthly).toBeCloseTo(4183.33, 2)
  })

  it('applies full-time and part-time presets through hours per week', () => {
    const fullTime = calculateHourlyIncome({
      hourlyRate: 25,
      employmentType: 'full-time',
      hoursPerWeek: 40,
      weeksWorked: 52,
      overtimeHoursPerWeek: 0,
      overtimeMultiplier: 1.5,
      bonus: 0,
      taxPercent: 0,
    })
    const partTime = calculateHourlyIncome({
      hourlyRate: 25,
      employmentType: 'part-time',
      hoursPerWeek: 20,
      weeksWorked: 52,
      overtimeHoursPerWeek: 0,
      overtimeMultiplier: 1.5,
      bonus: 0,
      taxPercent: 0,
    })

    expect(fullTime.grossAnnual).toBe(52000)
    expect(partTime.grossAnnual).toBe(26000)
  })
})

describe('emergency fund calculations', () => {
  it('calculates both target methods and progress', () => {
    const base = createDefaultData()
    const data: FinanceData = {
      ...base,
      income: {
        monthlyTakeHome: 5000,
        annualIncome: 100000,
        otherMonthlyIncome: 0,
      },
      emergencyFund: {
        targetMonths: 6,
        incomeLowPercent: 10,
        incomeHighPercent: 30,
        currentSavings: 9000,
        fixedExpenses: [],
      },
      categories: [
        { id: 'essential', name: 'Essential', color: '#22c55e', isEssential: true, sortOrder: 0 },
        {
          id: 'optional',
          name: 'Optional',
          color: '#64748b',
          isEssential: false,
          sortOrder: 1,
        },
      ],
      expenses: [
        {
          id: 'rent',
          name: 'Rent',
          amount: 2500,
          frequency: 'monthly',
          categoryId: 'essential',
        },
        {
          id: 'utilities',
          name: 'Utilities',
          amount: 500,
          frequency: 'monthly',
          categoryId: 'essential',
        },
        {
          id: 'fun',
          name: 'Fun',
          amount: 200,
          frequency: 'monthly',
          categoryId: 'optional',
        },
      ],
    }

    const summary = calculateEmergencyFund(data)

    expect(summary.essentialMonthlyExpenses).toBe(3000)
    expect(summary.monthlyExpenses).toBe(3200)
    expect(summary.expensesTarget).toBe(18000)
    expect(summary.incomeLowTarget).toBe(10000)
    expect(summary.incomeHighTarget).toBe(30000)
    expect(summary.expensesProgress).toBeCloseTo(0.5, 6)
    expect(summary.monthsCovered).toBeCloseTo(3, 6)
  })

  it('adds fixed emergency expenses to the expenses-based target', () => {
    const base = createDefaultData()
    const data: FinanceData = {
      ...base,
      emergencyFund: {
        targetMonths: 6,
        incomeLowPercent: 10,
        incomeHighPercent: 30,
        currentSavings: 5000,
        fixedExpenses: [
          { id: 'car', name: 'Car repair', amount: 6000 },
          { id: 'deductible', name: 'Health deductible', amount: 2000 },
        ],
      },
      categories: [
        { id: 'essential', name: 'Essential', color: '#22c55e', isEssential: true, sortOrder: 0 },
      ],
      expenses: [
        {
          id: 'rent',
          name: 'Rent',
          amount: 2500,
          frequency: 'monthly',
          categoryId: 'essential',
        },
      ],
    }

    const summary = calculateEmergencyFund(data)

    expect(summary.essentialExpensesSubtotal).toBe(15000)
    expect(summary.fixedCostsTotal).toBe(8000)
    expect(summary.expensesTarget).toBe(23000)
    expect(summary.expensesProgress).toBeCloseTo(5000 / 23000, 6)
  })

  it('respects an individual essential override', () => {
    const base = createDefaultData()
    const data: FinanceData = {
      ...base,
      categories: [
        { id: 'optional', name: 'Optional', color: '#64748b', isEssential: false, sortOrder: 0 },
      ],
      expenses: [
        {
          id: 'internet',
          name: 'Internet',
          amount: 100,
          frequency: 'monthly',
          categoryId: 'optional',
          isEssentialOverride: true,
        },
      ],
    }

    expect(calculateEmergencyFund(data).essentialMonthlyExpenses).toBe(100)
  })
})
