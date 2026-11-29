import { describe, expect, it } from 'vitest'
import {
  buildBudgetAllocationRequests,
  calculateCompoundInterest,
  calculateEmergencyFund,
  calculateHourlyIncome,
  calculateLoan,
  calculateMonthlyBudget,
  calculateMortgage,
  calculateSavingsGoal,
  normalizeToMonthly,
  resolveBudgetAllocations,
  resolveBudgetExtraPrincipal,
  resolveMonthlyContribution,
  savingsAllocationId,
  surplusPercentFromAmount,
} from '../lib/calculations'
import { createDefaultData } from '../lib/storage'
import type {
  BudgetAllocationRequest,
  FinanceData,
  SavingsGoalInputs,
} from '../types/finance'

function budgetData(monthlyIncome: number, monthlyExpenses: number): FinanceData {
  const base = createDefaultData()
  return {
    ...base,
    income: {
      monthlyTakeHome: monthlyIncome,
      annualIncome: monthlyIncome * 12,
      otherMonthlyIncome: 0,
    },
    categories: [
      { id: 'essential', name: 'Essential', color: '#22c55e', isEssential: true, sortOrder: 0 },
    ],
    expenses:
      monthlyExpenses > 0
        ? [
            {
              id: 'expense',
              name: 'Monthly expense',
              amount: monthlyExpenses,
              frequency: 'monthly',
              categoryId: 'essential',
            },
          ]
        : [],
  }
}

function dateInputMonthsFromNow(months: number): string {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() + months)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function savingsInputs(overrides: Partial<SavingsGoalInputs> = {}): SavingsGoalInputs {
  return {
    goalName: 'Test goal',
    targetAmount: 1200,
    currentSavings: 200,
    monthlyContribution: 100,
    monthlyContributionPercent: 100,
    contributionMode: 'amount',
    useRemainingIncome: false,
    annualReturn: 0,
    targetDate: '',
    ...overrides,
  }
}

