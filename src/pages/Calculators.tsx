import { Link } from 'react-router-dom'
import { AllocationPrioritySettings } from '../components/AllocationPrioritySettings'
import { BudgetAllocationSummary } from '../components/BudgetAllocationSummary'
import { useBudgetAllocation } from '../hooks/useBudgetAllocation'
import { useFinance } from '../hooks/useFinance'

const calculators = [
  {
    to: '/calculators/mortgage',
    icon: '⌂',
    title: 'Mortgage calculator',
    description: 'Estimate principal, interest, taxes, insurance, HOA, and PMI with a full schedule.',
  },
  {
    to: '/calculators/loan',
    icon: '$',
    title: 'Loan calculator',
    description: 'Calculate monthly payments, total interest, payoff date, and amortization.',
  },
  {
    to: '/calculators/discretionary-savings',
    icon: '◎',
    title: 'Discretionary savings',
    description: 'Turn remaining monthly income into dated goals with milestones and projections.',
  },
  {
    to: '/calculators/compound-interest',
    icon: '↗',
    title: 'Compound interest',
    description: 'Model deposits, recurring contributions, interest compounding, and growth.',
  },
  {
    to: '/calculators/hourly-income',
    icon: '◷',
    title: 'Hourly → annual income',
    description: 'Convert an hourly rate into annual, monthly, and weekly pay with tax estimates.',
  },
]

export function Calculators() {
  const { data, setBudgetConstraints } = useFinance()
  const allocation = useBudgetAllocation()

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Shared budget</span>
            <h2>Remaining income allocation</h2>
          </div>
        </div>
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={data.calculators.budgetConstraints.enabled}
            onChange={(event) => setBudgetConstraints({ enabled: event.target.checked })}
          />
          <span>
            Constrain payoff and savings contributions to Remaining income
            <small>
              When enabled, loan surplus, mortgage surplus, and every savings goal share the
              Remaining income from the Expenses pie chart. The global allocation priority below
              decides which claim is paid first; later requests are capped at what remains.
            </small>
          </span>
        </label>
        <BudgetAllocationSummary allocation={allocation} editable />
        <AllocationPrioritySettings />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Calculators</span>
            <h2>Choose a calculator</h2>
          </div>
        </div>
        <div className="calculator-grid">
          {calculators.map((calculator) => (
            <Link className="calculator-card" key={calculator.to} to={calculator.to}>
              <span className="calculator-icon">{calculator.icon}</span>
              <strong>{calculator.title}</strong>
              <p>{calculator.description}</p>
              <span className="text-link">Open calculator →</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
