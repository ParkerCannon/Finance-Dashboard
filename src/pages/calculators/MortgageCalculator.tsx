import { useMemo } from 'react'
import { AmortizationTable } from '../../components/AmortizationTable'
import { BudgetAllocationSummary } from '../../components/BudgetAllocationSummary'
import { NumberField } from '../../components/NumberField'
import { PayoffTimeline } from '../../components/PayoffTimeline'
import { ResultTile } from '../../components/ResultTile'
import { SurplusMeter } from '../../components/SurplusMeter'
import { ViewToggle } from '../../components/ViewToggle'
import { useBudgetAllocation } from '../../hooks/useBudgetAllocation'
import { useFinance } from '../../hooks/useFinance'
import { useMonthlyBudget } from '../../hooks/useMonthlyBudget'
import {
  calculateMortgage,
  resolveBudgetExtraPrincipal,
  roundCurrency,
  surplusPercentFromAmount,
} from '../../lib/calculations'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { MortgageInputs, PayoffView, SurplusInputMode } from '../../types/finance'

const viewOptions: Array<{ value: PayoffView; label: string }> = [
  { value: 'budget', label: 'Budget payoff' },
  { value: 'manual', label: 'Manual payoff' },
]

const surplusModeOptions: Array<{ value: SurplusInputMode; label: string }> = [
  { value: 'amount', label: '$ Amount' },
  { value: 'percent', label: '% Percent' },
]

