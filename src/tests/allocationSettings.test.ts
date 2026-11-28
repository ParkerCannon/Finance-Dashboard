import { describe, expect, it } from 'vitest'
import {
  applyAllocationRequestUpdate,
  createAllocationModeUpdate,
  createAllocationValueUpdate,
  formatAllocationDetail,
  getAllocationEditorValue,
  normalizeAllocationShares,
  reorderAllocationOrder,
} from '../lib/allocationSettings'
import {
  buildBudgetAllocationRequests,
  calculateMonthlyBudget,
  resolveBudgetAllocations,
  savingsAllocationId,
} from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'
import { createDefaultData } from '../lib/storage'
import type { BudgetAllocation, FinanceData } from '../types/finance'

function allocationData(): FinanceData {
  const data = createDefaultData()
  data.income.monthlyTakeHome = 1000
  data.expenses = []
  data.calculators.loan.view = 'budget'
  data.calculators.mortgage.view = 'budget'
  data.calculators.allocationOrder = [
    savingsAllocationId(data.calculators.savingsGoals[0].id),
    'mortgage',
    'loan',
  ]
  return data
}

function allocationFor(data: FinanceData) {
  const budget = calculateMonthlyBudget(data)
  return resolveBudgetAllocations(
    buildBudgetAllocationRequests(data, budget),
    budget.remainingIncome,
    true,
  )
}

describe('allocation detail formatting', () => {
  const percentItem: BudgetAllocation = {
    id: 'loan',
    label: 'Loan',
    kind: 'percent',
    requested: 250,
    requestedPercent: 25,
    priority: 1,
    displayOrder: 0,
    effective: 250,
    effectivePercent: 25,
    clamped: false,
  }

  it('shows dollar amounts alongside percent claims', () => {
    expect(formatAllocationDetail(percentItem, 'percent')).toBe(
      `Requested 25% (${formatCurrency(250)}); allocated 25% (${formatCurrency(250)})`,
    )
  })

  it('keeps amount claims in dollars only', () => {
    expect(formatAllocationDetail({ ...percentItem, kind: 'amount' }, 'amount')).toBe(
      `Requested ${formatCurrency(250)}; allocated ${formatCurrency(250)}`,
    )
  })
})

