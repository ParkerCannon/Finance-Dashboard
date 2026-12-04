import { useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import type {
  BudgetAllocationSummary as AllocationSummary,
  SurplusInputMode,
} from '../types/finance'
import {
  createAllocationModeUpdate,
  createAllocationValueUpdate,
  formatAllocationDetail,
  getAllocationEditorValue,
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

const allocationColors = [
  '#6f8dff',
  '#42d6c2',
  '#f59e0b',
  '#ef6f8f',
  '#a78bfa',
  '#34d399',
  '#f97316',
  '#60a5fa',
]

function toColorInputValue(color: string): string {
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return color
  const short = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(color)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  return '#6f8dff'
}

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
    setAllocationColor,
    moveAllocationPriority,
    reorderAllocationPriority,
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

  const rowColors = useMemo(() => {
    const map = new Map<string, string>()
    rows.forEach((row, index) => {
      const custom = data.calculators.allocationColors[row.id]
      map.set(row.id, custom ?? allocationColors[index % allocationColors.length])
    })
    return map
  }, [data.calculators.allocationColors, rows])

  const meterSegments = useMemo(
    () =>
      rows.flatMap((row) => {
        if (!row.item) return []
        const value =
          allocation.remainingIncome > 0
            ? row.item.effective
            : (row.item.requestedPercent ?? row.item.requested)
        if (value <= 0) return []
        return [
          {
            id: row.id,
            label: row.label,
            value,
            color: rowColors.get(row.id) ?? allocationColors[0],
          },
        ]
      }),
    [allocation.remainingIncome, rowColors, rows],
  )

  const meterBase =
    allocation.remainingIncome > 0
      ? allocation.remainingIncome
      : Math.max(
          allocation.totalRequested,
          meterSegments.reduce((total, segment) => total + segment.value, 0),
          100,
        )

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
            applied={
              allocation.remainingIncome > 0
                ? allocation.totalAllocated
                : meterSegments.reduce((total, segment) => total + segment.value, 0)
            }
            base={meterBase}
            label={
              allocation.remainingIncome > 0
                ? 'allocated across payoff and savings goals'
                : 'requested across payoff and savings goals'
            }
            ariaLabel={
              allocation.remainingIncome > 0
                ? undefined
                : `Requested allocation split across payoff and savings goals${
                    meterSegments.length > 0
                      ? `: ${meterSegments.map((segment) => `${segment.label} ${Math.round(meterBase > 0 ? (segment.value / meterBase) * 100 : 0)}%`).join(', ')}`
                      : ''
                  }`
            }
            segments={meterSegments}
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
            <p className="muted">Priority order: global allocation setting on the Remaining income allocation page.</p>
          )}
          <ul className="allocation-list" onDragEnd={clearDragState}>
            {rows.map((row, index) => {
              const editorValue = editable && row.item
                ? getAllocationEditorValue(data, row.item, allocation.remainingIncome)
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
                        {editable ? (
                          <input
                            type="color"
                            className="allocation-swatch allocation-swatch-input"
                            value={toColorInputValue(
                              rowColors.get(row.id) ?? allocationColors[0],
                            )}
                            onChange={(event) =>
                              setAllocationColor(row.id, event.target.value)
                            }
                            aria-label={`Choose color for ${row.label}`}
                            title={`Choose color for ${row.label}`}
                          />
                        ) : (
                          <span
                            className="allocation-swatch"
                            style={{ background: rowColors.get(row.id) ?? allocationColors[0] }}
                            aria-hidden="true"
                          />
                        )}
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
                            onChange={(value) =>
                              setAllocationRequest(
                                createAllocationValueUpdate(row.item!, mode, value),
                              )
                            }
                          />
                        </div>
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
