import { useFinance } from '../hooks/useFinance'
import { calculateEmergencyFund } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'

export function Income() {
  const { data, setIncome } = useFinance()
  const summary = calculateEmergencyFund(data)

  return (
    <div className="page-stack">
      <section className="panel narrow-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Income</span>
            <h2>Your income</h2>
          </div>
        </div>

        <div className="form-grid">
          <label className="field">
            <span>Monthly take-home pay</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={data.income.monthlyTakeHome}
              onChange={(event) => setIncome({ monthlyTakeHome: Number(event.target.value) })}
            />
            <small>Used for monthly cash flow and net income.</small>
          </label>

          <label className="field">
            <span>Other monthly income</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={data.income.otherMonthlyIncome}
              onChange={(event) => setIncome({ otherMonthlyIncome: Number(event.target.value) })}
            />
            <small>Side income, support, or recurring extras.</small>
          </label>

          <label className="field full-width">
            <span>Annual income</span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={data.income.annualIncome}
              onChange={(event) => setIncome({ annualIncome: Number(event.target.value) })}
            />
            <small>Used for the income-based emergency fund target.</small>
          </label>
        </div>
      </section>

      <div className="summary-grid three-column">
        <div className="stat-tile">
          <span>Total monthly income</span>
          <strong>{formatCurrency(summary.monthlyIncome)}</strong>
        </div>
        <div className="stat-tile">
          <span>Annual monthly equivalent</span>
          <strong>{formatCurrency(summary.annualIncomeMonthlyEquivalent)}</strong>
        </div>
        <div className="stat-tile">
          <span>Monthly net cash flow</span>
          <strong>{formatCurrency(summary.netCashFlow)}</strong>
        </div>
      </div>
    </div>
  )
}
