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
          <ResultTile label="Total interest" value={formatCurrency(result.totalInterest)} />
          <ResultTile label="Total repayment" value={formatCurrency(result.totalRepayment)} />
          <ResultTile label="Payoff date" value={formatDate(result.payoffDate)} />
        </div>
        <p className="muted">
          Uses a standard amortizing loan formula with monthly compounding of the stated APR.
        </p>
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