describe('frequency normalization', () => {
  it('converts common expense frequencies to monthly amounts', () => {
    expect(normalizeToMonthly(1200, 'monthly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(600, 'semimonthly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(300, 'weekly')).toBeCloseTo(1300, 6)
    expect(normalizeToMonthly(600, 'biweekly')).toBeCloseTo(1300, 6)
    expect(normalizeToMonthly(3600, 'quarterly')).toBeCloseTo(1200, 6)
    expect(normalizeToMonthly(12000, 'yearly')).toBeCloseTo(1000, 6)
    expect(normalizeToMonthly(500, 'one-time')).toBeCloseTo(500 / 12, 6)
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

  it('caps worked weeks at 52 in the calculation', () => {
    const capped = calculateHourlyIncome({
      hourlyRate: 25,
      employmentType: 'full-time',
      hoursPerWeek: 40,
      weeksWorked: 60,
      overtimeHoursPerWeek: 0,
      overtimeMultiplier: 1.5,
      bonus: 0,
      taxPercent: 0,
    })
    const maximum = calculateHourlyIncome({
      hourlyRate: 25,
      employmentType: 'full-time',
      hoursPerWeek: 40,
      weeksWorked: 52,
      overtimeHoursPerWeek: 0,
      overtimeMultiplier: 1.5,
      bonus: 0,
      taxPercent: 0,
    })

    expect(capped.grossAnnual).toBe(maximum.grossAnnual)
    expect(capped.totalHoursWorked).toBe(40 * 52)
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

describe('monthly budget calculations', () => {
  it('normalizes income and recurring expenses into remaining income', () => {
    const base = createDefaultData()
    const data: FinanceData = {
      ...base,
      income: {
        monthlyTakeHome: 5000,
        annualIncome: 60000,
        otherMonthlyIncome: 500,
      },
      categories: [
        { id: 'essential', name: 'Essential', color: '#22c55e', isEssential: true, sortOrder: 0 },
        { id: 'optional', name: 'Optional', color: '#64748b', isEssential: false, sortOrder: 1 },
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
          id: 'insurance',
          name: 'Insurance',
          amount: 1200,
          frequency: 'yearly',
          categoryId: 'essential',
        },
        {
          id: 'streaming',
          name: 'Streaming',
          amount: 50,
          frequency: 'monthly',
          categoryId: 'optional',
        },
        {
          id: 'repair',
          name: 'One-time repair',
          amount: 900,
          frequency: 'one-time',
          categoryId: 'essential',
        },
      ],
    }

    const budget = calculateMonthlyBudget(data)

    expect(budget.monthlyIncome).toBe(5500)
    expect(budget.monthlyExpenses).toBe(2725)
    expect(budget.essentialMonthlyExpenses).toBe(2675)
    expect(budget.remainingIncome).toBe(2775)
    expect(budget.discretionaryIncome).toBe(2825)
  })

  it('clamps remaining income at zero when expenses exceed income', () => {
    const budget = calculateMonthlyBudget(budgetData(1000, 1500))

    expect(budget.remainingIncome).toBe(0)
    expect(budget.discretionaryIncome).toBe(0)
  })
})

describe('budget-based payoff projections', () => {
  it('uses remaining income above the standard loan payment as extra principal', () => {
    const budget = calculateMonthlyBudget(budgetData(5000, 3800))
    const inputs = createDefaultData().calculators.loan.inputs
    const base = calculateLoan(inputs)
    const suggestedExtra = Math.max(0, budget.remainingIncome - base.monthlyPayment)
    const accelerated = calculateLoan({ ...inputs, extraPrincipal: suggestedExtra })

    expect(budget.remainingIncome).toBe(1200)
    expect(suggestedExtra).toBeGreaterThan(0)
    expect(accelerated.schedule[0].extraPrincipal).toBeCloseTo(suggestedExtra, 2)
    expect(accelerated.schedule.length).toBeLessThan(base.schedule.length)
    expect(accelerated.totalInterest).toBeLessThan(base.totalInterest)
  })

  it('subtracts every mortgage cost before applying remaining income to principal', () => {
    const budget = calculateMonthlyBudget(budgetData(5000, 2500))
    const inputs = {
      homePrice: 200000,
      downPayment: 0,
      annualRate: 6,
      years: 30,
      extraPrincipal: 0,
      propertyTax: 300,
      homeInsurance: 150,
      hoa: 75,
      pmi: 100,
    }
    const base = calculateMortgage(inputs)
    const suggestedExtra = Math.max(0, budget.remainingIncome - base.totalMonthlyPayment)
    const accelerated = calculateMortgage({ ...inputs, extraPrincipal: suggestedExtra })

    expect(base.totalMonthlyPayment).toBeCloseTo(1824.1, 2)
    expect(suggestedExtra).toBeCloseTo(675.9, 2)
    expect(accelerated.schedule[0].extraPrincipal).toBeCloseTo(suggestedExtra, 2)
    expect(accelerated.totalMonthlyPayment).toBeCloseTo(
      base.totalMonthlyPayment + suggestedExtra,
      2,
    )
    expect(accelerated.schedule.length).toBeLessThan(base.schedule.length)
    expect(accelerated.totalInterest).toBeLessThan(base.totalInterest)
  })

  it('applies a percentage of remaining income even when suggested surplus is zero', () => {
    expect(resolveBudgetExtraPrincipal(800, 1000, null, 'percent')).toBe(800)
    expect(resolveBudgetExtraPrincipal(800, 1000, 25, 'percent')).toBe(250)
    expect(resolveBudgetExtraPrincipal(800, 1000, 150, 'percent')).toBe(1500)
    expect(resolveBudgetExtraPrincipal(800, 1000, 250, 'amount')).toBe(250)
    expect(resolveBudgetExtraPrincipal(800, 1000, -50, 'amount')).toBe(0)
    expect(resolveBudgetExtraPrincipal(0, 1000, 25, 'percent')).toBe(250)
    expect(surplusPercentFromAmount(800, 1200)).toBe(150)
    expect(surplusPercentFromAmount(0, 500)).toBe(100)
  })

  it('scales the payoff schedule when a percentage of remaining income is applied', () => {
    const inputs = createDefaultData().calculators.loan.inputs
    const base = calculateLoan(inputs)
    const suggestedExtra = 600
    const remainingIncome = 800
    const halfExtra = resolveBudgetExtraPrincipal(suggestedExtra, remainingIncome, 50, 'percent')
    const fullExtra = resolveBudgetExtraPrincipal(suggestedExtra, remainingIncome, null, 'percent')
    const half = calculateLoan({ ...inputs, extraPrincipal: halfExtra })
    const full = calculateLoan({ ...inputs, extraPrincipal: fullExtra })

    expect(halfExtra).toBe(400)
    expect(half.schedule[0].extraPrincipal).toBeCloseTo(400, 2)
    expect(full.schedule[0].extraPrincipal).toBeCloseTo(600, 2)
    expect(full.schedule.length).toBeLessThanOrEqual(half.schedule.length)
    expect(base.schedule.length).toBeGreaterThanOrEqual(half.schedule.length)
  })
})

describe('discretionary savings calculator', () => {
  it('projects a zero-interest goal and milestone dates', () => {
    const result = calculateSavingsGoal(savingsInputs())

    expect(result.monthsToGoal).toBe(10)
    expect(result.projectedBalance).toBeCloseTo(1200, 6)
    expect(result.totalContributions).toBeCloseTo(1000, 6)
    expect(result.totalInterest).toBe(0)
    expect(result.requiredMonthlyContribution).toBeNull()
    expect(result.milestones).toHaveLength(4)
    expect(result.milestones[0].label).toBe('25%')
    expect(result.milestones[3].month).toBe(10)
  })

  it('reports goals that are already reached without adding more contributions', () => {
    const result = calculateSavingsGoal(
      savingsInputs({ targetAmount: 1000, currentSavings: 1200 }),
    )

    expect(result.monthsToGoal).toBe(0)
    expect(result.schedule).toHaveLength(0)
    expect(result.projectedBalance).toBe(1200)
    expect(result.totalContributions).toBe(0)
    expect(result.milestones).toHaveLength(4)
    expect(result.milestones.every((milestone) => milestone.month === 0)).toBe(true)
  })

  it('calculates the contribution required for an optional target date', () => {
    const result = calculateSavingsGoal(
      savingsInputs({
        targetAmount: 1000,
        currentSavings: 100,
        targetDate: dateInputMonthsFromNow(3),
      }),
    )

    expect(result.requiredMonthlyContribution).toBeCloseTo(225, 2)
  })

  it('derives the contribution from remaining income in amount and percent modes', () => {
    expect(resolveMonthlyContribution(savingsInputs(), 1500)).toBe(100)
    expect(resolveMonthlyContribution(savingsInputs({ useRemainingIncome: true }), 1500)).toBe(1500)
    expect(
      resolveMonthlyContribution(
        savingsInputs({ contributionMode: 'percent', monthlyContributionPercent: 25 }),
        1500,
      ),
    ).toBe(375)
    expect(
      resolveMonthlyContribution(
        savingsInputs({ contributionMode: 'percent', monthlyContributionPercent: 150 }),
        1500,
      ),
    ).toBe(2250)
  })

  it('updates the savings timeline when a percentage contribution changes', () => {
    const quarterInputs = savingsInputs({
      targetAmount: 5000,
      contributionMode: 'percent',
      monthlyContributionPercent: 25,
    })
    const halfInputs = savingsInputs({
      targetAmount: 5000,
      contributionMode: 'percent',
      monthlyContributionPercent: 50,
    })
    const quarter = calculateSavingsGoal({
      ...quarterInputs,
      monthlyContribution: resolveMonthlyContribution(quarterInputs, 1000),
    })
    const half = calculateSavingsGoal({
      ...halfInputs,
      monthlyContribution: resolveMonthlyContribution(halfInputs, 1000),
    })

    expect(quarter.monthsToGoal).toBe(20)
    expect(half.monthsToGoal).toBe(10)
    expect(half.yearly[half.yearly.length - 1].year).toBeCloseTo(10 / 12, 6)
  })
})

describe('shared remaining income allocation', () => {
  function request(
    id: string,
    requested: number,
    overrides: Partial<BudgetAllocationRequest> = {},
  ): BudgetAllocationRequest {
    return {
      id,
      label: id,
      kind: 'amount',
      requested,
      requestedPercent: null,
      priority: 0,
      displayOrder: 0,
      ...overrides,
    }
  }

  it('passes through requests that fit inside Remaining income', () => {
    const result = resolveBudgetAllocations([request('loan', 300), request('goal', 200)], 1000, true)

    expect(result.totalRequested).toBe(500)
    expect(result.totalAllocated).toBe(500)
    expect(result.available).toBe(500)
    expect(result.overAllocated).toBe(0)
    expect(result.allocations.every((allocation) => !allocation.clamped)).toBe(true)
  })

  it('gives the first global priority request the first claim on dollars', () => {
    const result = resolveBudgetAllocations(
      [
        request('older', 600, { priority: 1 }),
        request('newer', 600, { priority: 5 }),
      ],
      1000,
      true,
    )

    expect(result.allocations.map((allocation) => allocation.id)).toEqual(['newer', 'older'])
    expect(result.byId.newer.effective).toBe(600)
    expect(result.byId.older.effective).toBe(400)
    expect(result.byId.older.clamped).toBe(true)
  })

  it('uses display order to break priority ties regardless of input order', () => {
    const forward = resolveBudgetAllocations(
      [request('a', 600, { priority: 2, displayOrder: 0 }), request('b', 600, { priority: 2, displayOrder: 1 })],
      1000,
      true,
    )
    const reverse = resolveBudgetAllocations(
      [request('b', 600, { priority: 2, displayOrder: 1 }), request('a', 600, { priority: 2, displayOrder: 0 })],
      1000,
      true,
    )

    expect(forward.byId.a.effective).toBe(600)
    expect(forward.byId.b.effective).toBe(400)
    expect(reverse.byId.a.effective).toBe(600)
    expect(reverse.byId.b.effective).toBe(400)
  })

  it('clamps competing 100 percent requests to the dollars left for each', () => {
    const result = resolveBudgetAllocations(
      [
        request('first', 1000, { kind: 'percent', requestedPercent: 100, priority: 4 }),
        request('second', 1000, { kind: 'percent', requestedPercent: 100, priority: 3 }),
      ],
      1000,
      true,
    )

    expect(result.byId.first.effective).toBe(1000)
    expect(result.byId.first.effectivePercent).toBe(100)
    expect(result.byId.second.effective).toBe(0)
    expect(result.byId.second.effectivePercent).toBe(0)
    expect(result.byId.second.clamped).toBe(true)
  })

  it('clamps a percent request above 100 percent to the full remaining pool', () => {
    const result = resolveBudgetAllocations(
      [request('large', 1500, { kind: 'percent', requestedPercent: 150, priority: 1 })],
      1000,
      true,
    )

    expect(result.byId.large.effective).toBe(1000)
    expect(result.byId.large.effectivePercent).toBe(100)
    expect(result.byId.large.requestedPercent).toBe(150)
    expect(result.byId.large.clamped).toBe(true)
  })

  it('leaves requests untouched when the shared constraint is disabled', () => {
    const result = resolveBudgetAllocations(
      [
        request('loan', 600, { kind: 'percent', requestedPercent: 60 }),
        request('goal', 600, { kind: 'percent', requestedPercent: 60, priority: 1 }),
      ],
      1000,
      false,
    )

    expect(result.enabled).toBe(false)
    expect(result.byId.loan.effective).toBe(600)
    expect(result.byId.goal.effective).toBe(600)
    expect(result.byId.goal.effectivePercent).toBe(60)
    expect(result.overAllocated).toBe(0)
    expect(result.allocations.every((allocation) => !allocation.clamped)).toBe(true)
  })

  it('treats contribution percentages as a share of total Remaining income', () => {
    const data = budgetData(1000, 0)
    data.calculators.loan.view = 'manual'
    data.calculators.mortgage.view = 'manual'
    data.calculators.savingsGoals = [
      {
        ...savingsInputs({ contributionMode: 'percent', monthlyContributionPercent: 25 }),
        id: 'goal-quarter',
        sortOrder: 0,
      },
    ]
    data.calculators.allocationOrder = [
      savingsAllocationId('goal-quarter'),
      'mortgage',
      'loan',
    ]

    const requests = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))

    expect(requests).toHaveLength(1)
    expect(requests[0].id).toBe(savingsAllocationId('goal-quarter'))
    expect(requests[0].kind).toBe('percent')
    expect(requests[0].requestedPercent).toBe(25)
    expect(requests[0].priority).toBe(3)
    expect(requests[0].requested).toBeCloseTo(250, 6)
  })

  it('represents an untouched percent mode as a residual percent claim', () => {
    const data = budgetData(1000, 0)
    data.calculators.loan.view = 'budget'
    data.calculators.loan.budgetExtraPrincipal = null
    data.calculators.loan.budgetExtraPrincipalMode = 'percent'
    data.calculators.mortgage.view = 'manual'
    data.calculators.savingsGoals = []

    const requests = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))
    const suggested = calculateLoan(data.calculators.loan.inputs).monthlyPayment

    expect(requests).toHaveLength(1)
    expect(requests[0].kind).toBe('percent')
    expect(requests[0].requested).toBeCloseTo(1000 - suggested, 6)
    expect(requests[0].requestedPercent).toBeCloseTo(((1000 - suggested) / 1000) * 100, 2)
  })

  it('builds requests only from active budget payoff fields and savings goals', () => {
    const data = budgetData(1000, 0)
    data.calculators.loan.view = 'budget'
    data.calculators.loan.budgetExtraPrincipal = 200
    data.calculators.loan.budgetExtraPrincipalMode = 'amount'
    data.calculators.mortgage.view = 'manual'
    data.calculators.savingsGoals = [
      {
        ...savingsInputs({ contributionMode: 'percent', monthlyContributionPercent: 25 }),
        id: 'goal-quarter',
        sortOrder: 0,
      },
    ]

    const requests = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))

    expect(requests.map((item) => item.id)).toEqual(['loan', savingsAllocationId('goal-quarter')])
    expect(requests.map((item) => item.requested)).toEqual([200, 250])
    expect(requests[0].label).toBe('Loan remaining surplus applied')
    expect(requests[1].label).toBe('Test goal remaining surplus allocated')
  })

  it('derives request priority from the global allocation order', () => {
    const data = budgetData(1000, 0)
    data.calculators.loan.view = 'budget'
    data.calculators.loan.budgetExtraPrincipal = 200
    data.calculators.mortgage.view = 'budget'
    data.calculators.mortgage.budgetExtraPrincipal = 200
    data.calculators.savingsGoals = [
      {
        ...savingsInputs(),
        id: 'goal-first',
        sortOrder: 0,
        monthlyContribution: 200,
      },
      {
        ...savingsInputs(),
        id: 'goal-second',
        sortOrder: 1,
        monthlyContribution: 200,
      },
    ]
    data.calculators.allocationOrder = [
      savingsAllocationId('goal-second'),
      'loan',
      'mortgage',
      savingsAllocationId('goal-first'),
    ]

    const requests = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))
    const allocation = resolveBudgetAllocations(requests, 1000, true)

    expect(requests.map((item) => item.priority)).toEqual([3, 2, 1, 4])
    expect(allocation.allocations.map((item) => item.id)).toEqual([
      savingsAllocationId('goal-second'),
      'loan',
      'mortgage',
      savingsAllocationId('goal-first'),
    ])
  })

  it('keeps global priority unchanged when contribution values are edited', () => {
    const data = budgetData(1000, 0)
    data.calculators.loan.view = 'budget'
    data.calculators.loan.budgetExtraPrincipal = 200
    data.calculators.mortgage.view = 'budget'
    data.calculators.mortgage.budgetExtraPrincipal = 200
    data.calculators.savingsGoals = [
      {
        ...savingsInputs(),
        id: 'goal-one',
        sortOrder: 0,
        monthlyContribution: 200,
      },
    ]
    data.calculators.allocationOrder = [
      'mortgage',
      savingsAllocationId('goal-one'),
      'loan',
    ]
    const before = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))
    const order = [...data.calculators.allocationOrder]

    data.calculators.loan.budgetExtraPrincipal = 500
    data.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    data.calculators.savingsGoals[0].monthlyContribution = 75
    data.calculators.savingsGoals[0].contributionMode = 'percent'
    data.calculators.savingsGoals[0].monthlyContributionPercent = 40

    const after = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))

    expect(data.calculators.allocationOrder).toEqual(order)
    expect(after.map((item) => item.priority)).toEqual(before.map((item) => item.priority))
  })
})
