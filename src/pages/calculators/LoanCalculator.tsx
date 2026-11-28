import { useMemo, useState } from 'react'
import { AmortizationTable } from '../../components/AmortizationTable'
import { DateTextField } from '../../components/DateTextField'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { calculateLoan } from '../../lib/calculations'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { LoanInputs } from '../../types/finance'

function todayInputValue(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const initialInputs: LoanInputs = {
  principal: 10000,
  annualRate: 12,
  years: 2,
  extraPrincipal: 0,
  startDate: todayInputValue(),
}

export function LoanCalculator() {
  const [inputs, setInputs] = useState<LoanInputs>(initialInputs)
  const result = useMemo(() => calculateLoan(inputs), [inputs])

  const set = <K extends keyof LoanInputs,>(key: K, value: LoanInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }))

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
            onChange={(value) => set('principal', value)}
          />
          <NumberField
            label="APR"
            suffix="%"
            step={0.01}
            value={inputs.annualRate}
            onChange={(value) => set('annualRate', value)}
          />
          <NumberField
            label="Term"
            suffix="years"
            step={1}
            min={1}
            value={inputs.years}
            onChange={(value) => set('years', value)}
          />
          <NumberField
            label="Extra principal / month"
            prefix="$"
            value={inputs.extraPrincipal}
            onChange={(value) => set('extraPrincipal', value)}
            hint="Applied to principal each month. Final payment is capped at the remaining balance."
          />
          <DateTextField
            label="Start date"
            value={inputs.startDate}
            onChange={(value) => set('startDate', value)}
            hint="Type YYYY-MM-DD or M/D/YYYY."
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Results</span>
            <h2>Payment summary</h2>
          </div>
        </div>
        <div className="result-grid">
          <ResultTile label="Monthly payment" value={formatCurrency(result.monthlyPayment)} emphasis />
          <ResultTile
            label="Payment with extra"
            value={formatCurrency(result.monthlyPaymentWithExtra)}
          />
          <ResultTile label="Total interest" value={formatCurrency(result.totalInterest)} />
          <ResultTile label="Interest saved" value={formatCurrency(result.interestSaved)} />
          <ResultTile label="Total repayment" value={formatCurrency(result.totalRepayment)} />
          <ResultTile label="Payoff date" value={formatDate(result.payoffDate)} />
        </div>
        <p className="muted">
          Uses a standard amortizing loan formula with monthly compounding of the stated APR.
        </p>
        {inputs.extraPrincipal > 0 ? (
          <p className="muted">
            Extra principal adds {formatCurrency(inputs.extraPrincipal)} per month and totals{' '}
            {formatCurrency(result.totalExtraPrincipal)} over the life of this schedule. The bar in
            each schedule row shows how much of that month&apos;s payment goes to principal.
          </p>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Schedule</span>
            <h2>Amortization</h2>
          </div>
        </div>
        <AmortizationTable rows={result.schedule} />
      </section>
    </div>
  )
}
