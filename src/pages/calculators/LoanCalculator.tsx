import { useMemo } from 'react'
import { AmortizationTable } from '../../components/AmortizationTable'
import { BudgetAllocationSummary } from '../../components/BudgetAllocationSummary'
import { DateTextField } from '../../components/DateTextField'
import { NumberField } from '../../components/NumberField'
import { PayoffTimeline } from '../../components/PayoffTimeline'
import { ResultTile } from '../../components/ResultTile'
import { SurplusMeter } from '../../components/SurplusMeter'
import { ViewToggle } from '../../components/ViewToggle'
import { useBudgetAllocation } from '../../hooks/useBudgetAllocation'
import { useFinance } from '../../hooks/useFinance'
import { useMonthlyBudget } from '../../hooks/useMonthlyBudget'
import {
  calculateLoan,
  resolveBudgetExtraPrincipal,
  roundCurrency,
  surplusPercentFromAmount,
} from '../../lib/calculations'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { LoanInputs, PayoffView, SurplusInputMode } from '../../types/finance'

const viewOptions: Array<{ value: PayoffView; label: string }> = [
  { value: 'budget', label: 'Budget payoff' },
  { value: 'manual', label: 'Manual payoff' },
]

const surplusModeOptions: Array<{ value: SurplusInputMode; label: string }> = [
  { value: 'amount', label: '$ Amount' },
  { value: 'percent', label: '% Percent' },
]

