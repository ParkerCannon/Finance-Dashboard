import { describe, expect, it } from 'vitest'
import {
  applyAllocationRequestUpdate,
  createAllocationModeUpdate,
  createAllocationValueUpdate,
  createSavingsPairUpdate,
  formatAllocationDetail,
  getAllocationEditorValue,
  getSavingsAllocationPair,
  normalizeSavingsAllocations,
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

describe('savings allocation normalization', () => {
  it('syncs stored dollars and percent without changing modes or order', () => {
    const data = allocationData()
    const base = data.calculators.savingsGoals[0]
    data.calculators.savingsGoals = [
      {
        ...base,
        id: 'goal-percent',
        contributionMode: 'percent',
        monthlyContributionPercent: 25,
        monthlyContribution: 123,
        useRemainingIncome: false,
      },
      {
        ...base,
        id: 'goal-amount',
        contributionMode: 'amount',
        monthlyContribution: 400,
        monthlyContributionPercent: 99,
        useRemainingIncome: false,
      },
    ]
    const originalOrder = [...data.calculators.allocationOrder]

    const next = normalizeSavingsAllocations(data)

    expect(next.calculators.allocationOrder).toEqual(originalOrder)
    expect(next.calculators.savingsGoals[0].contributionMode).toBe('percent')
    expect(next.calculators.savingsGoals[0].monthlyContribution).toBe(250)
    expect(next.calculators.savingsGoals[0].monthlyContributionPercent).toBe(25)
    expect(next.calculators.savingsGoals[1].contributionMode).toBe('amount')
    expect(next.calculators.savingsGoals[1].monthlyContribution).toBe(400)
    expect(next.calculators.savingsGoals[1].monthlyContributionPercent).toBe(40)
  })
})

describe('savings allocation pairs', () => {
  it('exposes dollars and percent together for each savings goal', () => {
    const data = allocationData()
    const goal = data.calculators.savingsGoals[0]
    goal.contributionMode = 'percent'
    goal.monthlyContributionPercent = 25
    goal.monthlyContribution = 123

    const pair = getSavingsAllocationPair(data, savingsAllocationId(goal.id))

    expect(pair).toEqual({
      goalId: goal.id,
      mode: 'percent',
      amount: 123,
      percent: 25,
    })

    const normalized = normalizeSavingsAllocations(data)
    expect(getSavingsAllocationPair(normalized, savingsAllocationId(goal.id))).toEqual({
      goalId: goal.id,
      mode: 'percent',
      amount: 250,
      percent: 25,
    })
  })

  it('keeps both values in sync when the paired field is edited', () => {
    const data = allocationData()
    const goal = data.calculators.savingsGoals[0]
    goal.contributionMode = 'amount'
    goal.monthlyContribution = 200
    goal.monthlyContributionPercent = 99

    const update = createSavingsPairUpdate(
      data,
      savingsAllocationId(goal.id),
      'percent',
      40,
      1000,
    )

    expect(update?.goalId).toBe(goal.id)
    expect(update?.patch).toEqual({
      contributionMode: 'amount',
      useRemainingIncome: false,
      monthlyContribution: 400,
      monthlyContributionPercent: 40,
    })
  })
})

describe('inline allocation settings', () => {
  it('uses the stored request when an allocation field gains focus', () => {
    const data = allocationData()
    data.calculators.loan.budgetExtraPrincipal = 250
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
