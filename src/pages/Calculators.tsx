import { Link } from 'react-router-dom'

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
    description: 'Turn remaining monthly income into a dated goal with milestones and projections.',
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
  return (
    <div className="page-stack">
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
