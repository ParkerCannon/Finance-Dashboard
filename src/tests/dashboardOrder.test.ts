import { describe, expect, it } from 'vitest'
import {
  EMERGENCY_FUND_GOAL_ID,
  dashboardOrderForSavings,
  normalizeDashboardGoalOrder,
  orderedSavingsIds,
} from '../lib/dashboardOrder'
import { savingsAllocationId } from '../lib/calculations'
import { createDefaultData } from '../lib/storage'

describe('dashboard goal order', () => {
  it('defaults savings goals before the emergency fund', () => {
    const data = createDefaultData()
    const goalId = savingsAllocationId(data.calculators.savingsGoals[0].id)

    expect(data.calculators.dashboardGoalOrder).toEqual([goalId, EMERGENCY_FUND_GOAL_ID])
  })

  it('keeps saved positions, drops unknown ids, and appends missing goals', () => {
    const data = createDefaultData()
    data.calculators.savingsGoals = [
      { ...data.calculators.savingsGoals[0], id: 'one', sortOrder: 0 },
      { ...data.calculators.savingsGoals[0], id: 'two', sortOrder: 1 },
    ]
    data.calculators.allocationOrder = [savingsAllocationId('one'), savingsAllocationId('two')]

    expect(
      normalizeDashboardGoalOrder(
        [EMERGENCY_FUND_GOAL_ID, 'unknown', savingsAllocationId('one')],
        data.calculators.savingsGoals,
        data.calculators.allocationOrder,
      ),
    ).toEqual([EMERGENCY_FUND_GOAL_ID, savingsAllocationId('one'), savingsAllocationId('two')])
  })

  it('keeps the emergency fund at its saved slot when savings goals change', () => {
    expect(
      dashboardOrderForSavings(
        ['savings:a', EMERGENCY_FUND_GOAL_ID, 'savings:b'],
        ['savings:c', 'savings:b', 'savings:a'],
      ),
    ).toEqual(['savings:c', EMERGENCY_FUND_GOAL_ID, 'savings:b', 'savings:a'])
  })

  it('orders savings goals by allocation priority before sort order', () => {
    const goals = [
      { ...createDefaultData().calculators.savingsGoals[0], id: 'late', sortOrder: 0 },
      { ...createDefaultData().calculators.savingsGoals[0], id: 'early', sortOrder: 1 },
    ]

    expect(
      orderedSavingsIds(goals, [savingsAllocationId('early'), savingsAllocationId('late')]),
    ).toEqual([savingsAllocationId('early'), savingsAllocationId('late')])
  })
})
