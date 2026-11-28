import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BudgetAllocationSummary } from '../../components/BudgetAllocationSummary'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { DateTextField } from '../../components/DateTextField'
import { GrowthChart } from '../../components/GrowthChart'
import { MathTextInput } from '../../components/MathTextInput'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { SavingsTimeline } from '../../components/SavingsTimeline'
import { SurplusMeter } from '../../components/SurplusMeter'
import { ViewToggle } from '../../components/ViewToggle'
import { useBudgetAllocation } from '../../hooks/useBudgetAllocation'
import { useFinance } from '../../hooks/useFinance'
import {
  calculateSavingsGoal,
  resolveMonthlyContribution,
  roundCurrency,
  savingsAllocationId,
} from '../../lib/calculations'
import { formatCurrency, formatDate, formatPercent } from '../../lib/formatters'
import type {
  BudgetAllocationSummary as AllocationSummary,
  SavingsGoal,
  SavingsGoalInputs,
  SurplusInputMode,
} from '../../types/finance'

const contributionModeOptions: Array<{ value: SurplusInputMode; label: string }> = [
  { value: 'amount', label: '$ Amount' },
  { value: 'percent', label: '% Percent' },
]

function formatDuration(months: number | null): string {
  if (months === null) return 'Not reached'
  if (months === 0) return 'Already reached'
  const years = Math.floor(months / 12)
  const remaining = months % 12
  if (years === 0) return `${remaining} mo`
  if (remaining === 0) return `${years} yr`
  return `${years} yr ${remaining} mo`
}

interface SavingsGoalCardProps {
  goal: SavingsGoal
  index: number
  total: number
  allocation: AllocationSummary
  focused?: boolean
  onUpdate: (id: string, value: Partial<SavingsGoalInputs>) => void
  onDelete: (id: string) => void
  onMove: (id: string, direction: -1 | 1) => void
}

