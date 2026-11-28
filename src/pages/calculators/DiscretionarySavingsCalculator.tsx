import { useMemo } from 'react'
import { DateTextField } from '../../components/DateTextField'
import { GrowthChart } from '../../components/GrowthChart'
import { MathTextInput } from '../../components/MathTextInput'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { SavingsTimeline } from '../../components/SavingsTimeline'
import { SurplusMeter } from '../../components/SurplusMeter'
import { ViewToggle } from '../../components/ViewToggle'
import { useFinance } from '../../hooks/useFinance'
import { useMonthlyBudget } from '../../hooks/useMonthlyBudget'
import {
  calculateSavingsGoal,
  resolveMonthlyContribution,
  roundCurrency,
} from '../../lib/calculations'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { SavingsGoalInputs, SurplusInputMode } from '../../types/finance'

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

export function DiscretionarySavingsCalculator() {
  const { data, setSavingsGoalInputs } = useFinance()
  const budget = useMonthlyBudget()
  const inputs = data.calculators.savingsGoal
  const monthlyContribution = resolveMonthlyContribution(inputs, budget.remainingIncome)
  const result = useMemo(
    () => calculateSavingsGoal({ ...inputs, monthlyContribution }),
    [inputs, monthlyContribution],
  )

  const setInput = <K extends keyof SavingsGoalInputs,>(key: K, value: SavingsGoalInputs[K]) =>
    setSavingsGoalInputs({ [key]: value } as Partial<SavingsGoalInputs>)

  const setContributionMode = (nextMode: SurplusInputMode) => {
    if (nextMode === 'percent') {
      setSavingsGoalInputs({
        contributionMode: 'percent',
        useRemainingIncome: true,
        monthlyContributionPercent:
          budget.remainingIncome > 0
            ? Math.max(
                0,
                roundCurrency((monthlyContribution / budget.remainingIncome) * 100),
              )
            : 100,
      })
      return
    }

    setSavingsGoalInputs({
      contributionMode: 'amount',
      useRemainingIncome: false,
      monthlyContribution: roundCurrency(monthlyContribution),
    })
  }

  const contributionFieldValue =
    inputs.contributionMode === 'percent'
      ? inputs.monthlyContributionPercent
      : monthlyContribution
  const contributionHint =
    inputs.contributionMode === 'percent'
      ? `${formatCurrency(monthlyContribution)} from ${formatCurrency(budget.remainingIncome)} remaining income.`
      : inputs.useRemainingIncome
        ? `Using remaining income from the spending pie chart: ${formatCurrency(budget.remainingIncome)}.`
        : 'Enter a custom monthly amount.'

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Discretionary savings</span>
            <h2>Savings goal</h2>
          </div>
        </div>
        <div className="form-grid">
          <label className="field full-width">
            <span>Goal name</span>
            <MathTextInput
              type="text"
              value={inputs.goalName}
              onChange={(value) => setInput('goalName', value)}
              placeholder="e.g. New roof"
            />
          </label>
          <NumberField
            label="Target amount"
            prefix="$"
            value={inputs.targetAmount}
            onChange={(value) => setInput('targetAmount', value)}
          />
          <NumberField
            label="Current savings"
            prefix="$"
            value={inputs.currentSavings}
            onChange={(value) => setInput('currentSavings', value)}
          />
          <div className="field surplus-mode-field">
            <span>Contribution input</span>
            <ViewToggle
              label="Contribution input mode"
              value={inputs.contributionMode}
              options={contributionModeOptions}
              onChange={setContributionMode}
            />
          </div>
          <NumberField
            label="Monthly contribution"
            prefix={inputs.contributionMode === 'amount' ? '$' : undefined}
            suffix={inputs.contributionMode === 'percent' ? '%' : undefined}
            min={inputs.contributionMode === 'percent' ? 0 : undefined}
            step={inputs.contributionMode === 'percent' ? 1 : 0.01}
            value={contributionFieldValue}
            onChange={(value) =>
              inputs.contributionMode === 'percent'
                ? setInput('monthlyContributionPercent', value)
                : setSavingsGoalInputs({ useRemainingIncome: false, monthlyContribution: value })
            }
            hint={contributionHint}
          />
          <NumberField
            label="Annual return"
            suffix="%"
            step={0.01}
            value={inputs.annualReturn}
            onChange={(value) => setInput('annualReturn', value)}
          />
          <DateTextField
            label="Target date"
            value={inputs.targetDate}
            onChange={(value) => setInput('targetDate', value)}
            hint="Optional. Type YYYY-MM-DD or M/D/YYYY."
          />
          <label className="checkbox-field full-width">
            <input
              type="checkbox"
              checked={inputs.useRemainingIncome || inputs.contributionMode === 'percent'}
              onChange={(event) =>
                event.target.checked
                  ? setSavingsGoalInputs({
                      useRemainingIncome: true,
                      contributionMode: 'amount',
                      monthlyContributionPercent: 100,
                    })
                  : setSavingsGoalInputs({
                      useRemainingIncome: false,
                      contributionMode: 'amount',
                      monthlyContribution: roundCurrency(monthlyContribution),
                    })
              }
            />
            <span>
              Use remaining income as the monthly contribution
              <small>Updates automatically when income or expenses change.</small>
            </span>
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Budget source</span>
            <h2>Available each month</h2>
          </div>
        </div>
        <div className="budget-strip">
          <div>
            <span>Monthly income</span>
            <strong>{formatCurrency(budget.monthlyIncome)}</strong>
          </div>
          <div>
            <span>Monthly expenses</span>
            <strong>{formatCurrency(budget.monthlyExpenses)}</strong>
          </div>
          <div>
            <span>Remaining income</span>
            <strong>{formatCurrency(budget.remainingIncome)}</strong>
          </div>
          <div>
            <span>Goal contribution</span>
            <strong>{formatCurrency(monthlyContribution)}</strong>
            <SurplusMeter applied={monthlyContribution} base={budget.remainingIncome} />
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
          constant. One-time expenses are not included in monthly remaining income.
        </p>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Timeline</span>
            <h2>Progress to {inputs.goalName || 'goal'}</h2>
          </div>
        </div>
        <SavingsTimeline milestones={result.milestones} />
        <GrowthChart
          rows={result.yearly}
          initialBalance={inputs.currentSavings}
          label="Savings goal growth chart"
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Year by year</span>
            <h2>Savings schedule</h2>
          </div>
        </div>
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
      </section>
    </div>
  )
}
