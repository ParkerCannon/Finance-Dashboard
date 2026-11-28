import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { ProgressBar } from '../components/ProgressBar'
import { SpendingChart } from '../components/SpendingChart'
import { SummaryCard } from '../components/SummaryCard'
import { useBudgetAllocation } from '../hooks/useBudgetAllocation'
import { useDragReorder } from '../hooks/useDragReorder'
import { useFinance } from '../hooks/useFinance'
import {
  calculateEmergencyFund,
  calculateSavingsGoal,
  savingsAllocationId,
} from '../lib/calculations'
import {
  EMERGENCY_FUND_GOAL_ID,
  normalizeDashboardGoalOrder,
} from '../lib/dashboardOrder'
import { formatCurrency, formatDate, formatNumber } from '../lib/formatters'

function formatDuration(months: number | null): string {
  if (months === null) return 'Not reached'
  if (months === 0) return 'Already reached'
  const years = Math.floor(months / 12)
  const remaining = months % 12
  if (years === 0) return `${remaining} mo`
  if (remaining === 0) return `${years} yr`
  return `${years} yr ${remaining} mo`
}

export function Dashboard() {
  const { data, reorderDashboardGoal } = useFinance()
  const allocation = useBudgetAllocation()
  const summary = calculateEmergencyFund(data)
  const incomeTarget = (summary.incomeLowTarget + summary.incomeHighTarget) / 2
  const primaryTarget = summary.expensesTarget > 0 ? summary.expensesTarget : incomeTarget
  const allocationIndex = (goalId: string): number => {
    const index = data.calculators.allocationOrder.indexOf(savingsAllocationId(goalId))
    return index < 0 ? Number.MAX_SAFE_INTEGER : index
  }
  const goals = [...data.calculators.savingsGoals].sort(
    (a, b) => allocationIndex(a.id) - allocationIndex(b.id) || a.sortOrder - b.sortOrder,
  )
  const goalById = new Map(goals.map((goal) => [savingsAllocationId(goal.id), goal]))
  const dashboardIds = normalizeDashboardGoalOrder(
    data.calculators.dashboardGoalOrder,
    data.calculators.savingsGoals,
    data.calculators.allocationOrder,
  )
  const dashboardDrag = useDragReorder({
    onReorder: (goalId, targetIndex) => reorderDashboardGoal(goalId, targetIndex),
  })

  function handleGoalKeyDown(
    event: KeyboardEvent<HTMLLIElement>,
    goalId: string,
    index: number,
  ) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    reorderDashboardGoal(goalId, index + (event.key === 'ArrowDown' ? 1 : -1))
  }

  const targetMonths = data.emergencyFund.targetMonths
  const emergencyProgress = targetMonths > 0 ? summary.monthsCovered / targetMonths : 0

  return (
    <div className="page-stack">
      <div className="summary-grid">
        <SummaryCard
          label="Monthly income"
          value={formatCurrency(summary.monthlyIncome)}
          detail={`${formatCurrency(summary.annualIncomeMonthlyEquivalent)}/mo annual equivalent`}
          tone="positive"
        />
        <SummaryCard
          label="Monthly expenses"
          value={formatCurrency(summary.monthlyExpenses)}
          detail={`${formatCurrency(summary.essentialMonthlyExpenses)} essential`}
        />
        <SummaryCard
          label="Net cash flow"
          value={formatCurrency(summary.netCashFlow)}
          detail={summary.netCashFlow >= 0 ? 'Positive monthly margin' : 'Spending exceeds income'}
          tone={summary.netCashFlow >= 0 ? 'positive' : 'negative'}
        />
        <SummaryCard
          label="Emergency fund target"
          value={formatCurrency(primaryTarget)}
          detail={`${formatCurrency(summary.currentSavings)} currently saved`}
          tone="accent"
        />
      </div>

      <div className="two-column-grid dashboard-overview-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Goals</span>
              <h2>Savings goals</h2>
            </div>
            <Link className="text-link" to="/calculators/discretionary-savings">
              Manage savings goals →
            </Link>
          </div>

          {goals.length === 0 ? (
            <p className="muted">
              No savings goals yet. Add one in the discretionary savings calculator to see its
              progress here.
            </p>
          ) : null}

          <ol className="dashboard-goals">
            {dashboardIds.map((goalId, index) => {
              if (goalId === EMERGENCY_FUND_GOAL_ID) {
                return (
                  <li
                    className={`${dashboardDrag.itemClass(goalId)} dashboard-goal-row emergency-fund-goal`}
                    key={goalId}
                    draggable
                    tabIndex={0}
                    aria-label="Emergency fund. Drag to reorder, or use arrow keys."
                    title="Drag to reorder"
                    onDragStart={(event) => dashboardDrag.start(event, goalId)}
                    onDragOver={(event) => dashboardDrag.over(event, goalId)}
                    onDrop={(event) => dashboardDrag.drop(event, dashboardIds)}
                    onDragEnd={dashboardDrag.reset}
                    onKeyDown={(event) => handleGoalKeyDown(event, goalId, index)}
                  >
                    <div className="dashboard-goal-heading">
                      <strong>Emergency fund</strong>
                      <span>{formatCurrency(summary.currentSavings)} saved</span>
                    </div>
                    <ProgressBar label="Emergency fund progress" value={emergencyProgress} />
                    <div className="dashboard-goal-meta">
                      <span>Target: {formatCurrency(primaryTarget)}</span>
                      <span>
                        Timeline: {formatNumber(summary.monthsCovered)} / {formatNumber(targetMonths)}{' '}
                        months covered
                      </span>
                      <Link className="text-link" to="/emergency-fund">
                        Open planner →
                      </Link>
                    </div>
                  </li>
                )
              }

              const goal = goalById.get(goalId)
              if (!goal) return null
              const goalAllocation = allocation.byId[goalId]
              const monthlyContribution = goalAllocation?.effective ?? 0
              const projection = calculateSavingsGoal({
                ...goal,
                monthlyContribution,
              })

              return (
                <li
                  className={`${dashboardDrag.itemClass(goalId)} dashboard-goal-row`}
                  key={goalId}
                  draggable
                  tabIndex={0}
                  aria-label={`${goal.goalName || 'Savings goal'}. Drag to reorder, or use arrow keys.`}
                  title="Drag to reorder"
                  onDragStart={(event) => dashboardDrag.start(event, goalId)}
                  onDragOver={(event) => dashboardDrag.over(event, goalId)}
                  onDrop={(event) => dashboardDrag.drop(event, dashboardIds)}
                  onDragEnd={dashboardDrag.reset}
                  onKeyDown={(event) => handleGoalKeyDown(event, goalId, index)}
                >
                  <div className="dashboard-goal-heading">
                    <strong>{goal.goalName || 'Savings goal'}</strong>
                    <span>{formatCurrency(monthlyContribution)}/mo allocated</span>
                  </div>
                  <ProgressBar
                    label="Goal progress"
                    value={goal.targetAmount > 0 ? goal.currentSavings / goal.targetAmount : 0}
                  />
                  <div className="dashboard-goal-meta">
                    <span>
                      {formatCurrency(goal.currentSavings)} of {formatCurrency(goal.targetAmount)}
                    </span>
                    <span>Timeline: {formatDuration(projection.monthsToGoal)}</span>
                    <span>{formatDate(projection.payoffDate ?? '')}</span>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Spending</span>
              <h2>Category breakdown</h2>
            </div>
            <Link className="text-link" to="/expenses">
              Manage expenses →
            </Link>
          </div>
          <SpendingChart items={summary.categoryBreakdown} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Calculators</span>
            <h2>Explore your numbers</h2>
          </div>
          <Link className="text-link" to="/calculators">
            All calculators →
          </Link>
        </div>
        <div className="quick-links">
          <Link to="/calculators/mortgage">Mortgage</Link>
          <Link to="/calculators/loan">Loans</Link>
          <Link to="/calculators/discretionary-savings">Savings goals</Link>
          <Link to="/calculators/compound-interest">Compound interest</Link>
          <Link to="/calculators/hourly-income">Hourly → annual</Link>
        </div>
      </section>
    </div>
  )
}
