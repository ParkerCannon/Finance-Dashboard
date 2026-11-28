import type { KeyboardEvent } from 'react'
import { Link } from 'react-router-dom'
import { BudgetAllocationSummary } from '../components/BudgetAllocationSummary'
import { useBudgetAllocation } from '../hooks/useBudgetAllocation'
import { useDragReorder } from '../hooks/useDragReorder'
import { useFinance } from '../hooks/useFinance'
import {
  CALCULATOR_ROUTES,
  type CalculatorId,
} from '../lib/calculatorOrder'

interface CalculatorCardInfo {
  id: CalculatorId
  icon: string
  title: string
  description: string
}

const calculators: CalculatorCardInfo[] = [
  {
    id: 'mortgage',
    icon: '⌂',
    title: 'Mortgage calculator',
    description: 'Estimate principal, interest, taxes, insurance, HOA, and PMI with a full schedule.',
  },
  {
    id: 'loan',
    icon: '$',
    title: 'Loan calculator',
    description: 'Calculate monthly payments, total interest, payoff date, and amortization.',
  },
  {
    id: 'discretionary-savings',
    icon: '◎',
    title: 'Discretionary savings',
    description: 'Turn remaining monthly income into dated goals with milestones and projections.',
  },
  {
    id: 'compound-interest',
    icon: '↗',
    title: 'Compound interest',
    description: 'Model deposits, recurring contributions, interest compounding, and growth.',
  },
  {
    id: 'hourly-income',
    icon: '◷',
    title: 'Hourly → annual income',
    description: 'Convert an hourly rate into annual, monthly, and weekly pay with tax estimates.',
  },
]

export function Calculators() {
  const { data, setBudgetConstraints, reorderCalculator, normalizeSavingsAllocations } = useFinance()
  const allocation = useBudgetAllocation()
  const calculatorOrder = data.calculators.calculatorOrder
  const calculatorById = new Map(calculators.map((calculator) => [calculator.id, calculator]))
  const orderedCards = calculatorOrder
    .map((id) => calculatorById.get(id as CalculatorId))
    .filter((card): card is CalculatorCardInfo => Boolean(card))
  const drag = useDragReorder({
    axis: 'horizontal',
    onReorder: (id, targetIndex) => reorderCalculator(id, targetIndex),
  })

  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>, id: string, index: number) {
    const moveUp = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    const moveDown = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    if (!moveUp && !moveDown) return
    event.preventDefault()
    reorderCalculator(id, index + (moveDown ? 1 : -1))
  }

  return (
    <div className="page-stack">
      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Shared budget</span>
            <h2>Remaining income allocation</h2>
          </div>
          <button
            className="button secondary small"
            type="button"
            disabled={data.calculators.savingsGoals.length === 0}
            title="Sync each savings goal's dollar amount and percent with Remaining income"
            onClick={normalizeSavingsAllocations}
          >
            Normalize savings
          </button>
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
              Remaining income from the Expenses pie chart. The priority shown in this list decides
              which claim is paid first; later requests are capped at what remains.
            </small>
          </span>
        </label>
        <BudgetAllocationSummary allocation={allocation} editable />
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <span className="eyebrow">Calculators</span>
            <h2>Choose a calculator</h2>
          </div>
        </div>
        <div className="calculator-grid">
          {orderedCards.map((calculator, index) => (
            <Link
              className={`${drag.itemClass(calculator.id)} calculator-card`}
              key={calculator.id}
              to={CALCULATOR_ROUTES[calculator.id]}
              draggable
              aria-label={`${calculator.title}. Drag to reorder, or use arrow keys.`}
              title="Drag to reorder"
              onDragStart={(event) => drag.start(event, calculator.id)}
              onDragOver={(event) => drag.over(event, calculator.id)}
              onDrop={(event) => drag.drop(event, calculatorOrder)}
              onDragEnd={drag.reset}
              onKeyDown={(event) => handleKeyDown(event, calculator.id, index)}
            >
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
