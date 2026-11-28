import { useBudgetAllocation } from '../hooks/useBudgetAllocation'
import { useFinance } from '../hooks/useFinance'
import { savingsAllocationId } from '../lib/calculations'

export function AllocationPrioritySettings() {
  const { data, moveAllocationPriority } = useFinance()
  const allocation = useBudgetAllocation()
  const goalNames = new Map(
    data.calculators.savingsGoals.map((goal) => [
      savingsAllocationId(goal.id),
      goal.goalName || 'Savings goal',
    ]),
  )

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <span className="eyebrow">Shared budget</span>
          <h2>Allocation priority</h2>
        </div>
      </div>
      <p className="muted">
        The first claim in this list receives Remaining income before the ones below it. This
        order is global, so switching calculators never changes who gets paid first.
      </p>
      <ol className="priority-list">
        {data.calculators.allocationOrder.map((allocationId, index) => {
          const isActive = Boolean(allocation.byId[allocationId])
          const label =
            allocationId === 'loan'
              ? 'Loan extra principal'
              : allocationId === 'mortgage'
                ? 'Mortgage extra principal'
                : (goalNames.get(allocationId) ?? 'Savings goal')

          return (
            <li key={allocationId}>
              <em className="allocation-rank">{index + 1}</em>
              <span className="priority-label">
                <strong>{label}</strong>
                <small className={isActive ? 'priority-status-active' : 'priority-status-inactive'}>
                  {isActive ? 'Active' : 'Inactive in current view'}
                </small>
              </span>
              <span className="priority-actions">
                <button
                  type="button"
                  className="icon-button"
                  disabled={index === 0}
                  onClick={() => moveAllocationPriority(allocationId, -1)}
                  aria-label={`Move ${label} up in allocation priority`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="icon-button"
                  disabled={index === data.calculators.allocationOrder.length - 1}
                  onClick={() => moveAllocationPriority(allocationId, 1)}
                  aria-label={`Move ${label} down in allocation priority`}
                >
                  ↓
                </button>
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
