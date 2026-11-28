import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { HourlyIncomeTool } from '../components/HourlyIncomeTool'
import { NumericTextField } from '../components/NumericTextField'
import { useFinance } from '../hooks/useFinance'
import { calculateEmergencyFund } from '../lib/calculations'
import { formatCurrency } from '../lib/formatters'

export function Income() {
  const { data, setIncome } = useFinance()
  const location = useLocation()
  const summary = calculateEmergencyFund(data)

  useEffect(() => {
    if (location.hash !== '#hourly-income') return
    document.getElementById('hourly-income')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [location.hash])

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
          <NumericTextField
            label="Monthly take-home pay"
            prefix="$"
            value={data.income.monthlyTakeHome}
            onChange={(value) => setIncome({ monthlyTakeHome: value })}
            hint="Used for monthly cash flow and net income."
          />

          <NumericTextField
            label="Other monthly income"
            prefix="$"
            value={data.income.otherMonthlyIncome}
            onChange={(value) => setIncome({ otherMonthlyIncome: value })}
            hint="Side income, support, or recurring extras."
          />

          <div className="full-width">
            <NumericTextField
              label="Annual income"
              prefix="$"
              value={data.income.annualIncome}
              onChange={(value) => setIncome({ annualIncome: value })}
              hint="Used for the income-based emergency fund target."
            />
          </div>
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

      <HourlyIncomeTool />
    </div>
  )
}