describe('allocation normalization', () => {
  it('scales every active request proportionally to 100% and keeps modes and order', () => {
    const data = allocationData()
    const base = data.calculators.savingsGoals[0]
    data.calculators.loan.budgetExtraPrincipalMode = 'percent'
    data.calculators.loan.budgetExtraPrincipal = 80
    data.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    data.calculators.mortgage.budgetExtraPrincipal = 60
    data.calculators.savingsGoals = [
      {
        ...base,
        id: 'goal-percent',
        contributionMode: 'percent',
        monthlyContributionPercent: 40,
        monthlyContribution: 999,
        useRemainingIncome: false,
      },
      {
        ...base,
        id: 'goal-amount',
        contributionMode: 'amount',
        monthlyContribution: 200,
        monthlyContributionPercent: 999,
        useRemainingIncome: false,
      },
    ]
    const originalOrder = [...data.calculators.allocationOrder]

    const next = normalizeAllocationShares(data)

    expect(next.calculators.allocationOrder).toEqual(originalOrder)
    expect(next.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(next.calculators.loan.budgetExtraPrincipal).toBe(40)
    expect(next.calculators.mortgage.budgetExtraPrincipalMode).toBe('percent')
    expect(next.calculators.mortgage.budgetExtraPrincipal).toBe(30)
    expect(next.calculators.savingsGoals[0]).toMatchObject({
      contributionMode: 'percent',
      monthlyContribution: 200,
      monthlyContributionPercent: 20,
      useRemainingIncome: true,
    })
    expect(next.calculators.savingsGoals[1]).toMatchObject({
      contributionMode: 'amount',
      monthlyContribution: 100,
      monthlyContributionPercent: 10,
      useRemainingIncome: false,
    })
    expect(allocationFor(next).totalRequested).toBe(1000)
  })

  it('rounds to an exact 100% total and splits evenly when nothing is entered', () => {
    const data = allocationData()
    const base = data.calculators.savingsGoals[0]
    data.calculators.loan.view = 'manual'
    data.calculators.mortgage.view = 'manual'
    data.calculators.savingsGoals = [1, 2, 3].map((index) => ({
      ...base,
      id: `goal-${index}`,
      contributionMode: 'percent' as const,
      monthlyContributionPercent: 1,
      monthlyContribution: 0,
      useRemainingIncome: true,
    }))

    const rounded = normalizeAllocationShares(data)
    expect(rounded.calculators.savingsGoals.map((goal) => goal.monthlyContributionPercent)).toEqual(
      [33.34, 33.33, 33.33],
    )

    data.calculators.savingsGoals = data.calculators.savingsGoals.map((goal) => ({
      ...goal,
      monthlyContributionPercent: 0,
    }))
    const split = normalizeAllocationShares(data)
    expect(split.calculators.savingsGoals.map((goal) => goal.monthlyContributionPercent)).toEqual([
      33.34, 33.33, 33.33,
    ])
  })
})

describe('inline allocation settings', () => {
  it('uses the stored request when an allocation field gains focus', () => {
    const data = allocationData()
    data.calculators.loan.budgetExtraPrincipal = 250
    data.calculators.loan.budgetExtraPrincipalMode = 'amount'
    data.calculators.mortgage.budgetExtraPrincipal = 20
    data.calculators.mortgage.budgetExtraPrincipalMode = 'percent'
    data.calculators.savingsGoals[0].contributionMode = 'percent'
    data.calculators.savingsGoals[0].monthlyContributionPercent = 35
    const allocation = allocationFor(data)

    expect(getAllocationEditorValue(data, allocation.byId.loan, 1000)).toEqual({
      mode: 'amount',
      value: 250,
    })
    expect(getAllocationEditorValue(data, allocation.byId.mortgage, 1000)).toEqual({
      mode: 'percent',
      value: 20,
    })
    expect(
      getAllocationEditorValue(
        data,
        allocation.byId[savingsAllocationId(data.calculators.savingsGoals[0].id)],
        1000,
      ),
    ).toEqual({ mode: 'percent', value: 35 })
  })

  it('converts the current requested claim when the mode changes', () => {
    const data = allocationData()
    data.calculators.loan.budgetExtraPrincipal = 250
    data.calculators.loan.budgetExtraPrincipalMode = 'amount'
    const allocation = allocationFor(data)
    const loan = allocation.byId.loan

    expect(createAllocationModeUpdate(data, loan, 'percent', 1000)).toEqual({
      allocationId: 'loan',
      mode: 'percent',
      value: 25,
    })
    expect(createAllocationModeUpdate(data, loan, 'amount', 1000)).toEqual({
      allocationId: 'loan',
      mode: 'amount',
      value: 250,
    })
  })

  it('keeps a suggested residual claim unset when switching modes', () => {
    const data = allocationData()
    data.calculators.loan.budgetExtraPrincipalMode = 'percent'
    const allocation = allocationFor(data)
    const update = createAllocationModeUpdate(data, allocation.byId.loan, 'amount', 1000)
    const next = applyAllocationRequestUpdate(data, update)

    expect(update.value).toBeNull()
    expect(next.calculators.loan.budgetExtraPrincipal).toBeNull()
    expect(next.calculators.loan.budgetExtraPrincipalMode).toBe('amount')
    expect(allocation.byId.loan.kind).toBe('percent')
  })

  it('writes edited values to the matching calculator fields', () => {
    const data = allocationData()
    const goalId = data.calculators.savingsGoals[0].id
    const loan = applyAllocationRequestUpdate(
      data,
      createAllocationValueUpdate(
        {
          id: 'loan',
          label: 'Loan',
          kind: 'amount',
          requested: 250,
          requestedPercent: null,
          priority: 1,
          displayOrder: 0,
          effective: 250,
          effectivePercent: null,
          clamped: false,
        },
        'percent',
        40,
      ),
    )
    const mortgage = applyAllocationRequestUpdate(loan, {
      allocationId: 'mortgage',
      mode: 'amount',
      value: 300,
    })
    const savings = applyAllocationRequestUpdate(mortgage, {
      allocationId: savingsAllocationId(goalId),
      mode: 'percent',
      value: 15,
    })

    expect(loan.calculators.loan.budgetExtraPrincipalMode).toBe('percent')
    expect(loan.calculators.loan.budgetExtraPrincipal).toBe(40)
    expect(mortgage.calculators.mortgage.budgetExtraPrincipalMode).toBe('amount')
    expect(mortgage.calculators.mortgage.budgetExtraPrincipal).toBe(300)
    expect(savings.calculators.savingsGoals[0].contributionMode).toBe('percent')
    expect(savings.calculators.savingsGoals[0].monthlyContributionPercent).toBe(15)
    expect(savings.calculators.savingsGoals[0].useRemainingIncome).toBe(true)
  })

  it('moves allocation ids without changing any saved request values', () => {
    const data = allocationData()
    const goalAllocationId = savingsAllocationId(data.calculators.savingsGoals[0].id)
    const order = data.calculators.allocationOrder
    const moved = reorderAllocationOrder(order, 'loan', 0)

    expect(order).toEqual([goalAllocationId, 'mortgage', 'loan'])
    expect(moved).toEqual(['loan', goalAllocationId, 'mortgage'])
    expect(reorderAllocationOrder(order, 'loan', 2)).toBe(order)
    expect(reorderAllocationOrder(order, 'missing', 0)).toBe(order)
  })

  it('does not change global priority when allocation values or modes are edited', () => {
    const data = allocationData()
    const goalAllocationId = savingsAllocationId(data.calculators.savingsGoals[0].id)
    const order = [...data.calculators.allocationOrder]
    const before = buildBudgetAllocationRequests(data, calculateMonthlyBudget(data))
    const afterUpdates = [
      { allocationId: 'loan', mode: 'percent' as const, value: 25 },
      { allocationId: 'mortgage', mode: 'amount' as const, value: 200 },
      { allocationId: goalAllocationId, mode: 'amount' as const, value: 75 },
    ].reduce(applyAllocationRequestUpdate, data)
    const after = buildBudgetAllocationRequests(afterUpdates, calculateMonthlyBudget(afterUpdates))

    expect(afterUpdates.calculators.allocationOrder).toEqual(order)
    expect(after.map((item) => item.priority)).toEqual(before.map((item) => item.priority))
  })
})