export function LoanCalculator() {
  const { data, setLoanCalculator } = useFinance()
  const budget = useMonthlyBudget()
  const allocation = useBudgetAllocation()
  const loanAllocation = allocation.byId.loan
  const { inputs, view, budgetExtraPrincipal, budgetExtraPrincipalMode } = data.calculators.loan
  const baseline = useMemo(() => calculateLoan({ ...inputs, extraPrincipal: 0 }), [inputs])
  const manualResult = useMemo(() => calculateLoan(inputs), [inputs])

  const surplusBase = budget.remainingIncome
  const suggestedExtra = Math.max(0, surplusBase - baseline.monthlyPayment)
  const requestedBudgetExtra = resolveBudgetExtraPrincipal(
    suggestedExtra,
    surplusBase,
    budgetExtraPrincipal,
    budgetExtraPrincipalMode,
  )
  const effectiveBudgetExtra = loanAllocation?.effective ?? 0
  const budgetResult = useMemo(
    () => calculateLoan({ ...inputs, extraPrincipal: effectiveBudgetExtra }),
    [inputs, effectiveBudgetExtra],
  )
  const activeResult = view === 'budget' ? budgetResult : manualResult
  const monthsEarlier = Math.max(0, baseline.schedule.length - activeResult.schedule.length)

  const setInput = <K extends keyof LoanInputs,>(key: K, value: LoanInputs[K]) =>
    setLoanCalculator({ inputs: { ...inputs, [key]: value } })

  const setSurplusMode = (nextMode: SurplusInputMode) => {
    if (budgetExtraPrincipal === null) {
      setLoanCalculator({ budgetExtraPrincipalMode: nextMode })
      return
    }

    const requestAmount = loanAllocation?.requested ?? requestedBudgetExtra
    const converted =
      nextMode === 'percent'
        ? surplusPercentFromAmount(surplusBase, requestAmount)
        : roundCurrency(requestAmount)
    setLoanCalculator({ budgetExtraPrincipalMode: nextMode, budgetExtraPrincipal: converted })
  }

  const surplusFieldValue =
    budgetExtraPrincipalMode === 'percent'
      ? budgetExtraPrincipal ?? surplusPercentFromAmount(surplusBase, requestedBudgetExtra)
      : requestedBudgetExtra
  const allocationHint =
    allocation.enabled && loanAllocation
      ? loanAllocation.clamped
        ? `Requested ${formatCurrency(loanAllocation.requested)}; ${formatCurrency(loanAllocation.effective)} allocated from shared Remaining income.`
        : `${formatCurrency(loanAllocation.effective)} of ${formatCurrency(surplusBase)} Remaining income.`
      : `Suggested from remaining income: ${formatCurrency(suggestedExtra)}.`
  const surplusHint =
    budgetExtraPrincipalMode === 'percent' && budgetExtraPrincipal === null
      ? `Using suggested surplus: ${formatCurrency(suggestedExtra)}. ${allocationHint}`
      : allocationHint

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Loan calculator</span>
            <h2>Loan details</h2>
          </div>
        </div>
        <div className="form-grid">
          <NumberField
            label="Loan amount"
            prefix="$"
            value={inputs.principal}
            onChange={(value) => setInput('principal', value)}
          />
          <NumberField
            label="APR"
            suffix="%"
            step={0.01}
            value={inputs.annualRate}
            onChange={(value) => setInput('annualRate', value)}
          />
          <NumberField
            label="Term"
            suffix="years"
            step={1}
            min={1}
            value={inputs.years}
            onChange={(value) => setInput('years', value)}
          />
          {view === 'budget' ? (
            <>
              <div className="field surplus-mode-field">
                <span>Surplus input</span>
                <ViewToggle
                  label="Surplus input mode"
                  value={budgetExtraPrincipalMode}
                  options={surplusModeOptions}
                  onChange={setSurplusMode}
                />
              </div>
              <NumberField
                label="Monthly remaining surplus applied"
                prefix={budgetExtraPrincipalMode === 'amount' ? '$' : undefined}
                suffix={budgetExtraPrincipalMode === 'percent' ? '%' : undefined}
                step={budgetExtraPrincipalMode === 'percent' ? 1 : 0.01}
                min={budgetExtraPrincipalMode === 'percent' ? 0 : undefined}
                value={surplusFieldValue}
                displayValue={
                  budgetExtraPrincipalMode === 'percent'
                    ? (loanAllocation?.effectivePercent ?? undefined)
                    : undefined
                }
                onChange={(value) =>
                  setLoanCalculator({
                    budgetExtraPrincipal: value,
                  })
                }
                hint={surplusHint}
              />
              {allocation.enabled && loanAllocation?.clamped ? (
                <p className="inline-warning field-warning">
                  Limited by higher-priority allocations. Adjust the global allocation priority or
                  lower another contribution to free up{' '}
                  {formatCurrency(loanAllocation.requested - loanAllocation.effective)}.
                </p>
              ) : null}
            </>
          ) : (
            <NumberField
              label="Extra principal / month"
              prefix="$"
              value={inputs.extraPrincipal}
              onChange={(value) => setInput('extraPrincipal', value)}
              hint="Applied to principal each month. Final payment is capped at the remaining balance."
            />
          )}
          <DateTextField
            label="Start date"
            value={inputs.startDate}
            onChange={(value) => setInput('startDate', value)}
            hint="Type YYYY-MM-DD or M/D/YYYY."
          />
          {view === 'budget' && budgetExtraPrincipal !== null ? (
            <button
              className="button secondary small align-self-end"
              type="button"
              onClick={() => setLoanCalculator({ budgetExtraPrincipal: null })}
            >
              Use suggested surplus
            </button>
          ) : null}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Results</span>
            <h2>Payment summary</h2>
          </div>
          <ViewToggle
            label="Loan payoff view"
            value={view}
            options={viewOptions}
            onChange={(next) => setLoanCalculator({ view: next })}
          />
        </div>
        {view === 'budget' ? (
          <>
            <BudgetAllocationSummary allocation={allocation} />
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
                <span>Applied to principal</span>
                <strong>{formatCurrency(effectiveBudgetExtra)}</strong>
                <SurplusMeter
                  applied={effectiveBudgetExtra}
                  base={surplusBase}
                  label="applied to loan principal"
                />
              </div>
            </div>
          </>
        ) : null}
        <div className="result-grid">
          <ResultTile
            label="Monthly payment"
            value={formatCurrency(activeResult.monthlyPayment)}
            emphasis
          />
          <ResultTile
            label="Payment with extra"
            value={formatCurrency(activeResult.monthlyPaymentWithExtra)}
          />
          <ResultTile label="Total interest" value={formatCurrency(activeResult.totalInterest)} />
          <ResultTile label="Interest saved" value={formatCurrency(activeResult.interestSaved)} />
          <ResultTile
            label="Total repayment"
            value={formatCurrency(activeResult.totalRepayment)}
          />
          <ResultTile label="Payoff date" value={formatDate(activeResult.payoffDate)} />
        </div>
        <p className="muted">
          Uses a standard amortizing loan formula with monthly compounding of the stated APR.
        </p>
        <p className="muted">
          In {view === 'budget' ? 'budget' : 'manual'} mode, this schedule pays off {monthsEarlier}{' '}
          months earlier than the standard schedule.
        </p>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Timeline</span>
            <h2>Payoff projection</h2>
          </div>
        </div>
        <PayoffTimeline
          baseline={baseline.schedule}
          accelerated={activeResult.schedule}
          acceleratedLabel={view === 'budget' ? 'Budget payoff' : 'Manual payoff'}
          monthsEarlier={monthsEarlier}
        />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Schedule</span>
            <h2>Amortization</h2>
          </div>
        </div>
        <AmortizationTable rows={activeResult.schedule} />
      </section>
    </div>
  )
}
