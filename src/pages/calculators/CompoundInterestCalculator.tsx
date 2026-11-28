import { useMemo, useState } from 'react'
import { GrowthChart } from '../../components/GrowthChart'
import { NumberField } from '../../components/NumberField'
import { ResultTile } from '../../components/ResultTile'
import { calculateCompoundInterest } from '../../lib/calculations'
import { formatCurrency } from '../../lib/formatters'
import type { CompoundingFrequency, CompoundInterestInputs } from '../../types/finance'

const compoundingOptions: Array<{ value: CompoundingFrequency; label: string }> = [
  { value: 'annually', label: 'Annually' },
  { value: 'semiannually', label: 'Semiannually' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'monthly', label: 'Monthly' },
]

const initialInputs: CompoundInterestInputs = {
  initialDeposit: 1000,
  periodicContribution: 100,
  annualRate: 6,
  compounding: 'monthly',
  years: 10,
  contributionAtBeginning: false,
}

export function CompoundInterestCalculator() {
  const [inputs, setInputs] = useState<CompoundInterestInputs>(initialInputs)
  const result = useMemo(() => calculateCompoundInterest(inputs), [inputs])

  const set = <K extends keyof CompoundInterestInputs,>(key: K, value: CompoundInterestInputs[K]) =>
    setInputs((current) => ({ ...current, [key]: value }))

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Compound interest</span>
            <h2>Investment assumptions</h2>
          </div>
        </div>
        <div className="form-grid">
          <NumberField
            label="Initial deposit"
            prefix="$"
            value={inputs.initialDeposit}
            onChange={(value) => set('initialDeposit', value)}
          />
          <NumberField
            label="Monthly contribution"
            prefix="$"
            value={inputs.periodicContribution}
            onChange={(value) => set('periodicContribution', value)}
          />
          <NumberField
            label="Annual return"
            suffix="%"
            step={0.01}
            value={inputs.annualRate}
            onChange={(value) => set('annualRate', value)}
          />
          <NumberField
            label="Years"
            suffix="years"
            step={1}
            min={1}
            value={inputs.years}
            onChange={(value) => set('years', value)}
          />
          <label className="field">
            <span>Compounding frequency</span>
            <select
              value={inputs.compounding}
              onChange={(event) => set('compounding', event.target.value as CompoundingFrequency)}
            >
              {compoundingOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="checkbox-field">
            <input
              type="checkbox"
              checked={inputs.contributionAtBeginning}
              onChange={(event) => set('contributionAtBeginning', event.target.checked)}
            />
            <span>
              Add contributions at the start of each period
              <small>Default is end-of-period contributions.</small>
            </span>
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Results</span>
            <h2>Projected growth</h2>
          </div>
        </div>
        <div className="result-grid">
          <ResultTile label="Future value" value={formatCurrency(result.futureValue)} emphasis />
          <ResultTile label="Your contributions" value={formatCurrency(result.totalContributions)} />
          <ResultTile label="Interest earned" value={formatCurrency(result.totalInterest)} />
          <ResultTile label="Initial deposit" value={formatCurrency(inputs.initialDeposit)} />
        </div>
        <GrowthChart rows={result.yearly} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Year by year</span>
            <h2>Growth schedule</h2>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table compact">
            <thead>
              <tr>
                <th>Year</th>
                <th>Contributions</th>
                <th>Interest earned</th>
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
