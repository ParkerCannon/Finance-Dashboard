import { Link } from 'react-router-dom'
import { NumericTextField } from '../components/NumericTextField'
import { ProgressBar } from '../components/ProgressBar'
import { useFinance } from '../hooks/useFinance'
import { calculateEmergencyFund } from '../lib/calculations'
import { formatCurrency, formatNumber } from '../lib/formatters'

export function EmergencyFund() {
  const { data, setEmergencyFund } = useFinance()
  const summary = calculateEmergencyFund(data)
  const settings = data.emergencyFund

  const incomeRangeLow = Math.min(settings.incomeLowPercent, settings.incomeHighPercent)
  const incomeRangeHigh = Math.max(settings.incomeLowPercent, settings.incomeHighPercent)

  return (
    <div className="page-stack">
      <section className="panel narrow-panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Emergency fund</span>
            <h2>Your assumptions</h2>
          </div>
        </div>
        <div className="form-grid">
          <NumericTextField
            label="Current emergency savings"
            prefix="$"
            value={settings.currentSavings}
            onChange={(value) => setEmergencyFund({ currentSavings: value })}
          />
          <NumericTextField
            label="Target months of essential expenses"
            suffix="months"
            step={1}
            value={settings.targetMonths}
            onChange={(value) => setEmergencyFund({ targetMonths: value })}
          />
          <NumericTextField
            label="Income-based low %"
            suffix="%"
            step={1}
            min={0}
            max={100}
            value={settings.incomeLowPercent}
            onChange={(value) => setEmergencyFund({ incomeLowPercent: value })}
          />
          <NumericTextField
            label="Income-based high %"
            suffix="%"
            step={1}
            min={0}
            max={100}
            value={settings.incomeHighPercent}
            onChange={(value) => setEmergencyFund({ incomeHighPercent: value })}
          />
        </div>
        <p className="muted">
          Annual income comes from the <Link to="/income">Income</Link> page. Essential expenses come
          from categories marked essential, unless an individual expense overrides that setting.
        </p>
      </section>

      <div className="two-column-grid">
        <section className="panel">
          <span className="eyebrow">Method 1</span>
          <h2>Essential expenses</h2>
          <div className="big-number">{formatCurrency(summary.expensesTarget)}</div>
          <p className="muted">
            {formatCurrency(summary.essentialMonthlyExpenses)} essential expenses ×{' '}
            {formatNumber(settings.targetMonths)} months
          </p>
          <ProgressBar label="Progress" value={summary.expensesProgress} />
          <p className="muted">
            {summary.expensesTarget > summary.currentSavings
              ? `${formatCurrency(summary.expensesTarget - summary.currentSavings)} still needed`
              : 'Target funded'}
          </p>
        </section>

        <section className="panel">
          <span className="eyebrow">Method 2</span>
          <h2>Annual income range</h2>
          <div className="big-number">
            {formatCurrency(summary.incomeLowTarget)} – {formatCurrency(summary.incomeHighTarget)}
          </div>
          <p className="muted">
            {formatCurrency(data.income.annualIncome)} annual income × {formatNumber(incomeRangeLow)}%–
            {formatNumber(incomeRangeHigh)}%
          </p>
          <ProgressBar label="Progress to low end" value={summary.incomeLowProgress} />
          <ProgressBar label="Progress to high end" value={summary.incomeHighProgress} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Summary</span>
            <h2>Where you stand</h2>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-tile">
            <span>Current savings</span>
            <strong>{formatCurrency(summary.currentSavings)}</strong>
          </div>
          <div className="stat-tile">
            <span>Essential expenses / month</span>
            <strong>{formatCurrency(summary.essentialMonthlyExpenses)}</strong>
          </div>
          <div className="stat-tile">
            <span>Months covered</span>
            <strong>{formatNumber(summary.monthsCovered)}</strong>
          </div>
          <div className="stat-tile">
            <span>Monthly cash flow</span>
            <strong>{formatCurrency(summary.netCashFlow)}</strong>
          </div>
        </div>
      </section>
    </div>
  )
}
