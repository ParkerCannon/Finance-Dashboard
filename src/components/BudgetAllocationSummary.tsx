import type { BudgetAllocationSummary as AllocationSummary } from '../types/finance'
import { formatCurrency } from '../lib/formatters'
import { SurplusMeter } from './SurplusMeter'

interface BudgetAllocationSummaryProps {
  allocation: AllocationSummary
}

export function BudgetAllocationSummary({ allocation }: BudgetAllocationSummaryProps) {
  if (!allocation.enabled) {
    return (
      <div className="allocation-summary">
        <p className="inline-message">
          Shared budget allocation is off. Each calculator uses its own contribution amount.
        </p>
      </div>
    )
  }

  return (
    <div className="allocation-summary">
      <div className="budget-strip">
        <div>
          <span>Remaining income</span>
          <strong>{formatCurrency(allocation.remainingIncome)}</strong>
        </div>
        <div>
          <span>Total requested</span>
          <strong>{formatCurrency(allocation.totalRequested)}</strong>
        </div>
        <div>
          <span>Total allocated</span>
          <strong>{formatCurrency(allocation.totalAllocated)}</strong>
          <SurplusMeter
            applied={allocation.totalAllocated}
            base={allocation.remainingIncome}
            label="allocated across payoff and savings goals"
          />
        </div>
        <div>
          <span>{allocation.overAllocated > 0 ? 'Over allocated' : 'Still available'}</span>
          <strong>
            {formatCurrency(
              allocation.overAllocated > 0 ? allocation.overAllocated : allocation.available,
            )}
          </strong>
        </div>
      </div>

      {allocation.allocations.length === 0 ? (
        <p className="muted">
          No budget-mode payoff or savings contributions are requesting Remaining income.
        </p>
      ) : (
        <ul className="allocation-list">
          {allocation.allocations.map((item) => (
            <li key={item.id} className={item.clamped ? 'clamped' : undefined}>
              <span>{item.label}</span>
              <strong>
                {formatCurrency(item.effective)}
                {item.clamped ? (
                  <small> requested {formatCurrency(item.requested)}</small>
                ) : null}
              </strong>
            </li>
          ))}
        </ul>
      )}

      {allocation.overAllocated > 0 ? (
        <p className="inline-warning">
          Requests exceed Remaining income by {formatCurrency(allocation.overAllocated)}.
          Contributions are capped automatically and will expand when room is available.
        </p>
      ) : null}
    </div>
  )
}
