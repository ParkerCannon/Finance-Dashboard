import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import type {
  BudgetAllocationSummary as AllocationSummary,
  SurplusInputMode,
} from '../types/finance'
import {
  createAllocationModeUpdate,
  createAllocationValueUpdate,
  createSavingsPairUpdate,
  formatAllocationDetail,
  getAllocationEditorValue,
  getSavingsAllocationPair,
} from '../lib/allocationSettings'
import { savingsAllocationId } from '../lib/calculations'
import { formatCurrency, formatPercent } from '../lib/formatters'
import { allocationNavigationHref } from '../lib/navigation'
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

interface DropTarget {
  id: string
  after: boolean
}

export function BudgetAllocationSummary({
  allocation,
  editable = false,
}: BudgetAllocationSummaryProps) {
  const {
    data,
    setAllocationRequest,
    moveAllocationPriority,
    reorderAllocationPriority,
    updateSavingsGoal,
  } = useFinance()
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const dragAllowedRef = useRef(false)

  const rows = useMemo(() => {
    const goalLabels = new Map(
      data.calculators.savingsGoals.map((goal) => [
        savingsAllocationId(goal.id),
        goal.goalName || 'Savings goal',
      ]),
    )
    const ids = [...data.calculators.allocationOrder]
    for (const id of Object.keys(allocation.byId)) {
      if (!ids.includes(id)) ids.push(id)
    }

    return ids.map((id) => {
      const item = allocation.byId[id]
      const label =
        item?.label ??
        (id === 'loan'
          ? 'Loan extra principal'
          : id === 'mortgage'
            ? 'Mortgage extra principal'
            : (goalLabels.get(id) ?? 'Savings goal'))
      return { id, item, label, href: allocationNavigationHref(id) }
    })
  }, [allocation.byId, data.calculators.allocationOrder, data.calculators.savingsGoals])

  function clearDragState() {
    dragAllowedRef.current = false
    setDragId(null)
    setDropTarget(null)
  }

  function handleDragStart(event: DragEvent<HTMLLIElement>, id: string) {
    if (!editable || !dragAllowedRef.current) {
      event.preventDefault()
      return
    }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
    setDragId(id)
  }

  function handleDragOver(event: DragEvent<HTMLLIElement>, id: string) {
    if (!editable || !dragId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const bounds = event.currentTarget.getBoundingClientRect()
    setDropTarget({ id, after: event.clientY > bounds.top + bounds.height / 2 })
  }

  function handleDrop(event: DragEvent<HTMLLIElement>) {
    if (!editable || !dragId) return
    event.preventDefault()

    const order = data.calculators.allocationOrder
    const fromIndex = order.indexOf(dragId)
    const targetId = dropTarget?.id
    const targetIndex = targetId ? order.indexOf(targetId) : -1
    if (fromIndex >= 0 && targetIndex >= 0) {
      let finalIndex = targetIndex + (dropTarget?.after ? 1 : 0)
      if (finalIndex > fromIndex) finalIndex -= 1
      reorderAllocationPriority(dragId, finalIndex)
    }
    clearDragState()
  }

  function handleHandleKeyDown(event: KeyboardEvent<HTMLButtonElement>, id: string) {
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveAllocationPriority(id, -1)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveAllocationPriority(id, 1)
    }
  }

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

      {rows.length === 0 ? (
        <p className="muted">No payoff or savings claims are configured.</p>
      ) : (
        <>
          {editable ? (
            <p className="muted allocation-priority-hint">
              Drag the handle on the right to change global priority. Arrow keys work on the handle
              too. Select a row to open its calculator.
            </p>
          ) : (
            <p className="muted">Priority order: global allocation setting on the Calculators page.</p>
          )}
          <ul className="allocation-list" onDragEnd={clearDragState}>
            {rows.map((row, index) => {
              const editorValue = editable && row.item
                ? getAllocationEditorValue(data, row.item, allocation.remainingIncome)
                : null
              const pair =
                editable && row.item && row.id.startsWith('savings:')
                  ? getSavingsAllocationPair(data, row.id)
                  : null
              const mode = editorValue?.mode ?? 'amount'
              const detail = row.item
                ? formatAllocationDetail(row.item, mode)
                : 'Inactive in current view'
              const detailClass =
                row.item && !row.item.clamped ? 'requested-detail' : undefined

              return (
                <li
                  key={row.id}
                  className={
                    [
                      'allocation-row',
                      row.item?.clamped ? 'clamped' : '',
                      editable ? 'allocation-row-editable' : '',
                      row.item ? '' : 'allocation-row-inactive',
                      dragId === row.id ? 'allocation-row-dragging' : '',
                      dropTarget?.id === row.id
                        ? dropTarget.after
                          ? 'drop-after'
                          : 'drop-before'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                  draggable={editable}
                  onDragStart={(event) => handleDragStart(event, row.id)}
                  onDragOver={(event) => handleDragOver(event, row.id)}
                  onDrop={handleDrop}
                >
                  {row.href ? (
                    <Link
                      className="allocation-row-link"
                      to={row.href}
                      aria-label={`Open ${row.label} calculator`}
                      title={`Open ${row.label} calculator`}
                    />
                  ) : null}

                  <div className="allocation-row-main">
                    <div className="allocation-row-copy">
                      <span className="allocation-row-label">
                        <em className="allocation-rank">{index + 1}</em> {row.label}
                      </span>
                      <small className={detailClass}>
                        {detail}
                        {row.item?.clamped ? ' — clamped to available dollars' : ''}
                      </small>
                    </div>

                    {editorValue && row.item ? (
                      <div className="allocation-editor">
                        <div className="allocation-mode-toggle">
                          <ViewToggle
                            label={`${row.label} allocation mode`}
                            value={mode}
                            options={allocationModeOptions}
                            onChange={(nextMode) =>
                              setAllocationRequest(
                                createAllocationModeUpdate(
                                  data,
                                  row.item!,
                                  nextMode,
                                  allocation.remainingIncome,
                                ),
                              )
                            }
                          />
                        </div>
                        {pair ? (
                          <div className="allocation-fields">
                            <div className="allocation-amount-field">
                              <NumericTextField
                                key={`${row.id}-${mode}`}
                                label={`${row.label} allocation in ${mode === 'percent' ? 'percent' : 'dollars'}`}
                                value={editorValue.value}
                                displayValue={editorValue.value}
                                prefix={mode === 'amount' ? '$' : undefined}
                                suffix={mode === 'percent' ? '%' : undefined}
                                min={0}
                                step={mode === 'percent' ? 1 : 0.01}
                                onChange={(value) => {
                                  const update = createSavingsPairUpdate(
                                    data,
                                    row.id,
                                    mode,
                                    value,
                                    allocation.remainingIncome,
                                  )
                                  if (update) updateSavingsGoal(update.goalId, update.patch)
                                }}
                              />
                            </div>
                            <div className="allocation-amount-field paired">
                              <NumericTextField
                                key={`${row.id}-paired-${mode}`}
                                label={`${row.label} allocation in ${mode === 'percent' ? 'dollars' : 'percent'}`}
                                value={mode === 'percent' ? pair.amount : pair.percent}
                                displayValue={mode === 'percent' ? pair.amount : pair.percent}
                                prefix={mode === 'percent' ? '$' : undefined}
                                suffix={mode === 'amount' ? '%' : undefined}
                                min={0}
                                step={mode === 'percent' ? 0.01 : 1}
                                onChange={(value) => {
                                  const update = createSavingsPairUpdate(
                                    data,
                                    row.id,
                                    mode === 'percent' ? 'amount' : 'percent',
                                    value,
                                    allocation.remainingIncome,
                                  )
                                  if (update) updateSavingsGoal(update.goalId, update.patch)
                                }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="allocation-amount-field">
                            <NumericTextField
                              key={`${row.id}-${mode}`}
                              label={`${row.label} allocation in ${mode === 'percent' ? 'percent' : 'dollars'}`}
                              value={editorValue.value}
                              displayValue={
                                mode === 'percent'
                                  ? (row.item.effectivePercent ?? 0)
                                  : row.item.effective
                              }
                              prefix={mode === 'amount' ? '$' : undefined}
                              suffix={mode === 'percent' ? '%' : undefined}
                              min={0}
                              step={mode === 'percent' ? 1 : 0.01}
                              onChange={(value) =>
                                setAllocationRequest(
                                  createAllocationValueUpdate(row.item!, mode, value),
                                )
                              }
                            />
                          </div>
                        )}
                      </div>
                    ) : row.item ? (
                      <strong>
                        {formatCurrency(row.item.effective)}
                        <small className={row.item.clamped ? undefined : 'requested-detail'}>
                          {row.item.requestedPercent !== null
                            ? `Requested ${formatPercent(row.item.requestedPercent)}; allocated ${formatPercent(row.item.effectivePercent ?? 0)}`
                            : `Requested ${formatCurrency(row.item.requested)}`}
                          {row.item.clamped ? ' — clamped to available dollars' : ''}
                        </small>
                      </strong>
                    ) : null}
                  </div>

                  {editable ? (
                    <button
                      type="button"
                      className="allocation-drag-handle"
                      aria-label={`Drag to reorder ${row.label}. Use arrow keys to move.`}
                      aria-grabbed={dragId === row.id}
                      title={`Drag to reorder ${row.label}`}
                      onPointerDown={() => {
                        dragAllowedRef.current = true
                      }}
                      onPointerUp={() => {
                        dragAllowedRef.current = false
                      }}
                      onPointerCancel={() => {
                        dragAllowedRef.current = false
                      }}
                      onMouseDown={() => {
                        dragAllowedRef.current = true
                      }}
                      onMouseUp={() => {
                        dragAllowedRef.current = false
                      }}
                      onKeyDown={(event) => handleHandleKeyDown(event, row.id)}
                    >
                      <span aria-hidden="true">⠿</span>
                    </button>
                  ) : null}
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
