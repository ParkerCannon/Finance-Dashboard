import { Link } from 'react-router-dom'
import { ProgressBar } from '../components/ProgressBar'
import { SpendingChart } from '../components/SpendingChart'
import { SummaryCard } from '../components/SummaryCard'
import { useFinance } from '../hooks/useFinance'
import { calculateEmergencyFund } from '../lib/calculations'
import { formatCurrency, formatNumber } from '../lib/formatters'

export function Dashboard() {
  const { data } = useFinance()
  const summary = calculateEmergencyFund(data)
  const incomeTarget = (summary.incomeLowTarget + summary.incomeHighTarget) / 2
  const primaryTarget = summary.expensesTarget > 0 ? summary.expensesTarget : incomeTarget

  return (
    <div className="page-stack">
      <div className="summary-grid">
        <SummaryCard
          label="Monthly income"
          value={formatCurrency(summary.monthlyIncome)}
          detail={`${formatCurrency(summary.annualIncomeMonthlyEquivalent)}/mo annual equivalent`}
          tone="positive"
        />
        <SummaryCard
          label="Monthly expenses"
          value={formatCurrency(summary.monthlyExpenses)}
          detail={`${formatCurrency(summary.essentialMonthlyExpenses)} essential`}
        />
        <SummaryCard
          label="Net cash flow"
          value={formatCurrency(summary.netCashFlow)}
          detail={summary.netCashFlow >= 0 ? 'Positive monthly margin' : 'Spending exceeds income'}
          tone={summary.netCashFlow >= 0 ? 'positive' : 'negative'}
        />
        <SummaryCard
          label="Emergency fund target"
          value={formatCurrency(primaryTarget)}
          detail={`${formatCurrency(summary.currentSavings)} currently saved`}
          tone="accent"
        />
      </div>

      <div className="two-column-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Emergency fund</span>
              <h2>Progress toward your target</h2>
            </div>
            <Link className="text-link" to="/emergency-fund">
              Open planner →
            </Link>
          </div>
          <ProgressBar
            label="Primary target progress"
            value={primaryTarget > 0 ? summary.currentSavings / primaryTarget : 0}
          />
          <p className="muted">
            {summary.monthsCovered > 0
              ? `Your current savings covers ${formatNumber(summary.monthsCovered)} months of essential expenses.`
              : 'Add current savings and essential expenses to see how many months you could cover.'}
          </p>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <span className="eyebrow">Spending</span>
              <h2>Category breakdown</h2>
            </div>
            <Link className="text-link" to="/expenses">
              Manage expenses →
            </Link>
          </div>
          <SpendingChart items={summary.categoryBreakdown} />
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Calculators</span>
            <h2>Explore your numbers</h2>
          </div>
          <Link className="text-link" to="/calculators">
            All calculators →
          </Link>
        </div>
        <div className="quick-links">
          <Link to="/calculators/mortgage">Mortgage</Link>
          <Link to="/calculators/loan">Loans</Link>
          <Link to="/calculators/compound-interest">Compound interest</Link>
          <Link to="/calculators/hourly-income">Hourly → annual</Link>
        </div>
      </section>
    </div>
  )
}