function SavingsGoalCard({
  goal,
  index,
  total,
  allocation,
  focused = false,
  onUpdate,
  onDelete,
  onMove,
}: SavingsGoalCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const goalAllocation = allocation.byId[savingsAllocationId(goal.id)]
  const remainingIncome = allocation.remainingIncome
  const requestedContribution = resolveMonthlyContribution(goal, remainingIncome)
  const effectiveContribution = goalAllocation?.effective ?? requestedContribution
  const result = useMemo(
    () => calculateSavingsGoal({ ...goal, monthlyContribution: effectiveContribution }),
    [goal, effectiveContribution],
  )

  const setInput = <K extends keyof SavingsGoalInputs,>(key: K, value: SavingsGoalInputs[K]) =>
    onUpdate(goal.id, { [key]: value } as Partial<SavingsGoalInputs>)

  const setContributionMode = (nextMode: SurplusInputMode) => {
    if (nextMode === 'percent') {
      onUpdate(goal.id, {
        contributionMode: 'percent',
        useRemainingIncome: true,
        monthlyContributionPercent:
          remainingIncome > 0
            ? Math.max(0, roundCurrency((requestedContribution / remainingIncome) * 100))
            : 100,
      })
      return
    }

    onUpdate(goal.id, {
      contributionMode: 'amount',
      useRemainingIncome: false,
      monthlyContribution: roundCurrency(requestedContribution),
    })
  }

  const contributionFieldValue =
    goal.contributionMode === 'percent'
      ? goal.monthlyContributionPercent
      : requestedContribution
  const baseHint =
    goal.contributionMode === 'percent'
      ? `${formatCurrency(requestedContribution)} from ${formatCurrency(remainingIncome)} Remaining income.`
      : goal.useRemainingIncome
        ? `Using Remaining income from the spending pie chart: ${formatCurrency(remainingIncome)}.`
        : 'Enter a custom monthly amount.'
  const contributionHint =
    allocation.enabled && goalAllocation?.clamped
      ? goal.contributionMode === 'percent'
        ? `${baseHint} Requested ${formatPercent(goal.monthlyContributionPercent)}; allocated ${formatPercent(goalAllocation.effectivePercent ?? 0)}.`
        : `${baseHint} Requested ${formatCurrency(goalAllocation.requested)}; capped at ${formatCurrency(goalAllocation.effective)}.`
      : baseHint

  return (
    <section
      id={`savings-goal-${goal.id}`}
      className={`panel goal-card${focused ? ' focused-goal' : ''}`}
      tabIndex={-1}
    >
      <div className="goal-card-header">
        <div>
          <span className="eyebrow">
            Goal {index + 1} of {total}
          </span>
          <h2>{goal.goalName || 'Savings goal'}</h2>
        </div>
        <div className="goal-actions">
          <button
            className="button secondary small"
            type="button"
            onClick={() => onMove(goal.id, -1)}
            disabled={index === 0}
            aria-label={`Move ${goal.goalName || 'savings goal'} up`}
          >
            ↑ Up
          </button>
          <button
            className="button secondary small"
            type="button"
            onClick={() => onMove(goal.id, 1)}
            disabled={index === total - 1}
            aria-label={`Move ${goal.goalName || 'savings goal'} down`}
          >
            ↓ Down
          </button>
          <button
            className="button danger small"
            type="button"
            onClick={() => setConfirmingDelete(true)}
            aria-label={`Delete ${goal.goalName || 'savings goal'}`}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="form-grid">
        <label className="field full-width">
          <span>Goal name</span>
          <MathTextInput
            type="text"
            value={goal.goalName}
            onChange={(value) => setInput('goalName', value)}
            placeholder="e.g. New roof"
          />
        </label>
        <NumberField
          label="Target amount"
          prefix="$"
          value={goal.targetAmount}
          onChange={(value) => setInput('targetAmount', value)}
        />
        <NumberField
          label="Current savings"
          prefix="$"
          value={goal.currentSavings}
          onChange={(value) => setInput('currentSavings', value)}
        />
        <div className="field surplus-mode-field">
          <span>Contribution input</span>
          <ViewToggle
            label={`Contribution input mode for ${goal.goalName || 'savings goal'}`}
            value={goal.contributionMode}
            options={contributionModeOptions}
            onChange={setContributionMode}
          />
        </div>
        <NumberField
          label="Monthly remaining surplus allocated"
          prefix={goal.contributionMode === 'amount' ? '$' : undefined}
          suffix={goal.contributionMode === 'percent' ? '%' : undefined}
          min={goal.contributionMode === 'percent' ? 0 : undefined}
          step={goal.contributionMode === 'percent' ? 1 : 0.01}
          value={contributionFieldValue}
          displayValue={
            goal.contributionMode === 'percent'
              ? (goalAllocation?.effectivePercent ?? undefined)
              : goal.useRemainingIncome
                ? effectiveContribution
                : undefined
          }
          onChange={(value) =>
            goal.contributionMode === 'percent'
              ? setInput('monthlyContributionPercent', value)
              : onUpdate(goal.id, { useRemainingIncome: false, monthlyContribution: value })
          }
          hint={contributionHint}
        />
        <NumberField
          label="Annual return"
          suffix="%"
          step={0.01}
          value={goal.annualReturn}
          onChange={(value) => setInput('annualReturn', value)}
        />
        <DateTextField
          label="Target date"
          value={goal.targetDate}
          onChange={(value) => setInput('targetDate', value)}
          hint="Optional. Type YYYY-MM-DD or M/D/YYYY."
        />
        <label className="checkbox-field full-width">
          <input
            type="checkbox"
            checked={goal.useRemainingIncome || goal.contributionMode === 'percent'}
            onChange={(event) =>
              event.target.checked
                ? onUpdate(goal.id, {
                    useRemainingIncome: true,
                    contributionMode: 'percent',
                    monthlyContributionPercent: 100,
                  })
                : onUpdate(goal.id, {
                    useRemainingIncome: false,
                    contributionMode: 'amount',
                    monthlyContribution: roundCurrency(requestedContribution),
                  })
            }
          />
          <span>
            Use remaining income as the monthly contribution
            <small>Updates automatically when income or expenses change.</small>
          </span>
        </label>
        {allocation.enabled && goalAllocation?.clamped ? (
          <p className="inline-warning field-warning full-width">
            Limited by higher-priority allocations. Adjust the global allocation priority or lower
            another contribution to free up{' '}
            {formatCurrency(goalAllocation.requested - goalAllocation.effective)}.
          </p>
        ) : null}
      </div>

      <div className="budget-strip">
        <div>
          <span>Remaining income</span>
          <strong>{formatCurrency(remainingIncome)}</strong>
        </div>
        <div>
          <span>Contribution requested</span>
          <strong>{formatCurrency(requestedContribution)}</strong>
        </div>
        <div>
          <span>Allocated to goal</span>
          <strong>{formatCurrency(effectiveContribution)}</strong>
          <SurplusMeter
            applied={effectiveContribution}
            base={remainingIncome}
            label={`allocated to ${goal.goalName || 'savings goal'}`}
          />
        </div>
      </div>

      <div className="result-grid">
        <ResultTile label="Time to goal" value={formatDuration(result.monthsToGoal)} emphasis />
        <ResultTile label="Goal date" value={formatDate(result.payoffDate ?? '')} />
        <ResultTile label="Projected balance" value={formatCurrency(result.projectedBalance)} />
        <ResultTile label="Total contributions" value={formatCurrency(result.totalContributions)} />
        <ResultTile label="Growth earned" value={formatCurrency(result.totalInterest)} />
        <ResultTile
          label="Needed for target date"
          value={
            result.requiredMonthlyContribution === null
              ? '—'
              : formatCurrency(result.requiredMonthlyContribution)
          }
        />
      </div>
      <p className="muted">
        Assumes contributions are made at the end of each month and income and expenses stay
        constant. One-time expenses are not included in monthly Remaining income.
      </p>

      <SavingsTimeline milestones={result.milestones} />
      <GrowthChart
        rows={result.yearly}
        initialBalance={goal.currentSavings}
        label={`${goal.goalName || 'Savings goal'} growth chart`}
      />

      <div className="table-wrap">
        <table className="data-table compact">
          <thead>
            <tr>
              <th>Year</th>
              <th>Contributions</th>
              <th>Growth earned</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {result.yearly.map((row) => (
              <tr key={row.year}>
                <td>{row.year}</td>
                <td>{formatCurrency(row.contributions)}</td>
                <td>{formatCurrency(row.interest)}</td>
                <td>{formatCurrency(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {confirmingDelete ? (
        <ConfirmDialog
          title="Delete savings goal?"
          message={`Delete "${goal.goalName || 'Savings goal'}"? Its contribution will become available for the other allocations.`}
          confirmLabel="Delete goal"
          onConfirm={() => {
            onDelete(goal.id)
            setConfirmingDelete(false)
          }}
          onCancel={() => setConfirmingDelete(false)}
        />
      ) : null}
    </section>
  )
}

export function DiscretionarySavingsCalculator() {
  const {
    data,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    moveSavingsGoal,
  } = useFinance()
  const allocation = useBudgetAllocation()
  const [searchParams] = useSearchParams()
  const focusedGoalId = searchParams.get('goal')
  const goals = [...data.calculators.savingsGoals].sort((a, b) => a.sortOrder - b.sortOrder)

  useEffect(() => {
    if (!focusedGoalId) return
    const card = document.getElementById(`savings-goal-${focusedGoalId}`)
    if (!card) return
    card.scrollIntoView({ behavior: 'smooth', block: 'start' })
    card.focus({ preventScroll: true })
  }, [focusedGoalId])

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="goal-card-header">
          <div>
            <span className="eyebrow">Discretionary savings</span>
            <h2>Shared Remaining income</h2>
          </div>
          <button className="button primary" type="button" onClick={addSavingsGoal}>
            Add savings goal
          </button>
        </div>
        <BudgetAllocationSummary allocation={allocation} />
      </section>

      {goals.length === 0 ? (
        <section className="panel">
          <p className="empty-state">
            No savings goals yet. Add a goal to start allocating Remaining income.
          </p>
          <button className="button primary" type="button" onClick={addSavingsGoal}>
            Add savings goal
          </button>
        </section>
      ) : (
        goals.map((goal, index) => (
          <SavingsGoalCard
            key={goal.id}
            goal={goal}
            index={index}
            total={goals.length}
            allocation={allocation}
            focused={goal.id === focusedGoalId}
            onUpdate={updateSavingsGoal}
            onDelete={deleteSavingsGoal}
            onMove={moveSavingsGoal}
          />
        ))
      )}
    </div>
  )
}
