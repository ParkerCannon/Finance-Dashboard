import type {
  BudgetAllocationSummary as AllocationSummary,
  SurplusInputMode,
} from '../types/finance'
import {
  createAllocationModeUpdate,
  createAllocationValueUpdate,
  getAllocationEditorValue,
} from '../lib/allocationSettings'
import { formatCurrency, formatPercent } from '../lib/formatters'
import { useFinance } from '../hooks/useFinance'
import { NumericTextField } from './NumericTextField'
import { SurplusMeter } from './SurplusMeter'
import { ViewToggle } from './ViewToggle'

const allocationModeOptions: Array<{ value: SurplusInputMode; label: string }> = [
  { value: 'amount', label: '$' },
  { value: 'percent', label: '%' },
]

interface BudgetAllocationSummaryProps {
  allocation: AllocationSummary
  editable?: boolean
}

export function BudgetAllocationSummary({
  allocation,
  editable = false,
}: BudgetAllocationSummaryProps) {
  const { data, setAllocationRequest } = useFinance()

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
        <>
          {editable ? null : (
            <p className="muted">Priority order: global allocation setting on the Calculators page.</p>
          )}
          <ul className="allocation-list">
            {allocation.allocations.map((item, index) => {
              const editorValue = editable
                ? getAllocationEditorValue(data, item, allocation.remainingIncome)
                : null
              const mode = editorValue?.mode ?? 'amount'
              const detail =
                mode === 'percent'
                  ? `Requested ${formatPercent(item.requestedPercent ?? 0, 2)}; allocated ${formatPercent(item.effectivePercent ?? 0, 2)}`
                  : `Requested ${formatCurrency(item.requested)}; allocated ${formatCurrency(item.effective)}`
              const detailClass = item.clamped ? undefined : 'requested-detail'

              return (
                <li
                  key={item.id}
                  className={
                    [item.clamped ? 'clamped' : '', editable ? 'allocation-row-editable' : '']
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                >
                  {editorValue ? (
                    <div className="allocation-row-copy">
                      <span className="allocation-row-label">
                        <em className="allocation-rank">{index + 1}</em> {item.label}
                      </span>
                      <small className={detailClass}>
                        {detail}
                        {item.clamped ? ' — clamped to available dollars' : ''}
                      </small>
                    </div>
                  ) : (
                    <span>
                      <em className="allocation-rank">{index + 1}</em> {item.label}
                    </span>
                  )}

                  {editorValue ? (
                    <div className="allocation-editor">
                      <div className="allocation-mode-toggle">
                        <ViewToggle
                          label={`${item.label} allocation mode`}
                          value={mode}
                          options={allocationModeOptions}
                          onChange={(nextMode) =>
                            setAllocationRequest(
                              createAllocationModeUpdate(
                                data,
                                item,
                                nextMode,
                                allocation.remainingIncome,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="allocation-amount-field">
                        <NumericTextField
                          key={`${item.id}-${mode}`}
                          label={`${item.label} allocation in ${mode === 'percent' ? 'percent' : 'dollars'}`}
                          value={editorValue.value}
                          displayValue={
                            mode === 'percent'
                              ? (item.effectivePercent ?? 0)
                              : item.effective
                          }
                          prefix={mode === 'amount' ? '$' : undefined}
                          suffix={mode === 'percent' ? '%' : undefined}
                          min={0}
                          step={mode === 'percent' ? 1 : 0.01}
                          onChange={(value) =>
                            setAllocationRequest(createAllocationValueUpdate(item, mode, value))
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <strong>
                      {formatCurrency(item.effective)}
                      <small className={item.clamped ? undefined : 'requested-detail'}>
                        {item.requestedPercent !== null
                          ? `Requested ${formatPercent(item.requestedPercent)}; allocated ${formatPercent(item.effectivePercent ?? 0)}`
                          : `Requested ${formatCurrency(item.requested)}`}
                        {item.clamped ? ' — clamped to available dollars' : ''}
                      </small>
                    </strong>
                  )}
                </li>
              )
            })}
          </ul>
        </>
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
