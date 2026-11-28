import { useMemo, useState } from 'react'
import { AmortizationTable } from '../../components/AmortizationTable'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { calculateMortgage } from '../../lib/calculations'
import { formatCurrency, formatDate } from '../../lib/formatters'
import type { MortgageInputs } from '../../types/finance'

const initialInputs: MortgageInputs = {
  homePrice: 350000,
  downPayment: 70000,
  annualRate: 6.5,
  years: 30,
  propertyTax: 300,
  homeInsurance: 150,
  hoa: 0,
  pmi: 0,
}

export function MortgageCalculator() {
  const [inputs, setInputs] = useState<MortgageInputs>(initialInputs)
  const result = useMemo(() => calculateMortgage(inputs), [inputs])

  const set = <K extends keyof MortgageInputs,>(key: K, value: MortgageInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }))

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
            onChange={(value) => set('homePrice', value)}
          />
          <NumberField
            label="Down payment"
            prefix="$"
            value={inputs.downPayment}
            onChange={(value) => set('downPayment', value)}
          />
          <NumberField
            label="Interest rate"
            suffix="%"
            step={0.01}
            value={inputs.annualRate}
            onChange={(value) => set('annualRate', value)}
          />
          <NumberField
            label="Loan term"
            suffix="years"
            step={1}
            min={1}
            value={inputs.years}
            onChange={(value) => set('years', value)}
          />
        </div>
        <h3 className="section-subtitle">Monthly additional costs</h3>
        <div className="form-grid">
          <NumberField
            label="Property tax"
            prefix="$"
            value={inputs.propertyTax}
            onChange={(value) => set('propertyTax', value)}
          />
          <NumberField
            label="Home insurance"
            prefix="$"
            value={inputs.homeInsurance}
            onChange={(value) => set('homeInsurance', value)}
          />
          <NumberField
            label="HOA fees"
            prefix="$"
            value={inputs.hoa}
            onChange={(value) => set('hoa', value)}
          />
          <NumberField
            label="PMI"
            prefix="$"
            value={inputs.pmi}
            onChange={(value) => set('pmi', value)}
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Results</span>
            <h2>Estimated monthly payment</h2>
          </div>
        </div>
        <div className="result-grid">
          <ResultTile label="Total monthly payment" value={formatCurrency(result.totalMonthlyPayment)} emphasis />
          <ResultTile label="Principal & interest" value={formatCurrency(result.principalAndInterest)} />
          <ResultTile label="Loan amount" value={formatCurrency(result.loanAmount)} />
          <ResultTile label="Total interest" value={formatCurrency(result.totalInterest)} />
          <ResultTile label="Payoff date" value={formatDate(result.payoffDate)} />
        </div>
        <p className="muted">
          Estimates only. Lender calculations, escrow adjustments, and insurance costs may differ.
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
