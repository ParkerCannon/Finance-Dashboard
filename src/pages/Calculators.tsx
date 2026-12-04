import { BudgetAllocationSummary } from '../components/BudgetAllocationSummary'
import { useBudgetAllocation } from '../hooks/useBudgetAllocation'
import { useFinance } from '../hooks/useFinance'

export function Calculators() {
  const { data, setBudgetConstraints, normalizeAllocations } = useFinance()
  const allocation = useBudgetAllocation()

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Shared budget</span>
            <h2>Remaining income allocation</h2>
          </div>
          <button
            className="button secondary small"
            type="button"
            disabled={allocation.allocations.length === 0}
            title="Scale every payoff and savings request proportionally so its percentages total 100%"
            onClick={normalizeAllocations}
          >
            Normalize goals
          </button>
        </div>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={data.calculators.budgetConstraints.enabled}
            onChange={(event) => setBudgetConstraints({ enabled: event.target.checked })}
          />
          <span>
            Constrain payoff and savings contributions to Remaining income
            <small>
              When enabled, loan surplus, mortgage surplus, and every savings goal share the
              Remaining income from the Expenses pie chart. The priority shown in this list decides
              which claim is paid first; later requests are capped at what remains.
            </small>
          </span>
        </label>
        <BudgetAllocationSummary allocation={allocation} editable />
      </section>
    </div>
  )
}