export function MortgageCalculator() {
  const { data, setMortgageCalculator } = useFinance()
  const budget = useMonthlyBudget()
  const allocation = useBudgetAllocation()
  const mortgageAllocation = allocation.byId.mortgage
  const { inputs, view, budgetExtraPrincipal, budgetExtraPrincipalMode } = data.calculators.mortgage
  const baseline = useMemo(() => calculateMortgage({ ...inputs, extraPrincipal: 0 }), [inputs])
  const manualResult = useMemo(() => calculateMortgage(inputs), [inputs])

  const surplusBase = budget.remainingIncome
  const suggestedExtra = Math.max(0, surplusBase - baseline.totalMonthlyPayment)
  const requestedBudgetExtra = resolveBudgetExtraPrincipal(
    suggestedExtra,
    surplusBase,
    budgetExtraPrincipal,
    budgetExtraPrincipalMode,
  )
  const effectiveBudgetExtra = mortgageAllocation?.effective ?? 0
  const budgetResult = useMemo(
    () => calculateMortgage({ ...inputs, extraPrincipal: effectiveBudgetExtra }),
    [inputs, effectiveBudgetExtra],
  )
  const activeResult = view === 'budget' ? budgetResult : manualResult
  const monthsEarlier = Math.max(0, baseline.schedule.length - activeResult.schedule.length)

  const setInput = <K extends keyof MortgageInputs,>(key: K, value: MortgageInputs[K]) =>
    setMortgageCalculator({ inputs: { ...inputs, [key]: value } })

  const setSurplusMode = (nextMode: SurplusInputMode) => {
    if (budgetExtraPrincipal === null) {
      setMortgageCalculator({ budgetExtraPrincipalMode: nextMode })
      return
    }

    const requestAmount = mortgageAllocation?.requested ?? requestedBudgetExtra
    const converted =
      nextMode === 'percent'
        ? surplusPercentFromAmount(surplusBase, requestAmount)
        : roundCurrency(requestAmount)
    setMortgageCalculator({ budgetExtraPrincipalMode: nextMode, budgetExtraPrincipal: converted })
  }

  const surplusFieldValue =
    budgetExtraPrincipalMode === 'percent'
      ? budgetExtraPrincipal ?? surplusPercentFromAmount(surplusBase, requestedBudgetExtra)
      : requestedBudgetExtra
  const allocationHint =
    allocation.enabled && mortgageAllocation
      ? mortgageAllocation.clamped
        ? `Requested ${formatCurrency(mortgageAllocation.requested)}; ${formatCurrency(mortgageAllocation.effective)} allocated from shared Remaining income.`
        : `${formatCurrency(mortgageAllocation.effective)} of ${formatCurrency(surplusBase)} Remaining income.`
      : `Suggested after all mortgage costs: ${formatCurrency(suggestedExtra)}.`
  const surplusHint =
    budgetExtraPrincipalMode === 'percent' && budgetExtraPrincipal === null
      ? `Using suggested surplus: ${formatCurrency(suggestedExtra)}. ${allocationHint}`
      : allocationHint

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Mortgage calculator</span>
            <h2>Loan details</h2>
          </div>
        </div>
        <div className="form-grid">
          <NumberField
            label="Home price"
            prefix="$"
            value={inputs.homePrice}
            onChange={(value) => setInput('homePrice', value)}
          />
          <NumberField
            label="Down payment"
            prefix="$"
            value={inputs.downPayment}
            onChange={(value) => setInput('downPayment', value)}
          />
          <NumberField
            label="Interest rate"
            suffix="%"
            step={0.01}
            value={inputs.annualRate}
            onChange={(value) => setInput('annualRate', value)}
          />
          <NumberField
            label="Loan term"
            suffix="years"
            step={1}
            min={1}
            value={inputs.years}
            onChange={(value) => setInput('years', value)}
          />
        </div>
        <h3 className="section-subtitle">Monthly additional costs</h3>
        <div className="form-grid">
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
                    ? (mortgageAllocation?.effectivePercent ?? undefined)
                    : undefined
                }
                onChange={(value) =>
                  setMortgageCalculator({
                    budgetExtraPrincipal: value,
                  })
                }
                hint={surplusHint}
              />
              {allocation.enabled && mortgageAllocation?.clamped ? (
                <p className="inline-warning field-warning">
                  Limited by higher-priority allocations. Adjust the global allocation priority or
                  lower another contribution to free up{' '}
                  {formatCurrency(mortgageAllocation.requested - mortgageAllocation.effective)}.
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
          <NumberField
            label="Property tax"
            prefix="$"
            value={inputs.propertyTax}
            onChange={(value) => setInput('propertyTax', value)}
          />
          <NumberField
            label="Home insurance"
            prefix="$"
            value={inputs.homeInsurance}
            onChange={(value) => setInput('homeInsurance', value)}
          />
          <NumberField
            label="HOA fees"
            prefix="$"
            value={inputs.hoa}
            onChange={(value) => setInput('hoa', value)}
          />
          <NumberField
            label="PMI"
            prefix="$"
            value={inputs.pmi}
            onChange={(value) => setInput('pmi', value)}
          />
          {view === 'budget' && budgetExtraPrincipal !== null ? (
            <button
              className="button secondary small align-self-end"
              type="button"
              onClick={() => setMortgageCalculator({ budgetExtraPrincipal: null })}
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
            <h2>Estimated monthly payment</h2>
          </div>
          <ViewToggle
            label="Mortgage payoff view"
            value={view}
            options={viewOptions}
            onChange={(next) => setMortgageCalculator({ view: next })}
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
                <span>Mortgage costs</span>
                <strong>{formatCurrency(baseline.totalMonthlyPayment)}</strong>
              </div>
              <div>
                <span>Surplus to principal</span>
                <strong>{formatCurrency(effectiveBudgetExtra)}</strong>
                <SurplusMeter
                  applied={effectiveBudgetExtra}
                  base={surplusBase}
                  label="applied to mortgage principal"
                />
              </div>
            </div>
          </>
        ) : null}
        <div className="result-grid">
          <ResultTile
            label="Total monthly payment"
            value={formatCurrency(activeResult.totalMonthlyPayment)}
            emphasis
          />
          <ResultTile
            label="Principal & interest"
            value={formatCurrency(activeResult.principalAndInterest)}
          />
          <ResultTile
            label="P&I with extra"
            value={formatCurrency(activeResult.principalAndInterestWithExtra)}
          />
          <ResultTile label="Loan amount" value={formatCurrency(activeResult.loanAmount)} />
          <ResultTile label="Total interest" value={formatCurrency(activeResult.totalInterest)} />
          <ResultTile label="Interest saved" value={formatCurrency(activeResult.interestSaved)} />
          <ResultTile label="Payoff date" value={formatDate(activeResult.payoffDate)} />
        </div>
        <p className="muted">
          Estimates only. Lender calculations, escrow adjustments, and insurance costs may differ.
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
